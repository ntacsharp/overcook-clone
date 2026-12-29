'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
globalThis.window = globalThis; globalThis.MSC = globalThis.MSC || {};
globalThis.addEventListener = () => {}; globalThis.document = { activeElement: null };
require(path.join(__dirname, '..', 'src', 'input.js'));
const { Input } = globalThis.MSC;
const every = () => Input.binds.flatMap(p => Input.ACTIONS.flatMap(a => p[a]));

test('rebinding swaps with the partner instead of robbing them', () => {
  Input.reset(); const n = every().length;
  Input.rebind(0, 'grab', 'KeyK');
  assert.deepEqual(Input.binds[0].grab, ['KeyK']); assert.deepEqual(Input.binds[1].grab, ['KeyF', 'Numpad1']);
  assert.equal(every().length, n); assert.equal(new Set(every()).size, n, 'no key does two things');
});
test('rebinding keeps the numpad spare', () => {
  Input.reset(); Input.rebind(1, 'use', 'KeyM');
  assert.deepEqual(Input.binds[1].use, ['KeyM', 'Numpad2']);
});
test('damaged saved keys are ignored', () => {
  Input.reset(); Input.load({ binds: [{ up: 'x' }, null] });
  assert.deepEqual(Input.binds[0].up, ['KeyW']);
});
