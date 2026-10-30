/** @jest-environment jsdom */
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const {TextEncoder, TextDecoder} = require('util');
const loadAttachments = require('./attachmentCollectionHelper');
const M = require('./ideStringsHelper');

const plugin = path.resolve(__dirname, '../..');

test('renaming, editing and saving plots keeps one card per definition', async () => {
  const template = fs.readFileSync(path.join(plugin, 'templates/jpseditor.mustache'), 'utf8');
  document.body.innerHTML = template.match(/<body[^>]*>([\s\S]*)<\/body>/)[1];
  window.__monaco_ready__ = true;
  window.requestAnimationFrame = callback => callback();
  window.alert = jest.fn();

  let JpsContext;
  vm.runInNewContext(fs.readFileSync(path.join(plugin, 'amd/src/jps/jpscontext.js'), 'utf8'), {
    define: (deps, factory) => { JpsContext = factory(loadAttachments()); }, JSON, Object, Array
  });

  let context;
  let changed;
  const plots = {
    init: jest.fn(),
    setContext: (ctx, callback) => { context = ctx; changed = callback; },
    setOutputVars: jest.fn(), setAvailableFunctionDefinitions: jest.fn(),
    hasLegacyPlots: () => false,
    ids: () => Object.keys(context.plots),
    resolved: id => ({...context.plots[id].definition, name: id, engine: 'mathplot'}),
    rename: id => {
      context.plots.renamed = context.plots[id];
      delete context.plots[id];
      changed();
    },
    editPlotByName: async id => { context.plots[id].definition.title = 'Edited'; changed(); },
    clearResolvedPlots: jest.fn(), registerResolvedPlot: jest.fn()
  };
  const editor = {
    getValue: () => '', setValue: jest.fn(), getModel: () => ({}),
    onDidChangeModelContent: jest.fn()
  };
  const monaco = {editor: {setModelMarkers: jest.fn()}};
  window.monaco = monaco;
  let diff;
  vm.runInNewContext(fs.readFileSync(path.join(plugin, 'amd/src/contextdiff.js'), 'utf8'), {
    define: (deps, factory) => { diff = factory(loadAttachments()); }, document, window
  });
  diff.review = jest.fn();
  let fileManager;
  vm.runInNewContext(fs.readFileSync(path.join(plugin, 'amd/src/jps/dataFileManager.js'), 'utf8'), {
    define: (deps, factory) => { fileManager = factory(); }, document, window, navigator, TextEncoder, TextDecoder, M
  });
  let identity;
  vm.runInNewContext(fs.readFileSync(path.join(plugin, 'amd/src/jps/contextObjectIdentity.js'), 'utf8'), {
    define: (deps, factory) => { identity = factory(); }
  });
  const dependencies = [
    jest.fn(), {createEditor: () => editor}, {validate: () => ({markers: [], errors: []})},
    {collectVars: () => ({})}, JpsContext, fileManager, plots, {}, {forPlot: () => ({})},
    {destroy: jest.fn()}, function MathPlotWidget() { this.update = jest.fn(); },
    diff, identity
  ];
  let IDE;
  vm.runInNewContext(fs.readFileSync(path.join(plugin, 'amd/src/jps/jpscriptIDE.js'), 'utf8'), {
    define: (name, deps, factory) => { IDE = factory(...dependencies); },
    window, document, monaco, localStorage, console, setTimeout,
    ResizeObserver: class { observe() {} }, M
  });

  const runner = jest.fn(async () => ({output_vars: {}, input_vars: [], files: [], plots: [], runtimeinfo: {}}));
  IDE.init({uuid: 'test-uuid', context_version: 1, script: '', plots: {
    first: {engine: 'mathplot', definition: {}},
    second: {engine: 'mathplot', definition: {}}
  }, files: {'one.csv': {format: 'csv', content: 'x,y\n1,2'},
    'two.csv': {format: 'csv', content: 'x,y\n3,4'}}, output_vars: {}, runtimeinfo: {}}, runner,
  async (ctx, action) => action === 'save' ? {...ctx.toObject(), context_version: ctx.context_version + 1} : null);
  await new Promise(resolve => setTimeout(resolve, 10));

  const ids = () => Array.from(document.querySelectorAll('.plot-widget-box'), box => box.dataset.plotId);
  expect(ids()).toEqual(['first', 'second']);
  document.getElementById('runBtn').click();
  await new Promise(resolve => setTimeout(resolve, 0));
  expect(IDE.isDirty()).toBe(false);
  expect(document.getElementById('dirtyIndicator').hidden).toBe(true);
  document.querySelector('.plot-name-edit').click();
  expect(ids()).toEqual(['second', 'renamed']);
  expect(IDE.isDirty()).toBe(true);
  document.getElementById('dirtyIndicator').click();
  const plotSection = diff.review.mock.calls[0][0].sections.find(section => section.title === 'contextui_plots');
  expect(plotSection.renames).toEqual([{previousName: 'first', name: 'renamed'}]);
  document.getElementById('showPlotsBtn').click();
  document.getElementById('showPlotsBtn').click();
  expect(ids()).toEqual(['second', 'renamed']);
  await Promise.resolve();
  const edited = document.querySelector('[data-plot-id="renamed"]');
  Array.from(edited.querySelectorAll('button')).find(button => button.textContent === 'Editar').click();
  expect(ids()).toEqual(['second', 'renamed']);
  document.getElementById('saveBtn').click();
  await new Promise(resolve => setTimeout(resolve, 0));
  expect(ids()).toEqual(['second', 'renamed']);
  expect(IDE.getContext().plots.renamed.definition.title).toBe('Edited');
  expect(document.getElementById('jpscontext_uuid_badge').textContent).toBe('UUID: test-uuid · v2');
  document.getElementById('attachmentsTab').click();
  expect(document.querySelectorAll('.jps-attachment-card')).toHaveLength(2);
  expect(document.getElementById('jps-attachment-format-0').textContent).toBe('CSV');
  expect(document.querySelector('#jps-attachment-card-0 .jps-files-actions')).toBeNull();
  expect(document.querySelectorAll('.jps-attachment-view .jps-files-csv-table')).toHaveLength(2);
  expect(document.getElementById('attachmentsTab').textContent).toMatch(/\(2\)$/);
  expect(document.getElementById('plotsContainer').hidden).toBe(true);
  const firstCell = document.querySelector('#jps-attachment-view-0 .jps-files-csv-table input');
  firstCell.value = 'draft'; firstCell.dispatchEvent(new Event('input'));
  expect(IDE.getContext().files['one.csv'].content).toContain('draft');
  expect(IDE.isDirty()).toBe(true);
  document.getElementById('plotsTab').click();
  document.getElementById('attachmentsTab').click();
  expect(document.querySelector('#jps-attachment-view-0 .jps-files-csv-table input').value).toBe('draft');
  document.getElementById('jps-attachment-edit-1').click();
  expect(document.querySelector('#jps-files-dialog .jps-files-row .selected .jps-files-entry-name').textContent).toBe('two.csv');
  document.getElementById('jps-files-dialog-close').click();
  Object.defineProperty(navigator, 'clipboard', {configurable: true, value: {readText: jest.fn(async () => 'a,b\n5,6')}});
  window.prompt = jest.fn(() => 'new');
  document.getElementById('pasteObjectBtn').click();
  await new Promise(resolve => setTimeout(resolve, 0));
  expect(IDE.getContext().files['new.csv'].content).toBe('a,b\n5,6');
  expect(document.getElementById('attachmentsTab').textContent).toMatch(/\(3\)$/);
  window.confirm = jest.fn(() => true);
  document.getElementById('jps-attachment-delete-2').click();
  expect(document.getElementById('attachmentsTab').textContent).toMatch(/\(2\)$/);
  window.prompt = jest.fn(() => 'renamed.csv');
  document.getElementById('jps-attachment-rename-1').click();
  const renamedCell = document.querySelector('[data-attachment-name="renamed.csv"] table input');
  renamedCell.value = 'updated'; renamedCell.dispatchEvent(new Event('input'));
  document.getElementById('dirtyIndicator').click();
  const attachmentSection = diff.review.mock.calls[diff.review.mock.calls.length - 1][0].sections
    .find(section => section.title === 'contextui_attachments');
  expect(attachmentSection.renames).toEqual([{previousName: 'two.csv', name: 'renamed.csv'}]);
  expect(JSON.parse(JSON.stringify(diff.compareEntries(attachmentSection.previous, attachmentSection.incoming,
    attachmentSection.renames)))).toContainEqual({previousName: 'two.csv', name: 'renamed.csv',
    kind: 'renamed', modified: true});
  document.getElementById('saveBtn').click();
  await new Promise(resolve => setTimeout(resolve, 0));
  expect(IDE.isDirty()).toBe(false);
  expect(document.getElementById('jpscontext_uuid_badge').textContent).toBe('UUID: test-uuid · v3');
});
