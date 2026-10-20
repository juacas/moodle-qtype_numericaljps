const fs = require('fs');
const path = require('path');
const vm = require('vm');

function loadAmd(relativePath, dependencies = {}, bodyId = 'test') {
  const filename = path.resolve(__dirname, '../../amd/src/jps/', relativePath);
  let api;
  vm.runInNewContext(fs.readFileSync(filename, 'utf8'), {
    define: (names, factory) => { api = factory(...names.map(name => dependencies[name])); },
    document: {body: {id: bodyId}}
  }, {filename});
  return api;
}

test('materializes plot references from current output variables without changing stored data', () => {
  const bindings = loadAmd('plotBindings.js');
  const stored = {figure: {data: [{x: {ref: 'series.x'}, y: [1, 2]}]}};
  const resolved = bindings.materialize(stored, {series: {x: [3, 4]}});

  expect(resolved.figure.data[0].x).toEqual([3, 4]);
  expect(resolved.figure.data[0].y).toEqual([1, 2]);
  expect(stored.figure.data[0].x).toEqual({ref: 'series.x'});
});

test('reads bindings saved with the previous key', () => {
  const bindings = loadAmd('plotBindings.js');
  expect(bindings.materialize({'$jpsref': 'xs'}, {xs: [1, 2]})).toEqual([1, 2]);
});

test('rendered Plotly figures leave room for ticks, title and navigation controls', () => {
  const renderer = loadAmd('plotlyRenderer.js', {
    'qtype_numericaljps/jps/plotCodeController': {},
    'qtype_numericaljps/jps/plotlyRuntime': {},
    'qtype_numericaljps/jps/plotFullscreen': {attach: jest.fn(), destroy: jest.fn()}
  });
  const figure = renderer.getFigure({figure: {
    data: [], layout: {margin: {l: 80, t: 100}, title: {text: 'Chart'}}, config: {displaylogo: true}
  }});

  expect(figure.layout.margin).toEqual({l: 65, r: 45, b: 30, t: 45, autoexpand: true});
  expect(figure.layout.title).toEqual({text: 'Chart', yref: 'paper', y: 1,
    yanchor: 'bottom', automargin: false});
  expect(figure.config).toEqual({responsive: true, displaylogo: false});
});

test('passes the rendered plot index to the editor registration', async () => {
  const controller = {registerResolvedPlot: jest.fn()};
  const plotly = {newPlot: jest.fn(async () => {})};
  const renderer = loadAmd('plotlyRenderer.js', {
    'qtype_numericaljps/jps/plotCodeController': controller,
    'qtype_numericaljps/jps/plotlyRuntime': {load: async () => plotly},
    'qtype_numericaljps/jps/plotFullscreen': {attach: jest.fn(), destroy: jest.fn()}
  }, 'jpsEditorBody');
  const definition = {name: 'scatter-3d', figure: {data: []}};

  await renderer.render({}, definition, 2);
  expect(controller.registerResolvedPlot).toHaveBeenCalledWith(definition, expect.any(Function), 2);
});
