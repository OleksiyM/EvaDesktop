#!/usr/bin/env bash
# Verifies that extension/metadata.json version-name and eva-theme VERSION match
# (and match git tag if given as $1, e.g. v1.0.0).
set -euo pipefail
cd "$(dirname "$0")/.."

ext_version=$(python3 -c 'import json; print(json.load(open("extension/metadata.json", encoding="utf-8"))["version-name"])')
cli_version=$(python3 -c '
import re, pathlib
text = pathlib.Path("eva-theme").read_text(encoding="utf-8")
m = re.search(r"^VERSION\s*=\s*\"([^\"]+)\"", text, re.M)
if not m:
    raise SystemExit("VERSION constant not found in eva-theme")
print(m.group(1))
')

[[ "$ext_version" =~ ^(0|[1-9][0-9]*)\.(0|[1-9][0-9]*)\.(0|[1-9][0-9]*)$ ]] || {
    echo "extension/metadata.json version-name is not X.Y.Z: $ext_version" >&2
    exit 1
}

[[ "$ext_version" == "$cli_version" ]] || {
    echo "Version mismatch: metadata.json=$ext_version, eva-theme=$cli_version" >&2
    exit 1
}

if [[ -n "${1:-}" ]]; then
    tag_clean="${1#v}"
    [[ "$tag_clean" == "$ext_version" ]] || {
        echo "Tag $1 does not match version $ext_version" >&2
        exit 1
    }
fi

echo "$ext_version"
