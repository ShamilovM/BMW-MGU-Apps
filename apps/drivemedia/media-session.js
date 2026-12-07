'use strict';

/*
 * Provider-agnostic playback session state machine.
 * Hardware playback is injected; this module owns lifecycle and event semantics.
 */

var urlParser = require('url');

var STATES = {
    IDLE: 'idle',
    PREPARING: 'preparing',
    BUFFERING: 'buffering',
    PLAYING: 'playing',
    PAUSED: 'paused',
    SEEKING: 'seeking',
    ENDED: 'ended',
    ERROR: 'error'
};

var ALLOWED = {
    idle: ['preparing'],
    preparing: ['buffering', 'playing', 'error', 'idle'],
    buffering: ['playing', 'paused', 'error', 'idle'],
    playing: ['buffering', 'paused', 'seeking', 'ended', 'error', 'idle'],
    paused: ['buffering', 'playing', 'seeking', 'ended', 'error', 'idle'],
    seeking: ['buffering', 'playing', 'paused', 'error', 'idle'],
    ended: ['preparing', 'idle'],
    error: ['preparing', 'idle']
};

function sessionError(code, message) {
    var error = new Error(message);
    error.code = code;
    return error;
}

function safeText(value, max) {
    return String(value === undefined || value === null ? '' : value)
        .replace(/[\u0000-\u001f\u007f]/g, ' ')
        .replace(/\s+/g, ' ').trim().slice(0, max || 200);
}

function createMediaSession(options) {
    options = options || {};
    var now = typeof options.now === 'function' ? options.now : Date.now;
    var state = STATES.IDLE;
    var current = null;
    var position = 0;
    var duration = null;
    var errorInfo = null;
    var sequence = 0;
    var listeners = [];

    function snapshot() {
        return {
            state: state,
            sessionId: current ? current.sessionId : '',
            providerId: current ? current.providerId : '',
            mediaType: current ? current.mediaType : '',
            title: current ? current.title : '',
            positionSeconds: position,
            durationSeconds: duration,
            error: errorInfo,
            updatedAt: now()
        };
    }

    function emit(reason) {
        var value = snapshot();
        value.reason = reason || 'state';
        listeners.slice().forEach(function (listener) {
            try { listener(value); } catch (ignore) {}
        });
    }

    function transition(next, reason) {
        if (ALLOWED[state].indexOf(next) < 0) {
            throw sessionError('INVALID_STATE_TRANSITION', state + ' -> ' + next);
        }
        state = next;
        emit(reason || next);
        return snapshot();
    }

    function requireActive() {
        if (!current) throw sessionError('NO_ACTIVE_SESSION', 'Нет активного медиасеанса.');
    }

    function setPosition(value) {
        if (!Number.isFinite(value) || value < 0) {
            throw sessionError('INVALID_POSITION', 'Позиция воспроизведения должна быть неотрицательным числом.');
        }
        position = duration === null ? value : Math.min(value, duration);
    }

    return {
        STATES: STATES,
        snapshot: snapshot,
        onChange: function (listener, emitCurrent) {
            if (typeof listener !== 'function') throw new TypeError('listener must be a function');
            listeners.push(listener);
            if (emitCurrent !== false) listener(snapshot());
            return function () {
                var index = listeners.indexOf(listener);
                if (index >= 0) listeners.splice(index, 1);
            };
        },
        prepare: function (descriptor, metadata) {
            var parsedUrl;
            try { parsedUrl = urlParser.parse(descriptor && descriptor.url || ''); } catch (ignore) { parsedUrl = null; }
            if (!descriptor || descriptor.playable !== true || descriptor.drm === true ||
                !parsedUrl || parsedUrl.protocol !== 'https:' || !parsedUrl.hostname || parsedUrl.auth) {
                throw sessionError('INVALID_MEDIA_DESCRIPTOR', 'Источник не прошёл проверку перед запуском.');
            }
            if (state !== STATES.IDLE && state !== STATES.ENDED && state !== STATES.ERROR) {
                transition(STATES.IDLE, 'replace-session');
            }
            sequence += 1;
            metadata = metadata || {};
            current = {
                sessionId: 'dm-' + sequence,
                providerId: safeText(descriptor.providerId, 40),
                mediaType: descriptor.mediaType === 'audio' ? 'audio' : 'video',
                title: safeText(metadata.title, 180),
                url: descriptor.url,
                mimeType: safeText(descriptor.mimeType, 100),
                expiresAt: Number.isFinite(descriptor.expiresAt) ? descriptor.expiresAt : null
            };
            position = 0;
            duration = Number.isFinite(descriptor.durationSeconds) && descriptor.durationSeconds >= 0
                ? descriptor.durationSeconds : null;
            errorInfo = null;
            transition(STATES.PREPARING, 'prepare');
            return snapshot();
        },
        buffering: function () {
            requireActive();
            return transition(STATES.BUFFERING, 'buffering');
        },
        playing: function () {
            requireActive();
            return transition(STATES.PLAYING, 'playing');
        },
        pause: function () {
            requireActive();
            if (state !== STATES.PLAYING && state !== STATES.BUFFERING) {
                throw sessionError('NOT_PAUSABLE', 'Медиасеанс сейчас нельзя поставить на паузу.');
            }
            return transition(STATES.PAUSED, 'pause');
        },
        resume: function () {
            requireActive();
            if (state !== STATES.PAUSED) throw sessionError('NOT_PAUSED', 'Медиасеанс не находится на паузе.');
            return transition(STATES.BUFFERING, 'resume');
        },
        beginSeek: function (targetSeconds) {
            requireActive();
            if (state !== STATES.PLAYING && state !== STATES.PAUSED) {
                throw sessionError('NOT_SEEKABLE_NOW', 'Сейчас перемотка недоступна.');
            }
            setPosition(targetSeconds);
            return transition(STATES.SEEKING, 'seek');
        },
        completeSeek: function (isPlaying) {
            requireActive();
            if (state !== STATES.SEEKING) throw sessionError('NOT_SEEKING', 'Перемотка не выполняется.');
            return transition(isPlaying ? STATES.PLAYING : STATES.PAUSED, 'seek-complete');
        },
        updatePosition: function (seconds) {
            requireActive();
            setPosition(seconds);
            emit('timeline');
            return snapshot();
        },
        end: function () {
            requireActive();
            return transition(STATES.ENDED, 'ended');
        },
        fail: function (code, message) {
            requireActive();
            errorInfo = { code: safeText(code, 64) || 'PLAYER_ERROR', message: safeText(message, 240) || 'Ошибка воспроизведения.' };
            return transition(STATES.ERROR, 'error');
        },
        stop: function () {
            if (state !== STATES.IDLE) transition(STATES.IDLE, 'stop');
            current = null;
            position = 0;
            duration = null;
            errorInfo = null;
            emit('cleared');
            return snapshot();
        },
        getPlaybackRequest: function () {
            requireActive();
            return {
                sessionId: current.sessionId,
                providerId: current.providerId,
                mediaType: current.mediaType,
                url: current.url,
                mimeType: current.mimeType
            };
        }
    };
}

module.exports = { STATES: STATES, createMediaSession: createMediaSession, sessionError: sessionError };
