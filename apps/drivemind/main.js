'use strict';

/*
 * DriveMind native MGU application entry point.
 * The selected autonomy mode is maximum automation, but no real vehicle
 * action is enabled until a verified adapter and capability registry exist.
 */

var mgu = require('./kit/mgu');

function safeLog(ctx, level, message) {
    var log = ctx && ctx.log;
    if (log && typeof log[level] === 'function') log[level](message);
}

mgu.run({
    async start(ctx) {
        var ui = ctx.ui;

        async function open(screen) {
            return ui.open(screen);
        }

        async function showProfile() {
            await ui.text('PROFILE_STATUS', 'Профиль будет заполнен после настройки предпочтений.');
            await ui.text('PROFILE_LEARNING', 'Обучение привычкам: включено');
            await ui.text('PROFILE_AUTOMATION', 'Режим: максимальная автоматизация');
            return open('PROFILE');
        }

        async function showScenarios() {
            await ui.text('SCENARIOS_STATUS', 'Персональные сценарии ещё не настроены.');
            await ui.text('SCENARIOS_MORNING', 'Утренний выезд — ожидает подтверждённых возможностей.');
            await ui.text('SCENARIOS_TRIP', 'Обычная поездка — ожидает контекстных данных.');
            return open('SCENARIOS');
        }

        async function showLearning() {
            await ui.text('LEARNING_STATUS', 'DriveMind учитывает только повторяющиеся и согласованные действия.');
            await ui.text('LEARNING_THRESHOLD', 'Минимум 3 наблюдения за 7 дней.');
            await ui.text('LEARNING_PRIVACY', 'Ручные настройки имеют приоритет над изученными.');
            return open('LEARNING');
        }

        async function showAutomation() {
            await ui.text('AUTOMATION_MODE', 'Выбран режим максимальной автоматизации.');
            await ui.text('AUTOMATION_STATUS', 'Автоматическое выполнение пока недоступно: адаптеры автомобиля не подтверждены.');
            await ui.text('AUTOMATION_SAFETY', 'Неподтверждённые действия не выполняются.');
            return open('AUTOMATION');
        }

        async function showHistory() {
            await ui.text('HISTORY_INFO', 'История сценариев появится после подключения Core и адаптеров.');
            return open('HISTORY');
        }

        ui.onClick('BTN_PROFILE', showProfile);
        ui.onClick('BTN_SCENARIOS', showScenarios);
        ui.onClick('BTN_LEARNING', showLearning);
        ui.onClick('BTN_AUTOMATION', showAutomation);
        ui.onClick('BTN_HISTORY', showHistory);
        ui.onClick('BTN_SETTINGS', function () { return open('SETTINGS'); });

        ['PROFILE_BACK', 'SCENARIOS_BACK', 'LEARNING_BACK',
            'AUTOMATION_BACK', 'HISTORY_BACK', 'SETTINGS_BACK'].forEach(function (id) {
            ui.onClick(id, function () { return open('MAIN'); });
        });

        safeLog(ctx, 'info', 'DriveMind started in maximum-autonomy mode; no verified vehicle action adapter is configured.');
        await open('MAIN');
    }
});
