#!/usr/bin/env bash
# Builds a deterministic release archive:
#   dist/eva-desktop-<version>.tar.gz
#   dist/SHA256SUMS
set -euo pipefail
cd "$(dirname "$0")/.."

version=$(./scripts/check-version.sh)
package="eva-desktop-${version}"
stage="dist/${package}"

rm -rf -- "$stage" "dist/${package}.tar.gz" "dist/SHA256SUMS"
install -d "$stage/assets" "$stage/data" "$stage/extension"

install -m 0755 eva-theme "$stage/eva-theme"
install -m 0755 uninstall.sh "$stage/uninstall.sh"
install -m 0644 tokens.json preview.html "$stage/"
for doc in README.md LICENSE CHANGELOG.md SECURITY.md; do
    [[ -f "$doc" ]] && install -m 0644 "$doc" "$stage/$doc"
done
install -m 0644 assets/eva-desktop.svg "$stage/assets/"
install -m 0644 data/io.github.OleksiyM.EvaDesktop.Studio.desktop.in "$stage/data/"

cp -a extension/. "$stage/extension/"
rm -f "$stage/extension/schemas/gschemas.compiled"
if command -v glib-compile-schemas >/dev/null 2>&1; then
    glib-compile-schemas --strict "$stage/extension/schemas"
elif [[ "${CI:-}" == "true" ]]; then
    echo "glib-compile-schemas is required in CI" >&2
    exit 1
fi

epoch=${SOURCE_DATE_EPOCH:-$(git log -1 --format=%ct 2>/dev/null || date +%s)}
tar --sort=name --owner=0 --group=0 --numeric-owner --mtime="@${epoch}" \
    -cf - -C dist "$package" | gzip -n -9 > "dist/${package}.tar.gz"
rm -rf -- "$stage"

(cd dist && sha256sum "${package}.tar.gz" > SHA256SUMS)
echo "dist/${package}.tar.gz"
