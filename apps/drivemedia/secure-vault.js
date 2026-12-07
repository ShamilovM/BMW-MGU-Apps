'use strict';

/*
 * Encrypted provider credential vault.
 *
 * A platform-backed 32-byte encryption key is mandatory. The vault never
 * creates/stores its own key next to ciphertext: if secure key storage is not
 * available, the feature fails closed instead of silently writing plaintext.
 */

var crypto = require('crypto');

function vaultError(code, message) {
    var error = new Error(message);
    error.code = code;
    return error;
}

function cleanId(value) {
    var id = String(value || '').trim();
    if (!/^[a-z0-9_-]{1,48}$/i.test(id)) {
        throw vaultError('VAULT_INVALID_PROVIDER', 'Provider id is invalid.');
    }
    return id;
}

function createEncryptedVault(options) {
    options = options || {};
    var keyProvider = options.keyProvider;
    var storage = options.storage;
    var algorithm = 'aes-256-gcm';
    var version = 1;

    function requireAdapters() {
        if (!keyProvider || typeof keyProvider.getKey !== 'function') {
            throw vaultError('SECURE_KEYSTORE_UNAVAILABLE', 'A platform secure key provider is required.');
        }
        if (!storage || typeof storage.read !== 'function' ||
            typeof storage.write !== 'function' || typeof storage.remove !== 'function') {
            throw vaultError('VAULT_STORAGE_UNAVAILABLE', 'Encrypted vault storage adapter is unavailable.');
        }
    }

    function getKey() {
        requireAdapters();
        return Promise.resolve().then(function () {
            return keyProvider.getKey('drivemedia.provider-credentials');
        }).then(function (key) {
            if (!Buffer.isBuffer(key) || key.length !== 32) {
                throw vaultError('SECURE_KEY_INVALID', 'Platform secure key provider must return exactly 32 bytes.');
            }
            return key;
        });
    }

    function encrypt(providerId, value) {
        return getKey().then(function (key) {
            var iv = crypto.randomBytes(12);
            var cipher = crypto.createCipheriv(algorithm, key, iv);
            cipher.setAAD(Buffer.from('drivemedia:' + providerId + ':v' + version, 'utf8'));
            var plaintext = Buffer.from(JSON.stringify(value), 'utf8');
            var ciphertext = Buffer.concat([cipher.update(plaintext), cipher.final()]);
            return {
                version: version,
                algorithm: algorithm,
                iv: iv.toString('base64'),
                tag: cipher.getAuthTag().toString('base64'),
                ciphertext: ciphertext.toString('base64')
            };
        });
    }

    function decrypt(providerId, envelope) {
        if (!envelope || envelope.version !== version || envelope.algorithm !== algorithm) {
            return Promise.reject(vaultError('VAULT_FORMAT_UNSUPPORTED', 'Encrypted credential record has an unsupported format.'));
        }
        return getKey().then(function (key) {
            try {
                var iv = Buffer.from(envelope.iv, 'base64');
                var tag = Buffer.from(envelope.tag, 'base64');
                var ciphertext = Buffer.from(envelope.ciphertext, 'base64');
                if (iv.length !== 12 || tag.length !== 16 || ciphertext.length > 65536) {
                    throw new Error('invalid envelope');
                }
                var decipher = crypto.createDecipheriv(algorithm, key, iv);
                decipher.setAAD(Buffer.from('drivemedia:' + providerId + ':v' + version, 'utf8'));
                decipher.setAuthTag(tag);
                var plaintext = Buffer.concat([decipher.update(ciphertext), decipher.final()]);
                var value = JSON.parse(plaintext.toString('utf8'));
                if (!value || typeof value !== 'object' || Array.isArray(value)) {
                    throw new Error('invalid payload');
                }
                return value;
            } catch (error) {
                throw vaultError('VAULT_DECRYPT_FAILED', 'Credential record could not be authenticated or decrypted.');
            }
        });
    }

    return {
        get: function (providerId) {
            var id;
            try { id = cleanId(providerId); requireAdapters(); }
            catch (error) { return Promise.reject(error); }
            return Promise.resolve(storage.read(id)).then(function (record) {
                if (!record) return null;
                return decrypt(id, record);
            });
        },
        set: function (providerId, credentials) {
            var id;
            try {
                id = cleanId(providerId);
                requireAdapters();
            } catch (error) { return Promise.reject(error); }
            if (!credentials || typeof credentials !== 'object' || Array.isArray(credentials)) {
                return Promise.reject(vaultError('VAULT_INVALID_CREDENTIALS', 'Credential record must be a plain object.'));
            }
            return encrypt(id, credentials).then(function (record) {
                return storage.write(id, record);
            }).then(function () { return true; });
        },
        remove: function (providerId) {
            var id;
            try { id = cleanId(providerId); requireAdapters(); }
            catch (error) { return Promise.reject(error); }
            return Promise.resolve(storage.remove(id)).then(function () { return true; });
        }
    };
}

module.exports = {
    createEncryptedVault: createEncryptedVault,
    vaultError: vaultError
};
