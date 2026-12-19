#!/usr/bin/env bash
set -euo pipefail

SRC_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
UUID="eva-dock@eva-desktop"
DEST_DIR="${HOME}/.local/share/gnome-shell/extensions/${UUID}"

mkdir -p "${DEST_DIR}"
cp -f "${SRC_DIR}/metadata.json" "${SRC_DIR}/extension.js" "${SRC_DIR}/stylesheet.css" "${DEST_DIR}/"

echo "Installed EvaDock to: ${DEST_DIR}"
echo
echo "Next steps (on Dell 3180 or when switching from dash-to-dock):"
echo "  1. Log out and log back in (so GNOME Shell discovers the new extension)."
echo "  2. Run:"
echo "       gnome-extensions disable dash-to-dock@micxgx.gmail.com"
echo "       gnome-extensions enable ${UUID}"
