/** @jest-environment jsdom */
const fs = require('fs');
const path = require('path');
const vm = require('vm');

function loadAmdNoDeps(filename) {
  const code = fs.readFileSync(filename, 'utf8');
  let api;
  const sandbox = {
    define: (deps, factory) => { api = factory(); },
    console
  };
  vm.runInNewContext(code, sandbox, {filename});
  return api;
}

function makeHarness(source, chartEditor) {
  document.body.innerHTML = `
    <button id="addPlotBtn"></button>
    <select id="plotSelect" disabled><option value="">Plotly…</option></select>
    <button id="loadPlotBtn"></button>
    <button id="editPlotBtn" disabled></button>
  `;

  const sourceEditorPath = path.resolve(__dirname, '../../amd/src/jps/plotSourceEditor.js');
  const sourceEditor = loadAmdNoDeps(sourceEditorPath);
  let text = source;
  const model = {
    getValue: () => text,
    getFullModelRange: () => ({startLineNumber: 1, startColumn: 1, endLineNumber: 999, endColumn: 1}),
    pushEditOperations: (before, edits) => { text = edits[0].text; }
  };
  const monaco = {editor: {getModels: () => [model]}};

  const controllerPath = path.resolve(__dirname, '../../amd/src/jps/plotCodeController.js');
  const controllerCode = fs.readFileSync(controllerPath, 'utf8');
  let controller;
  const sandbox = {
    window,
    document,
    console,
    monaco,
    Map,
    Array,
    String,
    Promise,
    Error,
    define: (deps, factory) => { controller = factory(sourceEditor, chartEditor); }
  };
  window.monaco = monaco;
  window.console = console;
  window.alert = jest.fn();
  window.prompt = jest.fn();
  vm.runInNewContext(controllerCode, sandbox, {filename: controllerPath});

  return {
    controller,
    getSource: () => text,
    setSource: value => { text = value; },
    alert: window.alert
  };
}

function plotDefinition(name, title = 'Original') {
  return {
    name,
    engine: 'plotly',
    figure: {
      data: [{type: 'scatter', x: [0, 1, 2], y: [0, 1, 4]}],
      layout: {title: {text: title}},
      config: {responsive: true}
    }
  };
}

describe('plotCodeController IDE workflow', () => {
  test('registers Plotly definitions in the selector and enables Edit only after Load', () => {
    const chartEditor = {open: jest.fn()};
    const source = 'plotdefs = [{name: "p", engine: "plotly", figure: {data: [{x: [0,1,2], y: [0,1,4]}], layout: {title: {text: "Original"}}, config: {responsive: true}}}];';
    const h = makeHarness(source, chartEditor);
    h.controller.init();

    h.controller.registerResolvedPlot(plotDefinition('p'), jest.fn());

    const select = document.getElementById('plotSelect');
    const edit = document.getElementById('editPlotBtn');
    expect(select.disabled).toBe(false);
    expect(select.value).toBe('p');
    expect(edit.disabled).toBe(true);

    const loaded = h.controller.loadPlotFromCode();
    expect(loaded.name).toBe('p');
    expect(edit.disabled).toBe(false);
  });

  test('loads the explicitly selected plot when several Plotly definitions exist', () => {
    const chartEditor = {open: jest.fn()};
    const source = `plotdefs = [
      {name: "a", engine: "plotly", figure: {data: []}},
      {name: "b", engine: "plotly", figure: {data: []}}
    ];`;
    const h = makeHarness(source, chartEditor);
    h.controller.init();
    h.controller.registerResolvedPlot({name: 'a', engine: 'plotly', figure: {data: []}}, null);
    h.controller.registerResolvedPlot({name: 'b', engine: 'plotly', figure: {data: []}}, null);

    const select = document.getElementById('plotSelect');
    select.value = 'b';
    select.dispatchEvent(new Event('change'));

    const loaded = h.controller.loadPlotFromCode();
    expect(loaded.name).toBe('b');
    expect(document.getElementById('editPlotBtn').disabled).toBe(false);
  });

  test('rejects a resolved binding after the source plot changed', () => {
    const chartEditor = {open: jest.fn()};
    const original = 'plotdefs = [{name: "p", engine: "plotly", figure: {data: [], layout: {title: {text: "A"}}}}];';
    const h = makeHarness(original, chartEditor);
    h.controller.init();
    h.controller.registerResolvedPlot({name: 'p', engine: 'plotly', figure: {data: [], layout: {title: {text: 'A'}}}}, null);

    h.setSource('plotdefs = [{name: "p", engine: "plotly", figure: {data: [], layout: {title: {text: "B"}}}}];');

    expect(() => h.controller.loadPlotFromCode()).toThrow(/changed after the last Run/);
  });

  test('Apply rewrites figure, preserves unchanged expressions and refreshes preview', async () => {
    const source = `
      xs = [0, 1, 2];
      plotdefs = [{
        name: "p",
        engine: "plotly",
        figure: {
          data: [{type: "scatter", x: xs, y: [0, 1, 4]}],
          layout: {title: {text: "Original"}},
          config: {responsive: true}
        }
      }];`;
    const resolved = plotDefinition('p');
    const preview = jest.fn();
    const chartEditor = {
      open: jest.fn(async (definition, onApply) => {
        const next = JSON.parse(JSON.stringify(definition.figure));
        next.layout.title.text = 'Edited';
        onApply(next);
        return {close: jest.fn()};
      })
    };
    const h = makeHarness(source, chartEditor);
    h.controller.init();
    h.controller.registerResolvedPlot(resolved, preview);
    h.controller.loadPlotFromCode();

    await h.controller.editLoadedPlot();

    expect(chartEditor.open).toHaveBeenCalledTimes(1);
    expect(h.getSource()).toContain('x: xs');
    expect(h.getSource()).toContain('text: "Edited"');
    expect(preview).toHaveBeenCalledTimes(1);
  });
});
