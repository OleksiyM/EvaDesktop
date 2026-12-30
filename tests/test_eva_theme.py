"""Unit tests for EvaDesktop (eva-theme, tokens.json, Studio HTTP API).

Runs strictly inside isolated temporary directories with GNOME calls mocked so
the user's real desktop environment is never modified.
"""

from __future__ import annotations

import importlib.machinery
import importlib.util
import json
import os
import re
import subprocess
import tempfile
import threading
import unittest
import urllib.error
import urllib.request
from pathlib import Path
from unittest import mock

REPO_ROOT = Path(__file__).resolve().parent.parent
EVA_THEME_PATH = REPO_ROOT / "eva-theme"
TOKENS_PATH = REPO_ROOT / "tokens.json"
METADATA_PATH = REPO_ROOT / "extension/metadata.json"

HEX_RE = re.compile(r"^#[0-9a-fA-F]{6}$")
CYRILLIC_RE = re.compile(r"[\u0400-\u04FF]")
SEMVER_RE = re.compile(r"^(0|[1-9][0-9]*)\.(0|[1-9][0-9]*)\.(0|[1-9][0-9]*)$")


def load_eva_module(tmp_root: Path):
    env_overrides = {
        "HOME": str(tmp_root / "home"),
        "XDG_DATA_HOME": str(tmp_root / "data"),
        "XDG_CONFIG_HOME": str(tmp_root / "config"),
        "XDG_STATE_HOME": str(tmp_root / "state"),
        "XDG_BIN_HOME": str(tmp_root / "bin"),
    }
    for path_str in env_overrides.values():
        Path(path_str).mkdir(parents=True, exist_ok=True)

    with mock.patch.dict(os.environ, env_overrides, clear=False), \
            mock.patch.object(Path, "home", return_value=tmp_root / "home"):
        loader = importlib.machinery.SourceFileLoader("eva_theme_mod", str(EVA_THEME_PATH))
        spec = importlib.util.spec_from_loader(loader.name, loader)
        assert spec is not None
        mod = importlib.util.module_from_spec(spec)
        loader.exec_module(mod)
    return mod


class TestEvaDesktop(unittest.TestCase):
    def setUp(self) -> None:
        self._tmp = tempfile.TemporaryDirectory(prefix="eva-desktop-test-")
        self.tmp = Path(self._tmp.name)
        self.mod = load_eva_module(self.tmp)
        self.gsettings_store: dict[tuple[str, str], str] = {}

        def fake_set(schema: str, key: str, value: str, _schemadir=None) -> bool:
            self.gsettings_store[(schema, key)] = value
            return True

        def fake_get(schema: str, key: str, _schemadir=None) -> str | None:
            return self.gsettings_store.get((schema, key))

        def fake_run_cmd(_cmd: list[str]) -> subprocess.CompletedProcess[str]:
            return subprocess.CompletedProcess(args=_cmd, returncode=1, stdout="", stderr="")

        self._patches = [
            mock.patch.object(self.mod, "gsettings_set", side_effect=fake_set),
            mock.patch.object(self.mod, "gsettings_get", side_effect=fake_get),
            mock.patch.object(self.mod, "run_cmd", side_effect=fake_run_cmd),
            mock.patch.object(self.mod, "find_user_theme_schemadir", return_value=(False, None)),
            mock.patch.object(self.mod, "get_ptyxis_default_profile", return_value=None),
            mock.patch.object(self.mod, "update_icon_cache", return_value=True),
            mock.patch.object(self.mod, "ensure_local_bin_symlink", return_value=None),
        ]
        for p in self._patches:
            p.start()

    def tearDown(self) -> None:
        for p in reversed(self._patches):
            p.stop()
        self._tmp.cleanup()

    def test_tokens_schema_and_cleanliness(self) -> None:
        raw = TOKENS_PATH.read_text(encoding="utf-8")
        self.assertNotIn("agy-dark", raw)
        self.assertIsNone(CYRILLIC_RE.search(raw), "tokens.json must not contain Cyrillic text")

        tokens = json.loads(raw)
        self.assertEqual(len(tokens["presets"]), 7)
        self.assertEqual(set(tokens["accents"].keys()), {"blue", "violet", "cyan", "emerald"})
        self.assertEqual(set(tokens["profiles"].keys()), {"standard", "lite"})

        for name, preset in tokens["presets"].items():
            for mode in ("dark", "light"):
                for key, val in preset[mode].items():
                    self.assertRegex(val, HEX_RE, f"Invalid hex {name}.{mode}.{key}={val}")

        for name, accent in tokens["accents"].items():
            for key in ("light", "dark", "solid"):
                self.assertRegex(accent[key], HEX_RE, f"Invalid hex accent.{name}.{key}")

    def test_version_matches_metadata(self) -> None:
        meta = json.loads(METADATA_PATH.read_text(encoding="utf-8"))
        self.assertRegex(self.mod.VERSION, SEMVER_RE)
        self.assertEqual(self.mod.VERSION, meta["version-name"])

    def test_generate_all_presets_and_profiles(self) -> None:
        tokens = self.mod.load_tokens()
        for preset_key in tokens["presets"]:
            for perf in ("standard", "lite"):
                for radius in (0, 8, 12, 20):
                    with mock.patch.object(self.mod.shutil, "which", return_value=None):
                        res = self.mod.apply_theme(
                            profile_name=None,
                            preset=preset_key,
                            accent="blue",
                            radius=radius,
                            perf=perf,
                            mode="dark",
                        )
                    self.assertEqual(res["state"]["preset"], preset_key)
                    self.assertEqual(res["state"]["radius"], radius)
                    self.assertEqual(res["state"]["perf"], perf)

                    gtk4 = self.mod.GTK4_CSS_PATH.read_text(encoding="utf-8")
                    gtk3 = self.mod.GTK3_CSS_PATH.read_text(encoding="utf-8")
                    shell = self.mod.SHELL_DARK_CSS.read_text(encoding="utf-8")
                    ptyxis = self.mod.PTYXIS_PALETTE_PATH.read_text(encoding="utf-8")

                    self.assertTrue(gtk4.startswith(self.mod.MARKER))
                    self.assertTrue(gtk3.startswith(self.mod.MARKER))
                    self.assertTrue(shell.startswith(self.mod.MARKER))
                    self.assertTrue(ptyxis.startswith(self.mod.HASH_MARKER))
                    self.assertTrue((self.mod.ICONS_DIR / "index.theme").is_file())
                    self.assertEqual(
                        len(list(self.mod.ICONS_PLACES_DIR.glob("*.svg"))),
                        len(self.mod.ICON_FILE_MAP),
                    )
                    if perf == "lite":
                        self.assertIn("box-shadow: none", gtk4)
                        self.assertIn("0ms", gtk4)

    def test_external_gtk_css_backup_and_restore(self) -> None:
        custom_gtk4 = "/* user custom gtk4 */\nwindow { color: red; }\n"
        custom_gtk3 = "/* user custom gtk3 */\nwindow { color: green; }\n"
        self.mod.GTK4_CSS_PATH.parent.mkdir(parents=True, exist_ok=True)
        self.mod.GTK3_CSS_PATH.parent.mkdir(parents=True, exist_ok=True)
        self.mod.GTK4_CSS_PATH.write_text(custom_gtk4, encoding="utf-8")
        self.mod.GTK3_CSS_PATH.write_text(custom_gtk3, encoding="utf-8")

        with mock.patch.object(self.mod.shutil, "which", return_value=None):
            self.mod.apply_theme(profile_name="standard", mode="dark")
            # Re-applying must NOT overwrite the original backup
            self.mod.apply_theme(profile_name="lite", mode="light")

        bak4 = self.mod.backup_path_for(self.mod.GTK4_CSS_PATH)
        bak3 = self.mod.backup_path_for(self.mod.GTK3_CSS_PATH)
        self.assertTrue(bak4.is_file())
        self.assertTrue(bak3.is_file())
        self.assertEqual(bak4.read_text(encoding="utf-8"), custom_gtk4)
        self.assertEqual(bak3.read_text(encoding="utf-8"), custom_gtk3)
        self.assertTrue(self.mod.has_eva_marker(self.mod.GTK4_CSS_PATH))
        self.assertTrue(self.mod.has_eva_marker(self.mod.GTK3_CSS_PATH))

        reset_res = self.mod.reset_theme()
        self.assertIn(self.mod.GTK4_CSS_PATH, reset_res["restored"])
        self.assertIn(self.mod.GTK3_CSS_PATH, reset_res["restored"])
        self.assertEqual(self.mod.GTK4_CSS_PATH.read_text(encoding="utf-8"), custom_gtk4)
        self.assertEqual(self.mod.GTK3_CSS_PATH.read_text(encoding="utf-8"), custom_gtk3)
        self.assertFalse(bak4.exists())
        self.assertFalse(bak3.exists())

    def test_omawrite_skipped_when_absent_and_written_when_present(self) -> None:
        with mock.patch.object(self.mod.shutil, "which", return_value=None):
            res = self.mod.apply_theme(profile_name="standard", mode="dark")
            self.assertFalse(res["omawrite_ok"])
            self.assertFalse(self.mod.OMAWRITE_COLORS_PATH.exists())
            targets = {t["id"]: t for t in self.mod.collect_sync_targets()}
            self.assertEqual(targets["omawrite"]["status"], "skipped")
            self.assertEqual(targets["omawrite"]["detail_key"], "omawrite_skipped")

        # Now simulate installed omawrite theme directory
        self.mod.OMAWRITE_COLORS_PATH.parent.mkdir(parents=True, exist_ok=True)
        res2 = self.mod.apply_theme(profile_name="standard", mode="dark")
        self.assertTrue(res2["omawrite_ok"])
        self.assertTrue(self.mod.OMAWRITE_COLORS_PATH.is_file())
        targets2 = {t["id"]: t for t in self.mod.collect_sync_targets()}
        self.assertEqual(targets2["omawrite"]["status"], "active")
        self.assertEqual(targets2["omawrite"]["detail_key"], "omawrite_active")

    def test_collect_sync_targets_structured_and_english(self) -> None:
        required = {"id", "name", "path", "status", "detail", "detail_key", "detail_params"}
        with mock.patch.object(self.mod.shutil, "which", return_value=None):
            targets = self.mod.collect_sync_targets()
        self.assertEqual(len(targets), 8)
        for item in targets:
            self.assertTrue(required.issubset(item.keys()))
            self.assertIn(item["status"], ("active", "inactive", "skipped", "external"))
            self.assertIsNone(
                CYRILLIC_RE.search(item["detail"]),
                f"Target detail must be English: {item['detail']}",
            )
            self.assertIsInstance(item["detail_params"], dict)

    def test_studio_http_api_and_csrf(self) -> None:
        server, token, _last = self.mod.create_studio_server(port=0, session_token="test-token-123")
        port = server.server_address[1]
        thread = threading.Thread(target=server.serve_forever, daemon=True)
        thread.start()
        try:
            with urllib.request.urlopen(f"http://127.0.0.1:{port}/") as resp:
                self.assertEqual(resp.status, 200)
                html = resp.read().decode("utf-8")
                self.assertIn('name="eva-studio-token" content="test-token-123"', html)

            with urllib.request.urlopen(f"http://127.0.0.1:{port}/api/state") as resp:
                self.assertEqual(resp.status, 200)
                state = json.loads(resp.read().decode("utf-8"))
                self.assertTrue(state["ok"])
                self.assertEqual(state["version"], self.mod.VERSION)
                self.assertIn(state["language"], self.mod.VALID_LANGUAGES)
                self.assertEqual(len(state["targets"]), 8)

            # POST /api/language without token -> 403
            req_no_tok = urllib.request.Request(
                f"http://127.0.0.1:{port}/api/language",
                data=json.dumps({"language": "uk"}).encode("utf-8"),
                headers={"Content-Type": "application/json"},
                method="POST",
            )
            with self.assertRaises(urllib.error.HTTPError) as ctx:
                urllib.request.urlopen(req_no_tok)
            self.assertEqual(ctx.exception.code, 403)
            ctx.exception.close()

            # POST /api/language with token -> 200
            req_ok = urllib.request.Request(
                f"http://127.0.0.1:{port}/api/language",
                data=json.dumps({"language": "uk"}).encode("utf-8"),
                headers={
                    "Content-Type": "application/json",
                    "X-Eva-Studio-Token": token,
                },
                method="POST",
            )
            with urllib.request.urlopen(req_ok) as resp:
                self.assertEqual(resp.status, 200)
                payload = json.loads(resp.read().decode("utf-8"))
                self.assertTrue(payload["ok"])
                self.assertEqual(payload["language"], "uk")

            # POST /api/language invalid -> 400
            req_bad = urllib.request.Request(
                f"http://127.0.0.1:{port}/api/language",
                data=json.dumps({"language": "fr"}).encode("utf-8"),
                headers={
                    "Content-Type": "application/json",
                    "X-Eva-Studio-Token": token,
                },
                method="POST",
            )
            with self.assertRaises(urllib.error.HTTPError) as ctx_bad:
                urllib.request.urlopen(req_bad)
            self.assertEqual(ctx_bad.exception.code, 400)
            ctx_bad.exception.close()
        finally:
            server.shutdown()
            server.server_close()
            thread.join(timeout=2)


if __name__ == "__main__":
    unittest.main()
