'use strict';

/*
 * Storage discovery boundary for DriveMedia.
 *
 * No mount paths or MTP implementation are assumed. Platform adapters must
 * expose read-only, scoped media handles and must not grant arbitrary writes.
 */

var VIDEO_EXTENSIONS = ['.mp4', '.m4v', '.avi', '.wmv', '.xvid', '.mkv', '.mov', '.webm'];
var AUDIO_EXTENSIONS = ['.mp3', '.m4a', '.aac', '.wma', '.wav', '.flac', '.ogg'];

function extensionOf(name) {
    var value = String(name || '').toLowerCase();
    var dot = value.lastIndexOf('.');
    return dot >= 0 ? value.slice(dot) : '';
}

function classifyMedia(name) {
    var ext = extensionOf(name);
    if (VIDEO_EXTENSIONS.indexOf(ext) !== -1) return 'video';
    if (AUDIO_EXTENSIONS.indexOf(ext) !== -1) return 'audio';
    return null;
}

function normalizeMediaItem(item, sourceId) {
    if (!item || typeof item !== 'object') return null;
    var type = classifyMedia(item.name);
    if (!type || typeof item.id !== 'string' || !item.id) return null;
    return {
        id: item.id,
        sourceId: sourceId,
        name: String(item.name).slice(0, 240),
        mediaType: type,
        sizeBytes: Number.isFinite(item.sizeBytes) && item.sizeBytes >= 0 ? item.sizeBytes : null,
        durationSeconds: Number.isFinite(item.durationSeconds) && item.durationSeconds >= 0 ? item.durationSeconds : null,
        handle: item.handle || null,
        access: 'read-only'
    };
}

function createSourceRegistry(adapters) {
    adapters = adapters || {};
    var usbMassStorage = adapters.usbMassStorage || null;
    var usbPhoneMtp = adapters.usbPhoneMtp || null;

    function describe() {
        return [
            {
                id: 'usb-mass-storage',
                name: 'USB-накопитель',
                transport: 'USB Mass Storage',
                access: 'read-only',
                status: usbMassStorage && typeof usbMassStorage.listVolumes === 'function' ? 'adapter-ready' : 'awaiting-mgu-validation',
                note: 'Доступ только к томам, которые MGU официально предоставляет приложению. Путь монтирования не предполагается.'
            },
            {
                id: 'usb-phone-mtp',
                name: 'Телефон по USB',
                transport: 'MTP / PTP / OEM media provider',
                access: 'read-only',
                status: usbPhoneMtp && typeof usbPhoneMtp.listDevices === 'function' ? 'adapter-ready' : 'awaiting-mtp-adapter',
                note: 'Телефон не считается флешкой: Android MTP и iPhone используют отдельные протоколы и требуют проверенного адаптера.'
            }
        ];
    }

    function scan(sourceId) {
        var adapter;
        var list;
        if (sourceId === 'usb-mass-storage') adapter = usbMassStorage;
        else if (sourceId === 'usb-phone-mtp') adapter = usbPhoneMtp;
        else return Promise.reject(new Error('Неизвестный тип источника.'));
        if (!adapter || typeof adapter.scanMedia !== 'function') {
            var error = new Error(sourceId === 'usb-phone-mtp'
                ? 'Доступ к телефону по USB пока не предоставлен проверенным MTP/PTP адаптером.'
                : 'Доступ к USB-накопителям пока не предоставлен проверенным MGU media/storage адаптером.');
            error.code = 'MEDIA_SOURCE_UNAVAILABLE';
            return Promise.reject(error);
        }
        return Promise.resolve(adapter.scanMedia({ readOnly: true })).then(function (items) {
            list = Array.isArray(items) ? items : [];
            return list.map(function (item) { return normalizeMediaItem(item, sourceId); }).filter(Boolean);
        });
    }

    return {
        describe: describe,
        scan: scan,
        open: function (sourceId, mediaItem) {
            var adapter = sourceId === 'usb-mass-storage' ? usbMassStorage : sourceId === 'usb-phone-mtp' ? usbPhoneMtp : null;
            if (!adapter || typeof adapter.openReadStream !== 'function') {
                var error = new Error('Этот источник пока не поддерживает потоковое чтение в DriveMedia.');
                error.code = 'MEDIA_READ_UNAVAILABLE';
                return Promise.reject(error);
            }
            if (!mediaItem || mediaItem.sourceId !== sourceId || !mediaItem.handle) {
                var itemError = new Error('Недействительный или неподходящий дескриптор медиафайла.');
                itemError.code = 'INVALID_MEDIA_HANDLE';
                return Promise.reject(itemError);
            }
            return adapter.openReadStream(mediaItem.handle, { readOnly: true });
        }
    };
}

module.exports = {
    VIDEO_EXTENSIONS: VIDEO_EXTENSIONS,
    AUDIO_EXTENSIONS: AUDIO_EXTENSIONS,
    classifyMedia: classifyMedia,
    normalizeMediaItem: normalizeMediaItem,
    createSourceRegistry: createSourceRegistry
};
