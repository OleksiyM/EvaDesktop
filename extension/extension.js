// EvaDesktop — Modular GNOME Shell Extension (46–51)
// Orchestrates isolated modules behind GSettings toggles so disabled modules
// register zero actors, signals, timers, barriers, or InjectionManager overrides.

import { Extension } from 'resource:///org/gnome/shell/extensions/extension.js';

import { ClockLeftModule } from './modules/clockLeft.js';
import { EvaDockModule } from './modules/evaDock.js';
import { PanelFlexRightModule } from './modules/panelFlexRight.js';

const MODULE_ORDER = [
    'enable-panel-flex-right',
    'enable-clock-left',
    'enable-eva-dock',
];

export default class EvaDesktopExtension extends Extension {
    constructor(metadata) {
        super(metadata);
        this._settings = null;
        this._modules = null;
        this._signalIds = [];
    }

    _syncModule(key) {
        const entry = this._modules?.get(key);
        if (!entry || !this._settings)
            return;

        const enabled = this._settings.get_boolean(key);
        if (enabled === entry.active)
            return;

        try {
            if (enabled) {
                entry.instance.enable();
                entry.active = true;
            } else {
                entry.instance.disable();
                entry.active = false;
            }
        } catch (err) {
            console.error(`EvaDesktop: failed to ${enabled ? 'enable' : 'disable'} module "${key}": ${err}`);
        }
    }

    enable() {
        this._settings = this.getSettings();
        this._modules = new Map([
            ['enable-panel-flex-right', { instance: new PanelFlexRightModule(), active: false }],
            ['enable-clock-left', { instance: new ClockLeftModule(), active: false }],
            ['enable-eva-dock', { instance: new EvaDockModule(this._settings), active: false }],
        ]);

        for (const key of MODULE_ORDER) {
            const id = this._settings.connect(`changed::${key}`, () => this._syncModule(key));
            this._signalIds.push(id);
        }

        for (const key of MODULE_ORDER)
            this._syncModule(key);
    }

    disable() {
        if (this._settings) {
            for (const id of this._signalIds) {
                try {
                    this._settings.disconnect(id);
                } catch {
                    // ignore already-disconnected signal
                }
            }
        }
        this._signalIds = [];

        if (this._modules) {
            for (const key of [...MODULE_ORDER].reverse()) {
                const entry = this._modules.get(key);
                if (!entry || !entry.active)
                    continue;
                try {
                    entry.instance.disable();
                } catch (err) {
                    console.error(`EvaDesktop: error while disabling module "${key}": ${err}`);
                }
                entry.active = false;
            }
            this._modules.clear();
            this._modules = null;
        }

        this._settings = null;
    }
}
