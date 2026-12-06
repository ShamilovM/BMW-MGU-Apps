'use strict';

/*
 * Provider connection descriptors for DriveMedia.
 *
 * These helpers only construct official player/embed routes or official
 * application hand-off instructions. They do not scrape pages, resolve raw
 * media streams, bypass DRM, or assert that the MGU can render the route.
 * The caller must still check for a verified browser/embed capability.
 */

var PROVIDER_HOME = {
    youtube: 'https://www.youtube.com',
    rutube: 'https://rutube.ru',
    vkvideo: 'https://vkvideo.ru',
    msx: 'https://msx.benzac.de/',
    zona: 'https://w1.zona.im/'
};

function asText(value) {
    return value === undefined || value === null ? '' : String(value).trim();
}

function extractIframeSource(value) {
    var text = asText(value);
    var match = text.match(/<iframe\\b[^>]*?\\bsrc\\s*=\\s*["']([^"']+)["']/i);
    return match ? match[1].replace(/&amp;/g, '&') : text;
}

function readQueryValue(query, key) {
    var pattern = new RegExp('(?:^|&)' + key + '=([^&]*)');
    var match = asText(query).replace(/^\\?/, '').match(pattern);
    if (!match) return '';
    try {
        return decodeURIComponent(match[1].replace(/\\+/g, ' '));
    } catch (error) {
        return '';
    }
}

function parseYoutube(input) {
    var value = extractIframeSource(input);
    var match;
    if (/^[A-Za-z0-9_-]{11}$/.test(value)) {
        return value;
    }
    match = value.match(/^https?:\\/\\/(?:(?:www|m)\\.)?(?:youtube\\.com|youtube-nocookie\\.com)\\/(?:watch\\?[^#]*?v=|embed\\/|shorts\\/)([A-Za-z0-9_-]{11})(?:[?&#/]|$)/i);
    if (match) return match[1];
    match = value.match(/^https?:\\/\\/(?:www\\.)?youtu\\.be\\/([A-Za-z0-9_-]{11})(?:[?&#/]|$)/i);
    return match ? match[1] : '';
}

function parseRutube(input) {
    var value = extractIframeSource(input);
    var match = value.match(/^https?:\\/\\/(?:www\\.)?rutube\\.ru\\/(?:video|play\\/embed)\\/([a-f0-9]{32})\\/?(?:\\?([^#]*))?/i);
    if (!match) return null;
    return {
        id: match[1],
        accessKey: readQueryValue(match[2] || '', 'p')
    };
}

function parseVkVideo(input) {
    var value = extractIframeSource(input);
    var match;
    var params;
    var query;
    var hostMatch;
    var ownerId;
    var videoId;
    var hash;
    var hd;

    match = value.match(/^https?:\\/\\/(?:www\\.)?(?:vkvideo\\.ru|vk\\.com)\\/video_ext\\.php\\?([^#]+)/i);
    if (match) {
        query = match[1];
        params = {
            oid: readQueryValue(query, 'oid'),
            id: readQueryValue(query, 'id'),
            hash: readQueryValue(query, 'hash'),
            hd: readQueryValue(query, 'hd')
        };
        if (!/^-?\\d+$/.test(params.oid) || !/^\\d+$/.test(params.id)) return null;
        return params;
    }

    hostMatch = value.match(/^https?:\\/\\/(?:www\\.)?(?:vkvideo\\.ru|vk\\.com)\\/video(-?\\d+)_(\\d+)(?:[?&#/]|$)/i);
    if (!hostMatch) return null;
    ownerId = hostMatch[1];
    videoId = hostMatch[2];
    hash = '';
    hd = '';
    return { oid: ownerId, id: videoId, hash: hash, hd: hd };
}

function buildVkEmbed(params) {
    var query = 'oid=' + encodeURIComponent(params.oid) + '&id=' + encodeURIComponent(params.id);
    if (params.hash) query += '&hash=' + encodeURIComponent(params.hash);
    if (params.hd) query += '&hd=' + encodeURIComponent(params.hd);
    return 'https://vkvideo.ru/video_ext.php?' + query;
}

function buildEmbed(providerId, input) {
    var videoId;
    var rutube;
    var vk;
    if (providerId === 'youtube') {
        videoId = parseYoutube(input);
        if (!videoId) throw new Error('Нужна корректная ссылка YouTube или 11-символьный ID видео.');
        return {
            providerId: providerId,
            mode: 'official-iframe',
            videoId: videoId,
            url: 'https://www.youtube.com/embed/' + videoId + '?playsinline=1&enablejsapi=1',
            externalUrl: 'https://www.youtube.com/watch?v=' + videoId
        };
    }
    if (providerId === 'rutube') {
        rutube = parseRutube(input);
        if (!rutube) throw new Error('Нужна ссылка RUTUBE вида rutube.ru/video/{ID} или официальный embed-код.');
        return {
            providerId: providerId,
            mode: 'official-iframe',
            videoId: rutube.id,
            url: 'https://rutube.ru/play/embed/' + rutube.id + '/' + (rutube.accessKey ? '?p=' + encodeURIComponent(rutube.accessKey) : ''),
            externalUrl: 'https://rutube.ru/video/' + rutube.id + '/'
        };
    }
    if (providerId === 'vkvideo') {
        vk = parseVkVideo(input);
        if (!vk) throw new Error('Вставьте ссылку VK Видео или официальный iframe-код с video_ext.php.');
        return {
            providerId: providerId,
            mode: 'official-iframe',
            videoId: vk.oid + '_' + vk.id,
            url: buildVkEmbed(vk),
            externalUrl: 'https://vkvideo.ru/video' + vk.oid + '_' + vk.id,
            note: vk.hash ? '' : 'Для части видео VK может потребоваться полный официальный embed-код с hash.'
        };
    }
    throw new Error('Для этого сервиса не предусмотрен общий embed-плеер.');
}

function getLaunchInfo(providerId) {
    if (providerId === 'msx') {
        return {
            providerId: providerId,
            mode: 'separate-application',
            url: PROVIDER_HOME.msx,
            note: 'Media Station X — пустая JSON-платформа. Для контента требуется собственный или сторонний Start Parameter.'
        };
    }
    if (providerId === 'zona') {
        return {
            providerId: providerId,
            mode: 'official-web-or-msx',
            url: PROVIDER_HOME.zona,
            msxStartParameter: 'm.zona.ms',
            note: 'Официальный вариант через MSX: Settings → Start Parameter → Setup, затем ввести m.zona.ms. Совместимость с BMW MGU не подтверждена.'
        };
    }
    if (PROVIDER_HOME[providerId]) {
        return {
            providerId: providerId,
            mode: 'official-service',
            url: PROVIDER_HOME[providerId],
            note: 'Внешний запуск не подтверждает встроенное воспроизведение на BMW MGU.'
        };
    }
    return null;
}

module.exports = {
    PROVIDER_HOME: PROVIDER_HOME,
    extractIframeSource: extractIframeSource,
    parseYoutube: parseYoutube,
    parseRutube: parseRutube,
    parseVkVideo: parseVkVideo,
    buildEmbed: buildEmbed,
    getLaunchInfo: getLaunchInfo
};
