'use strict';

var drivemindI18n = require('./i18n.cjs');
var activeLocale = 'ru';

/*
 * DriveMind native MGU UI.
 * The interface is rendered with the pinned MGU App Kit canvas API.
 * No live vehicle values or write capabilities are assumed here.
 */

var mgu = require('./kit/mgu');
var cbsParser = require('./vehicle-care-cbs.cjs');
var measurements = require('./measurements.cjs');

var WIDTH = 1600;
var HEIGHT = 520;

function safeLog(ctx, level, message) {
    var log = ctx && ctx.log;
    if (log && typeof log[level] === 'function') log[level](message);
}

function setting(ctx, key, fallback) {
    try {
        var value = ctx.settings.get(key);
        return value === undefined || value === null ? fallback : value;
    } catch (_) {
        return fallback;
    }
}

function palette(theme) {
    return {
        bg: theme.bg || '#101316',
        panel: '#1b2227',
        panelAlt: '#202a30',
        text: theme.text || '#edf2f4',
        dim: theme.dim || '#91a0a8',
        accent: theme.accent || '#79bde7',
        line: '#344149',
        warn: theme.warn || '#d8b77c',
        green: '#8ebca4'
    };
}

function text(cv, value, x, y, size, color, font) {
    cv.text(drivemindI18n.translate(value, activeLocale), x, y, size, color, { font: font || 'label' });
}

function card(cv, p, x, y, w, h, title, value, note, accent) {
    cv.fillRect(x, y, w, h, p.panel);
    cv.fillRect(x, y, 4, h, accent || p.accent);
    text(cv, title, x + 24, y + 34, 17, p.dim);
    text(cv, value, x + 24, y + 82, 27, p.text, 'bold');
    if (note) text(cv, note, x + 24, y + h - 22, 14, p.dim);
}

function base(ctx, screen, title, subtitle) {
    activeLocale = drivemindI18n.resolveLocale(setting(ctx, 'language', 'ru'));
    var cv = ctx.canvas(WIDTH, HEIGHT);
    var p = palette(ctx.theme());
    cv.clear(p.bg);
    cv.fillRect(0, 0, WIDTH, HEIGHT, p.bg);
    text(cv, 'DRIVEMIND', 64, 48, 18, p.accent, 'bold');
    text(cv, title, 64, 96, 31, p.text, 'bold');
    text(cv, subtitle, 66, 126, 15, p.dim);
    cv.fillRect(64, 146, 1472, 1, p.line);
    text(cv, 'BMW MGU  ·  iDRIVE', 64, 496, 12, p.dim);
    text(cv, screen, 1536, 496, 12, p.dim);
    return { cv: cv, p: p };
}

function renderMain(ctx) {
    var view = base(ctx, '01 / 12', 'DriveMind', 'Персональный помощник для вашего BMW');
    var cv = view.cv, p = view.p;
    cv.fillRect(64, 158, 1472, 132, p.panelAlt);
    cv.fillRect(64, 158, 5, 132, p.accent);
    text(cv, 'ЦЕЛЕВОЙ ПРОФИЛЬ', 92, 190, 13, p.dim, 'bold');
    text(cv, 'BMW 330i xDrive', 92, 228, 29, p.text, 'bold');
    text(cv, 'G20  ·  2022  ·  iDrive 7 / MGU  ·  VIN не подтверждён', 94, 255, 15, p.dim);
    var language = setting(ctx, 'language', 'ru');
    var units = setting(ctx, 'units', 'metric');
    text(cv, 'ЯЗЫК', 910, 194, 14, p.dim);
    text(cv, language === 'en' ? 'English' : language === 'system' ? 'Автоматически' : 'Русский', 1010, 194, 14, p.text);
    text(cv, 'ЕДИНИЦЫ ИЗМЕРЕНИЯ', 910, 222, 14, p.dim);
    text(cv, units === 'imperial' ? 'mi · mph · °F' : 'км · км/ч · °C', 1110, 222, 14, p.text);
    text(cv, 'АДАПТАЦИЯ', 910, 254, 14, p.dim);
    text(cv, 'ОЖИДАЕТ ПРОВЕРКИ', 1030, 254, 14, p.warn);
    var tiles = [
        ['МОЙ BMW', 'Vehicle DNA', 'Комплектация и функции', p.accent],
        ['КОМФОРТ', 'Comfort DNA', 'Профили и настройки', p.green],
        ['ОБСЛУЖИВАНИЕ', 'Vehicle Care', 'Сервис и забота', p.accent],
        ['ОПЫТ ВОЖДЕНИЯ', 'Driving Experience', 'Поездки и статистика', p.accent]
    ];
    tiles.forEach(function (item, index) {
        var x = 64 + index * 370;
        cv.fillRect(x, 316, 350, 144, p.panel);
        cv.fillRect(x, 316, 350, 3, item[3]);
        text(cv, '0' + (index + 1), x + 22, 344, 13, item[3], 'bold');
        text(cv, item[0], x + 22, 382, 21, p.text, 'bold');
        text(cv, item[1], x + 22, 408, 15, p.dim);
        text(cv, item[2], x + 22, 440, 14, p.dim);
    });
    text(cv, 'ФУНКЦИИ ПОКАЗЫВАЮТСЯ ПОСЛЕ ПРОВЕРКИ СОВМЕСТИМОСТИ', 66, 474, 12, p.dim);
    return ctx.ui.image('MAIN_GFX', cv);
}function renderProfile(ctx) {
    var view = base(ctx, '02 / 12', 'Профиль водителя', 'Ваши предпочтения, сценарии и индивидуальные настройки.');
    var cv = view.cv, p = view.p;
    var learning = setting(ctx, 'learningEnabled', true);
    var automation = setting(ctx, 'automaticExecutionEnabled', true);
    card(cv, p, 64, 174, 700, 126, 'МОЙ ПРОФИЛЬ', 'Основной водитель', 'Настройки сохраняются в профиле этого автомобиля.', p.accent);
    card(cv, p, 792, 174, 744, 126, 'ОБУЧЕНИЕ', learning ? 'Активно' : 'Приостановлено',
        learning ? 'Учитываются только повторяющиеся наблюдения.' : 'Новые привычки не выводятся.', learning ? p.green : p.dim);
    card(cv, p, 64, 318, 700, 126, 'АВТОМАТИЗАЦИЯ', automation ? 'Разрешена настройкой' : 'Отключена',
        'Разрешение владельца не заменяет проверку возможностей автомобиля.', automation ? p.accent : p.dim);
    card(cv, p, 792, 318, 744, 126, 'ПРИОРИТЕТ НАСТРОЕК', 'Ручные настройки важнее',
        'Неизвестные функции остаются скрытыми или доступны только для чтения.', p.green);
    return ctx.ui.image('PROFILE_GFX', cv);
}function renderProfileMore(ctx) {
    var view = base(ctx, '03 / 12', 'Дополнительные разделы', 'Автомобиль, поездки и контроль функций.');
    var cv = view.cv, p = view.p;
    card(cv, p, 64, 178, 468, 150, 'АВТОМАТИЗАЦИЯ', 'Под защитой', 'Только рекомендации до проверки адаптеров.', p.warn);
    card(cv, p, 566, 178, 468, 150, 'ИСТОРИЯ', 'Журнал решений', 'Прозрачность источников и результатов.', p.accent);
    card(cv, p, 1068, 178, 468, 150, 'DRIVING EXPERIENCE', 'Ощущение автомобиля', 'Поездки появятся после подключения источника.', p.dim);
    cv.fillRect(64, 358, 1472, 92, p.panel);
    text(cv, 'НАВИГАЦИЯ', 90, 394, 14, p.dim, 'bold');
    text(cv, 'Выберите нужный раздел штатными кнопками MGU.', 90, 428, 21, p.text);
    return ctx.ui.image('PROFILE_MORE_GFX', cv);
}

function renderScenarios(ctx) {
    var view = base(ctx, '04 / 12', 'Персональные сценарии', 'Сценарии будут адаптироваться к вашим привычкам.');
    var cv = view.cv, p = view.p;
    card(cv, p, 64, 178, 700, 132, 'УТРЕННИЙ ВЫЕЗД', 'Не настроен', 'Ожидает предпочтений и проверенного контекста.');
    card(cv, p, 792, 178, 744, 132, 'ПОВСЕДНЕВНАЯ ПОЕЗДКА', 'Не настроена', 'Автоматическое выполнение пока недоступно.');
    cv.fillRect(64, 338, 1472, 112, p.panel);
    text(cv, 'БЕЗОПАСНОСТЬ', 90, 376, 14, p.dim, 'bold');
    text(cv, 'Если источник данных или действие не подтверждены — только рекомендация.', 90, 418, 22, p.text);
    return ctx.ui.image('SCENARIOS_GFX', cv);
}

function renderLearning(ctx) {
    var view = base(ctx, '05 / 12', 'Изучение привычек', 'DriveMind формирует профиль постепенно и объяснимо.');
    var cv = view.cv, p = view.p;
    var enabled = setting(ctx, 'learningEnabled', true);
    card(cv, p, 64, 178, 700, 132, 'СОСТОЯНИЕ ОБУЧЕНИЯ', enabled ? 'Активно' : 'Приостановлено',
        enabled ? 'Нужны повторяющиеся согласованные наблюдения.' : 'Обучение отключено в настройках.', enabled ? p.green : p.dim);
    card(cv, p, 792, 178, 744, 132, 'ПОРОГ ДОВЕРИЯ', '3 наблюдения / 7 дней',
        'Минимум для первичного вывода устойчивого предпочтения.', p.accent);
    cv.fillRect(64, 338, 1472, 112, p.panel);
    text(cv, 'КОНТРОЛЬ ВЛАДЕЛЬЦА', 90, 376, 14, p.dim, 'bold');
    text(cv, 'Обучение можно отключить, а изученные данные — удалить.', 90, 418, 23, p.text);
    return ctx.ui.image('LEARNING_GFX', cv);
}

function renderAutomation(ctx) {
    var view = base(ctx, '06 / 12', 'Автоматизация', 'Максимальный режим включается только в пределах проверенных возможностей.');
    var cv = view.cv, p = view.p;
    var enabled = setting(ctx, 'automaticExecutionEnabled', true);
    card(cv, p, 64, 178, 700, 132, 'РАЗРЕШЕНИЕ ВЛАДЕЛЬЦА', enabled ? 'Включено' : 'Отключено',
        'Это настройка предпочтения, а не подтверждение доступности команд.', enabled ? p.accent : p.dim);
    card(cv, p, 792, 178, 744, 132, 'АДАПТЕРЫ АВТОМОБИЛЯ', 'Не подтверждены',
        'Реальные команды не отправляются.', p.warn);
    cv.fillRect(64, 338, 1472, 112, p.panel);
    text(cv, 'ЗАЩИТНЫЕ ОГРАНИЧЕНИЯ', 90, 376, 14, p.dim, 'bold');
    text(cv, 'Неизвестное состояние движения или неподтверждённая функция блокируют действие.', 90, 418, 21, p.text);
    return ctx.ui.image('AUTOMATION_GFX', cv);
}

function renderHistory(ctx) {
    var view = base(ctx, '07 / 12', 'История действий', 'Прозрачный журнал решений и результатов.');
    var cv = view.cv, p = view.p;
    cv.fillRect(64, 178, 1472, 190, p.panel);
    text(cv, 'ПОКА НЕТ ЗАПИСЕЙ', 96, 232, 15, p.dim, 'bold');
    text(cv, 'История появится после подключения Core и подтверждённых адаптеров.', 96, 282, 24, p.text);
    text(cv, 'Каждая запись будет содержать причину, источник данных и результат адаптера.', 96, 326, 16, p.dim);
    cv.fillRect(64, 394, 1472, 56, p.panelAlt);
    text(cv, 'Демонстрационные события не выдаются за реальные действия автомобиля.', 90, 430, 16, p.dim);
    return ctx.ui.image('HISTORY_GFX', cv);
}

function renderVehicleDna(ctx) {
    var view = base(ctx, '08 / 12', 'Мой BMW · Vehicle DNA', 'Профиль автомобиля и проверка доступных возможностей.');
    var cv = view.cv, p = view.p;
    card(cv, p, 64, 174, 470, 126, 'ЭТАЛОННЫЙ ПРОФИЛЬ', 'BMW 330i xDrive', 'G20 · 2022 · рынок США · не VIN-проверен', p.accent);
    card(cv, p, 566, 174, 470, 126, 'ПЛАТФОРМА', 'iDrive 7 / MGU', 'Конфигурация мультимедийной системы', p.accent);
    card(cv, p, 1068, 174, 468, 126, 'СОВМЕСТИМОСТЬ', 'Проверка ожидается', 'VIN и комплектация ещё не подтверждены', p.warn);
    var items = [
        ['КОМПЛЕКТАЦИЯ', 'Требует проверки'],
        ['ДОСТУПНЫЕ ФУНКЦИИ', 'Только подтверждённые'],
        ['МУЛЬТИМЕДИА И НАВИГАЦИЯ', 'По конфигурации MGU'],
        ['КЛИМАТ И СИДЕНЬЯ', 'По комплектации'],
        ['СОСТОЯНИЕ АВТОМОБИЛЯ', 'Источник не подключён'],
        ['ОБНОВЛЕНИЯ И СОВМЕСТИМОСТЬ', 'Проверка версии']
    ];
    items.forEach(function (item, index) {
        var col = index % 3, row = Math.floor(index / 3);
        var x = 64 + col * 502, y = 318 + row * 80;
        cv.fillRect(x, y, 468, 66, p.panel);
        cv.fillRect(x, y, 4, 66, p.dim);
        text(cv, item[0], x + 24, y + 25, 14, p.dim);
        text(cv, item[1], x + 24, y + 51, 18, p.text, 'bold');
    });
    return ctx.ui.image('VEHICLE_DNA_GFX', cv);
}var cbsState = {
    enabled: false, available: false, loading: false, error: null,
    receivedAt: null, serviceItems: [], nextService: null, subscription: null
};

function renderVehicleCare(ctx) {
    if (cbsState.subscription) cbsState.available = !!cbsState.subscription.available;
    var view = base(ctx, '10 / 12', 'Обслуживание · Vehicle Care', 'Сервисная история и подтверждённые данные BMW CBS.');
    var cv = view.cv, p = view.p;
    var enabled = !!setting(ctx, 'vehicleCareCbsProbe', false);
    var provider = cbsState.error ? 'Ошибка источника' :
        cbsState.receivedAt ? 'Данные получены' :
        cbsState.available ? 'Источник доступен' :
        cbsState.loading ? 'Подключение...' :
        enabled ? 'Ожидание ответа BMW' : 'Не подключено';
    var summary = cbsState.nextService;
    var summaryText = summary && (summary.name || summary.distance || summary.date)
        ? [summary.name, summary.distance, summary.date].filter(Boolean).join(' · ')
        : 'Нет подтверждённых данных о ТО';
    var received = cbsState.receivedAt
        ? (function () { var d = new Date(cbsState.receivedAt); return String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0'); })()
        : '—';
    card(cv, p, 64, 174, 1472, 112, 'СЛЕДУЮЩЕЕ ТО', summary && summary.name ? summary.name : 'Нет данных',
        summaryText, summary && summary.color === 1 ? p.warn : p.green);
    card(cv, p, 64, 310, 700, 128, 'BMW CBS · READ ONLY', provider,
        enabled ? (cbsState.error || 'Экспериментальный источник включён вручную.') : 'Подписка выключена; автомобиль не опрашивается.', enabled ? p.warn : p.dim);
    card(cv, p, 792, 310, 744, 128, 'ИСТОРИЯ ОБСЛУЖИВАНИЯ', String(cbsState.serviceItems.length) + ' записей',
        cbsState.receivedAt ? 'Последний ответ: ' + received : 'Полученных CBS-записей пока нет.', p.accent);
    text(cv, 'CBS — только чтение. Введённые владельцем записи будут отмечены отдельно.', 66, 478, 13, p.dim);
    return ctx.ui.image('VEHICLE_CARE_GFX', cv);
}function renderDrivingExperience(ctx) {
    var view = base(ctx, '11 / 12', 'Опыт вождения · Driving Experience', 'Поездки, статистика и персональные наблюдения.');
    var cv = view.cv, p = view.p;
    card(cv, p, 64, 174, 700, 132, 'ПОСЛЕДНЯЯ ПОЕЗДКА', 'Нет данных', 'Источник поездок не подключён.', p.warn);
    card(cv, p, 792, 174, 744, 132, 'СРЕДНИЙ РАСХОД', measurements.formatFuelConsumptionLPer100Km(null, activeLocale, setting(ctx, 'units', 'metric')), 'Показатель появится после подключения источника.', p.dim);
    card(cv, p, 64, 326, 700, 118, 'СТАТИСТИКА ПОЕЗДОК', 'Ожидает данных', 'Только verified vehicle adapter.', p.accent);
    card(cv, p, 792, 326, 744, 118, 'ИСТОРИЯ', 'Пока нет записей', 'Поездки не имитируются и не создаются автоматически.', p.dim);
    text(cv, 'Без рейтингов водителя и без сохранения маршрутов по умолчанию.', 66, 478, 13, p.dim);
    return ctx.ui.image('DRIVING_EXPERIENCE_GFX', cv);
}function renderComfortDna(ctx) {
    var profile = setting(ctx, 'comfortProfile', 'morning');
    var climate = setting(ctx, 'comfortClimate', 'balanced');
    var media = setting(ctx, 'comfortMedia', 'last_source');
    var navigation = setting(ctx, 'comfortNavigation', 'fastest');
    var profileNames = { morning: 'Утро', evening: 'Вечер', commute: 'Повседневная поездка', long_trip: 'Длительная поездка', seasonal: 'Сезонный', custom: 'Мой профиль' };
    var climateNames = { balanced: 'Сбалансированный', warm: 'Теплее', cool: 'Прохладнее', manual: 'Без предпочтения' };
    var mediaNames = { last_source: 'Последний', radio: 'Радио', streaming: 'Стриминг', silent: 'Без звука' };
    var navigationNames = { fastest: 'Быстрый', balanced: 'Баланс', avoid_tolls: 'Без платных', no_preference: 'Не задано' };
    var view = base(ctx, '09 / 12', 'Комфорт · Comfort DNA', 'Индивидуальные профили и настройки предпочтений.');
    var cv = view.cv, p = view.p;
    var profiles = [
        ['УТРО', '01', profile === 'morning'],
        ['ВЕЧЕР', '02', profile === 'evening'],
        ['ПОЕЗДКА', '03', profile === 'commute'],
        ['ДАЛЬНЯЯ', '04', profile === 'long_trip']
    ];
    profiles.forEach(function (item, index) {
        var x = 64 + index * 370;
        cv.fillRect(x, 174, 350, 112, item[2] ? p.panelAlt : p.panel);
        cv.fillRect(x, 174, 350, 3, item[2] ? p.accent : p.line);
        text(cv, item[1], x + 24, 222, 28, item[2] ? p.accent : p.dim, 'bold');
        text(cv, item[0], x + 76, 222, 18, p.text, 'bold');
        if (item[2]) text(cv, 'АКТИВЕН', x + 76, 254, 12, p.green);
    });
    card(cv, p, 64, 310, 470, 126, 'АКТИВНЫЙ ПРОФИЛЬ', profileNames[profile] || 'Неизвестный профиль', 'Локальное предпочтение владельца.', p.green);
    card(cv, p, 566, 310, 470, 126, 'КЛИМАТ', climateNames[climate] || 'Не задано', 'Настройка предпочтения.', p.accent);
    card(cv, p, 1068, 310, 468, 126, 'МУЛЬТИМЕДИА / НАВИГАЦИЯ', (mediaNames[media] || '—') + ' / ' + (navigationNames[navigation] || '—'), 'Без отправки команд автомобилю.', p.accent);
    text(cv, 'Выбор профиля сохраняется в настройках приложения MGU.', 66, 478, 13, p.dim);
    return ctx.ui.image('COMFORT_DNA_GFX', cv);
}function renderSettings(ctx) {
    var view = base(ctx, '12 / 12', 'Настройки DriveMind', 'Язык, единицы измерения и персональные функции.');
    var cv = view.cv, p = view.p;
    var language = setting(ctx, 'language', 'ru');
    var units = setting(ctx, 'units', 'metric');
    var learning = setting(ctx, 'learningEnabled', true);
    var automation = setting(ctx, 'automaticExecutionEnabled', true);
    var languageLabel = language === 'en' ? 'English' : language === 'system' ? 'Автоматически' : 'Русский';
    var unitsLabel = units === 'imperial' ? 'mi · mph · °F' : 'км · км/ч · °C';
    card(cv, p, 64, 174, 700, 126, 'ЯЗЫК / LANGUAGE', languageLabel, 'Изменяется в настройках приложения MGU.', p.accent);
    card(cv, p, 792, 174, 744, 126, 'ЕДИНИЦЫ ИЗМЕРЕНИЯ', unitsLabel, 'Форматирование применяется только к показателям с подтверждёнными исходными единицами.', p.accent);
    card(cv, p, 64, 318, 700, 126, 'ИЗУЧЕНИЕ ПРИВЫЧЕК', learning ? 'Включено' : 'Отключено', 'Учитываются только повторяющиеся наблюдения.', learning ? p.green : p.dim);
    card(cv, p, 792, 318, 744, 126, 'АВТОМАТИЗАЦИЯ', automation ? 'Разрешена настройкой' : 'Отключена', 'Разрешение не подтверждает доступность команд автомобиля.', automation ? p.warn : p.dim);
    return ctx.ui.image('SETTINGS_GFX', cv);
}

mgu.run({
    async start(ctx) {
        var ui = ctx.ui;
        var cbsGeneration = 0;
        var cbsSubscription = null;
        cbsState = {
            enabled: false, available: false, loading: false, error: null,
            receivedAt: null, serviceItems: [], nextService: null, subscription: null
        };

        async function configureCbsProbe(enabled) {
            var generation = ++cbsGeneration;
            if (cbsSubscription && typeof cbsSubscription.shutdown === 'function') {
                try { await cbsSubscription.shutdown(); } catch (_) {}
            }
            cbsSubscription = null;
            cbsState = {
                enabled: !!enabled, available: false, loading: !!enabled, error: null,
                receivedAt: null, serviceItems: [], nextService: null, subscription: null
            };
            if (!enabled) return;
            if (!ctx.signals || typeof ctx.signals.watch !== 'function') {
                cbsState.loading = false;
                cbsState.error = 'SOME/IP API недоступен в этом runtime';
                return;
            }
            try {
                var subscription = await ctx.signals.watch(
                    'de.bmw.infotainment.KombiInterface_2',
                    '1',
                    {
                        cbsDataServiceList: function (value) {
                            if (generation !== cbsGeneration) return;
                            cbsState.serviceItems = cbsParser.parseServiceList(value);
                            cbsState.receivedAt = Date.now();
                        },
                        cbsDataSBA: function (value) {
                            if (generation !== cbsGeneration) return;
                            cbsState.nextService = cbsParser.parseNextService(value);
                            cbsState.receivedAt = Date.now();
                        }
                    },
                    ctx.log
                );
                if (generation !== cbsGeneration) {
                    if (subscription && typeof subscription.shutdown === 'function') await subscription.shutdown();
                    return;
                }
                cbsSubscription = subscription;
                cbsState.subscription = subscription;
                cbsState.available = !!(subscription && subscription.available);
                cbsState.error = subscription && subscription.error ? String(subscription.error) : null;
                cbsState.loading = false;
            } catch (error) {
                if (generation !== cbsGeneration) return;
                cbsState.loading = false;
                cbsState.error = String(error);
                safeLog(ctx, 'warn', 'BMW CBS read-only probe: ' + error);
            }
        }

        if (ctx.settings && typeof ctx.settings.onChange === 'function') {
            ctx.settings.onChange(function (key, value) {
                if (key === 'vehicleCareCbsProbe') configureCbsProbe(!!value);
            });
        }
        configureCbsProbe(!!setting(ctx, 'vehicleCareCbsProbe', false));

        var renderers = {
            MAIN: renderMain,
            PROFILE: renderProfile,
            PROFILE_MORE: renderProfileMore,
            SCENARIOS: renderScenarios,
            LEARNING: renderLearning,
            AUTOMATION: renderAutomation,
            HISTORY: renderHistory,
            VEHICLE_DNA: renderVehicleDna,
            COMFORT_DNA: renderComfortDna,
            VEHICLE_CARE: renderVehicleCare,
            DRIVING_EXPERIENCE: renderDrivingExperience,
            SETTINGS: renderSettings
        };

        Object.keys(renderers).forEach(function (screen) {
            ctx.loop(screen, 10, function () {
                return renderers[screen](ctx);
            });
        });

        function navigate(buttonId, screen) {
            ui.onClick(buttonId, function () { return ui.open(screen); });
        }

        navigate('BTN_PROFILE', 'PROFILE');
        navigate('BTN_SCENARIOS', 'SCENARIOS');
        navigate('BTN_LEARNING', 'LEARNING');
        navigate('BTN_SETTINGS', 'SETTINGS');
        navigate('SETTINGS_HOME', 'MAIN');

        navigate('PROFILE_COMFORT_DNA', 'COMFORT_DNA');
        navigate('COMFORT_DNA_PROFILE', 'PROFILE');
        navigate('COMFORT_DNA_HOME', 'MAIN');
        navigate('PROFILE_VEHICLE_DNA', 'VEHICLE_DNA');
        navigate('PROFILE_VEHICLE_CARE', 'VEHICLE_CARE');
        navigate('VEHICLE_CARE_PROFILE', 'PROFILE');
        navigate('VEHICLE_CARE_HOME', 'MAIN');
        navigate('DRIVING_EXPERIENCE_PROFILE', 'PROFILE');
        navigate('DRIVING_EXPERIENCE_HOME', 'MAIN');
        navigate('VEHICLE_DNA_PROFILE', 'PROFILE');
        navigate('VEHICLE_DNA_HOME', 'MAIN');
        navigate('PROFILE_MORE', 'PROFILE_MORE');
        navigate('MORE_AUTOMATION', 'AUTOMATION');
        navigate('MORE_HISTORY', 'HISTORY');
        navigate('MORE_DRIVING_EXPERIENCE', 'DRIVING_EXPERIENCE');
        navigate('MORE_PROFILE', 'PROFILE');
        navigate('PROFILE_HOME', 'MAIN');

        navigate('SCENARIOS_PROFILE', 'PROFILE');
        navigate('SCENARIOS_LEARNING', 'LEARNING');
        navigate('SCENARIOS_HOME', 'MAIN');

        navigate('LEARNING_PROFILE', 'PROFILE');
        navigate('LEARNING_SCENARIOS', 'SCENARIOS');
        navigate('LEARNING_HOME', 'MAIN');

        navigate('AUTOMATION_PROFILE', 'PROFILE');
        navigate('AUTOMATION_HISTORY', 'HISTORY');
        navigate('AUTOMATION_HOME', 'MAIN');

        navigate('HISTORY_AUTOMATION', 'AUTOMATION');
        navigate('HISTORY_PROFILE', 'PROFILE');
        navigate('HISTORY_HOME', 'MAIN');

        safeLog(ctx, 'info', 'DriveMind native canvas UI started. Vehicle telemetry and action adapters remain unconfigured.');
        await ui.open('MAIN');
    }
});
