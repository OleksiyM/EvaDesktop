// ClockLeftModule — Pins the top-bar clock (dateMenu) to _leftBox at index 0.

import * as Main from 'resource:///org/gnome/shell/ui/main.js';

export class ClockLeftModule {
    constructor() {
        this._clockSignals = [];
        this._moving = false;
        this._enabled = false;
    }

    _moveClock(targetBox, index = 0) {
        if (this._moving)
            return;

        const container = Main.panel.statusArea.dateMenu?.container;
        if (!container || !targetBox)
            return;

        const parent = container.get_parent();
        const children = targetBox.get_children();
        const targetIndex = Math.max(0, Math.min(index, children.length));

        if (parent === targetBox && children.indexOf(container) === targetIndex)
            return;

        this._moving = true;
        try {
            if (parent)
                parent.remove_child(container);
            targetBox.insert_child_at_index(container, targetIndex);
        } finally {
            this._moving = false;
        }
    }

    _ensureClockLeft() {
        this._moveClock(Main.panel._leftBox, 0);
    }

    enable() {
        if (this._enabled)
            return;

        this._enabled = true;
        this._ensureClockLeft();
        for (const box of [Main.panel._leftBox, Main.panel._centerBox, Main.panel._rightBox]) {
            const id = box.connect('child-added', () => this._ensureClockLeft());
            this._clockSignals.push([box, id]);
        }

        Main.panel.queue_relayout();
    }

    disable() {
        if (!this._enabled)
            return;

        this._enabled = false;
        for (const [box, id] of this._clockSignals) {
            try {
                box.disconnect(id);
            } catch {
                // ignore already-disposed actors
            }
        }
        this._clockSignals = [];

        this._moveClock(Main.panel._centerBox, 0);
        Main.panel.queue_relayout();
    }
}
