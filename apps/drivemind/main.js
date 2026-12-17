'use strict';

/*
 * DriveMind native MGU application entry point.
 *
 * This is an independent OAP/RHMI application. It deliberately starts with
 * an honest no-data state until a verified DriveMind Core transport and
 * Vehicle Data Adapter are configured. It never imports DriveMedia modules.
 */

var mgu = require('./kit/mgu');

function safeLog(ctx, level, message) {
    var log = ctx && ctx.log;
    if (log && typeof log[level] === 'function') log[level](message);
}

mgu.run({
    async start(ctx) {
        var ui = ctx.ui;
        var activeScreen = 'MAIN';

        async function open(screen) {
            activeScreen = screen;
            return ui.open(screen);
        }

        async function showOverview() {
            await ui.text('OVERVIEW_STATUS', 'Нет подключённого источника данных');
            await ui.text('OVERVIEW_UPDATED', 'Последнее обновление: нет данных');
            return open('OVERVIEW');
        }

        async function showMetrics() {
            await ui.text('METRICS_INFO', 'Показатели появятся после подключения источника.');
            for (var i = 1; i <= 4; i += 1) {
                await ui.cells('METRIC_' + i, 0, {
                    Text1stRow: 'Нет данных',
                    Text2ndRow: 'Источник не подключён'
                });
            }
            return open('METRICS');
        }

        async function showHistory() {
            await ui.text('HISTORY_INFO', 'История пока пуста.');
            return open('HISTORY');
        }

        async function showService() {
            await ui.text('SERVICE_INFO', 'Записи об обслуживании пока не добавлены.');
            return open('SERVICE');
        }

        async function showInsights() {
            await ui.text('INSIGHTS_INFO', 'Нет подтверждённых рекомендаций.');
            return open('INSIGHTS');
        }

        ui.onClick('BTN_OVERVIEW', showOverview);
        ui.onClick('BTN_METRICS', showMetrics);
        ui.onClick('BTN_HISTORY', showHistory);
        ui.onClick('BTN_SERVICE', showService);
        ui.onClick('BTN_INSIGHTS', showInsights);
        ui.onClick('BTN_SETTINGS', function () { return open('SETTINGS'); });

        ['OVERVIEW_BACK', 'METRICS_BACK', 'HISTORY_BACK',
            'SERVICE_BACK', 'INSIGHTS_BACK', 'SETTINGS_BACK'].forEach(function (id) {
            ui.onClick(id, function () { return open('MAIN'); });
        });

        ui.onClick('OVERVIEW_REFRESH', showOverview);

        safeLog(ctx, 'info', 'DriveMind native MGU app started; no vehicle data adapter is configured.');
        await open('MAIN');
    }
});
