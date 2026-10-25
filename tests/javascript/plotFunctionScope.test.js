const fs = require('fs');
const path = require('path');
const vm = require('vm');

test('MathPlot selects only called JPScript function definitions and their scalar dependencies', () => {
  let api;
  const filename = path.resolve(__dirname, '../../amd/src/jps/plotFunctionScope.js');
  vm.runInNewContext(fs.readFileSync(filename, 'utf8'), {
    define: (deps, factory) => { api = factory(); },
    Set,
    Map,
    Object,
    Array,
    Number,
    String,
    RegExp
  }, {filename});

  const definitions = [
    'pulse(t) = ((t < Ts) ? Ao*t/Ts : 0)',
    'signal(t) = gain*pulse(t)',
    'unused(t) = privateValue*t'
  ];
  const plot = {piecewiseFunctions: [{expr: 'signal(x)'}]};
  const values = {Ao: 3, Ts: 2, gain: 4, privateValue: 99};

  expect(api.functionDefinitionsForPlot(plot, definitions)).toEqual(definitions.slice(0, 2));
  expect(api.forPlot(values, plot, definitions)).toEqual({Ao: 3, Ts: 2, gain: 4});
});

test('MathPlot includes context variables used in a function domain expression', () => {
  let api;
  const filename = path.resolve(__dirname, '../../amd/src/jps/plotFunctionScope.js');
  vm.runInNewContext(fs.readFileSync(filename, 'utf8'), {
    define: (deps, factory) => { api = factory(); },
    Set,
    Map,
    Object,
    Array,
    Number,
    String,
    RegExp
  }, {filename});

  const definition = {piecewiseFunctions: [{expr: 'cos(x)', domain: [0, '5*Ts']}]};
  expect(api.forPlot({Ts: 0.25, secret: 12}, definition, [])).toEqual({Ts: 0.25});
});

test('MathPlot scopes numeric fields and nested scalar paths without leaking unused values', () => {
  let api;
  const filename = path.resolve(__dirname, '../../amd/src/jps/plotFunctionScope.js');
  vm.runInNewContext(fs.readFileSync(filename, 'utf8'), {
    define: (deps, factory) => { api = factory(); },
    Set,
    Map,
    Object,
    Array,
    Number,
    String,
    RegExp
  }, {filename});

  const values = {Ts: 0.25, params: {gain: 4, secret: 99}, unused: 7, vector: [1, 2]};
  const definition = {
    piecewiseFunctions: [{expr: 'params.gain * cos(x)', domain: [0, '5*Ts']}],
    zoomScaleExtent: ['1', 'params.gain * 2'],
    forceAspectRatio: 'params.gain / 2',
    samples: [{x_data: ['Ts'], y_data: ['params.gain']}]
  };

  expect(api.variableNames(values)).toEqual(['Ts', 'params.gain', 'params.secret', 'unused']);
  expect(api.scopeForVariables(values)).toEqual({
    Ts: 0.25, params: {gain: 4, secret: 99}, unused: 7
  });
  expect(api.forPlot(values, definition, [])).toEqual({Ts: 0.25, params: {gain: 4}});
});
