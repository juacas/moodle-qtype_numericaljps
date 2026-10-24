const fs = require('fs');
const path = require('path');
const vm = require('vm');

const filename = path.resolve(__dirname, '../../amd/src/jps/jpscriptValidation.js');
let validation;
vm.runInNewContext(fs.readFileSync(filename, 'utf8'), {
  define: (name, deps, factory) => { validation = factory(); },
  monaco: {MarkerSeverity: {Error: 8}}
}, {filename});

test('accepts scientific notation in an object followed by a comma', () => {
  const code = 'engineering = {\n    value: 1.2E-3,\n    value2: 123\n};';
  expect(validation.validate(code).errors).toEqual([]);
});

test('accepts scientific notation in assignments', () => {
  expect(validation.validate('value = 1.2E-3;\nother = .5e+2;').errors).toEqual([]);
});

test('rejects a colon outside an object literal', () => {
  const result = validation.validate('value : 1.2E-3;');
  expect(result.errors).toContain("Line 1: Unexpected ':' outside an object literal");
  expect(result.markers[0].startColumn).toBe(7);
});

test('accepts var declarations and arithmetic in object values', () => {
  const code = 'var base = 10-5;\nresult = {sum: base+2, difference: 10 - 5};';
  expect(validation.validate(code).errors).toEqual([]);
});

test('accepts multiplication by a variable in object values', () => {
  const code = 'plot = {\n    x: 500 * Ts,\n    y: s0 * Ao\n};';
  expect(validation.validate(code).errors).toEqual([]);
});

test('accepts exponentiation in assignments and object values', () => {
  const code = 'square = 2^2;\nplot = {x: 500 * Ts^2, y: s0^2 * Ao};';
  expect(validation.validate(code).errors).toEqual([]);
});
