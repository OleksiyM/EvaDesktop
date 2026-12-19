#!/usr/bin/env bash
# EvaDesktop per-user installer / updater for Fedora 44 + GNOME 50.
# Usage: bash install.sh [--profile standard|lite|none] [--skip-extension]
eva_install() (
    set -euo pipefail
    fail() { printf 'Install failed: %s\n' "$*" >&2; exit 1; }
    trap 'printf "Installation did not complete. See the error above; fix it and rerun.\n" >&2' ERR

    uuid="eva-desktop@oleksiym.github.io"
    script_dir="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
    app_dir="${EVA_DESKTOP_APP_DIR:-$HOME/Applications/EvaDesktop}"
    data_dir="${XDG_DATA_HOME:-$HOME/.local/share}"
    bin_dir="${XDG_BIN_HOME:-$HOME/.local/bin}"

    profile=""
    skip_extension=no

    while (($#)); do
        case "$1" in
            --profile)
                [[ $# -ge 2 ]] || fail '--profile needs a value: standard, lite, or none'
                case "$2" in
                    standard|lite|none) profile="$2" ;;
                    *) fail "Invalid profile '$2'. Choose: standard, lite, or none." ;;
                esac
                shift 2 ;;
            --skip-extension)
                skip_extension=yes
                shift ;;
            -h|--help)
                printf '%s\n' \
                    'Install/update EvaDesktop: bash install.sh [options]' \
                    '' \
                    'Options:' \
                    '  --profile standard|lite|none  Apply starting profile (default: prompt or keep existing)' \
                    '  --skip-extension              Do not install/enable the GNOME Shell extension' \
                    '  -h, --help                    Show this help message' \
                    '' \
                    'Environment overrides:' \
                    '  EVA_DESKTOP_APP_DIR           Runtime directory (default: ~/Applications/EvaDesktop)' \
                    '  XDG_DATA_HOME                 Data directory (default: ~/.local/share)' \
                    '  XDG_BIN_HOME                  CLI symlink directory (default: ~/.local/bin)'
                exit 0 ;;
            *) fail "Unknown option: $1" ;;
        esac
    done

    printf '%s\n' \
        '========================================================' \
        '  EvaDesktop (Installer / Updater)' \
        '========================================================'

    [[ $EUID -ne 0 ]] || fail 'Run as your desktop user, not with sudo.'
    for directory in "$app_dir" "$data_dir" "$bin_dir"; do
        [[ $directory == /* && $directory != / ]] || fail 'Installation and XDG paths must be absolute, non-root paths.'
    done

    for file in eva-theme tokens.json preview.html uninstall.sh; do
        [[ -f "$script_dir/$file" ]] || fail "Missing required source file: $script_dir/$file"
    done
    command -v python3 >/dev/null 2>&1 || fail 'Missing required command: python3'

    # Informational dependency checks (no sudo calls).
    missing_pkgs=()
    user_theme_uuid="user-theme@gnome-shell-extensions.gcampax.github.com"
    if [[ ! -d "/usr/share/gnome-shell/extensions/$user_theme_uuid" && ! -d "$data_dir/gnome-shell/extensions/$user_theme_uuid" ]]; then
        missing_pkgs+=("gnome-shell-extension-user-theme")
    fi
    if [[ ! -d "/usr/share/themes/adw-gtk3" && ! -d "$data_dir/themes/adw-gtk3" ]]; then
        missing_pkgs+=("adw-gtk3-theme")
    fi
    if ((${#missing_pkgs[@]})); then
        printf '\nℹ️  Optional system packages not found: %s\n' "${missing_pkgs[*]}"
        printf '   Install them for full GNOME Shell and GTK3 theming:\n'
        printf '     sudo dnf install gnome-shell-extension-user-theme adw-gtk3-theme\n'
    fi

    # Deploy runtime files to $app_dir (skip self-copy if already installing in place).
    src_real="$(cd "$script_dir" && pwd -P)"
    dst_real=""
    if [[ -d "$app_dir" ]]; then
        dst_real="$(cd "$app_dir" && pwd -P)"
    fi

    printf '\n📦 Deploying runtime to %s…\n' "$app_dir"
    if [[ -n "$dst_real" && "$src_real" == "$dst_real" ]]; then
        chmod 755 "$app_dir/eva-theme" "$app_dir/uninstall.sh"
        printf '   (source and runtime directories are identical — skipped copy)\n'
    else
        mkdir -p "$app_dir"
        install -m 755 "$script_dir/eva-theme" "$app_dir/eva-theme"
        install -m 755 "$script_dir/uninstall.sh" "$app_dir/uninstall.sh"
        install -m 644 "$script_dir/tokens.json" "$app_dir/tokens.json"
        install -m 644 "$script_dir/preview.html" "$app_dir/preview.html"
        [[ -f "$script_dir/README.md" ]] && install -m 644 "$script_dir/README.md" "$app_dir/README.md"
        [[ -f "$script_dir/LICENSE" ]] && install -m 644 "$script_dir/LICENSE" "$app_dir/LICENSE"
    fi

    # Symlink eva-theme CLI.
    mkdir -p "$bin_dir"
    ln -sfn "$app_dir/eva-theme" "$bin_dir/eva-theme"
    printf '🔗 Linked CLI: %s/eva-theme -> %s/eva-theme\n' "$bin_dir" "$app_dir"
    if [[ ":$PATH:" != *":$bin_dir:"* ]]; then
        printf 'ℹ️  %s is not in your PATH. Add it to your shell profile to run eva-theme directly.\n' "$bin_dir"
    fi

    # GNOME Shell extension install (ready for extension/ in Step 2).
    if [[ "$skip_extension" != yes ]]; then
        if [[ -f "$script_dir/extension/metadata.json" ]]; then
            ext_parent="$data_dir/gnome-shell/extensions"
            ext_dest="$ext_parent/$uuid"
            mkdir -p "$ext_parent"
            staging="$(mktemp -d "$ext_parent/.eva-desktop-staging.XXXXXXXX")"
            trap 'rm -rf -- "$staging"' EXIT
            cp -a "$script_dir/extension/." "$staging/"
            if [[ -d "$staging/schemas" ]] && compgen -G "$staging/schemas/*.gschema.xml" >/dev/null; then
                if command -v glib-compile-schemas >/dev/null 2>&1; then
                    glib-compile-schemas "$staging/schemas"
                else
                    printf 'ℹ️  glib-compile-schemas not found; skipping schema compilation.\n'
                fi
            fi
            rm -rf -- "$ext_dest"
            mv "$staging" "$ext_dest"
            trap - EXIT
            printf '🧩 Installed GNOME Shell extension: %s\n' "$ext_dest"

            if command -v gnome-extensions >/dev/null 2>&1; then
                if gnome-extensions enable "$uuid" 2>/dev/null; then
                    printf '   Enabled %s\n' "$uuid"
                else
                    printf '   Could not enable %s right now. Log out and back in, then run:\n' "$uuid"
                    printf '     gnome-extensions enable %s\n' "$uuid"
                fi
                if gnome-extensions list --enabled 2>/dev/null | grep -qx 'panel-flex-right@oleksiym.github.io'; then
                    printf 'ℹ️  Standalone panel-flex-right@oleksiym.github.io is currently enabled.\n'
                    printf '   After re-login, disable it so %s takes over cleanly:\n' "$uuid"
                    printf '     gnome-extensions disable panel-flex-right@oleksiym.github.io\n'
                fi
            fi
        else
            printf '🧩 Bundled Shell extension not present in source tree yet — skipping.\n'
        fi
    else
        printf '🧩 Skipped Shell extension (--skip-extension).\n'
    fi

    # Starting profile selection / application.
    state_file="$data_dir/eva-desktop/state.json"
    selected_profile=""
    if [[ "$profile" == "none" ]]; then
        printf '\n🎨 Skipped theme apply (--profile none).\n'
    elif [[ -n "$profile" ]]; then
        selected_profile="$profile"
    elif [[ -t 0 ]]; then
        printf '\n🎨 Choose starting theme profile:\n'
        printf '   1) standard — Soft Eva, violet, 10px radius\n'
        printf '   2) lite     — Crisp Graphite, blue, 0px radius (Dell 3180)\n'
        printf '   3) skip     — keep current theme state\n'
        default_choice=1
        [[ -f "$state_file" ]] && default_choice=3
        read -r -p "Selection [$default_choice]: " choice
        choice="${choice:-$default_choice}"
        case "$choice" in
            1|standard) selected_profile="standard" ;;
            2|lite) selected_profile="lite" ;;
            3|skip|none) printf '   Keeping current theme state.\n' ;;
            *) fail "Invalid selection '$choice'." ;;
        esac
    else
        if [[ -f "$state_file" ]]; then
            printf '\n🎨 Existing state found (%s) — keeping current theme.\n' "$state_file"
        else
            selected_profile="standard"
        fi
    fi

    if [[ -n "$selected_profile" ]]; then
        printf '\n🎨 Applying profile: %s…\n' "$selected_profile"
        "$app_dir/eva-theme" apply "$selected_profile"
    fi

    printf '\n'
    printf '%s\n' \
        '✅ EvaDesktop installed.' \
        '   Status:    eva-theme status' \
        '   Switch:    eva-theme apply standard | eva-theme apply lite' \
        "   Uninstall: bash \"$app_dir/uninstall.sh\""
)
eva_install "$@"
