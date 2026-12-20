# EvaDesktop

Единая визуальная система и лёгкая модульная оболочка поверх **Fedora 44 + GNOME 50**, спроектированная с упором на ясность, скорость и комфортную работу на более скромном железе (включая **Dell 3180**).

## Профили

- **`standard`** *(дефолт)*: `soft-eva` + акцент `violet` + скругления `10px` + `perf standard`
- **`lite`** *(Dell 3180)*: `crisp-graphite` (`#1c1c1f`) + акцент `blue` + скругления `0px` + `perf lite` (ноль теней и переходов, чёткие 1px-границы)

## Что синхронизируется

- **GTK4 / Libadwaita** (`~/.config/gtk-4.0/gtk.css`) — нативный День/Ночь через `@media (prefers-color-scheme: dark)`
- **GTK3** (`~/.config/gtk-3.0/gtk.css`, поверх `adw-gtk3` / `adw-gtk3-dark`)
- **GNOME Shell** (`~/.local/share/themes/Eva-Dark` в обоих режимах, как в стоковой Fedora — чтобы не терялась читаемость иконок и расширений в верхней панели; `Eva-Light` также генерируется на диск для будущей опции), включая сплит-кнопки Quick Settings
- **`omawrite`** (`~/.local/state/omarchy/current/theme/colors.toml`) — нативный hot-reload через `QFileSystemWatcher`
- **`ptyxis`** (`~/.local/share/org.gnome.Ptyxis/palettes/eva.palette`) — двойная палитра `[Light]` / `[Dark]` на базе `agy-dark-*`
- **`Eva-Icons`** (`~/.local/share/icons/Eva-Icons`, наследует `Adwaita,hicolor`) — 14 геометрических SVG-папок и мест, подстраивающихся под акцент, скругления и профиль
- **`nightthemeswitcher`** — автоматическое переключение `sync-mode light|dark` на рассвете/закате

## Установка и удаление

Системные пакеты (если ещё не установлены):

```bash
sudo dnf install gnome-shell-extension-user-theme adw-gtk3-theme
```

Установка из репозитория в `~/Applications/EvaDesktop` (с симлинком `~/.local/bin/eva-theme`):

```bash
# Интерактивный выбор стартового профиля
bash ./install.sh

# Неинтерактивный запуск
bash ./install.sh --profile standard
bash ./install.sh --profile lite
bash ./install.sh --profile none            # только обновить runtime-файлы, не трогая текущую тему
bash ./install.sh --skip-extension          # не устанавливать расширение GNOME Shell
```

Переменные окружения для переопределения путей: `EVA_DESKTOP_APP_DIR`, `XDG_DATA_HOME`, `XDG_BIN_HOME`.

Удаление и чистый откат к заводской Adwaita:

```bash
# Откатить тему, убрать расширение и runtime-файлы (кэши тем/иконок сохранятся)
bash ~/Applications/EvaDesktop/uninstall.sh

# Полное удаление вместе с кэшами и state.json
bash ~/Applications/EvaDesktop/uninstall.sh --purge
```

## Использование CLI (`eva-theme`)

```bash
# Применить профиль
eva-theme apply standard
eva-theme apply lite

# Свободный микс параметров
eva-theme apply --preset obsidian-sharp --accent cyan --radius 3 --perf standard
eva-theme apply --preset crisp-graphite --accent emerald --radius 6

# Синхронизировать только режим День / Ночь
eva-theme sync-mode light
eva-theme sync-mode dark --reload

# Проверить текущее состояние и файлы
eva-theme status

# Интерактивная студия с живым применением в системе
eva-theme studio

# Откат к заводской Adwaita
eva-theme reset
```

> Примечание: уже открытые окна GTK4/GTK3 подхватывают новый CSS после перезапуска окна. Вновь установленное расширение GNOME Shell на Wayland подхватывается после выхода и повторного входа в сеанс.

## Модульное расширение GNOME Shell (`eva-desktop@oleksiym.github.io`)

Единое расширение с нулевым оверхедом для выключенных модулей (схема GSettings: `org.gnome.shell.extensions.eva-desktop`):

- **`panelFlexRight`** *(вкл. по умолчанию)* — расширяет `_rightBox` верхней панели сверх 50%, когда `_centerBox` пустой
- **`clockLeft`** *(вкл. по умолчанию)* — закрепляет часы (`dateMenu`) слева на позиции `0`
- **`evaDock`** *(выкл. по умолчанию)* — ультралёгкий нижний auto-hide док (рывок к нижнему краю, избранные + запущенные + «Все приложения», клик / средний клик / `AppMenu`, ноль перерисовок и таймеров в скрытом состоянии, `0ms` в профиле `lite`)

Открыть настройки:

```bash
gnome-extensions prefs eva-desktop@oleksiym.github.io
```

Переключение на `EvaDock` (например, на **Dell 3180**):

```bash
gnome-extensions disable dash-to-dock@micxgx.gmail.com
# Затем включите «Enable EvaDock» в настройках расширения
```

Если раньше стоял отдельный `panel-flex-right@oleksiym.github.io`, отключите его после повторного входа в сеанс:

```bash
gnome-extensions disable panel-flex-right@oleksiym.github.io
```

## Интерактивная студия (`eva-theme studio`)

Локальный сервер без внешних зависимостей (Python 3 stdlib, слушает только `127.0.0.1` с CSRF-токеном на сессию) поверх `preview.html`:

```bash
eva-theme studio                              # случайный свободный порт + автооткрытие в браузере
eva-theme studio --port 8765 --no-open        # фиксированный порт без автооткрытия
eva-theme studio --idle-timeout 600           # автозавершение после 10 мин простоя
```

Когда студия открыта через `eva-theme studio`, в шапке появляются кнопки **«Применить в системе»**, **«Откатить»** (с двойным подтверждением) и бейдж текущего состояния системы. При открытии напрямую (`xdg-open ~/Applications/EvaDesktop/preview.html`) превью остаётся полностью автономным.

Горячая клавиша внутри превью: `Shift+T` переключает режимы **Ночь / День**.

## Структура репозитория

- `eva-theme` — генератор и переключатель тем без внешних зависимостей (Python 3 stdlib)
- `tokens.json` — единый источник правды (палитры Light/Dark, акценты, семантика, профили)
- `preview.html` — автономная HTML-студия для визуального сравнения концепций
- `install.sh` / `uninstall.sh` — идемпотентные скрипты установки в `~/Applications/EvaDesktop` и чистого отката
- `extension/` — единое модульное расширение GNOME Shell `eva-desktop@oleksiym.github.io` (`extension.js`, `prefs.js`, `modules/`, `schemas/`, `stylesheet.css`)

## Палитра-источник

За основу палитр взяты темы Ghostty, вдохновлённые темой терминала `agy`:
- `~/.config/ghostty/themes/agy-dark-adwaita` (`#1c1c1f`)
- `~/.config/ghostty/themes/agy-dark-cursor` (`#141414`)

## Лицензия

[MIT](LICENSE)
