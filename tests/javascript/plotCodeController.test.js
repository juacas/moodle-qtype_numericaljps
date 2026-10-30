/** @jest-environment jsdom */
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const M = require('./ideStringsHelper');

const root = path.resolve(__dirname, '../../amd/src/jps');

function sourceEditor() {
  let api;
  vm.runInNewContext(fs.readFileSync(path.join(root, 'plotSourceEditor.js'), 'utf8'), {
    define: (deps, factory) => { api = factory(); }
  });
  return api;
}

function loadController(ctx, chartEditor = {open: jest.fn()}, mathEditor = {open: jest.fn()},
  iframeEditor = {open: jest.fn()}) {
  let api;
  const bindings = {
    materialize: function resolve(value, vars) {
      if (Array.isArray(value)) return value.map(item => resolve(item, vars));
      if (value && typeof value === 'object') {
        if (Object.keys(value).length === 1 && value.ref) {
          return value.ref.split('.').reduce((result, key) => result && result[key], vars);
        }
        return Object.fromEntries(Object.entries(value).map(([key, item]) => [key, resolve(item, vars)]));
      }
      return value;
    }
  };
  const code = fs.readFileSync(path.join(root, 'plotCodeController.js'), 'utf8');
  vm.runInNewContext(code, {
    define: (deps, factory) => { api = factory(sourceEditor(), chartEditor, mathEditor, iframeEditor, bindings); },
    document, window, navigator, monaco: {}, Map, Set, Promise, M
  });
  const onChange = jest.fn();
  api.setContext(ctx, onChange);
  return {api, onChange, chartEditor, mathEditor, iframeEditor};
}

function context() {
  return {
    script: 'xs = [1, 2];',
    output_vars: {xs: [1, 2], other: [5, 6]},
    plots: {chart: {engine: 'plotly', definition: {figure: {data: [
      {type: 'scatter', x: {ref: 'xs'}, y: [3, 4]}
    ]}}}}
  };
}

describe('persistent plot definitions', () => {
  beforeEach(() => {
    window.alert = jest.fn();
    window.confirm = jest.fn(() => true);
    window.prompt = jest.fn();
  });

  test('paste validates the full plot record and creates it with the chosen name', async () => {
    const ctx = context();
    const {api, onChange} = loadController(ctx);
    Object.defineProperty(navigator, 'clipboard', {configurable: true, value: {
      readText: jest.fn(async () => JSON.stringify({engine: 'mathplot', definition: {samples: []}}))
    }});
    window.prompt.mockReturnValue('pasted');
    await api.pasteNewPlot();
    expect(ctx.plots.pasted.engine).toBe('mathplot');
    expect(onChange).toHaveBeenCalledTimes(1);
    await expect(api.pasteNewPlot()).rejects.toThrow('único');
    expect(Object.keys(ctx.plots)).toHaveLength(2);
  });

  test('resolves refs from the latest output without replacing the stored definition', () => {
    const ctx = context();
    const {api} = loadController(ctx);
    expect(api.resolved('chart').figure.data[0].x).toEqual([1, 2]);
    ctx.output_vars.xs = [8, 9];
    api.setOutputVars(ctx.output_vars);
    expect(api.resolved('chart').figure.data[0].x).toEqual([8, 9]);
    expect(ctx.plots.chart.definition.figure.data[0].x.ref).toBe('xs');
  });

  test('detects inline legacy plots without matching comments, strings or empty lists', () => {
    const {api} = loadController(context());
    expect(api.hasLegacyPlots('plotdefs = [{name: "legacy", samples: []}];')).toBe(true);
    expect(api.hasLegacyPlots('plotdefs = {areas: {samples: []}};')).toBe(true);
    expect(api.hasLegacyPlots('plotdefs = [];')).toBe(false);
    expect(api.hasLegacyPlots('plotdefs = {};')).toBe(false);
    expect(api.hasLegacyPlots('// plotdefs = [{name: "fake"}]\nmessage = "plotdefs = [{name: 1}]";'))
      .toBe(false);
    expect(api.hasLegacyPlots('// plotdefs = {fake: {samples: []}}\nmessage = "plotdefs = {fake: {}}";'))
      .toBe(false);
    expect(api.hasLegacyPlots('xs = [1, 2];')).toBe(false);
  });

  test('visual Plotly edit saves a selected variable as ref and keeps an inline series', async () => {
    const ctx = context();
    const chartEditor = {open: jest.fn(async (definition, apply, options) => {
      expect(definition.figure.data[0].xsrc).toBe('xs');
      expect(options.dataSources.other).toEqual([5, 6]);
      const edited = JSON.parse(JSON.stringify(definition.figure));
      edited.data[0].xsrc = 'other';
      apply(edited);
    })};
    const {api, onChange} = loadController(ctx, chartEditor);
    await api.editPlotByName('chart');
    expect(ctx.plots.chart.definition.figure.data[0].x.ref).toBe('other');
    expect(ctx.plots.chart.definition.figure.data[0].y).toEqual([3, 4]);
    expect(onChange).toHaveBeenCalledTimes(1);
  });

  test('rename preserves the plot record and delete removes it', () => {
    const ctx = context();
    const {api, onChange} = loadController(ctx);
    window.prompt.mockReturnValue('renamed');
    api.rename('chart');
    expect(api.ids()).toEqual(['renamed']);
    expect(ctx.plots.renamed.definition.figure.data[0].x.ref).toBe('xs');
    api.remove('renamed');
    expect(api.ids()).toEqual([]);
    expect(onChange).toHaveBeenCalledTimes(2);
  });

  test('preserves the plot object across successive renames', () => {
    const ctx = context();
    const {api} = loadController(ctx);
    const original = ctx.plots.chart;
    window.prompt.mockReturnValueOnce('intermediate').mockReturnValueOnce('final');
    api.rename('chart');
    api.rename('intermediate');
    ctx.plots.chart = {engine: 'mathplot', definition: {samples: []}};
    expect(ctx.plots.final).toBe(original);
    window.prompt.mockReturnValueOnce('other');
    api.rename('final');
    api.remove('other');
    expect(ctx.plots.other).toBeUndefined();
  });

  test('visual MathPlot edit stores chosen vectors as refs', async () => {
    const ctx = {script: 'xs = [1, 2];', output_vars: {xs: [1, 2], other: [5, 6]}, plots: {
      math: {engine: 'mathplot', definition: {samples: [{x_data: {ref: 'xs'}, y_data: [3, 4]}]}}
    }};
    const mathEditor = {open: jest.fn((definition, apply, options) => {
      expect(options.bindings[0].x_data).toBe('xs');
      expect(definition.samples[0].x_data).toEqual({ref: 'xs'});
      expect(options.outputVars.xs).toEqual([1, 2]);
      const edited = JSON.parse(JSON.stringify(definition));
      edited.samples[0].x_data = [5, 6];
      apply(edited, [{x_data: 'other'}]);
    })};
    const {api, onChange} = loadController(ctx, undefined, mathEditor);
    await api.editPlotByName('math');
    expect(ctx.plots.math.definition.samples[0].x_data.ref).toBe('other');
    expect(ctx.plots.math.definition.samples[0].y_data).toEqual([3, 4]);
    expect(onChange).toHaveBeenCalledTimes(1);
  });

  test('external URL edit uses its own dialog and preserves references', async () => {
    const ctx = {script: '', output_vars: {page: 'https://example.org/chart', xs: [1, 2]}, plots: {
      web: {engine: 'iframe', definition: {
        url: {ref: 'page'}, params: {points: {ref: 'xs'}}
      }}
    }};
    const iframeEditor = {open: jest.fn((definition, apply) => {
      expect(definition.url).toEqual({ref: 'page'});
      apply({url: definition.url, params: definition.params, title: 'Nuevo título', height: 400});
    })};
    const mathEditor = {open: jest.fn()};
    const {api} = loadController(ctx, undefined, mathEditor, iframeEditor);
    await api.editPlotByName('web');
    expect(mathEditor.open).not.toHaveBeenCalled();
    expect(ctx.plots.web.definition.url).toEqual({ref: 'page'});
    expect(ctx.plots.web.definition.params.points).toEqual({ref: 'xs'});
    expect(ctx.plots.web.definition.title).toBe('Nuevo título');
  });

  test('previous MathPlot iframe definitions open in the URL editor and migrate on apply', async () => {
    const ctx = {script: '', output_vars: {page: 'https://example.org/chart'}, plots: {
      web: {engine: 'mathplot', definition: {type: 'iframe', url: {ref: 'page'}, params: {}}}
    }};
    const iframeEditor = {open: jest.fn((definition, apply) => {
      apply({url: definition.url, params: {}, height: 400});
    })};
    const {api} = loadController(ctx, undefined, undefined, iframeEditor);
    await api.editPlotByName('web');
    expect(ctx.plots.web.engine).toBe('iframe');
    expect(ctx.plots.web.definition).toEqual({url: {ref: 'page'}, params: {}, height: 400});
  });

  test('URL option opens its editor before creating a plot', async () => {
    const ctx = {script: '', output_vars: {page: 'https://example.org/chart'}, plots: {}};
    let apply;
    const iframeEditor = {open: jest.fn((definition, callback) => { apply = callback; })};
    const {api, onChange} = loadController(ctx, undefined, undefined, iframeEditor);
    const insertion = api.insertNewPlot();
    document.getElementById('jps-add-plot-name').value = 'external';
    const choice = Array.from(document.querySelectorAll('.jps-add-plot-actions button'))
      .find(button => button.textContent === 'Añadir URL externo');
    expect(choice).toBeDefined();
    choice.click();
    await insertion;
    expect(ctx.plots).toEqual({});
    expect(iframeEditor.open).toHaveBeenCalledTimes(1);
    apply({url: {ref: 'page'}, params: {}, height: 400});
    expect(ctx.plots.external.engine).toBe('iframe');
    expect(onChange).toHaveBeenCalledTimes(1);
  });

  test('migration removes an isolated plotdefs assignment and preserves refs', () => {
    const script = 'xs = [1, 2];\nplotdefs = [{name: "chart", engine: "plotly", figure: {data: [{x: xs, y: [3, 4]}]}}];';
    const ctx = {script, plots: {}, output_vars: {xs: [1, 2], plotdefs: [
      {name: 'chart', engine: 'plotly', figure: {data: [{x: {ref: 'xs'}, y: [3, 4]}]}}
    ]}};
    const {api} = loadController(ctx);
    const result = api.migrateLegacy(script);
    expect(result).toContain('xs = [1, 2];');
    expect(result).not.toContain('plotdefs');
    expect(ctx.plots.chart.definition.figure.data[0].x.ref).toBe('xs');
    expect(ctx.output_vars.plotdefs).toBeUndefined();
  });

  test('migration rejects computed expressions so their old value is not frozen', () => {
    const script = 'xs = [1, 2]; plotdefs = [{name: "chart", samples: [{y_data: vec.transpose(xs)}]}];';
    const ctx = {script, plots: {}, output_vars: {xs: [1, 2], plotdefs: [
      {name: 'chart', samples: [{y_data: [[1], [2]]}]}
    ]}};
    const {api} = loadController(ctx);
    expect(() => api.migrateLegacy(script)).toThrow(/chart\.samples\[0\]\.y_data.*variable final/);
    expect(ctx.plots).toEqual({});
  });

  test('migration accepts a keyed map, preserving identifiers, refs and the surrounding script', () => {
    const script = `xs = [1, 2];
plotdefs = {
  Graff: {name: "grafff", samples: [{x_data: xs, y_data: [3, 4]}]},
  areas: {samples: [{points: [{x: -10 + 4, y: 0}]}]}
};
remaining = 9;`;
    const ctx = {script, plots: {}, output_vars: {xs: [1, 2], plotdefs: {
      Graff: {name: 'grafff', samples: [{x_data: {ref: 'xs'}, y_data: [3, 4]}]},
      areas: {samples: [{points: [{x: -6, y: 0}]}]}
    }}};
    const {api, onChange} = loadController(ctx);
    const migrated = api.migrateLegacy(script);
    expect(Object.keys(ctx.plots)).toEqual(['Graff', 'areas']);
    expect(ctx.plots.Graff.definition.samples[0].x_data).toEqual({ref: 'xs'});
    expect(ctx.plots.Graff.definition.name).toBeUndefined();
    expect(ctx.plots.areas.definition.samples[0].points[0].x).toBe(-6);
    expect(migrated).toContain('xs = [1, 2];');
    expect(migrated).toContain('remaining = 9;');
    expect(api.hasLegacyPlots(migrated)).toBe(false);
    expect(ctx.output_vars.plotdefs).toBeUndefined();
    expect(onChange).toHaveBeenCalledTimes(1);
  });

  test('keyed-map migration rejects stale arithmetic outputs without modifying the context', () => {
    const script = 'plotdefs = {areas: {samples: [{points: [{x: -10 + 4, y: 0}]}]}};';
    const ctx = {script, plots: {}, output_vars: {plotdefs: {
      areas: {samples: [{points: [{x: -10, y: 0}]}]}
    }}};
    const {api, onChange} = loadController(ctx);
    expect(() => api.migrateLegacy(script)).toThrow(/areas\.samples\[0\]\.points\[0\]\.x.*Ejecute JPScript de nuevo/);
    expect(ctx.plots).toEqual({});
    expect(ctx.output_vars.plotdefs).toBeDefined();
    expect(onChange).not.toHaveBeenCalled();
  });

  test('migration accepts Areas with arithmetic coordinates and source comments', () => {
    const script = `plotdefs = [{
      name: "Areas", width: "auto", height: 400,
      // Extended axes options
      axes: {xDomain: [-5, 5], style: 'arrow'},
      samples: [{points: [
        {x: 10, y: 10}, {x: -2, y: -2},
        {x: -10 + 4, y: -10}, {x: 10 + 4, y: 10}
      ]}]
    }];`;
    const ctx = {script, plots: {}, output_vars: {plotdefs: [{name: 'Areas', width: 'auto', height: 400,
      axes: {xDomain: [-5, 5], style: 'arrow'}, samples: [{points: [
        {x: 10, y: 10}, {x: -2, y: -2}, {x: -6, y: -10}, {x: 14, y: 10}
      ]}]}
    ]}};
    const {api} = loadController(ctx);
    expect(api.migrateLegacy(script)).not.toContain('plotdefs');
    expect(ctx.plots.Areas.definition.samples[0].points[2].x).toBe(-6);
    expect(ctx.plots.Areas.definition.samples[0].points[3].x).toBe(14);
  });

  test('migration reports the specific plot when names are duplicated', () => {
    const script = 'plotdefs = [{name: "Areas"}, {name: "Areas"}];';
    const ctx = {script, plots: {}, output_vars: {plotdefs: [{name: 'Areas'}, {name: 'Areas'}]}};
    const {api} = loadController(ctx);
    expect(() => api.migrateLegacy(script)).toThrow(/identificador "Areas" está duplicado/);
  });
});
