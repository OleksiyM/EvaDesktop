// EvaDesktop Extension Preferences (GTK4 / Libadwaita)

import Adw from 'gi://Adw';
import Gio from 'gi://Gio';
import GLib from 'gi://GLib';
import Gtk from 'gi://Gtk';
import { ExtensionPreferences } from 'resource:///org/gnome/Shell/Extensions/js/extensions/prefs.js';

const APP_DIR = GLib.getenv('EVA_DESKTOP_APP_DIR') ||
    GLib.build_filenamev([GLib.get_home_dir(), 'Applications', 'EvaDesktop']);
const DATA_DIR = GLib.get_user_data_dir();
const STATE_PATH = GLib.build_filenamev([DATA_DIR, 'eva-desktop', 'state.json']);
const EVA_THEME_BIN = GLib.build_filenamev([APP_DIR, 'eva-theme']);
const PREVIEW_PATH = GLib.build_filenamev([APP_DIR, 'preview.html']);

const LANG_VALUES = ['auto', 'en', 'uk', 'ru'];

const I18N = {
    en: {
        windowTitle: 'EvaDesktop',
        generalTitle: 'General',
        generalDesc: 'Shared settings for EvaDesktop preferences and Studio.',
        langTitle: 'Interface Language',
        langSubtitle: 'Applies to this window and EvaDesktop Studio.',
        langAuto: 'Auto (System)',
        topBarTitle: 'Top Bar',
        topBarDesc: 'Layout modules for the GNOME top panel.',
        flexRightTitle: 'Flex Right Panel',
        flexRightSub: 'Allow the right box to expand beyond 50% when the center box is empty.',
        clockLeftTitle: 'Clock on Left',
        clockLeftSub: 'Pin the date/clock menu to the left side of the top bar.',
        dockTitle: 'EvaDock',
        dockDesc: 'Ultra-lightweight bottom auto-hide dock (zero redraws and timers when hidden).',
        enableDockTitle: 'Enable EvaDock',
        enableDockSub: 'Disable Dash to Dock first to avoid overlapping docks.',
        iconSizeTitle: 'Icon Size',
        iconSizeSub: 'Dock icon size in pixels (28–64).',
        pressureTitle: 'Edge Pressure Threshold',
        pressureSub: 'Bottom-edge flick resistance required to reveal EvaDock (40–250).',
        themeTitle: 'Theme & Studio',
        activeThemeTitle: 'Active Theme',
        defaultAdwaita: 'Default Adwaita',
        openStudio: 'Open Studio',
        openPreview: 'Open Preview',
    },
    uk: {
        windowTitle: 'EvaDesktop',
        generalTitle: 'Загальні',
        generalDesc: 'Спільні налаштування для вікна розширення та Студії.',
        langTitle: 'Мова інтерфейсу',
        langSubtitle: 'Застосовується до цього вікна та EvaDesktop Studio.',
        langAuto: 'Авто (системна)',
        topBarTitle: 'Верхня панель',
        topBarDesc: 'Модулі компонування верхньої панелі GNOME.',
        flexRightTitle: 'Гнучка права панель',
        flexRightSub: 'Дозволити правому блоку розширюватися понад 50%, коли центр порожній.',
        clockLeftTitle: 'Годинник ліворуч',
        clockLeftSub: 'Закріпити меню дати й годинника в лівій частині верхньої панелі.',
        dockTitle: 'EvaDock',
        dockDesc: 'Надлегкий нижній автоприховуваний док (нуль перемалювань і таймерів у прихованому стані).',
        enableDockTitle: 'Увімкнути EvaDock',
        enableDockSub: 'Спершу вимкніть Dash to Dock, щоб уникнути накладання доків.',
        iconSizeTitle: 'Розмір іконок',
        iconSizeSub: 'Розмір іконок у доку в пікселях (28–64).',
        pressureTitle: 'Поріг натиску на край',
        pressureSub: 'Опір нижнього краю екрана для показу EvaDock (40–250).',
        themeTitle: 'Тема та Студія',
        activeThemeTitle: 'Активна тема',
        defaultAdwaita: 'Стандартна Adwaita',
        openStudio: 'Відкрити Студію',
        openPreview: 'Відкрити прев’ю',
    },
    ru: {
        windowTitle: 'EvaDesktop',
        generalTitle: 'Общие',
        generalDesc: 'Общие настройки для окна расширения и Студии.',
        langTitle: 'Язык интерфейса',
        langSubtitle: 'Применяется к этому окну и EvaDesktop Studio.',
        langAuto: 'Авто (системный)',
        topBarTitle: 'Верхняя панель',
        topBarDesc: 'Модули компоновки верхней панели GNOME.',
        flexRightTitle: 'Гибкая правая панель',
        flexRightSub: 'Позволить правому блоку расширяться свыше 50%, когда центр пуст.',
        clockLeftTitle: 'Часы слева',
        clockLeftSub: 'Закрепить меню даты и часов в левой части верхней панели.',
        dockTitle: 'EvaDock',
        dockDesc: 'Ультралёгкий нижний автоскрытый док (ноль перерисовок и таймеров в скрытом состоянии).',
        enableDockTitle: 'Включить EvaDock',
        enableDockSub: 'Сначала отключите Dash to Dock, чтобы избежать наложения доков.',
        iconSizeTitle: 'Размер иконок',
        iconSizeSub: 'Размер иконок в доке в пикселях (28–64).',
        pressureTitle: 'Порог давления у края',
        pressureSub: 'Сопротивление нижнего края экрана для показа EvaDock (40–250).',
        themeTitle: 'Тема и Студия',
        activeThemeTitle: 'Активная тема',
        defaultAdwaita: 'Стандартная Adwaita',
        openStudio: 'Открыть Студию',
        openPreview: 'Открыть превью',
    },
};

function resolveLanguage(setting) {
    if (setting === 'en' || setting === 'uk' || setting === 'ru')
        return setting;
    for (const name of GLib.get_language_names()) {
        const lower = name.toLowerCase();
        if (lower.startsWith('uk'))
            return 'uk';
        if (lower.startsWith('ru'))
            return 'ru';
    }
    return 'en';
}

function readActiveThemeSubtitle(fallbackLabel) {
    try {
        const [ok, bytes] = GLib.file_get_contents(STATE_PATH);
        if (!ok)
            return fallbackLabel;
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
        return parts.length > 0 ? parts.join(' · ') : fallbackLabel;
    } catch {
        return fallbackLabel;
    }
}

export default class EvaDesktopPreferences extends ExtensionPreferences {
    fillPreferencesWindow(window) {
        window.set_default_size(560, 620);

        const settings = this.getSettings();
        const page = new Adw.PreferencesPage();

        // General group (Language switcher — single source of truth for Prefs & Studio)
        const generalGroup = new Adw.PreferencesGroup();
        const langModel = Gtk.StringList.new(['Auto (System)', 'English', 'Українська', 'Русский']);
        const langRow = new Adw.ComboRow({
            model: langModel,
        });
        const currentLangSetting = settings.get_string('language');
        const initialIdx = Math.max(0, LANG_VALUES.indexOf(currentLangSetting));
        langRow.set_selected(initialIdx);
        generalGroup.add(langRow);
        page.add(generalGroup);

        // Top Bar group
        const topBarGroup = new Adw.PreferencesGroup();

        const flexRightRow = new Adw.SwitchRow();
        settings.bind('enable-panel-flex-right', flexRightRow, 'active', Gio.SettingsBindFlags.DEFAULT);
        topBarGroup.add(flexRightRow);

        const clockLeftRow = new Adw.SwitchRow();
        settings.bind('enable-clock-left', clockLeftRow, 'active', Gio.SettingsBindFlags.DEFAULT);
        topBarGroup.add(clockLeftRow);

        page.add(topBarGroup);

        // EvaDock group
        const dockGroup = new Adw.PreferencesGroup();

        const enableDockRow = new Adw.SwitchRow();
        settings.bind('enable-eva-dock', enableDockRow, 'active', Gio.SettingsBindFlags.DEFAULT);
        dockGroup.add(enableDockRow);

        const iconSizeRow = new Adw.SpinRow({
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

        // Theme & Studio group
        const themeGroup = new Adw.PreferencesGroup();

        const studioAvailable = GLib.file_test(EVA_THEME_BIN, GLib.FileTest.IS_EXECUTABLE);
        const previewExists = GLib.file_test(PREVIEW_PATH, GLib.FileTest.EXISTS);
        const themeRow = new Adw.ActionRow();

        const previewButton = new Gtk.Button({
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

        let updatingCombo = false;
        const applyTranslations = () => {
            const setting = settings.get_string('language');
            const lang = resolveLanguage(setting);
            const t = I18N[lang] || I18N.en;

            window.set_title(t.windowTitle);
            generalGroup.set_title(t.generalTitle);
            generalGroup.set_description(t.generalDesc);
            langRow.set_title(t.langTitle);
            langRow.set_subtitle(t.langSubtitle);

            const expectedIdx = Math.max(0, LANG_VALUES.indexOf(setting));
            if (langRow.get_selected() !== expectedIdx) {
                updatingCombo = true;
                langRow.set_selected(expectedIdx);
                updatingCombo = false;
            }
            if (langModel.get_string(0) !== t.langAuto) {
                updatingCombo = true;
                langModel.splice(0, 1, [t.langAuto]);
                if (langRow.get_selected() !== expectedIdx)
                    langRow.set_selected(expectedIdx);
                updatingCombo = false;
            }

            topBarGroup.set_title(t.topBarTitle);
            topBarGroup.set_description(t.topBarDesc);
            flexRightRow.set_title(t.flexRightTitle);
            flexRightRow.set_subtitle(t.flexRightSub);
            clockLeftRow.set_title(t.clockLeftTitle);
            clockLeftRow.set_subtitle(t.clockLeftSub);

            dockGroup.set_title(t.dockTitle);
            dockGroup.set_description(t.dockDesc);
            enableDockRow.set_title(t.enableDockTitle);
            enableDockRow.set_subtitle(t.enableDockSub);
            iconSizeRow.set_title(t.iconSizeTitle);
            iconSizeRow.set_subtitle(t.iconSizeSub);
            pressureRow.set_title(t.pressureTitle);
            pressureRow.set_subtitle(t.pressureSub);

            themeGroup.set_title(t.themeTitle);
            themeRow.set_title(t.activeThemeTitle);
            themeRow.set_subtitle(readActiveThemeSubtitle(t.defaultAdwaita));
            previewButton.set_label(studioAvailable ? t.openStudio : t.openPreview);
        };

        langRow.connect('notify::selected', () => {
            if (updatingCombo)
                return;
            const next = LANG_VALUES[langRow.get_selected()] ?? 'auto';
            if (settings.get_string('language') !== next)
                settings.set_string('language', next);
        });

        const langChangedId = settings.connect('changed::language', applyTranslations);
        window.connect('close-request', () => {
            if (langChangedId)
                settings.disconnect(langChangedId);
            return false;
        });

        applyTranslations();
    }
}
