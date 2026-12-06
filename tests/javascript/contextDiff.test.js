/** @jest-environment jsdom */
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const loadAttachments = require('./attachmentCollectionHelper');

function loadContextDiff() {
  const file = path.resolve(__dirname, '../../amd/src/contextdiff.js');
  let api;
  const models = [];
  const monaco = {
    languages: {
      getLanguages: () => [],
      register: jest.fn(),
      setMonarchTokensProvider: jest.fn()
    },
    editor: {
      defineTheme: jest.fn(),
      setTheme: jest.fn(),
      setModelLanguage: jest.fn((model, language) => { model.language = language; }),
      createModel: jest.fn((value, language) => {
        const model = {value, language, setValue(next) { this.value = next; }, dispose: jest.fn()};
        models.push(model);
        return model;
      }),
      createDiffEditor: jest.fn(() => ({
        setModel: jest.fn(),
        updateOptions: jest.fn(),
        layout: jest.fn(),
        dispose: jest.fn(),
        getLineChanges: () => [],
        getOriginalEditor: () => ({revealLineInCenter: jest.fn()}),
        getModifiedEditor: () => ({revealLineInCenter: jest.fn()})
      }))
    }
  };
  window.monaco = monaco;
  vm.runInNewContext(fs.readFileSync(file, 'utf8'), {
    define: (deps, factory) => { api = factory(loadAttachments(), {load: () => Promise.resolve(monaco)}); },
    document,
    window,
    M: {cfg: {wwwroot: '/moodle'}},
    Object,
    Array,
    Set,
    Promise,
    Error,
    JSON,
    String
  }, {filename: file});
  return {api, models, monaco};
}

const flush = () => new Promise(resolve => setTimeout(resolve, 0));

test('dirty comparison matches the visible sections for empty maps and actual edits', () => {
  const {api} = loadContextDiff();
  const before = {ctx_id: 1, context_version: 1, name: 'Example', description: '', script: 'x=1;',
    files: {}, plots: {}, input_vars: {}};
  const after = {...before, ctx_id: 2, context_version: 2, files: [], plots: [], input_vars: []};
  expect(api.areEqual(before, after)).toBe(true);
  expect(api.compareEntries(before.files, after.files)).toHaveLength(0);
  after.files = {'data.csv': {format: 'csv', content: 'x,y\n1,2'}};
  expect(api.areEqual(before, after)).toBe(false);
  expect(JSON.parse(JSON.stringify(api.compareEntries(before.files, after.files))))
    .toEqual([{name: 'data.csv', kind: 'added'}]);
});

test('empty collections and added attachments never create phantom CSV rows', async() => {
  document.body.innerHTML = '';
  const {api, models} = loadContextDiff();
  const review = api.review({title: 'Changes', translate: key => key, previous: {}, incoming: {},
    sections: [
      {title: 'Empty', format: 'csv', previous: {}, incoming: []},
      {title: 'Added', format: 'csv', previous: [], incoming: {format: {format: 'csv', content: 'x,y\n1,2'}}}
    ], buttons: [{value: 'cancel', label: 'Cancel'}]});
  await flush();
  const sections = document.querySelectorAll('.jps-import-review-changes');
  expect(sections[0].textContent).toContain('nochanges');
  sections[0].querySelector('.jps-import-review-section-select').click();
  expect(models[0].value).toBe('{}');
  expect(models[1].value).toBe('{}');
  sections[1].querySelector('.jps-import-review-change-select').click();
  expect(models[0].value).toBe('');
  expect(models[1].value).toBe('x,y\n1,2');
  document.querySelector('.jps-import-review-controls button').click();
  await review;
});

test('compares the exact JSON attachment content with JSON highlighting', async() => {
  document.body.innerHTML = '';
  const {api, models} = loadContextDiff();
  const before = '{\n  "name": "before"\n}';
  const after = '{\n  "name": "after"\n}';
  const review = api.review({title: 'Changes', translate: key => key, previous: {}, incoming: {},
    sections: [{title: 'Attachments', format: 'csv',
      previous: {'data.json': {format: 'json', content: before}},
      incoming: {'data.json': {format: 'json', content: after}}}],
    buttons: [{value: 'cancel', label: 'Cancel'}]});
  await flush();
  document.querySelector('.jps-import-review-change-select').click();
  expect(models[0].value).toBe(before);
  expect(models[1].value).toBe(after);
  expect(models[0].language).toBe('json');
  expect(models[1].language).toBe('json');
  document.querySelector('.jps-import-review-section-select').click();
  expect(models[0].value).toBe(before);
  expect(models[1].value).toBe(after);
  document.querySelector('.jps-import-review-controls button').click();
  await review;
});

test('shows a renamed and edited attachment as one change with its real content', async() => {
  document.body.innerHTML = '';
  const {api, models} = loadContextDiff();
  const review = api.review({title: 'Changes', translate: key => key, previous: {}, incoming: {},
    sections: [{title: 'Attachments', format: 'csv',
      previous: {'before.json': {format: 'json', content: '{"v": 1}'}},
      incoming: {'after.json': {format: 'json', content: '{"v": 2}'}},
      renames: [{previousName: 'before.json', name: 'after.json'}]}],
    buttons: [{value: 'cancel', label: 'Cancel'}]});
  await flush();
  const items = document.querySelectorAll('.jps-import-review-change-select');
  expect(items).toHaveLength(1);
  expect(items[0].textContent).toContain('renamed');
  expect(items[0].textContent).toContain('changed');
  expect(items[0].textContent).toContain('before.json → after.json');
  items[0].click();
  expect(models[0].value).toBe('{"v": 1}');
  expect(models[1].value).toBe('{"v": 2}');
  document.querySelector('.jps-import-review-controls button').click();
  await review;
});

test('matches renamed plots even when identifiers are reused or removed', () => {
  const {api} = loadContextDiff();
  const before = {old: {title: 'before'}, taken: {title: 'removed'}};
  const after = {taken: {title: 'after'}, old: {title: 'new'}};
  const changes = api.compareEntries(before, after, [{previousName: 'old', name: 'taken'}]);
  expect(JSON.parse(JSON.stringify(changes))).toEqual([
    {previousName: 'old', name: 'taken', kind: 'renamed', modified: true},
    {name: 'old', kind: 'added'},
    {name: 'taken', kind: 'removed'}
  ]);
});

test('shows one renamed entry and compares its old and new definitions', async() => {
  document.body.innerHTML = '';
  const {api, models} = loadContextDiff();
  const review = api.review({
    title: 'Changes', translate: key => key,
    previous: {}, incoming: {},
    sections: [{title: 'Plots', format: 'json',
      previous: {old: {title: 'before'}}, incoming: {new: {title: 'after'}},
      renames: [{previousName: 'old', name: 'new'}]}],
    buttons: [{value: 'cancel', label: 'Cancel'}]
  });
  await flush();
  const items = document.querySelectorAll('.jps-import-review-change-select');
  expect(items).toHaveLength(1);
  expect(items[0].textContent).toContain('renamed');
  expect(items[0].textContent).toContain('changed');
  expect(items[0].textContent).toContain('old → new');
  items[0].click();
  expect(JSON.parse(models[0].value)).toEqual({old: {title: 'before'}});
  expect(JSON.parse(models[1].value)).toEqual({new: {title: 'after'}});
  document.querySelector('.jps-import-review-controls button').click();
  await review;
});

test('compares additions and removals correctly when a renamed plot reuses a name', async() => {
  document.body.innerHTML = '';
  const {api, models} = loadContextDiff();
  const review = api.review({title: 'Changes', translate: key => key, previous: {}, incoming: {},
    sections: [{title: 'Plots', format: 'json',
      previous: {old: {id: 1}, taken: {id: 2}}, incoming: {taken: {id: 1}, old: {id: 3}},
      renames: [{previousName: 'old', name: 'taken'}]}], buttons: [{value: 'cancel', label: 'Cancel'}]});
  await flush();
  document.querySelector('.jps-import-review-added button').click();
  expect(models[0].value).toBe('null');
  expect(JSON.parse(models[1].value)).toEqual({id: 3});
  document.querySelector('.jps-import-review-removed button').click();
  expect(JSON.parse(models[0].value)).toEqual({id: 2});
  expect(models[1].value).toBe('null');
  document.querySelector('.jps-import-review-controls button').click();
  await review;
});

test('selecting a changed context item updates the Monaco diff with its serialized values', async() => {
  document.body.innerHTML = '';
  const {api, models, monaco} = loadContextDiff();
  const review = api.review({
    title: 'Unsaved context changes',
    translate: key => ({
      nochanges: 'No changes', loading: 'Loading', scriptdiff: 'JPScript changes',
      difflinear: 'Inline', diffcolumns: 'Side by side', diffprevious: 'Previous', diffnext: 'Next',
      currentscript: 'Current code', importedscript: 'Unsaved code', changed: 'Modified',
      added: 'Added', removed: 'Removed', cancel: 'Cancel'
    }[key] || key),
    previous: {script: 'old = 1;'},
    incoming: {script: 'new = 2;'},
    sections: [
      {title: 'JPScript', format: 'jpscript', diffPrevious: 'old = 1;', diffIncoming: 'new = 2;',
        previous: {script: 'old = 1;'}, incoming: {script: 'new = 2;'}},
      {title: 'Input variables', format: 'json', previous: {mode: 1}, incoming: {mode: 2}},
      {title: 'Attachments', format: 'csv', previous: {data: {format: 'csv', content: 'x,y\n1,2'}},
        incoming: {data: {format: 'csv', content: 'x,y\n1,3'}}},
      {title: 'Plots', format: 'json', previous: {curve: {x: [1], y: [2]}},
        incoming: {curve: {x: [1], y: [3]}}}
    ],
    buttons: [{value: 'cancel', label: 'Cancel'}]
  });
  await flush();

  document.querySelectorAll('.jps-import-review-changes')[1]
    .querySelector('.jps-import-review-change-select').click();
  expect(models[0].value).toBe('1');
  expect(models[1].value).toBe('2');
  expect(monaco.editor.setModelLanguage).toHaveBeenLastCalledWith(models[1], 'json');

  const attachment = Array.from(document.querySelectorAll('.jps-import-review-change-select'))
    .find(button => button.textContent.includes('data'));
  attachment.click();
  expect(models[0].language).toBe('plaintext');
  expect(models[0].value).toBe('x,y\n1,2');
  expect(models[1].value).toBe('x,y\n1,3');

  const plot = Array.from(document.querySelectorAll('.jps-import-review-change-select'))
    .find(button => button.textContent.includes('curve'));
  plot.click();
  expect(models[0].language).toBe('json');
  expect(models[0].value).toContain('"y": [\n    2');
  expect(models[1].value).toContain('"y": [\n    3');

  document.querySelector('.jps-import-review-controls button').click();
  await expect(review).resolves.toBe('cancel');
});
