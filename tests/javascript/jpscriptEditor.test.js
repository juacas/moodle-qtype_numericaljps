/** @jest-environment jsdom */
const fs = require('fs');
const path = require('path');
const vm = require('vm');

function setup() {
  const completions = [];
  let signature;
  let configuration;
  let formatter;
  let cursorChange;
  const editor = {
    getDomNode: () => null,
    addAction: jest.fn(), onMouseDown: jest.fn(),
    onDidChangeCursorPosition: callback => { cursorChange = callback; return {dispose: jest.fn()}; },
    onDidDispose: jest.fn(), trigger: jest.fn(),
    getModel: jest.fn(), getPosition: jest.fn()
  };
  const languages = {
    register: jest.fn(), setMonarchTokensProvider: jest.fn(),
    setLanguageConfiguration: (id, config) => { configuration = config; },
    registerCompletionItemProvider: (id, provider) => completions.push(provider),
    registerSignatureHelpProvider: (id, provider) => { signature = provider; },
    registerDocumentFormattingEditProvider: (id, provider) => { formatter = provider; },
    CompletionItemKind: {Function: 1, Variable: 2, Property: 3, Constant: 4},
    IndentAction: {IndentOutdent: 2}
  };
  const monaco = {languages, editor: {create: jest.fn(() => editor), defineTheme: jest.fn(), setTheme: jest.fn()},
    KeyMod: {CtrlCmd: 1, Alt: 2}, KeyCode: {KeyP: 3}};
  let api;
  let formatApi;
  vm.runInNewContext(fs.readFileSync(path.resolve(__dirname, '../../amd/src/jps/jpscriptFormatter.js'), 'utf8'), {
    define: (deps, factory) => { formatApi = factory(); }
  });
  vm.runInNewContext(fs.readFileSync(path.resolve(__dirname, '../../amd/src/jps/jpscriptEditor.js'), 'utf8'), {
    define: (name, deps, factory) => { api = factory(formatApi); }, monaco, document, window, localStorage, setTimeout
  });
  document.body.innerHTML = '<div id="editor"></div>';
  api.createEditor('editor', '', null, ['vec.select', 'vec.cross', 'print'], {
    'vec.select': {signature: 'vec.select(matrix, rows, cols)', description: 'Select cells',
      example: 'vec.select(a, "*", [1])'},
    'vec.cross': {signature: 'vec.cross(x, y)', description: 'Cross product'},
    'print': {signature: 'print(value)', description: 'Print a value'}
  });
  return {configuration, signature, completions, editor, cursorChange, monaco, formatter};
}

function model(source) {
  return {getValue: () => source, getOffsetAt: () => source.length,
    getLineContent: n => source.split('\n')[n - 1], getWordUntilPosition: () => ({word: '', startColumn: 1, endColumn: 1})};
}

test('block indentation follows the statement line and handles paired braces', () => {
  const {configuration, monaco} = setup();
  const rules = configuration.indentationRules;
  expect(rules.increaseIndentPattern.test('    for (j = 0; j < len(antes); j++) {')).toBe(true);
  expect(rules.increaseIndentPattern.test('    if (x) { cambios++; }')).toBe(false);
  expect(rules.increaseIndentPattern.test('    // {')).toBe(false);
  expect(rules.decreaseIndentPattern.test('    }')).toBe(true);
  expect(configuration.onEnterRules[0].afterText.test('}')).toBe(true);
  expect(configuration.onEnterRules[0].action.indentAction).toBe(monaco.languages.IndentAction.IndentOutdent);
  expect(monaco.editor.create.mock.calls[0][1]).toEqual(expect.objectContaining({autoIndent: 'full', tabSize: 4}));
});

test('registers document formatting with Monaco and returns a full document edit', () => {
  const {formatter} = setup();
  const range = {startLineNumber: 1, endLineNumber: 3};
  const source = 'if (x) {\nvalue = [1,2,3];\n}';
  const edits = formatter.provideDocumentFormattingEdits({getValue: () => source, getFullModelRange: () => range},
    {tabSize: 4, insertSpaces: true});
  expect(edits[0].range).toBe(range);
  expect(edits[0].text).toBe('if (x) {\n    value = [1, 2, 3];\n}');
});

test('shows completion and signatures inside nested calls, arrays and user functions', () => {
  const {signature, completions} = setup();
  expect(completions[0].triggerCharacters).toEqual(expect.arrayContaining(['(', ',', '.']));
  const source = 'func adjust(x, amount) { return x + amount; }\nvec.select(adjust(a, 1), [1, 2], ';
  const result = signature.provideSignatureHelp(model(source), {lineNumber: 2, column: 35});
  expect(result.value.signatures[0].label).toBe('vec.select(matrix, rows, cols)');
  expect(result.value.activeParameter).toBe(2);
  const nested = 'func adjust(x, amount) { return x + amount; }\nvec.select(adjust(a, ';
  const nestedResult = signature.provideSignatureHelp(model(nested), {lineNumber: 2, column: 23});
  expect(nestedResult.value.signatures[0].label).toBe('adjust(x, amount)');
  expect(nestedResult.value.activeParameter).toBe(1);
  const sourceWithArgument = 'rows = [1];\nresult = vec.select(matrix, ro';
  const suggestions = completions[0].provideCompletionItems(model(sourceWithArgument),
    {lineNumber: 2, column: sourceWithArgument.split('\n')[1].length + 1}).suggestions;
  expect(suggestions.some(item => item.label === 'rows')).toBe(true);
  expect(signature.provideSignatureHelp(model('vec.select(a, "hello'), {})).toBeNull();
});

test('refreshes signature help after the cursor enters arguments', () => {
  jest.useFakeTimers();
  const {editor, cursorChange} = setup();
  editor.getModel.mockReturnValue(model('vec.select(a'));
  editor.getPosition.mockReturnValue({lineNumber: 1, column: 13});
  cursorChange();
  jest.advanceTimersByTime(120);
  expect(editor.trigger).toHaveBeenCalledWith('jpscript', 'editor.action.triggerParameterHints', {});
  jest.useRealTimers();
});

test('shows the nested function help when the cursor is on its name or arguments', () => {
  const {signature} = setup();
  const source = 'print("7 vec.cross(" + v1 + ", " + v2 + ") = " + vec.cross(v1, v2));';
  const callStart = source.lastIndexOf('vec.cross');
  const getHelp = offset => signature.provideSignatureHelp({...model(source), getOffsetAt: () => offset}, {})
    ?.value.signatures[0].label;
  expect(getHelp(callStart + 5)).toBe('vec.cross(x, y)');
  expect(getHelp(callStart + 'vec.cross'.length)).toBe('vec.cross(x, y)');
  expect(getHelp(source.lastIndexOf('v2') + 1)).toBe('vec.cross(x, y)');
  expect(getHelp(source.length - 2)).toBe('print(value)');
  expect(getHelp(source.indexOf('vec.cross') + 3)).toBeUndefined();
});
