#!/usr/bin/env bash
# EvaDesktop uninstaller.
# Usage: bash uninstall.sh [--purge]
eva_uninstall() (
    set -euo pipefail
    fail() { printf 'Uninstall failed: %s\n' "$*" >&2; exit 1; }

    app_id="io.github.OleksiyM.EvaDesktop.Studio"
    uuid="eva-desktop@oleksiym.github.io"
    app_dir="${EVA_DESKTOP_APP_DIR:-$HOME/Applications/EvaDesktop}"
    data_dir="${XDG_DATA_HOME:-$HOME/.local/share}"
    bin_dir="${XDG_BIN_HOME:-$HOME/.local/bin}"
    purge=no

    while (($#)); do
        case "$1" in
            --purge) purge=yes; shift ;;
            -h|--help)
                printf '%s\n' \
                    'Uninstall EvaDesktop: bash uninstall.sh [--purge]' \
                    '' \
                    'Options:' \
                    '  --purge     Also remove generated theme/icon caches and state under ~/.local/share' \
                    '  -h, --help  Show this help message' \
                    '' \
                    'Environment overrides:' \
                    '  EVA_DESKTOP_APP_DIR  Runtime directory (default: ~/Applications/EvaDesktop)' \
                    '  XDG_DATA_HOME        Data directory (default: ~/.local/share)' \
                    '  XDG_BIN_HOME         CLI symlink directory (default: ~/.local/bin)'
                exit 0 ;;
            *) fail "Unknown option: $1" ;;
        esac
    done

    printf '%s\n' '' '📦 EvaDesktop · uninstall' ''
    [[ $EUID -ne 0 ]] || fail 'Run as your desktop user, not with sudo.'
    for directory in "$app_dir" "$data_dir" "$bin_dir"; do
        [[ $directory == /* && $directory != / ]] || fail 'Installation and XDG paths must be absolute, non-root paths.'
    done

    # Step A — Reset active theme via eva-theme reset.
    eva_bin=""
    if [[ -x "$app_dir/eva-theme" ]]; then
        eva_bin="$app_dir/eva-theme"
    elif [[ -x "$bin_dir/eva-theme" ]]; then
        eva_bin="$bin_dir/eva-theme"
    fi
    if [[ -n "$eva_bin" ]]; then
        printf '🎨 Resetting active theme to default Adwaita…\n'
        "$eva_bin" reset
    else
        printf 'ℹ️  eva-theme not found; skipping theme reset.\n'
    fi

    # Step B — Disable and remove GNOME Shell extension.
    printf '🧩 Removing GNOME Shell extension…\n'
    if command -v gnome-extensions >/dev/null 2>&1; then
        gnome-extensions disable "$uuid" 2>/dev/null || true
    fi
    rm -rf -- "$data_dir/gnome-shell/extensions/$uuid"

    # Step C — Remove desktop launcher and icon.
    printf '🖥️  Removing desktop launcher and icon…\n'
    rm -f -- "$data_dir/applications/$app_id.desktop"
    rm -f -- "$data_dir/icons/hicolor/scalable/apps/$app_id.svg"
    if command -v update-desktop-database >/dev/null 2>&1; then
        update-desktop-database "$data_dir/applications" 2>/dev/null || true
    fi
    if command -v gtk-update-icon-cache >/dev/null 2>&1; then
        gtk-update-icon-cache -q -t "$data_dir/icons/hicolor" 2>/dev/null || true
    fi

    # Step D — Remove CLI symlink and installed runtime files.
    printf '🗑️  Removing CLI link and runtime files…\n'
    if [[ -L "$bin_dir/eva-theme" ]]; then
        link_target="$(readlink "$bin_dir/eva-theme" || true)"
        resolved_target="$(readlink -m -- "$bin_dir/eva-theme" || true)"
        if [[ "$link_target" == "$app_dir/"* || "$resolved_target" == "$app_dir/"* || ! -e "$bin_dir/eva-theme" ]]; then
            rm -f -- "$bin_dir/eva-theme"
        else
            printf 'ℹ️  Kept %s (points to %s).\n' "$bin_dir/eva-theme" "$link_target"
        fi
    fi

    for file in eva-theme tokens.json preview.html README.md LICENSE CHANGELOG.md SECURITY.md uninstall.sh; do
        rm -f -- "$app_dir/$file"
    done
    rm -rf -- "$app_dir/assets" "$app_dir/data" "$app_dir/__pycache__"
    rmdir -- "$app_dir" 2>/dev/null || true

    # Step E — Optional purge of cached themes/icons/state.
    if [[ "$purge" == yes ]]; then
        printf '⚠️  Purging generated themes, icons, and state…\n'
        rm -rf -- \
            "$data_dir/eva-desktop" \
            "$data_dir/themes/Eva-Dark" \
            "$data_dir/themes/Eva-Light" \
            "$data_dir/icons/Eva-Icons"
    else
        printf '📝 Generated caches under %s were kept (use --purge to remove them).\n' "$data_dir"
    fi

    printf '%s\n' '' '✅ EvaDesktop uninstalled.' \
        '💡 Log out and back in to unload cached GNOME Shell extension code.'
)
eva_uninstall "$@"
