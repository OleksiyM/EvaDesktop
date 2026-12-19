// EvaDesktop Extension Preferences (GTK4 / Libadwaita)

import Adw from 'gi://Adw';
import Gio from 'gi://Gio';
import GLib from 'gi://GLib';
import Gtk from 'gi://Gtk';
import { ExtensionPreferences } from 'resource:///org/gnome/Shell/Extensions/js/extensions/prefs.js';

const STATE_PATH = GLib.build_filenamev([
    GLib.get_home_dir(), '.local', 'share', 'eva-desktop', 'state.json',
]);
const EVA_THEME_BIN = GLib.build_filenamev([
    GLib.get_home_dir(), 'Applications', 'EvaDesktop', 'eva-theme',
]);
const PREVIEW_PATH = GLib.build_filenamev([
    GLib.get_home_dir(), 'Applications', 'EvaDesktop', 'preview.html',
]);

function readActiveThemeSubtitle() {
    try {
        const [ok, bytes] = GLib.file_get_contents(STATE_PATH);
        if (!ok)
            return 'Default Adwaita';
        const data = JSON.parse(new TextDecoder('utf-8').decode(bytes));
        const parts = [];
        if (data.profile)
            parts.push(data.profile);
        if (data.preset)
            parts.push(data.preset);
        if (data.accent)
            parts.push(data.accent);
        if (data.radius !== undefined)
            parts.push(`${data.radius}px`);
        return parts.length > 0 ? parts.join(' · ') : 'Default Adwaita';
    } catch {
        return 'Default Adwaita';
    }
}

export default class EvaDesktopPreferences extends ExtensionPreferences {
    fillPreferencesWindow(window) {
        window.set_default_size(560, 520);

        const settings = this.getSettings();
        const page = new Adw.PreferencesPage();

        // Top Bar group
        const topBarGroup = new Adw.PreferencesGroup({
            title: 'Top Bar',
            description: 'Layout modules for the GNOME top panel.',
        });

        const flexRightRow = new Adw.SwitchRow({
            title: 'Flex Right Panel',
            subtitle: 'Allow the right box to expand beyond 50% when the center box is empty.',
        });
        settings.bind('enable-panel-flex-right', flexRightRow, 'active', Gio.SettingsBindFlags.DEFAULT);
        topBarGroup.add(flexRightRow);

        const clockLeftRow = new Adw.SwitchRow({
            title: 'Clock on Left',
            subtitle: 'Pin the date/clock menu to the left side of the top bar.',
        });
        settings.bind('enable-clock-left', clockLeftRow, 'active', Gio.SettingsBindFlags.DEFAULT);
        topBarGroup.add(clockLeftRow);

        page.add(topBarGroup);

        // EvaDock group
        const dockGroup = new Adw.PreferencesGroup({
            title: 'EvaDock',
            description: 'Ultra-lightweight bottom auto-hide dock (zero redraws and timers when hidden).',
        });

        const enableDockRow = new Adw.SwitchRow({
            title: 'Enable EvaDock',
            subtitle: 'Disable Dash to Dock first to avoid overlapping docks.',
        });
        settings.bind('enable-eva-dock', enableDockRow, 'active', Gio.SettingsBindFlags.DEFAULT);
        dockGroup.add(enableDockRow);

        const iconSizeRow = new Adw.SpinRow({
            title: 'Icon Size',
            subtitle: 'Dock icon size in pixels (28–64).',
            adjustment: new Gtk.Adjustment({
                lower: 28,
                upper: 64,
                step_increment: 2,
                page_increment: 4,
            }),
        });
        settings.bind('dock-icon-size', iconSizeRow, 'value', Gio.SettingsBindFlags.DEFAULT);
        settings.bind('enable-eva-dock', iconSizeRow, 'sensitive', Gio.SettingsBindFlags.GET);
        dockGroup.add(iconSizeRow);

        const pressureRow = new Adw.SpinRow({
            title: 'Edge Pressure Threshold',
            subtitle: 'Bottom-edge flick resistance required to reveal EvaDock (40–250).',
            adjustment: new Gtk.Adjustment({
                lower: 40,
                upper: 250,
                step_increment: 10,
                page_increment: 25,
            }),
        });
        settings.bind('dock-pressure-threshold', pressureRow, 'value', Gio.SettingsBindFlags.DEFAULT);
        settings.bind('enable-eva-dock', pressureRow, 'sensitive', Gio.SettingsBindFlags.GET);
        dockGroup.add(pressureRow);

        page.add(dockGroup);

        // Theme & Preview group
        const themeGroup = new Adw.PreferencesGroup({
            title: 'Theme & Preview',
        });

        const studioAvailable = GLib.file_test(EVA_THEME_BIN, GLib.FileTest.IS_EXECUTABLE);
        const previewExists = GLib.file_test(PREVIEW_PATH, GLib.FileTest.EXISTS);
        const themeRow = new Adw.ActionRow({
            title: 'Active Theme',
            subtitle: readActiveThemeSubtitle(),
        });

        const previewButton = new Gtk.Button({
            label: studioAvailable ? 'Open Studio' : 'Open Preview',
            valign: Gtk.Align.CENTER,
            sensitive: studioAvailable || previewExists,
        });
        previewButton.connect('clicked', () => {
            try {
                if (GLib.file_test(EVA_THEME_BIN, GLib.FileTest.IS_EXECUTABLE)) {
                    Gio.Subprocess.new(
                        [EVA_THEME_BIN, 'studio', '--idle-timeout', '600'],
                        Gio.SubprocessFlags.NONE,
                    );
                } else if (GLib.file_test(PREVIEW_PATH, GLib.FileTest.EXISTS)) {
                    Gio.Subprocess.new(['xdg-open', PREVIEW_PATH], Gio.SubprocessFlags.NONE);
                }
            } catch (err) {
                console.error(`EvaDesktop prefs: failed to open studio/preview: ${err}`);
            }
        });

        themeRow.add_suffix(previewButton);
        themeRow.activatable_widget = previewButton;
        themeGroup.add(themeRow);

        page.add(themeGroup);
        window.add(page);
    }
}
