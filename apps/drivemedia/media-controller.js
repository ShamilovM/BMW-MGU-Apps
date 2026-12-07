'use strict';

/*
 * Hardware-agnostic controller joining DriveMedia's session model to an injected
 * native player adapter. The actual BMW audio/video adapter is not implemented here.
 */

var sessionModule = require('./media-session');

function controllerError(code, message) {
    var error = new Error(message);
    error.code = code;
    return error;
}

function createMediaController(options) {
    options = options || {};
    var adapter = options.adapter || {};
    var session = options.session || sessionModule.createMediaSession();
    var authorizeVideo = typeof options.authorizeVideo === 'function'
        ? options.authorizeVideo : function () { return { allowed: false, reason: 'video-policy-not-configured' }; };
    var generation = 0;
    var active = false;

    function requireMethod(name) {
        if (typeof adapter[name] !== 'function') {
            throw controllerError('PLAYER_ADAPTER_UNAVAILABLE', 'Native player adapter does not implement ' + name + '().');
        }
        return adapter[name].bind(adapter);
    }

    function failCurrent(token, error) {
        if (token === generation) {
            if (session.snapshot().state !== sessionModule.STATES.IDLE) {
                try { session.fail(error && error.code || 'PLAYER_ERROR', error && error.message || 'Ошибка медиаплеера.'); }
                catch (ignore) {}
            }
            active = false;
        }
        throw error;
    }

    return {
        session: session,
        load: function (descriptor, metadata) {
            var token = ++generation;
            if (descriptor && descriptor.mediaType !== 'audio') {
                var policy = authorizeVideo();
                if (!policy || policy.allowed !== true) {
                    return Promise.reject(controllerError('VIDEO_BLOCKED', policy && policy.reason || 'Видеовывод не разрешён политикой безопасности.'));
                }
            }
            var open; var play; var stopOld = null;
            try {
                open = requireMethod('open'); play = requireMethod('play');
                if (active) stopOld = requireMethod('stop');
            } catch (error) { return Promise.reject(error); }
            active = false;
            return Promise.resolve().then(function () { return stopOld ? stopOld() : null; }).then(function () {
                if (token !== generation) return session.snapshot();
                session.prepare(descriptor, metadata);
                session.buffering();
                active = true;
                return open(session.getPlaybackRequest());
            }).then(function () {
                if (token !== generation) return session.snapshot();
                return play();
            }).then(function () {
                if (token !== generation) return session.snapshot();
                return session.playing();
            }).catch(function (error) { return failCurrent(token, error); });
        },
        pause: function () {
            var token = generation;
            var currentState = session.snapshot().state;
            if (currentState !== sessionModule.STATES.PLAYING && currentState !== sessionModule.STATES.BUFFERING) {
                return Promise.reject(controllerError('NOT_PAUSABLE', 'Медиасеанс сейчас нельзя поставить на паузу.'));
            }
            var pause;
            try { pause = requireMethod('pause'); } catch (error) { return Promise.reject(error); }
            return Promise.resolve().then(function () { return pause(); }).then(function () {
                if (token !== generation) return session.snapshot();
                return session.pause();
            }).catch(function (error) { return failCurrent(token, error); });
        },
        resume: function () {
            var token = generation;
            if (session.snapshot().state !== sessionModule.STATES.PAUSED) {
                return Promise.reject(controllerError('NOT_PAUSED', 'Медиасеанс не находится на паузе.'));
            }
            var play;
            try {
                play = requireMethod('play');
                session.resume();
            } catch (error) { return Promise.reject(error); }
            return Promise.resolve().then(function () { return play(); }).then(function () {
                if (token !== generation) return session.snapshot();
                return session.playing();
            }).catch(function (error) { return failCurrent(token, error); });
        },
        seek: function (seconds) {
            var token = generation;
            var seekState = session.snapshot().state;
            if (seekState !== sessionModule.STATES.PLAYING && seekState !== sessionModule.STATES.PAUSED) {
                return Promise.reject(controllerError('NOT_SEEKABLE_NOW', 'Сейчас перемотка недоступна.'));
            }
            var seek;
            var wasPlaying = session.snapshot().state === sessionModule.STATES.PLAYING;
            try {
                seek = requireMethod('seek');
                session.beginSeek(seconds);
            } catch (error) { return Promise.reject(error); }
            return Promise.resolve().then(function () { return seek(seconds); }).then(function () {
                if (token !== generation) return session.snapshot();
                session.updatePosition(seconds);
                return session.completeSeek(wasPlaying);
            }).catch(function (error) { return failCurrent(token, error); });
        },
        stop: function () {
            generation += 1;
            active = false;
            var stop;
            try { stop = requireMethod('stop'); } catch (error) {
                session.stop();
                return Promise.reject(error);
            }
            return Promise.resolve().then(function () { return stop(); }).then(function () {
                return session.stop();
            }, function (error) {
                session.stop();
                throw error;
            });
        },
        reportBuffering: function () {
            if (session.snapshot().state !== sessionModule.STATES.BUFFERING) return session.buffering();
            return session.snapshot();
        },
        reportPosition: function (seconds) { return session.updatePosition(seconds); },
        reportEnded: function () { active = false; return session.end(); },
        reportError: function (code, message) {
            active = false;
            return session.fail(code, message);
        }
    };
}

module.exports = {
    createMediaController: createMediaController,
    controllerError: controllerError
};
