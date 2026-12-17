'use strict';

/*
 * DriveMind native MGU UI.
 * The interface is rendered with the pinned MGU App Kit canvas API.
 * No live vehicle values or write capabilities are assumed here.
 */

var mgu = require('./kit/mgu');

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
    cv.text(String(value), x, y, size, color, { font: font || 'label' });
}

function card(cv, p, x, y, w, h, title, value, note, accent) {
    cv.fillRect(x, y, w, h, p.panel);
    cv.fillRect(x, y, 4, h, accent || p.accent);
    text(cv, title, x + 24, y + 34, 17, p.dim);
    text(cv, value, x + 24, y + 82, 27, p.text, 'bold');
    if (note) text(cv, note, x + 24, y + h - 22, 14, p.dim);
}

function base(ctx, screen, title, subtitle) {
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
    var view = base(ctx, '01 / 11', 'Ваш персональный помощник', 'Спокойный интерфейс. Только подтверждённые данные.');
    var cv = view.cv, p = view.p;
    cv.fillRect(64, 174, 1472, 116, p.panelAlt);
    cv.fillRect(64, 174, 4, 116, p.accent);
    text(cv, 'СОСТОЯНИЕ СИСТЕМЫ', 92, 210, 14, p.dim, 'bold');
    text(cv, 'Ожидает подключения автомобиля', 92, 252, 27, p.text, 'bold');
    text(cv, 'Данные автомобиля и доступные функции пока не подтверждены.', 92, 278, 14, p.dim);
    card(cv, p, 64, 314, 468, 150, 'ПРОФИЛЬ ВОДИТЕЛЯ', 'Ваши предпочтения', 'Ручные настройки имеют приоритет.');
    card(cv, p, 566, 314, 468, 150, 'ПЕРСОНАЛЬНЫЕ СЦЕНАРИИ', 'Готовы к настройке', 'Никакие команды автомобилю не отправляются.');
    card(cv, p, 1068, 314, 468, 150, 'АВТОМАТИЗАЦИЯ', 'Под защитой', 'Исполнение ждёт проверенных адаптеров.', p.warn);
    return ctx.ui.image('MAIN_GFX', cv);
}

function renderProfile(ctx) {
    var view = base(ctx, '02 / 11', 'Профиль водителя', 'Настройки владельца и устойчивые привычки.');
    var cv = view.cv, p = view.p;
    var learning = setting(ctx, 'learningEnabled', true);
    var automation = setting(ctx, 'automaticExecutionEnabled', true);
    card(cv, p, 64, 178, 700, 132, 'ИЗУЧЕНИЕ ПРИВЫЧЕК', learning ? 'Включено' : 'Выключено',
        learning ? 'Учитываются только повторяющиеся наблюдения.' : 'Новые привычки не выводятся.', learning ? p.green : p.dim);
    card(cv, p, 792, 178, 744, 132, 'РЕЖИМ АВТОМАТИЗАЦИИ', automation ? 'Максимальный' : 'Отключён',
        'Разрешение владельца не заменяет проверку возможностей автомобиля.', automation ? p.accent : p.dim);
    cv.fillRect(64, 338, 1472, 112, p.panel);
    text(cv, 'ПРИНЦИП ПРИОРИТЕТА', 90, 376, 14, p.dim, 'bold');
    text(cv, 'Ваши ручные настройки всегда важнее автоматически изученных.', 90, 418, 23, p.text);
    return ctx.ui.image('PROFILE_GFX', cv);
}

function renderProfileMore(ctx) {
    var view = base(ctx, '03 / 11', 'Дополнительные разделы', 'Автомобиль, поездки и контроль функций.');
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
    var view = base(ctx, '04 / 11', 'Персональные сценарии', 'Сценарии будут адаптироваться к вашим привычкам.');
    var cv = view.cv, p = view.p;
    card(cv, p, 64, 178, 700, 132, 'УТРЕННИЙ ВЫЕЗД', 'Не настроен', 'Ожидает предпочтений и проверенного контекста.');
    card(cv, p, 792, 178, 744, 132, 'ПОВСЕДНЕВНАЯ ПОЕЗДКА', 'Не настроена', 'Автоматическое выполнение пока недоступно.');
    cv.fillRect(64, 338, 1472, 112, p.panel);
    text(cv, 'БЕЗОПАСНОСТЬ', 90, 376, 14, p.dim, 'bold');
    text(cv, 'Если источник данных или действие не подтверждены — только рекомендация.', 90, 418, 22, p.text);
    return ctx.ui.image('SCENARIOS_GFX', cv);
}

function renderLearning(ctx) {
    var view = base(ctx, '05 / 11', 'Изучение привычек', 'DriveMind формирует профиль постепенно и объяснимо.');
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
    var view = base(ctx, '06 / 11', 'Автоматизация', 'Максимальный режим включается только в пределах проверенных возможностей.');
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
    var view = base(ctx, '07 / 11', 'История действий', 'Прозрачный журнал решений и результатов.');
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
    var view = base(ctx, '08 / 11', 'Vehicle DNA · возможности BMW', 'Каталог комплектации и функций. Пока нет подтверждённых данных автомобиля.');
    var cv = view.cv, p = view.p;
    var items = [
        ['КОМПЛЕКТАЦИЯ', 'Не подтверждена'],
        ['КЛИМАТ И СИДЕНЬЯ', 'Ожидает проверки'],
        ['МУЛЬТИМЕДИА И НАВИГАЦИЯ', 'Ожидает проверки'],
        ['ПОДСВЕТКА И КОМФОРТ', 'Ожидает проверки'],
        ['СОСТОЯНИЕ АВТОМОБИЛЯ', 'Источник не подключён'],
        ['РЕЖИМЫ ДВИЖЕНИЯ', 'Только справочная информация']
    ];
    items.forEach(function (item, index) {
        var col = index % 3, row = Math.floor(index / 3);
        card(cv, p, 64 + col * 502, 174 + row * 142, 468, 122, item[0], item[1], 'Статус: не проверено', p.warn);
    });
    cv.fillRect(64, 468, 1472, 1, p.line);
    text(cv, 'DriveMind не активирует скрытые функции и не выполняет кодирование блоков.', 66, 496, 14, p.dim);
    return ctx.ui.image('VEHICLE_DNA_GFX', cv);
}



var cbsState = {
    enabled: false, available: false, loading: false, error: null,
    receivedAt: null, serviceItems: [], nextService: null
};

function findObjectWithKey(value, key) {
    if (!value || typeof value !== 'object') return null;
    if (Object.prototype.hasOwnProperty.call(value, key)) return value;
    var keys = Object.keys(value);
    for (var i = 0; i < keys.length; i++) {
        var found = findObjectWithKey(value[keys[i]], key);
        if (found) return found;
    }
    return null;
}

function cbsScalar(value) {
    if (value === undefined || value === null) return '';
    if (typeof value === 'string' || typeof value === 'number' || typeof value === 'boolean') return String(value);
    if (Array.isArray(value)) return value.length ? cbsScalar(value[0]) : '';
    if (typeof value === 'object') {
        if (Object.prototype.hasOwnProperty.call(value, 'value')) return cbsScalar(value.value);
        var keys = Object.keys(value);
        if (keys.length === 1) return cbsScalar(value[keys[0]]);
    }
    return '';
}

function cbsColor(value) {
    var raw = cbsScalar(value).toUpperCase();
    var names = { DEFAULT: 0, RED: 1, YELLOW: 2, GREEN: 3, ORANGE: 4 };
    if (Object.prototype.hasOwnProperty.call(names, raw)) return names[raw];
    var n = Number(raw);
    return Number.isInteger(n) && n >= 0 && n <= 4 ? n : null;
}

function parseCbsServiceList(value) {
    var items = Array.isArray(value) ? value : null;
    if (!items && value && typeof value === 'object') {
        if (Array.isArray(value.cbsDataServiceList)) items = value.cbsDataServiceList;
        else if (Array.isArray(value.value)) items = value.value;
    }
    if (!items) {
        var one = findObjectWithKey(value, 'cBSIdentifier');
        items = one ? [one] : [];
    }
    return items.map(function (entry) {
        var source = findObjectWithKey(entry, 'cBSIdentifier') || entry || {};
        var name = cbsScalar(source.cBSServcieName || source.cBSServiceName);
        if (!name) {
            var nameOwner = findObjectWithKey(entry, 'cBSServiceName') || findObjectWithKey(entry, 'cBSServcieName');
            if (nameOwner) name = cbsScalar(nameOwner.cBSServiceName || nameOwner.cBSServcieName);
        }
        return {
            id: cbsScalar(source.cBSIdentifier),
            name: name,
            distance: cbsScalar(source.cBSServiceWay),
            date: cbsScalar(source.cBSServiceDate),
            color: cbsColor(source.cBSColor)
        };
    }).filter(function (item) { return item.name.length > 0; }).slice(0, 40);
}

function parseCbsNextService(value) {
    var source = findObjectWithKey(value, 'cBSDataSBAText') || {};
    return {
        name: cbsScalar(source.cBSDataSBAText),
        distance: cbsScalar(source.cBSDataSBADistance),
        date: cbsScalar(source.cBSDataSBADate),
        color: cbsColor(source.cBSDataSBAColor)
    };
}

function cbsStatusLabel(code) {
    if (code === 1) return 'ТРЕБУЕТСЯ СЕЙЧАС';
    if (code === 2 || code === 4) return 'СКОРО';
    if (code === 3) return 'OK · ПО ДАННЫМ CBS';
    return 'СТАТУС НЕИЗВЕСТЕН';
}

function renderVehicleCare(ctx) {
    if (cbsState.subscription) cbsState.available = !!cbsState.subscription.available;
    var view = base(ctx, '10 / 11', 'Vehicle Care · забота об автомобиле', 'BMW CBS — опциональный read-only источник; совместимость с вашим G20 ещё не подтверждена.');
    var cv = view.cv, p = view.p;
    var enabled = !!setting(ctx, 'vehicleCareCbsProbe', false);
    var provider = cbsState.error ? 'Ошибка источника' :
        cbsState.receivedAt ? 'Данные получены' :
        cbsState.available ? 'Источник доступен' :
        cbsState.loading ? 'Подключение...' :
        enabled ? 'Ожидание ответа BMW' : 'Выключено в настройках';
    var summary = cbsState.nextService;
    var summaryText = summary && (summary.name || summary.distance || summary.date)
        ? [summary.name, summary.distance, summary.date].filter(Boolean).join(' · ')
        : 'Нет данных о следующем обслуживании';
    var received = cbsState.receivedAt
        ? (function () { var d = new Date(cbsState.receivedAt); return String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0'); })()
        : '—';

    card(cv, p, 64, 174, 468, 128, 'BMW CBS · READ ONLY', provider,
        enabled ? (cbsState.error || 'Проба включается только вручную в настройках MGU.') : 'Подписка выключена; автомобиль не опрашивается.', enabled ? p.warn : p.dim);
    card(cv, p, 566, 174, 468, 128, 'СЛЕДУЮЩЕЕ ОБСЛУЖИВАНИЕ', summary && summary.name ? summary.name : 'Нет данных',
        summaryText, summary && summary.color === 1 ? p.warn : p.accent);
    card(cv, p, 1068, 174, 468, 128, 'ЗАПИСИ ОТ ПРИБОРНОЙ ПАНЕЛИ', String(cbsState.serviceItems.length),
        cbsState.receivedAt ? 'Последний ответ: ' + received : 'Полученных CBS-записей пока нет.', p.accent);

    cv.fillRect(64, 324, 1472, 132, p.panel);
    text(cv, 'ОБСЛУЖИВАНИЕ ПО ДАННЫМ BMW CBS', 90, 358, 14, p.dim, 'bold');
    if (!enabled) {
        text(cv, 'Включите экспериментальный read-only опрос в настройках приложения MGU.', 90, 408, 22, p.text);
    } else if (cbsState.error) {
        text(cv, 'Источник недоступен: ' + cbsState.error, 90, 408, 19, p.warn);
    } else if (!cbsState.serviceItems.length) {
        text(cv, cbsState.available ? 'Приборная панель доступна, но список CBS ещё не получен.' : 'Нет ответа от KombiInterface_2. Проверьте результат только на неподвижном автомобиле.', 90, 408, 18, p.dim);
    } else {
        cbsState.serviceItems.slice(0, 3).forEach(function (item, index) {
            var y = 390 + index * 23;
            var status = cbsStatusLabel(item.color);
            text(cv, item.name, 90, y, 17, p.text, 'bold');
            text(cv, [item.distance, item.date, status].filter(Boolean).join('  ·  '), 1530, y, 15, item.color === 1 ? p.warn : p.dim);
        });
    }
    cv.fillRect(64, 468, 1472, 1, p.line);
    text(cv, 'Проба по KombiInterface_2 · только чтение · данные и статусы требуют проверки на G20 2022 US.', 66, 496, 13, p.dim);
    return ctx.ui.image('VEHICLE_CARE_GFX', cv);
}

function renderDrivingExperience(ctx) {
    var view = base(ctx, '11 / 11', 'Driving Experience · ощущение автомобиля', 'История поездок и динамика — только по проверенным данным.');
    var cv = view.cv, p = view.p;
    card(cv, p, 64, 178, 468, 142, 'ПОЕЗДКИ', 'Нет данных', 'Источник поездок не подключён.', p.warn);
    card(cv, p, 566, 178, 468, 142, 'ОБЩАЯ ДИСТАНЦИЯ', '—', 'Будет рассчитана по подтверждённым поездкам.', p.dim);
    card(cv, p, 1068, 178, 468, 142, 'СРЕДНЯЯ СКОРОСТЬ', '—', 'Показатель пока недоступен.', p.dim);
    cv.fillRect(64, 350, 1472, 100, p.panel);
    text(cv, 'БЕЗ ОЦЕНОК ВОДИТЕЛЯ', 90, 388, 14, p.dim, 'bold');
    text(cv, 'Нет рейтингов стиля вождения, опасных советов или сохранения маршрута по умолчанию.', 90, 426, 20, p.text);
    return ctx.ui.image('DRIVING_EXPERIENCE_GFX', cv);
}

function renderComfortDna(ctx) {
    var profile = setting(ctx, 'comfortProfile', 'morning');
    var climate = setting(ctx, 'comfortClimate', 'balanced');
    var media = setting(ctx, 'comfortMedia', 'last_source');
    var navigation = setting(ctx, 'comfortNavigation', 'fastest');
    var profileNames = {
        morning: 'Утро', evening: 'Вечер', commute: 'Повседневная поездка',
        long_trip: 'Длительная поездка', seasonal: 'Сезонный', custom: 'Мой профиль'
    };
    var climateNames = { balanced: 'Сбалансированный', warm: 'Теплее', cool: 'Прохладнее', manual: 'Без предпочтения' };
    var mediaNames = { last_source: 'Последний источник', radio: 'Радио', streaming: 'Стриминг', silent: 'Без мультимедиа' };
    var navigationNames = { fastest: 'Быстрый маршрут', balanced: 'Сбалансированный', avoid_tolls: 'Без платных дорог', no_preference: 'Без предпочтения' };
    var view = base(ctx, '09 / 11', 'Comfort DNA · ваши профили', 'Выберите предпочтения в настройках приложения MGU. Это не команды автомобилю.');
    var cv = view.cv, p = view.p;
    card(cv, p, 64, 174, 1472, 112, 'ВЫБРАННЫЙ ПРОФИЛЬ', profileNames[profile] || 'Неизвестный профиль',
        'Локальная настройка приложения · без активации систем BMW', p.green);
    card(cv, p, 64, 314, 468, 122, 'КЛИМАТ', climateNames[climate] || 'Не задано',
        'Предпочтение владельца', p.accent);
    card(cv, p, 566, 314, 468, 122, 'МУЛЬТИМЕДИА', mediaNames[media] || 'Не задано',
        'Предпочтение владельца', p.accent);
    card(cv, p, 1068, 314, 468, 122, 'НАВИГАЦИЯ', navigationNames[navigation] || 'Не задано',
        'Предпочтение владельца', p.accent);
    cv.fillRect(64, 458, 1472, 1, p.line);
    text(cv, 'Настройки хранятся в параметрах MGU-приложения. Синхронизация с Core и автомобилем пока не подключена.', 66, 486, 14, p.dim);
    return ctx.ui.image('COMFORT_DNA_GFX', cv);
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
                            cbsState.serviceItems = parseCbsServiceList(value);
                            cbsState.receivedAt = Date.now();
                        },
                        cbsDataSBA: function (value) {
                            if (generation !== cbsGeneration) return;
                            cbsState.nextService = parseCbsNextService(value);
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
            DRIVING_EXPERIENCE: renderDrivingExperience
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
