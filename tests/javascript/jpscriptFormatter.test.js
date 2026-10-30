const fs = require('fs');
const path = require('path');
const vm = require('vm');
let formatter;
vm.runInNewContext(fs.readFileSync(path.resolve(__dirname, '../../amd/src/jps/jpscriptFormatter.js'), 'utf8'), {
  define: (deps, factory) => { formatter = factory(); }
});

test('wraps a long array at element boundaries within 80 columns and is stable', () => {
  const source = 'if (ok) {\nvalues = [' + Array.from({length: 55}, (_, i) => i).join(',') + '];\n}';
  const output = formatter.format(source);
  expect(output).toContain('\n    values = [');
  expect(output.split('\n').every(line => line.length <= 80)).toBe(true);
  expect(output.match(/\d+/g).map(Number)).toEqual(Array.from({length: 55}, (_, i) => i));
  expect(formatter.format(output)).toBe(output);
});

test('preserves comments, strings, nested arrays, expressions and indexing', () => {
  const source = 'if (flag) {\n// [a,b] {\ntext = "[a, b] // {}";\n' +
    'items = [[1,2],[3,4],fn(a,b),{"x": 1}];\nvalue = items[1][0];\n}';
  const output = formatter.format(source);
  expect(output).toContain('    // [a,b] {');
  expect(output).toContain('    text = "[a, b] // {}";');
  expect(output).toContain('    items = [[1, 2], [3, 4], fn(a,b), {"x": 1}];');
  expect(output).toContain('    value = items[1][0];');
  expect(formatter.format(output)).toBe(output);
});

test('does not move line comments within arrays or change multiline string contents', () => {
  const source = 'if (ok) {\ntext = "first\n  { second\nthird";\nvalues = [1, // comment\n  2, 3];\n}';
  const output = formatter.format(source);
  expect(output).toContain('"first\n  { second\nthird"');
  expect(output).toContain('1, // comment\n');
});

test('uses tabs and preserves CRLF', () => {
  expect(formatter.format('if (x) {\r\na = [1,2];\r\n}', {insertSpaces: false})).toBe(
    'if (x) {\r\n\ta = [1, 2];\r\n}');
});

test('expands and indents nested blocks while preserving for headers and else', () => {
  const source = 'if (condition == 1){for (j = 0; j < len(antes); j++){if (str.strcmp(antes[j], despues[j]) != 0) { cambios++; }}}else{cambios=0;}';
  const output = formatter.format(source);
  expect(output).toBe('if (condition == 1) {\n    for (j = 0; j < len(antes); j++) {\n' +
    '        if (str.strcmp(antes[j], despues[j]) != 0) {\n            cambios++;\n        }\n    }\n} else {\n    cambios=0;\n}');
  expect(formatter.format(output)).toBe(output);
});
