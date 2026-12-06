'use strict';

/*
 * DriveMedia native MGU shell.
 *
 * Product model: one integrated Chromium browser session. Provider tiles are
 * top-level website shortcuts, not provider-specific iframe/API players.
 * The current BMW OAP shell does not yet include the separate Chromium browser
 * runtime required to render these sites; this entry point reports that state
 * honestly rather than launching a separate external browser or fake player.
 */

var mgu = require('./kit/mgu');
var providerModel = require('./providers');
var browserPlatform = require('./browser-platform');
var safety = require('./park-gate');
var vehicleStateModule = require('./vehicle-state');

function textOr(value, fallback) {
    return value === undefined || value === null ? fallback : String(value);
}

mgu.run({
    async start(ctx) {
        var ui = ctx.ui;
        var log = ctx.log || { info: function () {}, warn: function () {}, error: function () {} };
        var vehicleState = vehicleStateModule.createVehicleState();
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
            var runtime = providerModel.createUnverifiedCapabilityRecord(id);
            var message = provider.name + '\n' +
                'Адрес полного сайта: ' + provider.home + '\n\n' +
                'DriveMedia должен открыть этот сайт внутри собственного общего Chromium-сеанса. ' +
                'Интерфейс сервиса, авторизация, поиск и воспроизведение будут выполняться самим сайтом.\n\n' +
                'Состояние: браузерный runtime ещё не подключён к нативной оболочке DriveMedia. ' +
                'Отдельное окно браузера или iframe-плеер вместо этого не запускается.';
            if (runtime && runtime.status !== 'verified') {
                message += '\n\nПроверка совместимости MGU: ожидает интеграции и теста на целевой прошивке.';
            }
            return showStatus(provider.name, message);
        }

        providerModel.PROVIDERS.forEach(function (provider) {
            ui.onClick('BTN_' + provider.id.toUpperCase(), function () {
                return openProvider(provider.id);
            });
        });

        ui.onClick('BTN_LIBRARY', function () {
            return showStatus(
                'Медиатека',
                'Планируются два read-only источника: USB Mass Storage и телефон по USB через MTP/PTP либо штатный media-provider BMW. ' +
                'Нативный OAP-доступ к томам и телефону ещё не подтверждён; жёсткие пути файловой системы не используются.'
            );
        });

        ui.onClick('BTN_BROWSER', function () {
            return showStatus(
                'Встроенный браузер DriveMedia',
                'Единый Chromium-сеанс с адресной строкой, вкладками, историей, закладками, общими cookies и управлением iDrive. ' +
                'Движок браузера должен быть встроен в DriveMedia, а не запускаться отдельным приложением. Интеграция runtime находится в разработке.'
            );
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
                'Подключение отдельного браузерного движка не отменяет это ограничение.';
            return showStatus('Безопасность', message);
        });

        ui.onClick('BTN_BACK', function () {
            return ui.open('MAIN');
        });

        log.info('DriveMedia shell started; provider websites require the integrated Chromium runtime.');
        log.info('Browser platform target: ' + browserPlatform.PROVIDERS.length + ' top-level service routes.');
        log.info('Vehicle signal adapter started; initial state: ' + JSON.stringify(vehicleState.snapshot()));
        await ui.open('MAIN');
    }
});
