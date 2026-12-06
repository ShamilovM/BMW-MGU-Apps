'use strict';

/*
 * DriveMedia native MGU application shell.
 *
 * Product model: RideTube-style custom OAP/RHMI client with a native catalogue,
 * provider-specific adapters and one shared native media/player pipeline.
 * There is no embedded general-purpose browser or provider website launcher.
 */

var mgu = require('./kit/mgu');
var providerModel = require('./providers');
var providerEngineModule = require('./provider-engine');
var mediaSourcesModule = require('./media-sources');
var safety = require('./park-gate');
var vehicleStateModule = require('./vehicle-state');

function textOr(value, fallback) {
    return value === undefined || value === null ? fallback : String(value);
}

function providerMessage(provider, status) {
    var state = status && status.status ? status.status : provider.status;
    var lines = [
        provider.name,
        '',
        'Режим: собственный интерфейс DriveMedia.',
        'Каталог, поиск и карточки материалов должны отображаться в нативном интерфейсе приложения.',
        'Воспроизведение выполняется общим медиаплеером DriveMedia.',
        '',
        'Состояние интеграции: ' + state + '.'
    ];

    if (provider.id === 'msx') {
        lines.push('');
        lines.push('Media Station X использует собственные JSON-меню и страницы контента. Для него создаётся нативный MSX-совместимый модуль, который преобразует элементы video/audio в команды общего плеера.');
    } else if (provider.id === 'youtube') {
        lines.push('');
        lines.push('RideTube — эталонная архитектура нативного YouTube-клиента. Подключение авторизации, каталога и медиапотока требует отдельного аудита исходного кода, лицензии GPL-3.0-or-later и правил YouTube.');
    } else if (provider.id === 'rutube') {
        lines.push('');
        lines.push('Для публичных материалов найден кандидат-экстрактор yt-dlp. Поддержку ссылок, плейлистов, форматов и потоков необходимо проверить на реальных примерах.');
    } else if (provider.id === 'vkvideo') {
        lines.push('');
        lines.push('Для VK Video найден кандидат-экстрактор yt-dlp, однако известны сбои извлечения. Авторизация и доступность каждого типа видео требуют отдельного тестирования.');
    } else if (provider.id === 'zona') {
        lines.push('');
        lines.push('Публичный интерфейс и разрешённый способ получения каталога и видеопотока пока не подтверждены. Адаптер не должен подменять это неподтверждённым парсингом.');
    }

    lines.push('');
    lines.push(provider.notes);
    if (!status || state.indexOf('loaded') < 0) {
        lines.push('');
        lines.push('Адаптер этого сервиса ещё не подключён к медиадвижку. Приложение не будет показывать вымышленные каталоги или запускать отдельный браузер.');
    }
    return lines.join('\n');
}

mgu.run({
    async start(ctx) {
        var ui = ctx.ui;
        var log = ctx.log || { info: function () {}, warn: function () {}, error: function () {} };
        var vehicleState = vehicleStateModule.createVehicleState();
        var providerEngine = providerEngineModule.createProviderEngine({});
        var mediaSources = mediaSourcesModule.createSourceRegistry({});

        await vehicleState.start(ctx.signals, log);

        if (ctx.app && typeof ctx.app.on === 'function') {
            ctx.app.on('shutdown', function () {
                vehicleState.stop().catch(function (error) {
                    log.warn('vehicle signal shutdown: ' + ((error && error.message) || String(error)));
                });
            });
        }

        async function showStatus(title, body) {
            await ui.text('STATUS_TITLE', textOr(title, 'DriveMedia'));
            await ui.text('STATUS_BODY', textOr(body, 'Нет дополнительной информации.'));
            await ui.open('STATUS');
        }

        function openProvider(id) {
            var provider = providerModel.getProvider(id);
            if (!provider) return showStatus('Сервис', 'Неизвестный видеосервис.');
            return showStatus(provider.name, providerMessage(provider, providerEngine.status(id)));
        }

        providerModel.PROVIDERS.forEach(function (provider) {
            ui.onClick('BTN_' + provider.id.toUpperCase(), function () {
                return openProvider(provider.id);
            });
        });

        ui.onClick('BTN_LIBRARY', function () {
            var sources = mediaSources.describe();
            var lines = [
                'Локальная медиатека DriveMedia',
                '',
                'USB Mass Storage: ' + sources[0].status,
                sources[0].note,
                '',
                'Телефон по USB: ' + sources[1].status,
                sources[1].note,
                '',
                'Доступ к файлам будет только для чтения. Телефон MTP/PTP — отдельный источник, не USB-флешка.',
                'Поиск файлов, проверка кодеков и воспроизведение подключаются через общий медиадвижок.'
            ];
            return showStatus('Медиатека', lines.join('\n'));
        });

        ui.onClick('BTN_SAFETY', function () {
            var target = ctx.settings && ctx.settings.get('videoTarget') || 'off';
            var state = vehicleState.snapshot();
            var result = safety.evaluateVideoAccess(target, state, Date.now(), { oemSupportedDisplayRoute: false });
            var speedText = state.speedKph === null ? 'неизвестна' : state.speedKph.toFixed(1) + ' км/ч';
            var gearText = state.gear || 'неизвестно';
            var message = 'Состояние автомобиля: ' + speedText + ', селектор ' + gearText + '.\n' +
                'Защита: ' + result.reason + '.\n\n' +
                'Видео на водительских дисплеях остаётся заблокированным во время движения. ' +
                'Это ограничение нельзя отключить настройкой.';
            return showStatus('Безопасность', message);
        });

        ui.onClick('BTN_BACK', function () {
            return ui.open('MAIN');
        });

        log.info('DriveMedia native client started; providers=' + providerModel.PROVIDERS.length);
        log.info('Native provider engine ready; adapters=' + providerModel.PROVIDERS.filter(function (p) {
            return providerEngine.status(p.id).status === 'adapter-loaded-unverified';
        }).length);
        log.info('Media source readiness=' + JSON.stringify(mediaSources.describe()));
        log.info('Vehicle state=' + JSON.stringify(vehicleState.snapshot()));
        await ui.open('MAIN');
    }
});
