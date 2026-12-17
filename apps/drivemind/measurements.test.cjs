'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const measurements = require('./measurements.cjs');

test('distance is formatted from canonical kilometres', () => {
  assert.equal(measurements.formatDistanceKm(10, 'en', 'metric'), '10 km');
  assert.equal(measurements.formatDistanceKm(10, 'en', 'imperial'), '6.2 mi');
});

test('speed is formatted from canonical kilometres per hour', () => {
  assert.equal(measurements.formatSpeedKmh(100, 'en', 'metric'), '100 km/h');
  assert.equal(measurements.formatSpeedKmh(100, 'en', 'imperial'), '62.1 mph');
});

test('temperature is formatted from canonical Celsius', () => {
  assert.equal(measurements.formatTemperatureC(20, 'en', 'metric'), '20 °C');
  assert.equal(measurements.formatTemperatureC(20, 'en', 'imperial'), '68 °F');
});

test('fuel consumption uses US miles per US gallon for imperial units', () => {
  assert.equal(measurements.formatFuelConsumptionLPer100Km(8, 'en', 'metric'), '8 L/100 km');
  assert.equal(measurements.formatFuelConsumptionLPer100Km(8, 'en', 'imperial'), '29.4 mpg');
});

test('missing and invalid measurements retain their selected unit', () => {
  assert.equal(measurements.formatDistanceKm(null, 'en', 'imperial'), '— mi');
  assert.equal(measurements.formatDistanceKm(-1, 'en', 'metric'), '— km');
  assert.equal(measurements.formatSpeedKmh(-1, 'en', 'metric'), '— km/h');
  assert.equal(measurements.formatSpeedKmh(NaN, 'en', 'metric'), '— km/h');
  assert.equal(measurements.formatTemperatureC(undefined, 'en', 'imperial'), '— °F');
  assert.equal(measurements.formatFuelConsumptionLPer100Km(0, 'en', 'imperial'), '— mpg');
  assert.equal(measurements.formatFuelConsumptionLPer100Km(null, 'ru', 'metric'), '— л / 100 км');
});
