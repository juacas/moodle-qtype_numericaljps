/** @jest-environment jsdom */
const fs = require('fs');
const path = require('path');
const vm = require('vm');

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
    define: (deps, factory) => { api = factory(); },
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
  expect(models[0].value).toContain('name,format,content');
  expect(models[0].value).toContain('data,csv');
  expect(models[1].value).toContain('1,3');

  const plot = Array.from(document.querySelectorAll('.jps-import-review-change-select'))
    .find(button => button.textContent.includes('curve'));
  plot.click();
  expect(models[0].language).toBe('json');
  expect(models[0].value).toContain('"y": [\n    2');
  expect(models[1].value).toContain('"y": [\n    3');

  document.querySelector('.jps-import-review-controls button').click();
  await expect(review).resolves.toBe('cancel');
});
