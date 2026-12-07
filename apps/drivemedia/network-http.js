'use strict';

/*
 * Minimal HTTPS JSON/form transport for native provider adapters.
 * No automatic redirects, cookies, or credential-bearing URLs. Providers pass
 * credentials in POST bodies or Authorization headers; nothing is logged.
 */

var url = require('url');
var httpsDefault = require('https');

function transportError(code, message) {
    var error = new Error(message);
    error.code = code;
    return error;
}

function clean(value, maxLength) {
    return String(value === undefined || value === null ? '' : value)
        .replace(/[\u0000-\u001f\u007f]/g, ' ')
        .trim().slice(0, maxLength || 240);
}

function parseHttpsUrl(value, allowedHosts) {
    var parsed;
    try { parsed = url.parse(String(value || '')); } catch (error) { parsed = null; }
    if (!parsed || parsed.protocol !== 'https:' || !parsed.hostname ||
        parsed.auth || parsed.hash) {
        throw transportError('HTTPS_URL_REJECTED', 'Only credential-free HTTPS URLs are accepted.');
    }
    var hostname = parsed.hostname.toLowerCase();
    if (allowedHosts && allowedHosts.length) {
        var allowed = allowedHosts.some(function (entry) {
            var host = String(entry || '').toLowerCase();
            return hostname === host || (host.charAt(0) === '.' && hostname.slice(-host.length) === host);
        });
        if (!allowed) throw transportError('HTTPS_HOST_NOT_ALLOWED', 'HTTPS host is not allowlisted: ' + hostname);
    }
    return parsed;
}

function createHttpTransport(options) {
    options = options || {};
    var https = options.https || httpsDefault;
    var defaultTimeoutMs = Math.max(1000, Math.min(30000, Number(options.timeoutMs) || 12000));
    var defaultMaxBytes = Math.max(1024, Math.min(4 * 1024 * 1024, Number(options.maxResponseBytes) || 1024 * 1024));
    var allowedHosts = Array.isArray(options.allowedHosts) ? options.allowedHosts.slice() : null;

    function request(method, address, body, requestOptions) {
        requestOptions = requestOptions || {};
        var parsed;
        try { parsed = parseHttpsUrl(address, requestOptions.allowedHosts || allowedHosts); }
        catch (error) { return Promise.reject(error); }
        if (!https || typeof https.request !== 'function') {
            return Promise.reject(transportError('HTTPS_TRANSPORT_UNAVAILABLE', 'Node HTTPS transport is unavailable.'));
        }
        var timeoutMs = Math.max(1000, Math.min(30000, Number(requestOptions.timeoutMs) || defaultTimeoutMs));
        var maxBytes = Math.max(1024, Math.min(4 * 1024 * 1024, Number(requestOptions.maxResponseBytes) || defaultMaxBytes));
        var headers = Object.assign({ Accept: 'application/json' }, requestOptions.headers || {});
        if (body !== null && body !== undefined) {
            headers['Content-Length'] = Buffer.byteLength(body, 'utf8');
        }

        return new Promise(function (resolve, reject) {
            var settled = false;
            var req;
            function finish(error, value) {
                if (settled) return;
                settled = true;
                if (error) reject(error);
                else resolve(value);
            }

            try {
                req = https.request({
                    protocol: 'https:',
                    hostname: parsed.hostname,
                    port: parsed.port || 443,
                    method: method,
                    path: parsed.path || '/',
                    headers: headers
                }, function (response) {
                    var status = Number(response.statusCode) || 0;
                    var chunks = [];
                    var received = 0;
                    response.on('data', function (chunk) {
                        if (settled) return;
                        var buffer = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk);
                        received += buffer.length;
                        if (received > maxBytes) {
                            try { response.destroy(); } catch (ignore) {}
                            finish(transportError('HTTP_RESPONSE_TOO_LARGE', 'Provider response exceeded the configured size limit.'));
                            return;
                        }
                        chunks.push(buffer);
                    });
                    response.on('error', function () {
                        finish(transportError('HTTP_RESPONSE_FAILED', 'Provider response stream failed.'));
                    });
                    response.on('end', function () {
                        if (settled) return;
                        var text = Buffer.concat(chunks).toString('utf8');
                        if (status >= 300 && status < 400) {
                            var redirectError = transportError('HTTP_REDIRECT_REJECTED', 'Provider attempted an HTTP redirect; it must be validated explicitly.');
                            redirectError.status = status;
                            redirectError.location = clean(response.headers && response.headers.location, 2048);
                            finish(redirectError);
                            return;
                        }
                        if (status < 200 || status >= 300) {
                            var error = transportError('HTTP_STATUS_' + status, 'Provider returned HTTP status ' + status + '.');
                            error.status = status;
                            try { error.body = JSON.parse(text); } catch (ignore) { error.body = null; }
                            finish(error);
                            return;
                        }
                        finish(null, text);
                    });
                });
                req.on('error', function () {
                    finish(transportError('HTTPS_REQUEST_FAILED', 'HTTPS request failed.'));
                });
                if (typeof req.setTimeout === 'function') {
                    req.setTimeout(timeoutMs, function () {
                        try { req.destroy(); } catch (ignore) {}
                        finish(transportError('HTTPS_TIMEOUT', 'Provider request timed out.'));
                    });
                }
                if (body !== null && body !== undefined) req.write(body);
                req.end();
            } catch (error) {
                finish(transportError('HTTPS_REQUEST_FAILED', 'Unable to start HTTPS request.'));
            }
        });
    }

    return {
        getJson: function (address, requestOptions) {
            requestOptions = requestOptions || {};
            var maxRedirects = Number.isInteger(requestOptions.maxRedirects)
                ? Math.max(0, Math.min(5, requestOptions.maxRedirects)) : 3;
            function get(addressValue, redirectsLeft) {
                return request('GET', addressValue, null, requestOptions).catch(function (error) {
                    var redirectStatus = [301, 302, 303, 307, 308].indexOf(error && error.status) >= 0;
                    if (!redirectStatus || redirectsLeft <= 0 || !error.location) throw error;
                    var target;
                    try { target = new (require('url').URL)(error.location, addressValue).toString(); }
                    catch (ignore) { throw transportError('HTTP_REDIRECT_REJECTED', 'Provider supplied an invalid redirect location.'); }
                    parseHttpsUrl(target, requestOptions.allowedHosts || allowedHosts);
                    return get(target, redirectsLeft - 1);
                }).then(function (text) {
                    try { return JSON.parse(text); }
                    catch (error) { throw transportError('HTTP_INVALID_JSON', 'Provider returned invalid JSON.'); }
                });
            }
            return get(address, maxRedirects);
        },
        postForm: function (address, body, requestOptions) {
            requestOptions = requestOptions || {};
            var headers = Object.assign({
                'Content-Type': 'application/x-www-form-urlencoded'
            }, requestOptions.headers || {});
            return request('POST', address, String(body || ''), Object.assign({}, requestOptions, { headers: headers }))
                .then(function (text) {
                    if (!text) return {};
                    try { return JSON.parse(text); }
                    catch (error) { throw transportError('HTTP_INVALID_JSON', 'Provider returned invalid JSON.'); }
                });
        }
    };
}

module.exports = {
    createHttpTransport: createHttpTransport,
    parseHttpsUrl: parseHttpsUrl,
    transportError: transportError
};
