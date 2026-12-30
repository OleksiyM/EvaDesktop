# Changelog

All notable changes to EvaDesktop for GNOME are documented in this file.

## [1.0.1] - 2026-12-30

### Fixed & Polished
- **Studio (`preview.html`)**:
  - Dynamically display the active mode's window background hex in the `base:` badge (instead of a hardcoded dark hex in Light mode) and keep `macos-dark` tagline mode-neutral.
  - Restored the `macOS 27` geometry reference label for the `20px` corner scale across EN / UK / RU.
  - Made the Files mockup grid adaptive (`auto-fill, minmax(84px, 1fr)`) with clean ellipsis truncation and a slightly slimmer sidebar so filenames and breadcrumbs never clip or break mid-word.
  - Widened the `What changes` popover and switched target path wrapping to `overflow-wrap: anywhere` to avoid mid-word splits.
  - Applied theme-aware `color-scheme` and a thin custom scrollbar in the terminal preview so Dark mode has dark scrollbars.
  - Improved Light-mode contrast for amber status badges (`modified`, `experimental in GTK4`) and target status dots using adaptive `--t-amber` / `--t-green` tokens.

### Added
- Initial showcase screenshots in `README.md` and the GitHub Pages gallery (`laptop-standard-dark.png`, `laptop-standard-light.png`, `studio.png`, `studio-light.png`, `studio-compare.png`, `prefs.png`).

## [1.0.0] - 2026-12-30

### Added
- **7 palettes & concentric radii**: `soft-eva`, `crisp-graphite`, `obsidian-sharp`, `adwaita-modern`, `adwaita-classic`, `macos-dark`, and `windows-11` across window radii `0`, `5`, `8`, `10`, `12`, `15`, and `20` px.
- **Interactive Studio (`eva-theme studio`)** with live system apply/reset, target status inspection, one-click **Copy CLI**, and **EN / UK / RU** UI.
- **Unified EN / UK / RU localization** in both the GNOME Shell extension preferences and Studio, backed by `org.gnome.shell.extensions.eva-desktop` (`language`: `auto | en | uk | ru`).
- **Desktop launcher & SVG emblem** (`EvaDesktop Studio`) installed into the GNOME App Grid.
- **Safety backups**: pre-existing custom `gtk-4.0/gtk.css` and `gtk-3.0/gtk.css` files are automatically backed up to `.pre-eva.bak` on apply and restored on `eva-theme reset`.
- **Optional `omawrite` detection**: skips creating `colors.toml` when `omawrite` is not present.
- **Hybrid signed installer (`install.sh`)**: local checkout mode and remote `curl | bash` mode with SHA-256 and optional/required SLSA v1 provenance verification via `gh`.
- **Unit test suite** (`tests/test_eva_theme.py`), **GitHub Actions** (`build.yml`, `release.yml`, `pages.yml`), and **GitHub Pages** site with online Studio demo and gallery slots.
