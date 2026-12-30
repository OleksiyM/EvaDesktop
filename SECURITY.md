# Security Policy

## Scope & Privacy Model

- **Local-only Studio server**: `eva-theme studio` binds strictly to `127.0.0.1`. Mutating endpoints (`/api/apply`, `/api/reset`, `/api/language`) require a per-session random `X-Eva-Studio-Token` header and validate the `Origin` header against the exact loopback port.
- **Zero root / sudo execution**: `install.sh` and `uninstall.sh` refuse to run as root and operate strictly inside user-writable directories (`~/Applications/EvaDesktop` and XDG paths).
- **Safe config handling**: Pre-existing custom `gtk-4.0/gtk.css` and `gtk-3.0/gtk.css` files are backed up once to `.pre-eva.bak` and restored on `eva-theme reset`. Optional app integrations (`omawrite`, `Ptyxis`, `Night Theme Switcher`) are skipped cleanly when absent.
- **Verified distribution**: Remote installs require HTTPS, verify `SHA256SUMS`, and verify GitHub Actions SLSA v1 build provenance when `gh` is available (strict mode via `--require-provenance`).
- **Zero network telemetry**: Neither `eva-theme`, Studio, nor the GNOME Shell extension contacts external servers.

## Reporting a Vulnerability

Please open a private security advisory on GitHub (`OleksiyM/EvaDesktop`) rather than disclosing unpatched vulnerabilities in public issues.
