'use strict';

// RU/EN native MGU localization. Russian strings are source keys during the 0.6.0 migration.
const EN = {
  'Ваш персональный помощник':'Your personal assistant',
  'Спокойный интерфейс. Только подтверждённые данные.':'A calm interface. Verified data only.',
  'СОСТОЯНИЕ СИСТЕМЫ':'SYSTEM STATUS',
  'Ожидает подключения автомобиля':'Waiting for vehicle connection',
  'Данные автомобиля и доступные функции пока не подтверждены.':'Vehicle data and available functions are not yet verified.',
  'ПРОФИЛЬ ВОДИТЕЛЯ':'DRIVER PROFILE','Ваши предпочтения':'Your preferences',
  'Ручные настройки имеют приоритет.':'Manual settings take priority.',
  'ПЕРСОНАЛЬНЫЕ СЦЕНАРИИ':'PERSONAL SCENARIOS','Готовы к настройке':'Ready to configure',
  'Никакие команды автомобилю не отправляются.':'No commands are sent to the vehicle.',
  'АВТОМАТИЗАЦИЯ':'AUTOMATION','Под защитой':'Protected',
  'Исполнение ждёт проверенных адаптеров.':'Execution is waiting for verified adapters.',
  'Профиль водителя':'Driver profile','Настройки владельца и устойчивые привычки.':'Owner preferences and established habits.',
  'ИЗУЧЕНИЕ ПРИВЫЧЕК':'HABIT LEARNING','Включено':'Enabled','Выключено':'Disabled',
  'Учитываются только повторяющиеся наблюдения.':'Only recurring observations are considered.',
  'Новые привычки не выводятся.':'No new habits are inferred.',
  'РЕЖИМ АВТОМАТИЗАЦИИ':'AUTOMATION MODE','Максимальный':'Maximum','Отключён':'Off',
  'Разрешение владельца не заменяет проверку возможностей автомобиля.':'Owner permission does not replace vehicle capability verification.',
  'ПРИНЦИП ПРИОРИТЕТА':'PRIORITY PRINCIPLE',
  'Ваши ручные настройки всегда важнее автоматически изученных.':'Your manual settings always override automatically learned preferences.',
  'Дополнительные разделы':'Additional sections','Автомобиль, поездки и контроль функций.':'Vehicle, trips and feature controls.',
  'Только рекомендации до проверки адаптеров.':'Recommendations only until adapters are verified.',
  'ИСТОРИЯ':'HISTORY','Журнал решений':'Decision log','Прозрачность источников и результатов.':'Transparent data sources and outcomes.',
  'Ощущение автомобиля':'Driving experience','Поездки появятся после подключения источника.':'Trips will appear after a data source is connected.',
  'НАВИГАЦИЯ':'NAVIGATION','Выберите нужный раздел штатными кнопками MGU.':'Choose a section using the MGU controls.',
  'Персональные сценарии':'Personal scenarios','Сценарии будут адаптироваться к вашим привычкам.':'Scenarios will adapt to your habits.',
  'УТРЕННИЙ ВЫЕЗД':'MORNING DEPARTURE','Не настроен':'Not configured',
  'Ожидает предпочтений и проверенного контекста.':'Waiting for preferences and verified context.',
  'ПОВСЕДНЕВНАЯ ПОЕЗДКА':'DAILY COMMUTE','Не настроена':'Not configured',
  'Автоматическое выполнение пока недоступно.':'Automatic execution is not yet available.',
  'БЕЗОПАСНОСТЬ':'SAFETY',
  'Если источник данных или действие не подтверждены — только рекомендация.':'If a data source or action is unverified, provide a recommendation only.',
  'Изучение привычек':'Habit learning','DriveMind формирует профиль постепенно и объяснимо.':'DriveMind builds a profile gradually and transparently.',
  'СОСТОЯНИЕ ОБУЧЕНИЯ':'LEARNING STATUS','Активно':'Active','Приостановлено':'Paused',
  'Нужны повторяющиеся согласованные наблюдения.':'Repeated, consistent observations are required.',
  'Обучение отключено в настройках.':'Learning is disabled in settings.',
  'ПОРОГ ДОВЕРИЯ':'CONFIDENCE THRESHOLD','3 наблюдения / 7 дней':'3 observations / 7 days',
  'Минимум для первичного вывода устойчивого предпочтения.':'Minimum for an initial stable-preference inference.',
  'КОНТРОЛЬ ВЛАДЕЛЬЦА':'OWNER CONTROL',
  'Обучение можно отключить, а изученные данные — удалить.':'You can disable learning and delete learned data.',
  'Автоматизация':'Automation',
  'Максимальный режим включается только в пределах проверенных возможностей.':'Maximum mode operates only within verified capabilities.',
  'РАЗРЕШЕНИЕ ВЛАДЕЛЬЦА':'OWNER PERMISSION','Отключено':'Off',
  'Это настройка предпочтения, а не подтверждение доступности команд.':'This is a preference setting, not proof that commands are available.',
  'АДАПТЕРЫ АВТОМОБИЛЯ':'VEHICLE ADAPTERS','Не подтверждены':'Not verified',
  'Реальные команды не отправляются.':'No real commands are sent.',
  'ЗАЩИТНЫЕ ОГРАНИЧЕНИЯ':'SAFETY GUARDS',
  'Неизвестное состояние движения или неподтверждённая функция блокируют действие.':'Unknown vehicle motion state or an unverified feature blocks the action.',
  'История действий':'Action history','Прозрачный журнал решений и результатов.':'Transparent log of decisions and outcomes.',
  'ПОКА НЕТ ЗАПИСЕЙ':'NO RECORDS YET',
  'История появится после подключения Core и подтверждённых адаптеров.':'History will appear after Core and verified adapters are connected.',
  'Каждая запись будет содержать причину, источник данных и результат адаптера.':'Each record will include the reason, data source and adapter result.',
  'Демонстрационные события не выдаются за реальные действия автомобиля.':'Demo events are never presented as real vehicle actions.',
  'Vehicle DNA · возможности BMW':'Vehicle DNA · BMW capabilities',
  'Каталог комплектации и функций. Пока нет подтверждённых данных автомобиля.':'Equipment and feature catalogue. No vehicle data has been verified yet.',
  'КОМПЛЕКТАЦИЯ':'EQUIPMENT','Не подтверждена':'Not verified','КЛИМАТ И СИДЕНЬЯ':'CLIMATE AND SEATS',
  'Ожидает проверки':'Awaiting verification','МУЛЬТИМЕДИА И НАВИГАЦИЯ':'MEDIA AND NAVIGATION',
  'ПОДСВЕТКА И КОМФОРТ':'LIGHTING AND COMFORT','СОСТОЯНИЕ АВТОМОБИЛЯ':'VEHICLE STATUS',
  'Источник не подключён':'No source connected','РЕЖИМЫ ДВИЖЕНИЯ':'DRIVING MODES',
  'Только справочная информация':'Reference information only','Статус: не проверено':'Status: not verified',
  'DriveMind не активирует скрытые функции и не выполняет кодирование блоков.':'DriveMind does not unlock hidden features or code control units.',
  'Vehicle Care · забота об автомобиле':'Vehicle Care · vehicle maintenance',
  'BMW CBS — опциональный read-only источник; совместимость с вашим G20 ещё не подтверждена.':'BMW CBS is an optional read-only source; compatibility with your G20 is not yet verified.',
  'Ошибка источника':'Source error','Данные получены':'Data received','Источник доступен':'Source available',
  'Подключение...':'Connecting...','Ожидание ответа BMW':'Waiting for BMW response',
  'Выключено в настройках':'Disabled in settings','Нет данных о следующем обслуживании':'No next-service data',
  'Проба включается только вручную в настройках MGU.':'The probe can only be enabled manually in MGU settings.',
  'Подписка выключена; автомобиль не опрашивается.':'Subscription is off; the vehicle is not queried.',
  'СЛЕДУЮЩЕЕ ОБСЛУЖИВАНИЕ':'NEXT SERVICE','Нет данных':'No data',
  'ЗАПИСИ ОТ ПРИБОРНОЙ ПАНЕЛИ':'INSTRUMENT CLUSTER RECORDS',
  'Полученных CBS-записей пока нет.':'No CBS records received yet.',
  'ОБСЛУЖИВАНИЕ ПО ДАННЫМ BMW CBS':'SERVICE DATA FROM BMW CBS',
  'Включите экспериментальный read-only опрос в настройках приложения MGU.':'Enable the experimental read-only query in MGU app settings.',
  'Приборная панель доступна, но список CBS ещё не получен.':'The instrument cluster is available, but the CBS list has not been received.',
  'Нет ответа от KombiInterface_2. Проверьте результат только на неподвижном автомобиле.':'No response from KombiInterface_2. Check only while the vehicle is stationary.',
  'Driving Experience · ощущение автомобиля':'Driving Experience · the feel of your car',
  'История поездок и динамика — только по проверенным данным.':'Trip history and driving dynamics use verified data only.',
  'ПОЕЗДКИ':'TRIPS','Источник поездок не подключён.':'No trip source connected.',
  'ОБЩАЯ ДИСТАНЦИЯ':'TOTAL DISTANCE','Будет рассчитана по подтверждённым поездкам.':'Calculated from verified trips.',
  'СРЕДНЯЯ СКОРОСТЬ':'AVERAGE SPEED','Показатель пока недоступен.':'Metric not available yet.',
  'БЕЗ ОЦЕНОК ВОДИТЕЛЯ':'NO DRIVER SCORING',
  'Нет рейтингов стиля вождения, опасных советов или сохранения маршрута по умолчанию.':'No driving-style scores, unsafe advice or default route retention.',
  'Утро':'Morning','Вечер':'Evening','Повседневная поездка':'Daily commute',
  'Длительная поездка':'Long trip','Сезонный':'Seasonal','Мой профиль':'My profile',
  'Сбалансированный':'Balanced','Теплее':'Warmer','Прохладнее':'Cooler','Без предпочтения':'No preference',
  'Последний источник':'Last source','Радио':'Radio','Стриминг':'Streaming','Без мультимедиа':'No media',
  'Быстрый маршрут':'Fastest route','Без платных дорог':'Avoid tolls',
  'Comfort DNA · ваши профили':'Comfort DNA · your profiles',
  'Выберите предпочтения в настройках приложения MGU. Это не команды автомобилю.':'Choose preferences in MGU app settings. These are not vehicle commands.',
  'ВЫБРАННЫЙ ПРОФИЛЬ':'SELECTED PROFILE','Неизвестный профиль':'Unknown profile',
  'Локальная настройка приложения · без активации систем BMW':'Local app setting · BMW systems are not activated',
  'КЛИМАТ':'CLIMATE','Не задано':'Not set','Предпочтение владельца':'Owner preference',
  'МУЛЬТИМЕДИА':'MEDIA',
  'Настройки хранятся локально; команды автомобилю не отправляются.':'Settings are stored locally; no commands are sent to the vehicle.',
  'SOME/IP API недоступен в этом runtime':'SOME/IP API is unavailable in this runtime'
};

const SUPPORTED_LOCALES = ['ru', 'en'];
function resolveLocale(value) {
  if (value === 'ru' || value === 'en') return value;
  if (value === 'system' && typeof Intl !== 'undefined') {
    const language = Intl.DateTimeFormat().resolvedOptions().locale.toLowerCase();
    return language.startsWith('ru') ? 'ru' : 'en';
  }
  return 'ru';
}
function translate(value, locale) {
  const source = String(value);
  return resolveLocale(locale) === 'en' ? (EN[source] || source) : source;
}
function formatNumber(value, locale, options) {
  return new Intl.NumberFormat(resolveLocale(locale), options).format(value);
}
function formatDate(value, locale, options) {
  return new Intl.DateTimeFormat(resolveLocale(locale), options || { dateStyle: 'medium' }).format(new Date(value));
}
module.exports = { SUPPORTED_LOCALES, EN, resolveLocale, translate, formatNumber, formatDate };
