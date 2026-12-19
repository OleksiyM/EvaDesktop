// PanelFlexRightModule — Allows Main.panel._rightBox to use available space
// beyond 50% when _centerBox is empty.

import Clutter from 'gi://Clutter';
import { InjectionManager } from 'resource:///org/gnome/shell/extensions/extension.js';
import * as Main from 'resource:///org/gnome/shell/ui/main.js';

export class PanelFlexRightModule {
    constructor() {
        this._injectionManager = null;
    }

    enable() {
        if (this._injectionManager)
            return;

        this._injectionManager = new InjectionManager();
        const panelProto = Object.getPrototypeOf(Main.panel);

        this._injectionManager.overrideMethod(
            panelProto,
            'vfunc_allocate',
            originalAllocate => function (box) {
                const [, centerNaturalWidth] = this._centerBox.get_preferred_width(-1);
                if (centerNaturalWidth > 0) {
                    originalAllocate?.call(this, box);
                    return;
                }

                this.set_allocation(box);

                const allocWidth = box.x2 - box.x1;
                const allocHeight = box.y2 - box.y1;

                const [, leftNaturalWidth] = this._leftBox.get_preferred_width(-1);
                const [, rightNaturalWidth] = this._rightBox.get_preferred_width(-1);

                const maxLeft = Math.max(Math.floor(allocWidth * 0.4), allocWidth - rightNaturalWidth);
                const leftWidth = Math.max(0, Math.min(leftNaturalWidth, maxLeft, allocWidth));
                const rightWidth = Math.max(0, Math.min(rightNaturalWidth, allocWidth - leftWidth));

                const childBox = new Clutter.ActorBox();
                const isRtl = this.get_text_direction() === Clutter.TextDirection.RTL;

                childBox.y1 = 0;
                childBox.y2 = allocHeight;
                if (isRtl) {
                    const leftEdge = Math.max(allocWidth - leftWidth, 0);
                    childBox.x1 = leftEdge;
                    childBox.x2 = allocWidth;
                    this._leftBox.allocate(childBox);

                    childBox.x1 = leftEdge;
                    childBox.x2 = leftEdge;
                    this._centerBox.allocate(childBox);

                    childBox.x1 = 0;
                    childBox.x2 = Math.min(rightWidth, leftEdge);
                    this._rightBox.allocate(childBox);
                } else {
                    childBox.x1 = 0;
                    childBox.x2 = leftWidth;
                    this._leftBox.allocate(childBox);

                    childBox.x1 = leftWidth;
                    childBox.x2 = leftWidth;
                    this._centerBox.allocate(childBox);

                    childBox.x1 = Math.max(allocWidth - rightWidth, leftWidth);
                    childBox.x2 = allocWidth;
                    this._rightBox.allocate(childBox);
                }
            }
        );

        Main.panel.queue_relayout();
    }

    disable() {
        if (!this._injectionManager)
            return;

        this._injectionManager.clear();
        this._injectionManager = null;
        Main.panel.queue_relayout();
    }
}
