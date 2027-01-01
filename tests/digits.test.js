import test from 'node:test';
import assert from 'node:assert/strict';
import { typed } from '../js/digits.js';

const type = (keys, from = '', fresh = false) => keys.reduce((v, k, i) => typed(v, k, fresh && i === 0), from);

test('numbers are typed as people expect', () => {
  assert.equal(type(['1', '8', '0']), '180');
  assert.equal(type([',', '5']), '0,5');
  assert.equal(type(['0', '7']), '7');
  assert.equal(type(['1', ',', ',', '2', '5', '9']), '1,25');
  assert.equal(type(['1', '2', '3', '4', '5', '6', '7']), '123456');
});

test('the first key replaces what was there', () => {
  assert.equal(type(['5'], '200', true), '5');
  assert.equal(type(['del'], '200', true), '');
  assert.equal(type(['5'], '200'), '2005');
});

test('deleting works on numbers written with points', () => {
  assert.equal(type(['del'], '2.000'), '200');
  assert.equal(type(['del'], ''), '');
});
