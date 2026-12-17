'use strict';

const assert = require('node:assert/strict');
const test = require('node:test');
const cbs = require('./vehicle-care-cbs.cjs');

test('parses BMW CBS service records using the documented service app field names', () => {
    const records = cbs.parseServiceList({
        cbsDataServiceList: [
            { cBSIdentifier: 1, cBSColor: 3, cBSServcieName: 'Engine oil', cBSServiceWay: '12 300 km', cBSServiceDate: '09/2027' },
            { cBSIdentifier: 3, cBSColor: 2, cBSServiceName: 'Brake fluid', cBSServiceWay: '', cBSServiceDate: '11/2026' }
        ]
    });
    assert.equal(records.length, 2);
    assert.deepEqual(records[0], {
        id: '1', name: 'Engine oil', distance: '12 300 km', date: '09/2027', color: 3
    });
    assert.equal(records[1].name, 'Brake fluid');
    assert.equal(records[1].color, 2);
});

test('parses nested SOME/IP union wrappers and enum-valued statuses', () => {
    const records = cbs.parseServiceList({
        cbsDataServiceList: {
            value: [
                { result: { cBSIdentifier: { value: 17 }, cBSColor: { GREEN: 3 }, cBSServiceName: { value: 'Vehicle check' }, cBSServiceWay: { value: '9 800 km' } } },
                { result: { cBSIdentifier: { value: 18 }, cBSServiceName: { value: 'Rear brakes' }, cBSServiceDate: { value: '07/2027' } } }
            ]
        }
    });
    assert.equal(records.length, 2);
    assert.equal(records[0].id, '17');
    assert.equal(records[0].color, 3);
    assert.equal(records[0].name, 'Vehicle check');
    assert.equal(records[1].id, '18');
    assert.equal(records[1].color, null);
    assert.equal(records[1].date, '07/2027');
});

test('parses CBS next-service summary without fabricating missing fields', () => {
    const summary = cbs.parseNextService({
        wrapper: {
            cBSDataSBAText: { value: 'Engine oil' },
            cBSDataSBADistance: { value: '12 300 km' },
            cBSDataSBADate: { value: '09/2027' },
            cBSDataSBAColor: { GREEN: 3 }
        }
    });
    assert.deepEqual(summary, {
        name: 'Engine oil', distance: '12 300 km', date: '09/2027', color: 3
    });
    assert.deepEqual(cbs.parseNextService({}), {
        name: '', distance: '', date: '', color: null
    });
});

test('does not infer status from unknown codes or malformed records', () => {
    assert.equal(cbs.statusLabel(99), 'СТАТУС НЕИЗВЕСТЕН');
    assert.equal(cbs.statusLabel(3), 'OK · ПО ДАННЫМ CBS');
    assert.deepEqual(cbs.parseServiceList({ value: 'not-an-array' }), []);
});
