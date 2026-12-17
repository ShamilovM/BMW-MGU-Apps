'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const i18n = require('./i18n.cjs');

test('RU and EN are supported and stable', () => {
  assert.deepEqual(i18n.SUPPORTED_LOCALES, ['ru', 'en']);
  assert.equal(i18n.resolveLocale('ru'), 'ru');
  assert.equal(i18n.resolveLocale('en'), 'en');
  assert.equal(i18n.translate('Профиль водителя', 'en'), 'Driver profile');
  assert.equal(i18n.translate('Профиль водителя', 'ru'), 'Профиль водителя');
});

test('system locale resolves to a supported language', () => {
  assert.ok(['ru', 'en'].includes(i18n.resolveLocale('system')));
});

test('number and date formatting are locale-aware', () => {
  assert.equal(i18n.formatNumber(1234.5, 'en'), '1,234.5');
  assert.equal(i18n.formatNumber(1234.5, 'ru'), '1 234,5');
  assert.match(i18n.formatDate('2026-12-17T12:00:00Z', 'en'), /2026/);
});

test('unknown strings are preserved rather than replaced with question marks', () => {
  const value = 'Łódź · Ёж — 42';
  assert.equal(i18n.translate(value, 'en'), value);
  assert.ok(!i18n.translate(value, 'en').includes('?'));
});
