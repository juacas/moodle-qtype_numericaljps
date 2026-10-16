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

function makeHarness(source, chartEditor, mathEditor) {
  document.body.innerHTML = `
    <button id="addPlotBtn"></button>
    <select id="plotSelect" disabled><option value="">Plotly…</option></select>
    <button id="loadPlotBtn"></button>
    <button id="editPlotBtn" disabled></button>
  `;

  const sourceEditorPath = path.resolve(__dirname, '../../amd/src/jps/plotSourceEditor.js');
  const sourceEditor = loadAmdNoDeps(sourceEditorPath);
  let text = source;
  const position = {lineNumber: 1, column: 1};
  const model = {
    getValue: () => text,
    getPositionAt: offset => ({
      lineNumber: text.slice(0, offset).split('\n').length,
      column: text.slice(0, offset).split('\n').pop().length + 1
    }),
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
    define: (deps, factory) => { controller = factory(sourceEditor, chartEditor, mathEditor); }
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
    editor: {
      getModel: () => model,
      setPosition: jest.fn(value => Object.assign(position, value)),
      revealPositionInCenter: jest.fn(),
      focus: jest.fn()
    },
    position,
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

  test('Add offers Mathplot and Plotly in a modal, then inserts a template and moves Monaco', async () => {
    const h = makeHarness('plotdefs = [{name: "old", samples: []},\n];', {open: jest.fn()});
    window.prompt.mockReturnValueOnce('new-plot');
    h.controller.init(h.editor);
    document.getElementById('addPlotBtn').click();
    const buttons = Array.from(document.querySelectorAll('.jps-add-plot-dialog button'));
    expect(buttons.map(button => button.textContent)).toEqual([
      'Añadir Mathplot', 'Añadir Plotly', 'Cancelar'
    ]);
    buttons[1].click();
    await new Promise(resolve => setTimeout(resolve, 0));

    expect(window.prompt).toHaveBeenCalledTimes(1);
    expect(h.getSource()).toContain('name: "new-plot"');
    expect(h.getSource()).toContain('engine: "plotly"');
    expect(h.getSource()).not.toContain(',,');
    expect(h.editor.setPosition).toHaveBeenCalled();
    expect(h.editor.revealPositionInCenter).toHaveBeenCalled();
    expect(h.editor.focus).toHaveBeenCalled();
  });

  test('edits the named rendered Plotly directly without toolbar Load', async () => {
    const source = 'plotdefs = [{name: "p", engine: "plotly", figure: {data: []}}];';
    const chartEditor = {open: jest.fn(async () => ({}))};
    const h = makeHarness(source, chartEditor);
    h.controller.init(h.editor);
    h.controller.registerResolvedPlot({name: 'p', engine: 'plotly', figure: {data: []}}, null);
    await h.controller.editPlotByName('p');
    expect(chartEditor.open).toHaveBeenCalledTimes(1);
  });

  test('edits each rendered Plotly separately when names are duplicated', async () => {
    const source = 'plotdefs = [' +
      '{name: "scatter-3d", engine: "plotly", figure: {data: [], layout: {title: {text: "First"}}}},' +
      '{name: "scatter-3d", engine: "plotly", figure: {data: [], layout: {title: {text: "Second"}}}}' +
      '];';
    const chartEditor = {open: jest.fn(async () => ({}))};
    const h = makeHarness(source, chartEditor);
    h.controller.init(h.editor);
    h.controller.registerResolvedPlot(plotDefinition('scatter-3d', 'First'), null, 0);
    h.controller.registerResolvedPlot(plotDefinition('scatter-3d', 'Second'), null, 1);

    await h.controller.editPlotByIndex(0);
    await h.controller.editPlotByIndex(1);

    expect(chartEditor.open).toHaveBeenCalledTimes(2);
    expect(chartEditor.open.mock.calls[0][0].figure.layout.title.text).toBe('First');
    expect(chartEditor.open.mock.calls[1][0].figure.layout.title.text).toBe('Second');
    await expect(h.controller.editPlotByName('scatter-3d')).rejects.toThrow(/varios plots/);
  });

  test('edits MathPlot data and writes selected output variable as source expression', async () => {
    const source = 'plotdefs = [{name: "math", samples: [' +
      '{x_data: xs, y_data: [1, 2], style: {shape: "segment"}}]}];';
    const mathEditor = {open: jest.fn((definition, onApply, options) => {
      expect(options.bindings[0].x_data).toBe('xs');
      const edited = JSON.parse(JSON.stringify(definition));
      edited.samples[0].y_data = [4, 5];
      onApply(edited, [{x_data: 'xs', y_data: 'ys'}]);
    })};
    const h = makeHarness(source, {open: jest.fn()}, mathEditor);
    h.controller.init(h.editor);
    h.controller.setOutputVars({xs: [0, 1], ys: [4, 5]});
    h.controller.registerResolvedPlot({name: 'math', samples: [
      {x_data: [0, 1], y_data: [1, 2], style: {shape: 'segment'}}
    ]}, null, 0);

    await h.controller.editPlotByIndex(0);

    expect(mathEditor.open).toHaveBeenCalledTimes(1);
    expect(h.getSource()).toContain('x_data: xs');
    expect(h.getSource()).toContain('y_data: ys');
  });

  test('edits an unnamed MathPlot by its position in plotdefs', async () => {
    const source = 'plotdefs = [{samples: [{points: [{x: 1, y: 2}]}]}];';
    const mathEditor = {open: jest.fn()};
    const h = makeHarness(source, {open: jest.fn()}, mathEditor);
    h.controller.init(h.editor);
    h.controller.registerResolvedPlot({samples: [{points: [{x: 1, y: 2}]}]}, null, 0);

    await h.controller.editPlotByIndex(0);

    expect(mathEditor.open).toHaveBeenCalledTimes(1);
  });

  test('edits a rendered plot whose name comes from an output variable', async () => {
    const source = 'plotname = "scatter-3d"; plotdefs = [{name: plotname, engine: "plotly", figure: {data: []}}];';
    const chartEditor = {open: jest.fn(async () => ({}))};
    const h = makeHarness(source, chartEditor);
    h.controller.init(h.editor);
    h.controller.setOutputVars({plotname: 'scatter-3d'});
    h.controller.registerResolvedPlot({name: 'scatter-3d', engine: 'plotly', figure: {data: []}}, null);

    await h.controller.editPlotByName('scatter-3d');
    expect(chartEditor.open).toHaveBeenCalledTimes(1);
  });

  test('uses the rendered array index when the name expression cannot be resolved statically', async () => {
    const source = 'plotdefs = [{name: "old", samples: []}, ' +
      '{name: str("scatter-3d"), engine: "plotly", figure: {data: []}}];';
    const chartEditor = {open: jest.fn(async () => ({}))};
    const h = makeHarness(source, chartEditor);
    h.controller.init(h.editor);
    h.controller.registerResolvedPlot({name: 'scatter-3d', engine: 'plotly', figure: {data: []}}, null, 1);

    await h.controller.editPlotByName('scatter-3d');
    expect(chartEditor.open).toHaveBeenCalledTimes(1);
  });

  test('offers output arrays and inline arrays in the native data selectors', async () => {
    const source = `plotdefs = [{name: "p", engine: "plotly", figure: {
      data: [{type: "scatter", x: scatterx, y: [0, 1, 4]}], layout: {}
    }}];`;
    const chartEditor = {open: jest.fn(async () => ({}))};
    const h = makeHarness(source, chartEditor);
    h.controller.init(h.editor);
    h.controller.setOutputVars({scatterx: [3, 4, 5], scatterz: [9, 8, 7], plotdefs: []});
    h.controller.registerResolvedPlot({name: 'p', engine: 'plotly', figure: {
      data: [{type: 'scatter', x: [3, 4, 5], y: [0, 1, 4]}], layout: {}
    }}, null);
    await h.controller.editPlotByName('p');

    const [definition, , options] = chartEditor.open.mock.calls[0];
    expect(definition.figure.data[0].xsrc).toBe('scatterx');
    expect(definition.figure.data[0].ysrc).toMatch(/^__jps_inline_/);
    expect(options.dataSources.scatterx).toEqual([3, 4, 5]);
    expect(options.dataSources.scatterz).toEqual([9, 8, 7]);
    expect(options.dataSources[definition.figure.data[0].ysrc]).toEqual([0, 1, 4]);
    expect(options.dataSourceOptions.map(option => option.label)).toEqual([
      'scatterx', 'scatterz', 'Inline: Serie 1.y'
    ]);
  });

  test('Apply writes selected variable names and preserves the chosen inline array', async () => {
    const source = `plotdefs = [{name: "p", engine: "plotly", figure: {
      data: [{type: "scatter", x: scatterx, y: [0, 1, 4]}], layout: {}
    }}];`;
    const chartEditor = {open: jest.fn(async (definition, onApply) => {
      const next = JSON.parse(JSON.stringify(definition.figure));
      next.data[0].ysrc = 'scatterz';
      next.data[0].y = [9, 8, 7];
      onApply(next);
    })};
    const h = makeHarness(source, chartEditor);
    h.controller.init(h.editor);
    h.controller.setOutputVars({scatterx: [3, 4, 5], scatterz: [9, 8, 7]});
    h.controller.registerResolvedPlot({name: 'p', engine: 'plotly', figure: {
      data: [{type: 'scatter', x: [3, 4, 5], y: [0, 1, 4]}], layout: {}
    }}, null);
    await h.controller.editPlotByName('p');
    expect(h.getSource()).toContain('x: scatterx');
    expect(h.getSource()).toContain('y: scatterz');
    expect(h.getSource()).not.toContain('ysrc');
  });

  test('Apply keeps source inline when its native selector is unchanged', async () => {
    const source = `plotdefs = [{name: "p", engine: "plotly", figure: {
      data: [{type: "scatter", x: scatterx, y: [0, 1, 4]}], layout: {title: {text: "Before"}}
    }}];`;
    const chartEditor = {open: jest.fn(async (definition, onApply) => {
      const next = JSON.parse(JSON.stringify(definition.figure));
      next.layout.title.text = 'After';
      onApply(next);
    })};
    const h = makeHarness(source, chartEditor);
    h.controller.init(h.editor);
    h.controller.setOutputVars({scatterx: [3, 4, 5]});
    h.controller.registerResolvedPlot({name: 'p', engine: 'plotly', figure: {
      data: [{type: 'scatter', x: [3, 4, 5], y: [0, 1, 4]}],
      layout: {title: {text: 'Before'}}
    }}, null);
    await h.controller.editPlotByName('p');
    expect(h.getSource()).toContain('x: scatterx');
    expect(h.getSource()).toContain('y: [0, 1, 4]');
    expect(h.getSource()).toContain('text: "After"');
    expect(h.getSource()).not.toContain('ysrc');
  });

  test('selecting an inline series for another axis writes its original source array', async () => {
    const source = `plotdefs = [{name: "p", engine: "plotly", figure: {
      data: [{type: "scatter", x: scatterx, y: [0, 1, 4]}]
    }}];`;
    const chartEditor = {open: jest.fn(async (definition, onApply) => {
      const next = JSON.parse(JSON.stringify(definition.figure));
      next.data[0].xsrc = next.data[0].ysrc;
      next.data[0].x = [0, 1, 4];
      onApply(next);
    })};
    const h = makeHarness(source, chartEditor);
    h.controller.init(h.editor);
    h.controller.setOutputVars({scatterx: [3, 4, 5]});
    h.controller.registerResolvedPlot({name: 'p', engine: 'plotly', figure: {
      data: [{type: 'scatter', x: [3, 4, 5], y: [0, 1, 4]}]
    }}, null);
    await h.controller.editPlotByName('p');
    expect(h.getSource()).toContain('x: [0, 1, 4]');
    expect(h.getSource()).toContain('y: [0, 1, 4]');
  });

  test('selecting two variable series writes both names', async () => {
    const source = 'plotdefs = [{name: "p", engine: "plotly", figure: {data: [{type: "scatter", x: [0, 1]}]}}];';
    const chartEditor = {open: jest.fn(async (definition, onApply) => {
      const next = JSON.parse(JSON.stringify(definition.figure));
      next.data[0].xsrc = ['first', 'second'];
      next.data[0].x = [[1, 2], [3, 4]];
      onApply(next);
    })};
    const h = makeHarness(source, chartEditor);
    h.controller.init(h.editor);
    h.controller.setOutputVars({first: [1, 2], second: [3, 4]});
    h.controller.registerResolvedPlot({name: 'p', engine: 'plotly', figure: {
      data: [{type: 'scatter', x: [0, 1]}]
    }}, null);
    await h.controller.editPlotByName('p');
    expect(h.getSource()).toContain('x: [first, second]');
  });

  test('a new chart trace can use an output variable', async () => {
    const source = 'plotdefs = [{name: "p", engine: "plotly", figure: {data: [{type: "scatter", x: [0, 1]}]}}];';
    const chartEditor = {open: jest.fn(async (definition, onApply) => {
      const next = JSON.parse(JSON.stringify(definition.figure));
      next.data.push({type: 'scatter', x: [4, 5], xsrc: 'other'});
      onApply(next);
    })};
    const h = makeHarness(source, chartEditor);
    h.controller.init(h.editor);
    h.controller.setOutputVars({other: [4, 5]});
    h.controller.registerResolvedPlot({name: 'p', engine: 'plotly', figure: {
      data: [{type: 'scatter', x: [0, 1]}]
    }}, null);
    await h.controller.editPlotByName('p');
    expect(h.getSource()).toContain('x: other');
  });

  test('Add Mathplot inserts the legacy starter definition', async () => {
    const h = makeHarness('', {open: jest.fn()});
    window.prompt.mockReturnValueOnce('mathplot-plot');
    h.controller.init(h.editor);
    document.getElementById('addPlotBtn').click();
    document.querySelector('.jps-add-plot-dialog button').click();
    await new Promise(resolve => setTimeout(resolve, 0));
    expect(h.getSource()).toContain('name: "mathplot-plot"');
    expect(h.getSource()).toContain('samples:');
  });
});
