<p align="center">
  <img src="assets/eva-desktop.svg" width="84" height="84" alt="EvaDesktop emblem">
</p>

<h1 align="center">EvaDesktop for GNOME</h1>

<p align="center">
  A unified visual system, interactive theme studio, and lightweight modular shell suite for GNOME — built for clarity, consistency, and fast performance on any hardware.
</p>

<p align="center">
  <a href="https://oleksiym.github.io/EvaDesktop/">Website</a> ·
  <a href="https://oleksiym.github.io/EvaDesktop/studio.html">Try Studio Online</a> ·
  <a href="https://oleksiym.github.io/EvaDesktop/#gallery">Gallery</a> ·
  <a href="https://github.com/OleksiyM/EvaDesktop/releases/latest">Latest Release</a>
</p>

<p align="center">
  <img src="https://img.shields.io/badge/GNOME-46%20–%2051-4285f4?style=flat-square" alt="GNOME 46–51">
  <img src="https://img.shields.io/badge/dependencies-Python%203%20stdlib-af5cf7?style=flat-square" alt="Zero Dependencies">
  <img src="https://img.shields.io/badge/provenance-SLSA%20v1-24c1e0?style=flat-square" alt="SLSA v1 Provenance">
  <img src="https://img.shields.io/badge/license-MIT-34a853?style=flat-square" alt="MIT License">
</p>

---

## Highlights

- **7 curated palettes** — 3 Eva Originals (`soft-eva`, `crisp-graphite`, `obsidian-sharp`) + 4 OS references (`adwaita-modern`, `adwaita-classic`, `macos-dark`, `windows-11`), each with tuned Dark and Light surfaces.
- **Concentric corner scale** — outer window radius (`0`, `5`, `8`, `10`, `12`, `15`, `20` px) automatically drives cards, controls, popovers, and SVG folder icons.
- **2 performance profiles** — `standard` (soft shadows, smooth 120ms transitions) and `lite` (zero shadows, 0ms transitions, crisp 1px borders — ideal for older or low-power laptops).
- **Safe system sync** — automatically backs up any pre-existing custom `gtk.css` to `.pre-eva.bak` before applying and restores it on `eva-theme reset` or uninstall.
- **Interactive Studio (`eva-theme studio`)** — zero-dependency local web configurator with live apply, one-click **Copy CLI**, system target status inspection, and **EN / UK / RU** UI.
- **Modular GNOME Shell extension** — toggleable `panelFlexRight`, `clockLeft`, and ultra-lightweight `EvaDock`, plus a unified **EN / UK / RU** language selector shared with Studio.
- **Zero external runtime dependencies** — pure Python 3 stdlib, Bash, and native GJS/Libadwaita.

## Install

Optional system packages for full GNOME Shell and GTK3 theming (Fedora example):

```bash
sudo dnf install gnome-shell-extension-user-theme adw-gtk3-theme
```

### One-line install (signed release)

Downloads the latest release archive, verifies **SHA-256**, and verifies **SLSA v1 build provenance** when `gh` is installed:

```bash
curl -fsSL https://raw.githubusercontent.com/OleksiyM/EvaDesktop/main/install.sh | bash
```

To require cryptographic provenance verification strictly (fails if `gh` is missing or outdated):

```bash
curl -fsSL https://raw.githubusercontent.com/OleksiyM/EvaDesktop/main/install.sh | bash -s -- --require-provenance
```

To install a specific release version:

```bash
curl -fsSL https://raw.githubusercontent.com/OleksiyM/EvaDesktop/main/install.sh | bash -s -- --version v1.0.1
```

### Install from local checkout

```bash
bash ./install.sh                              # interactive profile choice
bash ./install.sh --profile standard           # non-interactive standard profile
bash ./install.sh --profile lite               # non-interactive lite profile
bash ./install.sh --profile none               # deploy runtime only, leave current theme unchanged
bash ./install.sh --skip-extension             # skip GNOME Shell extension
```

Environment overrides: `EVA_DESKTOP_APP_DIR` (default `~/Applications/EvaDesktop`), `XDG_DATA_HOME`, `XDG_BIN_HOME`.

### Uninstall

```bash
bash ~/Applications/EvaDesktop/uninstall.sh           # revert theme, remove app/extension/launcher (keep caches)
bash ~/Applications/EvaDesktop/uninstall.sh --purge   # also delete generated theme/icon caches and state
```

## Palettes & Profiles

| Preset (`--preset`) | Group | Dark Window | Light Window | Default Radius | Default Accent |
| --- | --- | --- | --- | --- | --- |
| `soft-eva` | Eva Original | `#1b1c22` | `#faf9fc` | `12px` | `violet` |
| `crisp-graphite` | Eva Original | `#1c1c1f` | `#f8f9fb` | `8px` | `blue` |
| `obsidian-sharp` | Eva Original | `#141414` | `#ffffff` | `5px` | `cyan` |
| `adwaita-modern` | OS Reference | `#222226` | `#fafafb` | `15px` | `blue` |
| `adwaita-classic` | OS Reference | `#242424` | `#fafafa` | `12px` | `blue` |
| `macos-dark` | OS Reference | `#1e1e1e` | `#ffffff` | `20px` | `blue` |
| `windows-11` | OS Reference | `#202020` | `#f3f3f3` | `8px` | `blue` |

Built-in profiles:
- **`standard`** *(default)* — `soft-eva`, `violet`, `12px`, `perf standard`
- **`lite`** — `crisp-graphite`, `blue`, `0px`, `perf lite`

Available accents: `blue`, `violet`, `cyan`, `emerald`.
Window radius scale (`--radius`): `0`, `5`, `8`, `10`, `12`, `15`, `20` px.

## What Gets Synchronized

EvaDesktop does not ask you to toggle individual targets — instead, it applies a cohesive look everywhere and clearly shows the live status of every layer inside Studio's **What changes** popover:

| Layer | Path / Schema | Behavior |
| --- | --- | --- |
| GTK4 / Libadwaita | `~/.config/gtk-4.0/gtk.css` | Native Light/Dark via `prefers-color-scheme`; custom files backed up to `.pre-eva.bak` |
| GTK3 | `~/.config/gtk-3.0/gtk.css` | Paired with `adw-gtk3` / `adw-gtk3-dark`; custom files backed up to `.pre-eva.bak` |
| GNOME Shell | `~/.local/share/themes/Eva-Dark` | Kept dark in both modes for crisp panel/icon legibility (`Eva-Light` also cached) |
| Ptyxis terminal | `~/.local/share/org.gnome.Ptyxis/palettes/eva.palette` | Dual `[Light]` / `[Dark]` palette; skipped if no default profile exists |
| `omawrite` *(optional)* | `~/.local/state/omarchy/current/theme/colors.toml` | Written only if installed or its state directory already exists |
| `Eva-Icons` | `~/.local/share/icons/Eva-Icons` | 14 geometric SVG folders inheriting `Adwaita,hicolor` |
| Night Theme Switcher | `org.gnome.shell.extensions.nightthemeswitcher.commands` | Auto-syncs sunrise/sunset when installed |

> Open GTK4/GTK3 windows pick up updated CSS after restarting the window. Newly installed GNOME Shell extensions are loaded after logging out and back in on Wayland.

## Interactive Studio

Launch **EvaDesktop Studio** from the GNOME App Grid or via CLI:

```bash
eva-theme studio                              # random free port + auto-open browser
eva-theme studio --port 8765 --no-open        # fixed port, no browser launch
eva-theme studio --idle-timeout 600           # auto-exit after 10 minutes idle
```

- Switches live between all 7 palettes, window radii, accents, performance profiles, and **Dark / Light** (`Shift+T`).
- Supports **EN / UK / RU** UI synced with the extension's GSettings key (`org.gnome.shell.extensions.eva-desktop language`).
- Includes a one-click **Copy CLI** button so you can save or share any custom combination cleanly.
- You can also preview it without installing anything at **[oleksiym.github.io/EvaDesktop/studio.html](https://oleksiym.github.io/EvaDesktop/studio.html)**.

## CLI Usage (`eva-theme`)

```bash
eva-theme apply standard
eva-theme apply lite

# Custom mix
eva-theme apply --preset macos-dark --accent blue --radius 12 --perf lite
eva-theme apply --preset obsidian-sharp --accent cyan --radius 5 --perf standard

# Sync mode / inspect / reset
eva-theme sync-mode light
eva-theme sync-mode dark --reload
eva-theme status
eva-theme reset
eva-theme --version
```

## Modular GNOME Shell Extension

Extension UUID: `eva-desktop@oleksiym.github.io` (GSettings schema: `org.gnome.shell.extensions.eva-desktop`).

- **Interface Language** (`Auto`, `English`, `Українська`, `Русский`) — shared single point of switching for Preferences and Studio.
- **Flex Right Panel** *(on by default)* — expands `_rightBox` beyond 50% when `_centerBox` is empty.
- **Clock on Left** *(on by default)* — pins `dateMenu` to the left panel box at index `0`.
- **EvaDock** *(off by default)* — ultra-lightweight bottom auto-hide dock with zero redraws or timers while hidden. Disable Dash to Dock first if you switch to `EvaDock`.

Open settings:

```bash
gnome-extensions prefs eva-desktop@oleksiym.github.io
```

## Screenshots & Gallery

Explore the full gallery across form factors at [oleksiym.github.io/EvaDesktop/#gallery](https://oleksiym.github.io/EvaDesktop/#gallery).

<table>
  <tr>
    <td><img src="site/assets/gallery/laptop-standard-dark.png" alt="EvaDesktop Dark — 1080p Laptop"></td>
    <td><img src="site/assets/gallery/laptop-standard-light.png" alt="EvaDesktop Light — 1080p Laptop"></td>
  </tr>
  <tr>
    <td align="center"><sub>1080p Laptop — Dark Mode (Files, Ptyxis, Quick Settings)</sub></td>
    <td align="center"><sub>1080p Laptop — Light Mode (Files, Calendar, Extensions, Dark Shell)</sub></td>
  </tr>
  <tr>
    <td><img src="site/assets/gallery/studio.png" alt="EvaDesktop Studio — Dark Mode"></td>
    <td><img src="site/assets/gallery/studio-compare.png" alt="EvaDesktop Studio — Compare All 7 Palettes"></td>
  </tr>
  <tr>
    <td align="center"><sub>EvaDesktop Studio — Interactive Configurator (Dark)</sub></td>
    <td align="center"><sub>EvaDesktop Studio — Compare All 7 Palettes</sub></td>
  </tr>
</table>

<p align="center">
  <img src="site/assets/gallery/prefs.png" width="460" alt="EvaDesktop GNOME Shell extension preferences">
  <br>
  <sub>GNOME Shell Extension Preferences — Modules &amp; EN / UK / RU Language Selector</sub>
</p>

## Verification & Security

Release archives are built deterministically in GitHub Actions and include `SHA256SUMS` plus Sigstore SLSA v1 provenance bundles (`.sigstore.json`).

To verify a downloaded archive manually:

```bash
sha256sum --check SHA256SUMS
gh attestation verify eva-desktop-1.0.1.tar.gz \
  --bundle eva-desktop-1.0.1.tar.gz.sigstore.json \
  --repo OleksiyM/EvaDesktop \
  --signer-workflow OleksiyM/EvaDesktop/.github/workflows/release.yml \
  --source-ref refs/tags/v1.0.1 \
  --cert-oidc-issuer https://token.actions.githubusercontent.com \
  --deny-self-hosted-runners \
  --predicate-type https://slsa.dev/provenance/v1
```

See [SECURITY.md](SECURITY.md) for the security and privacy model.

## License

[MIT](LICENSE)
