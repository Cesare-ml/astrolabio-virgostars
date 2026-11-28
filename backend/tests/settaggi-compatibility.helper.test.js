'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');

const {
  normalizeSettaggiForPersistence,
} = require('../helpers/settaggi-compatibility.helper');

test('mantiene snake_case canonica e rimuove il renderer alias camelCase', () => {
  const input = {
    skin_id: 'dark-bn',
    transaturnini_se_congiunti: false,
    transaturniniSeCongiunti: true,
  };

  const result = normalizeSettaggiForPersistence(input);

  assert.equal(result.transaturnini_se_congiunti, false);
  assert.equal(Object.prototype.hasOwnProperty.call(result, 'transaturniniSeCongiunti'), false);
  assert.equal(input.transaturnini_se_congiunti, false);
  assert.equal(input.transaturniniSeCongiunti, true);
  assert.notEqual(result, input);
});

test('accetta camelCase legacy quando snake_case manca ma persiste solo snake_case', () => {
  const result = normalizeSettaggiForPersistence({
    transaturniniSeCongiunti: true,
  });

  assert.deepEqual(result, {
    transaturnini_se_congiunti: true,
  });
});

test('preserva le altre proprietà settings', () => {
  const result = normalizeSettaggiForPersistence({
    transaturnini_se_congiunti: true,
    domificazione_selezionata: 'placido',
    elementi_celesti: { Saturn: { att: true, orb: 6 } },
  });

  assert.equal(result.transaturnini_se_congiunti, true);
  assert.equal(result.domificazione_selezionata, 'placido');
  assert.deepEqual(result.elementi_celesti, { Saturn: { att: true, orb: 6 } });
});

test('input non-oggetto viene lasciato invariato', () => {
  assert.equal(normalizeSettaggiForPersistence(null), null);
  assert.equal(normalizeSettaggiForPersistence(false), false);
});
