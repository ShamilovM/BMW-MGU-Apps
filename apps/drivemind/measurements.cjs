'use strict';

const MILES_PER_KM = 0.621371192237334;
const FAHRENHEIT_OFFSET = 32;
const FAHRENHEIT_SCALE = 9 / 5;
const US_MPG_FACTOR = 235.214583;

function valid(value) {
  return typeof value === 'number' && Number.isFinite(value);
}

function number(value, locale, maximumFractionDigits) {
  return new Intl.NumberFormat(locale === 'ru' ? 'ru-RU' : 'en-GB', {
    maximumFractionDigits: maximumFractionDigits === undefined ? 1 : maximumFractionDigits
  }).format(value);
}

// All inputs are canonical metric values. Unit conversion happens only at display time.
function formatDistanceKm(km, locale, units) {
  if (!valid(km) || km < 0) return units === 'imperial' ? '— mi' : (locale === 'ru' ? '— км' : '— km');
  const imperial = units === 'imperial';
  return number(imperial ? km * MILES_PER_KM : km, locale) + (imperial ? ' mi' : (locale === 'ru' ? ' км' : ' km'));
}

function formatSpeedKmh(kmh, locale, units) {
  if (!valid(kmh) || kmh < 0) return units === 'imperial' ? '— mph' : (locale === 'ru' ? '— км/ч' : '— km/h');
  const imperial = units === 'imperial';
  return number(imperial ? kmh * MILES_PER_KM : kmh, locale) + (imperial ? ' mph' : (locale === 'ru' ? ' км/ч' : ' km/h'));
}

function formatTemperatureC(celsius, locale, units) {
  if (!valid(celsius)) return units === 'imperial' ? '— °F' : '— °C';
  const imperial = units === 'imperial';
  const value = imperial ? celsius * FAHRENHEIT_SCALE + FAHRENHEIT_OFFSET : celsius;
  return number(value, locale) + (imperial ? ' °F' : ' °C');
}

function formatFuelConsumptionLPer100Km(lPer100Km, locale, units) {
  if (!valid(lPer100Km) || lPer100Km <= 0) return units === 'imperial' ? '— mpg' : (locale === 'ru' ? '— л / 100 км' : '— L/100 km');
  const imperial = units === 'imperial';
  const value = imperial ? US_MPG_FACTOR / lPer100Km : lPer100Km;
  return number(value, locale) + (imperial ? ' mpg' : (locale === 'ru' ? ' л / 100 км' : ' L/100 km'));
}

module.exports = {
  formatDistanceKm,
  formatSpeedKmh,
  formatTemperatureC,
  formatFuelConsumptionLPer100Km
};
