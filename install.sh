#!/usr/bin/env bash
# EvaDesktop per-user installer / updater (local checkout or signed release archive).
#   curl -fsSL https://raw.githubusercontent.com/OleksiyM/EvaDesktop/main/install.sh | bash
#   bash install.sh [--version v1.0.0] [--require-provenance] [--profile standard|lite|none] [--skip-extension]
# The entire script is wrapped in a function so `curl | bash` buffers it completely before execution.
eva_install() (
    set -euo pipefail
    fail() { printf 'Install failed: %s\n' "$*" >&2; exit 1; }
    trap 'printf "Installation did not complete. See the error above; fix it and rerun.\n" >&2' ERR

    repo="OleksiyM/EvaDesktop"
    app_id="io.github.OleksiyM.EvaDesktop.Studio"
    uuid="eva-desktop@oleksiym.github.io"
    app_dir="${EVA_DESKTOP_APP_DIR:-$HOME/Applications/EvaDesktop}"
    data_dir="${XDG_DATA_HOME:-$HOME/.local/share}"
    bin_dir="${XDG_BIN_HOME:-$HOME/.local/bin}"

    tag=""
    require_provenance=no
    profile=""
    skip_extension=no

    while (($#)); do
        case "$1" in
            --version)
                [[ $# -ge 2 ]] || fail '--version needs a tag such as v1.0.0'
                tag="$2"; shift 2 ;;
            --require-provenance)
                require_provenance=yes; shift ;;
            --profile)
                [[ $# -ge 2 ]] || fail '--profile needs a value: standard, lite, or none'
                case "$2" in
                    standard|lite|none) profile="$2" ;;
                    *) fail "Invalid profile '$2'. Choose: standard, lite, or none." ;;
                esac
                shift 2 ;;
            --skip-extension)
                skip_extension=yes; shift ;;
            -h|--help)
                printf '%s\n' \
                    'Install/update EvaDesktop for GNOME' \
                    'Usage:' \
                    '  curl -fsSL https://raw.githubusercontent.com/OleksiyM/EvaDesktop/main/install.sh | bash' \
                    '  bash install.sh [--version v1.0.0] [--require-provenance] [--profile standard|lite|none] [--skip-extension]' \
                    '' \
                    'Options:' \
                    '  --version <tag>               Install a specific release (e.g. v1.0.0)' \
                    '  --require-provenance          Require SLSA provenance verification via gh' \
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
        '  EvaDesktop for GNOME (Installer / Updater)' \
        '========================================================'

    [[ $EUID -ne 0 ]] || fail 'Run as your desktop user, not with sudo.'
    for directory in "$app_dir" "$data_dir" "$bin_dir"; do
        [[ $directory == /* && $directory != / ]] || fail 'Installation and XDG paths must be absolute, non-root paths.'
    done
    # shellcheck disable=SC1003
    case "$app_dir" in
        *['"$`%\']*|*'|'*|*'&'*|*$'\n'*|*$'\r'*) fail 'Installation path contains characters unsupported in desktop launchers.' ;;
    esac
    command -v python3 >/dev/null 2>&1 || fail 'Missing required command: python3'

    script_dir=""
    if [[ -n "${BASH_SOURCE[0]:-}" && -f "${BASH_SOURCE[0]}" ]]; then
        script_dir="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
    fi

    source_dir=""
    temporary=""
    trap '[[ -n "$temporary" ]] && rm -rf -- "$temporary"; true' EXIT

    if [[ -n "$script_dir" && -f "$script_dir/eva-theme" && -f "$script_dir/tokens.json" && -f "$script_dir/preview.html" && -f "$script_dir/uninstall.sh" && -z "$tag" && "$require_provenance" == "no" ]]; then
        # ── LOCAL MODE ──
        source_dir="$script_dir"
        printf '\n📁 Local checkout detected at %s\n' "$source_dir"
    else
        # ── REMOTE MODE (signed release archive) ──
        for tool in curl tar gzip sha256sum awk sed install mktemp; do
            command -v "$tool" >/dev/null 2>&1 || fail "Missing required command: $tool"
        done

        download=(curl --fail --silent --show-error --location --proto '=https' --proto-redir '=https' --connect-timeout 15 --max-time 300)
        if [[ -z "$tag" ]]; then
            printf '\n🔍 Checking for latest release…\n'
            latest=$("${download[@]}" --head --output /dev/null --write-out '%{url_effective}' "https://github.com/$repo/releases/latest" 2>/dev/null || true)
            [[ "$latest" == "https://github.com/$repo/releases/tag/"* ]] || fail 'No stable release found.'
            tag="${latest##*/}"
        fi
        [[ "$tag" =~ ^v(0|[1-9][0-9]*)\.(0|[1-9][0-9]*)\.(0|[1-9][0-9]*)$ ]] || fail "Expected a stable tag such as v1.0.0 (got: $tag)."

        package="eva-desktop-${tag#v}"
        archive="${package}.tar.gz"
        base_url="https://github.com/$repo/releases/download/$tag"
        temporary=$(mktemp -d /tmp/eva-desktop-install.XXXXXXXX)

        printf '\n📦 Downloading EvaDesktop %s…\n' "$tag"
        "${download[@]}" --output "$temporary/$archive" "$base_url/$archive"
        "${download[@]}" --output "$temporary/SHA256SUMS" "$base_url/SHA256SUMS"

        printf '🔒 Verifying SHA-256 checksum…\n'
        hash=$(awk -v name="$archive" '$2 == name || $2 == "*" name { print $1 }' "$temporary/SHA256SUMS")
        [[ "$hash" =~ ^[0-9a-fA-F]{64}$ ]] || fail 'Missing or duplicate archive checksum in SHA256SUMS.'
        (cd "$temporary" && printf '%s  %s\n' "$hash" "$archive" | sha256sum --check --status -) || fail 'SHA-256 mismatch. Nothing installed.'
        printf '✅ SHA-256 verified.\n'

        verify=no
        if command -v gh >/dev/null 2>&1 && help=$(gh attestation verify --help 2>/dev/null); then
            verify=yes
            for option in --bundle --repo --signer-workflow --source-ref --cert-oidc-issuer --deny-self-hosted-runners --predicate-type; do
                [[ "$help" == *"$option"* ]] || verify=no
            done
        fi
        if [[ "$verify" == "yes" ]]; then
            printf '🛡️  Verifying SLSA release provenance…\n'
            "${download[@]}" --output "$temporary/$archive.sigstore.json" "$base_url/$archive.sigstore.json"
            gh attestation verify "$temporary/$archive" \
                --bundle "$temporary/$archive.sigstore.json" \
                --repo "$repo" \
                --signer-workflow "$repo/.github/workflows/release.yml" \
                --source-ref "refs/tags/$tag" \
                --cert-oidc-issuer "https://token.actions.githubusercontent.com" \
                --deny-self-hosted-runners \
                --predicate-type "https://slsa.dev/provenance/v1"
            printf '✅ SLSA provenance verified.\n'
        elif [[ "$require_provenance" == "yes" ]]; then
            fail '--require-provenance needs gh with the required attestation flags. Install or update gh from a trusted source.'
        else
            printf 'ℹ️  Provenance skipped: gh is missing or outdated. SHA-256 integrity passed.\n'
        fi

        source_dir="$temporary/src"
        mkdir -p "$source_dir"
        tar -xzf "$temporary/$archive" -C "$source_dir" --strip-components=1

        for required_file in eva-theme tokens.json preview.html uninstall.sh extension/metadata.json; do
            [[ -f "$source_dir/$required_file" ]] || fail "Archive is missing required file: $required_file. Nothing installed."
        done
    fi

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
        printf '     sudo dnf install %s\n' "${missing_pkgs[*]}"
    fi

    # Deploy runtime files to $app_dir (skip self-copy if already installing in place).
    src_real="$(cd "$source_dir" && pwd -P)"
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
        install -m 755 "$source_dir/eva-theme" "$app_dir/eva-theme"
        install -m 755 "$source_dir/uninstall.sh" "$app_dir/uninstall.sh"
        install -m 644 "$source_dir/tokens.json" "$app_dir/tokens.json"
        install -m 644 "$source_dir/preview.html" "$app_dir/preview.html"
        for doc in README.md LICENSE CHANGELOG.md SECURITY.md; do
            [[ -f "$source_dir/$doc" ]] && install -m 644 "$source_dir/$doc" "$app_dir/$doc"
        done
        if [[ -d "$source_dir/assets" ]]; then
            mkdir -p "$app_dir/assets"
            cp -a "$source_dir/assets/." "$app_dir/assets/"
        fi
        if [[ -d "$source_dir/data" ]]; then
            mkdir -p "$app_dir/data"
            cp -a "$source_dir/data/." "$app_dir/data/"
        fi
    fi

    # Symlink eva-theme CLI.
    mkdir -p "$bin_dir"
    ln -sfn "$app_dir/eva-theme" "$bin_dir/eva-theme"
    printf '🔗 Linked CLI: %s/eva-theme -> %s/eva-theme\n' "$bin_dir" "$app_dir"
    if [[ ":$PATH:" != *":$bin_dir:"* ]]; then
        printf 'ℹ️  %s is not in your PATH. Add it to your shell profile to run eva-theme directly.\n' "$bin_dir"
    fi

    # Desktop launcher & icon for EvaDesktop Studio.
    if [[ -f "$app_dir/data/$app_id.desktop.in" ]]; then
        printf '🎨 Setting up desktop launcher for EvaDesktop Studio…\n'
        mkdir -p "$data_dir/applications" "$data_dir/icons/hicolor/scalable/apps"
        if [[ -f "$app_dir/assets/eva-desktop.svg" ]]; then
            install -m 0644 "$app_dir/assets/eva-desktop.svg" "$data_dir/icons/hicolor/scalable/apps/$app_id.svg"
        fi
        sed -e "s|^Exec=eva-theme studio|Exec=$app_dir/eva-theme studio|" \
            -e "s|^Icon=.*|Icon=$app_id|" \
            "$app_dir/data/$app_id.desktop.in" > "$data_dir/applications/$app_id.desktop"
        chmod 0644 "$data_dir/applications/$app_id.desktop"
        if command -v update-desktop-database >/dev/null 2>&1; then
            update-desktop-database "$data_dir/applications" 2>/dev/null || true
        fi
        if command -v gtk-update-icon-cache >/dev/null 2>&1; then
            gtk-update-icon-cache -q -t "$data_dir/icons/hicolor" 2>/dev/null || true
        fi
    fi

    # GNOME Shell extension install.
    if [[ "$skip_extension" != yes ]]; then
        if [[ -f "$source_dir/extension/metadata.json" ]]; then
            ext_parent="$data_dir/gnome-shell/extensions"
            ext_dest="$ext_parent/$uuid"
            mkdir -p "$ext_parent"
            staging="$(mktemp -d "$ext_parent/.eva-desktop-staging.XXXXXXXX")"
            cp -a "$source_dir/extension/." "$staging/"
            if [[ -d "$staging/schemas" ]] && compgen -G "$staging/schemas/*.gschema.xml" >/dev/null; then
                if command -v glib-compile-schemas >/dev/null 2>&1; then
                    glib-compile-schemas --strict "$staging/schemas"
                elif [[ ! -f "$staging/schemas/gschemas.compiled" ]]; then
                    printf 'ℹ️  glib-compile-schemas not found; skipping schema compilation.\n'
                fi
            fi
            rm -rf -- "$ext_dest"
            mv "$staging" "$ext_dest"
            printf '🧩 Installed GNOME Shell extension: %s\n' "$ext_dest"

            if command -v gnome-extensions >/dev/null 2>&1; then
                if gnome-extensions enable "$uuid" 2>/dev/null; then
                    printf '   Enabled %s\n' "$uuid"
                else
                    printf '   Log out and back in once, then run:\n'
                    printf '     gnome-extensions enable %s\n' "$uuid"
                fi
            fi
        else
            printf '🧩 Bundled Shell extension not present in source tree — skipping.\n'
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
        printf '   1) standard — Soft Eva, violet, 12px window radius\n'
        printf '   2) lite     — Crisp Graphite, blue, 0px radius (low-spec / fast)\n'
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
        '✅ EvaDesktop for GNOME is installed!' \
        '   Studio:    Search for "EvaDesktop Studio" in your App Grid or run: eva-theme studio' \
        '   Status:    eva-theme status' \
        '   Switch:    eva-theme apply standard | eva-theme apply lite' \
        "   Uninstall: bash \"$app_dir/uninstall.sh\""
)
eva_install "$@"
