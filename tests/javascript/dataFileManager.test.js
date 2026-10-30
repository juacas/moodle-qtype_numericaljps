/** @jest-environment jsdom */
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const {TextEncoder, TextDecoder} = require('util');
const M = require('./ideStringsHelper');

function loadManager() {
  let manager;
  vm.runInNewContext(fs.readFileSync(path.resolve(__dirname, '../../amd/src/jps/dataFileManager.js'), 'utf8'), {
    define: (deps, factory) => { manager = factory(); }, document, window, navigator, TextEncoder, TextDecoder, M
  });
  return manager;
}

test('paste, rename and validation share the attachment storage rules', async () => {
  const manager = loadManager();
  const files = {};
  const changed = jest.fn();
  Object.defineProperty(navigator, 'clipboard', {configurable: true, value: {readText: jest.fn(async () => 'x,y\n1,2')}});
  window.prompt = jest.fn(() => 'datos');
  await manager.paste(files, changed);
  expect(files['datos.csv']).toEqual({format: 'csv', content: 'x,y\n1,2'});
  window.prompt = jest.fn(() => 'renamed.csv');
  manager.rename(files, 'datos.csv', changed);
  expect(Object.keys(files)).toEqual(['renamed.csv']);
  await expect(manager.paste(files, changed)).rejects.toThrow('Ya existe');
  expect(changed).toHaveBeenCalledTimes(2);
  navigator.clipboard.readText.mockResolvedValue('{invalid');
  await expect(manager.paste(files, changed)).rejects.toThrow();
});

test('embedded CSV editor updates the context on each edit', () => {
  const manager = loadManager();
  const files = {'data.csv': {format: 'csv', content: 'x,y\n1,2'}};
  const changed = jest.fn();
  const host = document.createElement('div');
  document.body.appendChild(host);
  const first = manager.open(files, changed,
    {container: host, selectedName: 'data.csv', idPrefix: 'test-view', onContentChange: changed});
  const tabBar = host.querySelector('#test-view-tabbar');
  expect(tabBar.contains(host.querySelector('#test-view-tabs'))).toBe(true);
  expect(tabBar.contains(host.querySelector('#test-view-status'))).toBe(true);
  const cell = host.querySelector('table input');
  cell.value = 'hello'; cell.dispatchEvent(new Event('input'));
  expect(files['data.csv'].content).toContain('hello');
  expect(changed).toHaveBeenCalledTimes(1);
  expect(host.querySelector('#test-view-save')).toBeNull();
  expect(host.querySelector('.jps-files-actions')).toBeNull();
  const addRow = host.querySelector('#test-view-add-row');
  expect(addRow.title).toBe('Añadir fila');
  expect(addRow.textContent).toBe('');
  addRow.click();
  expect(files['data.csv'].content.split('\n')).toHaveLength(4);
  host.querySelector('#test-view-add-column').click();
  expect(files['data.csv'].content.split('\n')[0]).toBe('hello,y,');
  first.close();
  const second = manager.open(files, changed, {container: host, selectedName: 'data.csv', idPrefix: 'test-view'});
  expect(host.querySelector('table input').value).toBe('hello');
  second.close(); host.remove();
});

test('JSON cards use Monaco and release it when the card is removed', () => {
  const manager = loadManager();
  const editor = {onDidChangeModelContent: jest.fn(), getValue: () => '{"value": 2}',
    layout: jest.fn(), dispose: jest.fn()};
  window.monaco = {editor: {create: jest.fn(() => editor)}, languages: {json: {jsonDefaults: {
    setDiagnosticsOptions: jest.fn()
  }}}};
  const host = document.createElement('div');
  document.body.appendChild(host);
  const files = {'one.json': {format: 'json', content: '{"value": 1}'}};
  const changed = jest.fn();
  const view = manager.open(files, jest.fn(),
    {container: host, selectedName: 'one.json', idPrefix: 'json-view', onContentChange: changed});
  expect(window.monaco.editor.create).toHaveBeenCalledWith(expect.anything(),
    expect.objectContaining({language: 'json', lineNumbers: 'on', folding: true}));
  editor.onDidChangeModelContent.mock.calls[0][0]();
  expect(files['one.json'].content).toBe('{"value": 2}');
  expect(changed).toHaveBeenCalledTimes(1);
  view.close();
  expect(editor.dispose).toHaveBeenCalled();
  delete window.monaco;
  host.remove();
});

test('temporarily invalid source remains in the context and reports an error', () => {
  const manager = loadManager();
  const files = {'data.json': {format: 'json', content: '{"a":1}'}};
  const original = files['data.json'];
  const host = document.createElement('div');
  document.body.appendChild(host);
  const changed = jest.fn();
  const view = manager.open(files, jest.fn(),
    {container: host, selectedName: 'data.json', idPrefix: 'invalid-view', onContentChange: changed});
  const sourceTab = host.querySelector('#invalid-view-source-tab');
  expect(sourceTab.textContent).toBe('</>');
  sourceTab.click();
  const source = host.querySelector('#invalid-view-source');
  source.value = '{'; source.dispatchEvent(new Event('input'));
  expect(files['data.json'].content).toBe('{');
  expect(files['data.json']).toBe(original);
  expect(host.querySelector('#invalid-view-status').classList.contains('error')).toBe(true);
  source.value = '{"a":2}'; source.dispatchEvent(new Event('input'));
  expect(files['data.json'].content).toBe('{"a":2}');
  expect(files['data.json']).toBe(original);
  expect(host.querySelector('#invalid-view-status').classList.contains('error')).toBe(false);
  expect(changed).toHaveBeenCalledTimes(2);
  view.close(); host.remove();
});

test('renaming in the manager retains attachment identity', () => {
  const manager = loadManager();
  const files = {'old.csv': {format: 'csv', content: 'a,b\n1,2'}};
  const original = files['old.csv'];
  const changed = jest.fn();
  const dialog = manager.open(files, changed);
  document.querySelector('#jps-files-dialog-list .selected').ondblclick();
  const name = document.querySelector('#jps-files-dialog-list input');
  name.value = 'new.csv';
  name.dispatchEvent(new KeyboardEvent('keydown', {key: 'Enter'}));
  document.getElementById('jps-files-dialog-save').click();
  expect(files['new.csv']).toBe(original);
  expect(files['old.csv']).toBeUndefined();
  expect(changed).toHaveBeenCalledTimes(1);
  dialog.close();
});

test('the attachment manager pastes, selects and saves a clipboard file into the context', async () => {
  const manager = loadManager();
  const files = {};
  const changed = jest.fn();
  Object.defineProperty(navigator, 'clipboard', {configurable: true, value: {readText: jest.fn(async () => 'a,b\n1,2')}});
  window.prompt = jest.fn(() => 'copied');
  const dialog = manager.open(files, changed);
  document.getElementById('jps-files-dialog-paste').click();
  await new Promise(resolve => setTimeout(resolve, 0));
  expect(files['copied.csv'].content).toBe('a,b\n1,2');
  expect(document.querySelector('#jps-files-dialog-list .selected .jps-files-entry-name').textContent).toBe('copied.csv');
  expect(document.querySelector('#jps-files-dialog-list .selected .jps-file-format').textContent).toBe('CSV');
  expect(document.getElementById('jps-files-dialog-save').parentElement.id).toBe('jps-files-dialog-sidebar');
  expect(document.querySelector('#jps-files-dialog-viewer .jps-files-csv-table')).not.toBeNull();
  expect(changed).toHaveBeenCalledTimes(1);
  const input = document.querySelector('#jps-files-dialog-viewer table input');
  input.value = 'edited'; input.dispatchEvent(new Event('input'));
  expect(files['copied.csv'].content).toBe('a,b\n1,2');
  document.getElementById('jps-files-dialog-save').click();
  expect(files['copied.csv'].content).toContain('edited');
  expect(changed).toHaveBeenCalledTimes(2);
  dialog.close();
});
