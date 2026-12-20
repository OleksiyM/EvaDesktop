// EvaDockModule — Ultra-lightweight bottom auto-hide dock for EvaDesktop (GNOME 46–51)
// Design goals:
// - Bottom edge pressure-to-show (fast flick reveals dock; slow click near edge does not).
// - Favorites + running non-favorite apps + Show Apps (9 dots).
// - Left click: activate / launch / cycle windows; Middle click: new window; Right click: AppMenu.
// - Zero DOM rebuilds and zero timers while hidden.

import Clutter from 'gi://Clutter';
import Gio from 'gi://Gio';
import GLib from 'gi://GLib';
import Meta from 'gi://Meta';
import Shell from 'gi://Shell';
import St from 'gi://St';

import * as AppFavorites from 'resource:///org/gnome/shell/ui/appFavorites.js';
import { AppMenu } from 'resource:///org/gnome/shell/ui/appMenu.js';
import * as Layout from 'resource:///org/gnome/shell/ui/layout.js';
import * as Main from 'resource:///org/gnome/shell/ui/main.js';
import * as PopupMenu from 'resource:///org/gnome/shell/ui/popupMenu.js';

const DEFAULT_ICON_SIZE = 44;
const DEFAULT_PRESSURE_THRESHOLD = 100;
const BOTTOM_MARGIN = 10;
const PRESSURE_TIMEOUT_MS = 250;
const POINTER_POLL_MS = 200;
const ANIM_DURATION_MS = 120;
const EVA_STATE_PATH = GLib.build_filenamev([
    GLib.get_home_dir(), '.local', 'share', 'eva-desktop', 'state.json',
]);

export class EvaDockModule {
    constructor(settings) {
        this._settings = settings;
        this._container = null;
        this._box = null;
        this._tooltip = null;
        this._menuManager = null;
        this._activeMenu = null;
        this._pressureBarrier = null;
        this._barrier = null;
        this._hotspot = null;
        this._interfaceSettings = null;

        this._appButtons = new Map();
        this._shown = false;
        this._dirty = true;
        this._menuOpen = false;
        this._pollId = 0;
        this._rebuildId = 0;
        this._repositionId = 0;
        this._menuDestroyId = 0;
        this._signals = [];
    }

    _connect(obj, signal, handler) {
        const id = obj.connect(signal, handler);
        this._signals.push([obj, id]);
    }

    _iconSize() {
        try {
            const val = this._settings.get_int('dock-icon-size');
            return Math.max(28, Math.min(64, val));
        } catch {
            return DEFAULT_ICON_SIZE;
        }
    }

    _pressureThreshold() {
        try {
            const val = this._settings.get_int('dock-pressure-threshold');
            return Math.max(40, Math.min(250, val));
        } catch {
            return DEFAULT_PRESSURE_THRESHOLD;
        }
    }

    _isLiteMode() {
        if (this._interfaceSettings && !this._interfaceSettings.get_boolean('enable-animations'))
            return true;
        try {
            const [ok, bytes] = GLib.file_get_contents(EVA_STATE_PATH);
            if (!ok)
                return false;
            const text = new TextDecoder('utf-8').decode(bytes);
            const data = JSON.parse(text);
            return data.perf === 'lite';
        } catch {
            return false;
        }
    }

    _animDuration() {
        return this._isLiteMode() ? 0 : ANIM_DURATION_MS;
    }

    enable() {
        if (this._container)
            return;

        this._interfaceSettings = new Gio.Settings({ schema_id: 'org.gnome.desktop.interface' });
        this._menuManager = new PopupMenu.PopupMenuManager(Main.uiGroup);

        this._box = new St.BoxLayout({
            name: 'eva-dock-box',
            reactive: true,
            x_align: Clutter.ActorAlign.CENTER,
        });

        this._container = new St.Bin({
            name: 'eva-dock-container',
            reactive: true,
            visible: false,
            opacity: 0,
            child: this._box,
        });

        this._tooltip = new St.Label({
            style_class: 'eva-dock-tooltip',
            visible: false,
        });

        Main.layoutManager.addTopChrome(this._container, {
            affectsStruts: false,
            trackFullscreen: false,
        });
        Main.layoutManager.addTopChrome(this._tooltip, {
            affectsStruts: false,
            trackFullscreen: false,
        });

        this._connect(this._container, 'leave-event', () => {
            this._hideTooltip();
            this._schedulePointerCheck();
            return Clutter.EVENT_PROPAGATE;
        });

        this._connect(this._container, 'notify::allocation', () => {
            if (!this._shown)
                return;
            const monitor = Main.layoutManager.primaryMonitor;
            if (!monitor || this._container.width <= 0)
                return;
            const x = Math.max(monitor.x, Math.round(monitor.x + (monitor.width - this._container.width) / 2));
            const y = Math.round(monitor.y + monitor.height - this._container.height - BOTTOM_MARGIN);
            if (Math.abs(this._container.x - x) > 1 || Math.abs(this._container.y - y) > 1)
                this._scheduleReposition();
        });

        const appSystem = Shell.AppSystem.get_default();
        const favorites = AppFavorites.getAppFavorites();
        const windowTracker = Shell.WindowTracker.get_default();

        this._connect(appSystem, 'app-state-changed', () => this._markDirty());
        this._connect(favorites, 'changed', () => this._markDirty());
        this._connect(windowTracker, 'notify::focus-app', () => {
            if (!this._shown) {
                this._dirty = true;
                return;
            }
            this._updateFocusDots();
        });
        this._connect(Main.overview, 'showing', () => this._hideDock());
        this._connect(Main.layoutManager, 'monitors-changed', () => this._setupTrigger());

        if (this._settings) {
            this._connect(this._settings, 'changed::dock-icon-size', () => this._markDirty());
            this._connect(this._settings, 'changed::dock-pressure-threshold', () => this._setupTrigger());
        }

        this._dirty = true;
        this._setupTrigger();
    }

    disable() {
        if (!this._container)
            return;

        this._cancelPoll();
        this._cancelRebuild();
        this._cancelReposition();
        this._destroyActiveMenu();
        this._teardownTrigger();

        for (const [obj, id] of this._signals) {
            try {
                obj.disconnect(id);
            } catch {
                // ignore already-disposed actors
            }
        }
        this._signals = [];
        this._appButtons.clear();

        if (this._tooltip) {
            Main.layoutManager.removeChrome(this._tooltip);
            this._tooltip.destroy();
            this._tooltip = null;
        }
        if (this._container) {
            Main.layoutManager.removeChrome(this._container);
            this._container.destroy();
            this._container = null;
            this._box = null;
        }

        this._menuManager = null;
        this._interfaceSettings = null;
        this._shown = false;
        this._menuOpen = false;
    }

    _markDirty() {
        this._dirty = true;
        if (!this._shown)
            return;
        this._scheduleRebuild();
    }

    _scheduleRebuild() {
        if (this._rebuildId)
            return;
        this._rebuildId = GLib.idle_add(GLib.PRIORITY_DEFAULT_IDLE, () => {
            this._rebuildId = 0;
            if (this._shown && this._dirty) {
                this._rebuild();
                this._positionDock();
                this._scheduleReposition();
            }
            return GLib.SOURCE_REMOVE;
        });
    }

    _cancelRebuild() {
        if (this._rebuildId) {
            GLib.source_remove(this._rebuildId);
            this._rebuildId = 0;
        }
    }

    _scheduleReposition() {
        if (this._repositionId || !this._shown)
            return;
        this._repositionId = GLib.idle_add(GLib.PRIORITY_DEFAULT_IDLE, () => {
            this._repositionId = 0;
            if (this._shown)
                this._positionDock();
            return GLib.SOURCE_REMOVE;
        });
    }

    _cancelReposition() {
        if (this._repositionId) {
            GLib.source_remove(this._repositionId);
            this._repositionId = 0;
        }
    }

    _rebuild() {
        this._dirty = false;
        this._hideTooltip();
        this._destroyActiveMenu();
        this._box.destroy_all_children();
        this._appButtons.clear();

        const iconSize = this._iconSize();
        const favorites = AppFavorites.getAppFavorites().getFavorites();
        const favIds = new Set(favorites.map(a => a.get_id()));
        const runningExtras = Shell.AppSystem.get_default()
            .get_running()
            .filter(a => a.state === Shell.AppState.RUNNING && !favIds.has(a.get_id()));

        for (const app of favorites)
            this._box.add_child(this._createAppButton(app, iconSize));

        if (runningExtras.length > 0) {
            this._box.add_child(this._createSeparator());
            for (const app of runningExtras)
                this._box.add_child(this._createAppButton(app, iconSize));
        }

        this._box.add_child(this._createSeparator());
        this._box.add_child(this._createShowAppsButton(iconSize));
        this._updateFocusDots();
    }

    _createSeparator() {
        return new St.Widget({ style_class: 'eva-dock-sep', y_expand: true });
    }

    _createAppButton(app, iconSize) {
        const dot = new St.Widget({
            style_class: 'eva-dock-dot-hidden',
            x_align: Clutter.ActorAlign.CENTER,
        });

        const iconBox = new St.BoxLayout({
            vertical: true,
            style_class: 'eva-dock-item-box',
            x_align: Clutter.ActorAlign.CENTER,
            y_align: Clutter.ActorAlign.CENTER,
        });
        iconBox.add_child(app.create_icon_texture(iconSize));
        iconBox.add_child(dot);

        const btn = new St.Button({
            style_class: 'eva-dock-item',
            reactive: true,
            can_focus: true,
            track_hover: true,
            button_mask: St.ButtonMask.ONE | St.ButtonMask.TWO | St.ButtonMask.THREE,
            child: iconBox,
        });

        btn.connect('notify::hover', () => {
            if (btn.hover)
                this._showTooltip(btn, app.get_name());
            else
                this._hideTooltip();
        });

        btn.connect('clicked', (_actor, clickedButton) => {
            this._hideTooltip();

            if (clickedButton === 3) {
                this._openAppMenu(btn, app);
                return;
            }
            if (clickedButton === 2) {
                app.open_new_window(-1);
                this._hideDock();
                return;
            }
            this._activateApp(app);
            this._hideDock();
        });

        this._appButtons.set(app.get_id(), { app, dot, btn });
        return btn;
    }

    _createShowAppsButton(iconSize) {
        const icon = new St.Icon({
            icon_name: 'view-app-grid-symbolic',
            icon_size: Math.round(iconSize * 0.72),
        });
        const spacerDot = new St.Widget({
            style_class: 'eva-dock-dot-hidden',
            x_align: Clutter.ActorAlign.CENTER,
        });
        const iconBox = new St.BoxLayout({
            vertical: true,
            style_class: 'eva-dock-item-box',
            x_align: Clutter.ActorAlign.CENTER,
            y_align: Clutter.ActorAlign.CENTER,
        });
        iconBox.add_child(icon);
        iconBox.add_child(spacerDot);

        const btn = new St.Button({
            style_class: 'eva-dock-item',
            reactive: true,
            can_focus: true,
            track_hover: true,
            child: iconBox,
        });

        btn.connect('notify::hover', () => {
            if (btn.hover)
                this._showTooltip(btn, 'Все приложения');
            else
                this._hideTooltip();
        });

        btn.connect('clicked', () => {
            this._hideTooltip();
            this._hideDock();
            if (Main.overview.visible)
                Main.overview.hide();
            else
                Main.overview.showApps();
        });

        return btn;
    }

    _activateApp(app) {
        if (app.state !== Shell.AppState.RUNNING) {
            app.open_new_window(-1);
            return;
        }
        const focusApp = Shell.WindowTracker.get_default().focus_app;
        const windows = app.get_windows().filter(w => !w.skip_taskbar);
        if (focusApp === app && windows.length > 1) {
            const currentIdx = windows.findIndex(w => w.has_focus());
            const nextWin = windows[(currentIdx + 1) % windows.length];
            Main.activateWindow(nextWin);
            return;
        }
        app.activate();
    }

    _updateFocusDots() {
        const focusApp = Shell.WindowTracker.get_default().focus_app;
        for (const { app, dot } of this._appButtons.values()) {
            const running = app.state === Shell.AppState.RUNNING;
            if (!running)
                dot.style_class = 'eva-dock-dot-hidden';
            else if (app === focusApp)
                dot.style_class = 'eva-dock-dot-focused';
            else
                dot.style_class = 'eva-dock-dot';
        }
    }

    _openAppMenu(btn, app) {
        this._destroyActiveMenu();
        const menu = new AppMenu(btn, St.Side.BOTTOM, {
            favoritesSection: true,
            showSingleWindows: true,
        });
        menu.actor.hide();
        Main.uiGroup.add_child(menu.actor);
        menu.setApp(app);
        this._menuManager.addMenu(menu);
        this._activeMenu = menu;
        this._menuOpen = true;

        menu.connect('open-state-changed', (_m, isOpen) => {
            if (this._activeMenu !== menu)
                return;
            this._menuOpen = isOpen;
            if (!isOpen) {
                this._schedulePointerCheck();
                this._cancelMenuDestroy();
                this._menuDestroyId = GLib.idle_add(GLib.PRIORITY_DEFAULT_IDLE, () => {
                    this._menuDestroyId = 0;
                    if (this._activeMenu === menu)
                        this._destroyActiveMenu();
                    return GLib.SOURCE_REMOVE;
                });
            }
        });

        menu.open(this._animDuration() > 0);
    }

    _cancelMenuDestroy() {
        if (this._menuDestroyId) {
            GLib.source_remove(this._menuDestroyId);
            this._menuDestroyId = 0;
        }
    }

    _destroyActiveMenu() {
        this._cancelMenuDestroy();
        if (!this._activeMenu)
            return;
        const menu = this._activeMenu;
        this._activeMenu = null;
        this._menuOpen = false;
        this._menuManager?.removeMenu(menu);
        const parent = menu.actor?.get_parent();
        if (parent)
            parent.remove_child(menu.actor);
        menu.destroy();
    }

    _showTooltip(btn, text) {
        if (!this._tooltip || !this._shown)
            return;
        this._tooltip.text = text;
        this._tooltip.show();
        const [btnX, btnY] = btn.get_transformed_position();
        const [btnW] = btn.get_transformed_size();
        const [, tipW] = this._tooltip.get_preferred_width(-1);
        const [, tipH] = this._tooltip.get_preferred_height(-1);
        this._tooltip.set_position(
            Math.round(btnX + (btnW - tipW) / 2),
            Math.round(btnY - tipH - 8),
        );
    }

    _hideTooltip() {
        this._tooltip?.hide();
    }

    _positionDock() {
        const monitor = Main.layoutManager.primaryMonitor;
        if (!monitor || !this._container)
            return;
        this._container.ensure_style();
        this._box?.ensure_style();
        const [, natW] = this._container.get_preferred_width(-1);
        const [, natH] = this._container.get_preferred_height(-1);
        const x = Math.max(monitor.x, Math.round(monitor.x + (monitor.width - natW) / 2));
        const y = Math.round(monitor.y + monitor.height - natH - BOTTOM_MARGIN);
        this._container.set_position(x, y);
    }

    _setupTrigger() {
        this._teardownTrigger();
        const monitor = Main.layoutManager.primaryMonitor;
        if (!monitor)
            return;

        try {
            this._pressureBarrier = new Layout.PressureBarrier(
                this._pressureThreshold(),
                PRESSURE_TIMEOUT_MS,
                Shell.ActionMode.NORMAL,
            );
            this._pressureBarrier.connectObject('trigger', () => {
                if (Main.overview.visibleTarget || monitor.inFullscreen)
                    return;
                this._showDock();
            }, this);
            this._updateBarrier();
        } catch {
            // Fallback 2px hotspot for environments without extended barriers
            this._hotspot = new St.Widget({
                reactive: true,
                track_hover: true,
                x: monitor.x,
                y: monitor.y + monitor.height - 2,
                width: monitor.width,
                height: 2,
                opacity: 0,
            });
            this._hotspot.connect('enter-event', () => {
                if (!Main.overview.visibleTarget && !monitor.inFullscreen)
                    this._showDock();
                return Clutter.EVENT_PROPAGATE;
            });
            Main.layoutManager.addTopChrome(this._hotspot, {
                affectsStruts: false,
                trackFullscreen: false,
            });
        }
    }

    _updateBarrier() {
        this._removeBarrier();
        const monitor = Main.layoutManager.primaryMonitor;
        if (!this._pressureBarrier || !monitor || this._shown)
            return;

        const workArea = Main.layoutManager.getWorkAreaForMonitor(monitor.index);
        this._pressureBarrier._reset();
        this._pressureBarrier._isTriggered = false;
        this._barrier = new Meta.Barrier({
            backend: global.backend,
            x1: workArea.x + 1,
            x2: workArea.x + workArea.width - 1,
            y1: monitor.y + monitor.height,
            y2: monitor.y + monitor.height,
            directions: Meta.BarrierDirection.NEGATIVE_Y,
        });
        this._pressureBarrier.addBarrier(this._barrier);
    }

    _removeBarrier() {
        if (!this._barrier)
            return;
        this._pressureBarrier?.removeBarrier(this._barrier);
        this._barrier.destroy();
        this._barrier = null;
    }

    _teardownTrigger() {
        this._removeBarrier();
        if (this._pressureBarrier) {
            this._pressureBarrier.disconnectObject(this);
            this._pressureBarrier.destroy();
            this._pressureBarrier = null;
        }
        if (this._hotspot) {
            Main.layoutManager.removeChrome(this._hotspot);
            this._hotspot.destroy();
            this._hotspot = null;
        }
    }

    _showDock() {
        if (this._shown || !this._container)
            return;
        this._shown = true;
        this._removeBarrier();

        if (this._dirty)
            this._rebuild();
        else
            this._updateFocusDots();

        this._container.remove_all_transitions();
        this._container.show();
        this._positionDock();
        this._scheduleReposition();

        const dur = this._animDuration();
        if (dur === 0) {
            this._container.opacity = 255;
            this._container.translation_y = 0;
        } else {
            this._container.opacity = 0;
            this._container.translation_y = 14;
            this._container.ease({
                opacity: 255,
                translation_y: 0,
                duration: dur,
                mode: Clutter.AnimationMode.EASE_OUT_QUAD,
            });
        }

        this._schedulePointerCheck();
    }

    _hideDock() {
        if (!this._shown || !this._container)
            return;
        this._shown = false;
        this._cancelPoll();
        this._cancelRebuild();
        this._cancelReposition();
        this._hideTooltip();
        this._destroyActiveMenu();

        this._container.remove_all_transitions();
        const dur = this._animDuration();
        if (dur === 0) {
            this._container.opacity = 0;
            this._container.hide();
            this._updateBarrier();
        } else {
            this._container.ease({
                opacity: 0,
                translation_y: 14,
                duration: dur,
                mode: Clutter.AnimationMode.EASE_IN_QUAD,
                onComplete: () => {
                    if (!this._shown && this._container) {
                        this._container.hide();
                        this._updateBarrier();
                    }
                },
            });
        }
    }

    _schedulePointerCheck() {
        if (this._pollId || !this._shown)
            return;
        this._pollId = GLib.timeout_add(GLib.PRIORITY_DEFAULT, POINTER_POLL_MS, () => {
            if (!this._shown) {
                this._pollId = 0;
                return GLib.SOURCE_REMOVE;
            }
            if (this._menuOpen)
                return GLib.SOURCE_CONTINUE;

            const monitor = Main.layoutManager.primaryMonitor;
            if (!monitor || !this._container) {
                this._pollId = 0;
                return GLib.SOURCE_REMOVE;
            }

            const [px, py] = global.get_pointer();
            const [dx, dy] = this._container.get_transformed_position();
            const [dw] = this._container.get_transformed_size();
            const inDockZone = px >= dx - 24 && px <= dx + dw + 24 &&
                py >= dy - 16 && py <= monitor.y + monitor.height;

            if (!inDockZone) {
                this._pollId = 0;
                this._hideDock();
                return GLib.SOURCE_REMOVE;
            }
            return GLib.SOURCE_CONTINUE;
        });
    }

    _cancelPoll() {
        if (this._pollId) {
            GLib.source_remove(this._pollId);
            this._pollId = 0;
        }
    }
}
