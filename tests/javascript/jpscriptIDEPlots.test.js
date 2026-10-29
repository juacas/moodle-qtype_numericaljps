/** @jest-environment jsdom */
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const plugin = path.resolve(__dirname, '../..');

test('renaming, editing and saving plots keeps one card per definition', async () => {
  const template = fs.readFileSync(path.join(plugin, 'templates/jpseditor.mustache'), 'utf8');
  document.body.innerHTML = template.match(/<body[^>]*>([\s\S]*)<\/body>/)[1];
  window.__monaco_ready__ = true;
  window.requestAnimationFrame = callback => callback();
  window.alert = jest.fn();

  let JpsContext;
  vm.runInNewContext(fs.readFileSync(path.join(plugin, 'amd/src/jps/jpscontext.js'), 'utf8'), {
    define: (deps, factory) => { JpsContext = factory(); }, JSON, Object, Array
  });

  let context;
  let changed;
  let renames = [];
  const plots = {
    init: jest.fn(),
    setContext: (ctx, callback) => { context = ctx; changed = callback; renames = []; },
    setOutputVars: jest.fn(), setAvailableFunctionDefinitions: jest.fn(),
    hasLegacyPlots: () => false,
    ids: () => Object.keys(context.plots),
    resolved: id => ({...context.plots[id].definition, name: id, engine: 'mathplot'}),
    getRenames: () => renames,
    rename: id => {
      context.plots.renamed = context.plots[id];
      delete context.plots[id];
      renames = [{previousName: id, name: 'renamed'}];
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
  const diff = {areEqual: () => true, plotEntries: value => value.plots, review: jest.fn()};
  const dependencies = [
    jest.fn(), {createEditor: () => editor}, {validate: () => ({markers: [], errors: []})},
    {collectVars: () => ({})}, JpsContext, {}, plots, {}, {forPlot: () => ({})},
    {destroy: jest.fn()}, function MathPlotWidget() { this.update = jest.fn(); },
    diff
  ];
  let IDE;
  vm.runInNewContext(fs.readFileSync(path.join(plugin, 'amd/src/jps/jpscriptIDE.js'), 'utf8'), {
    define: (name, deps, factory) => { IDE = factory(...dependencies); },
    window, document, monaco, localStorage, console, setTimeout,
    ResizeObserver: class { observe() {} }, M: {util: {get_string: key => key}}
  });

  IDE.init({script: '', plots: {
    first: {engine: 'mathplot', definition: {}},
    second: {engine: 'mathplot', definition: {}}
  }, output_vars: {}, runtimeinfo: {}}, async () => ({output_vars: {}}),
  async (ctx, action) => action === 'save' ? ctx : null);
  await new Promise(resolve => setTimeout(resolve, 10));

  const ids = () => Array.from(document.querySelectorAll('.plot-widget-box'), box => box.dataset.plotId);
  expect(ids()).toEqual(['first', 'second']);
  document.querySelector('.plot-name-edit').click();
  expect(ids()).toEqual(['second', 'renamed']);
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
});
