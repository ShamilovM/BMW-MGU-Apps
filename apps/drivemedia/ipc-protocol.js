'use strict';

/*
 * Bounded JSON-lines IPC envelope for the future MGU app <-> media-service link.
 * Transport/socket creation is intentionally platform-injected and not assumed.
 */

var MAX_FRAME_BYTES = 65536;
var TYPES = ['request', 'response', 'event'];

function protocolError(code, message) {
    var error = new Error(message);
    error.code = code;
    return error;
}

function validateMessage(message) {
    if (!message || typeof message !== 'object' || Array.isArray(message)) {
        throw protocolError('INVALID_MESSAGE', 'IPC message must be a JSON object.');
    }
    if (message.version !== 1) throw protocolError('UNSUPPORTED_VERSION', 'Unsupported IPC protocol version.');
    if (TYPES.indexOf(message.type) < 0) throw protocolError('INVALID_MESSAGE_TYPE', 'Unsupported IPC message type.');
    if (typeof message.name !== 'string' || !/^[a-z][a-z0-9._-]{0,63}$/.test(message.name)) {
        throw protocolError('INVALID_MESSAGE_NAME', 'Invalid IPC message name.');
    }
    if (message.type !== 'event' && (typeof message.id !== 'string' || !/^[A-Za-z0-9_-]{1,80}$/.test(message.id))) {
        throw protocolError('INVALID_MESSAGE_ID', 'Request and response messages require a bounded id.');
    }
    if (message.payload !== undefined && (message.payload === null || typeof message.payload !== 'object')) {
        throw protocolError('INVALID_PAYLOAD', 'IPC payload must be an object or array.');
    }
    return message;
}

function encode(message) {
    validateMessage(message);
    var frame = Buffer.from(JSON.stringify(message) + '\n', 'utf8');
    if (frame.length > MAX_FRAME_BYTES) {
        throw protocolError('FRAME_TOO_LARGE', 'IPC frame exceeds the configured size limit.');
    }
    return frame;
}

function createDecoder(options) {
    options = options || {};
    var maxBytes = Number.isInteger(options.maxFrameBytes) && options.maxFrameBytes > 0
        ? Math.min(options.maxFrameBytes, MAX_FRAME_BYTES) : MAX_FRAME_BYTES;
    var pending = Buffer.alloc(0);

    return {
        push: function (chunk) {
            if (typeof chunk === 'string') chunk = Buffer.from(chunk, 'utf8');
            if (!Buffer.isBuffer(chunk)) throw protocolError('INVALID_CHUNK', 'IPC chunk must be a string or Buffer.');
            pending = Buffer.concat([pending, chunk]);
            var messages = [];
            var newline;
            while ((newline = pending.indexOf(10)) >= 0) {
                var line = pending.slice(0, newline);
                pending = pending.slice(newline + 1);
                if (!line.length) continue;
                if (line.length > maxBytes) throw protocolError('FRAME_TOO_LARGE', 'IPC frame exceeds the configured size limit.');
                var parsed;
                try { parsed = JSON.parse(line.toString('utf8')); }
                catch (error) { throw protocolError('INVALID_JSON', 'IPC frame contains invalid JSON.'); }
                messages.push(validateMessage(parsed));
            }
            if (pending.length > maxBytes) {
                pending = Buffer.alloc(0);
                throw protocolError('FRAME_TOO_LARGE', 'Incomplete IPC frame exceeds the configured size limit.');
            }
            return messages;
        },
        reset: function () { pending = Buffer.alloc(0); },
        pendingBytes: function () { return pending.length; }
    };
}

module.exports = {
    MAX_FRAME_BYTES: MAX_FRAME_BYTES,
    validateMessage: validateMessage,
    encode: encode,
    createDecoder: createDecoder,
    protocolError: protocolError
};
