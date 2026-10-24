const fs = require('fs');
const path = require('path');
const vm = require('vm');

function loadFunctionScope() {
  let scope;
  const source = fs.readFileSync(path.resolve(__dirname, '../../amd/src/jps/plotFunctionScope.js'), 'utf8');
  vm.runInNewContext(source, {
    define: (dependencies, factory) => { scope = factory(); },
    Number,
    Object,
    Set
  }, {filename: 'plotFunctionScope.js'});
  return scope;
}

function loadWidget(math) {
  let MathPlotWidget;
  const d3 = {};
  const source = fs.readFileSync(path.resolve(__dirname, '../../amd/src/jps/mathPlotWidgetLegacy.js'), 'utf8');
  vm.runInNewContext(source, {
    define: (dependencies, factory) => { MathPlotWidget = factory(d3, math); },
    Number,
    Math,
    isFinite
  }, {filename: 'mathPlotWidgetLegacy.js'});
  return MathPlotWidget;
}

test('function expressions receive real context scalars while x and math constants stay reserved', () => {
  const math = {
    evaluate: jest.fn((expression, scope) => scope.Ac * Math.cos(2 * scope.fc * Math.PI * scope.x))
  };
  const Widget = loadWidget(math);
  const plot = Object.create(Widget.prototype);
  const result = plot._evaluateFunction('Ac * cos(2 * fc * pi * x)', [0, 2], null, 3,
    {Ac: 2, fc: 0.5, pi: 100, e: 100, x: 100, data: [1, 2], label: 'ignored'});

  result.forEach((point, index) => expect(point.y).toBeCloseTo([2, -2, 2][index], 12));
  expect(math.evaluate).toHaveBeenCalledTimes(3);
  expect(math.evaluate.mock.calls[0][1]).toEqual({Ac: 2, fc: 0.5, x: 2});
});

test('plot scope contains only referenced real scalar output variables', () => {
  const scope = loadFunctionScope();
  expect(scope.forPlot({Ac: 3, fc: 5, secret: 99, vector: [1, 2], pi: 4}, {
    piecewiseFunctions: [{expr: 'Ac * cos(2 * fc * pi * x)'}]
  })).toEqual({Ac: 3, fc: 5});
});

test('plot scope includes only scalars used by numeric literal expressions', () => {
  const scope = loadFunctionScope();
  expect(scope.forPlot({plotmax: 12, count: 20, secret: 99}, {
    initialFrame: {xDomain: [0, 'plotmax / 2']},
    piecewiseFunctions: [{expr: 'x'}]
  })).toEqual({plotmax: 12});
});

test('numeric plot literals are evaluated against the scalar scope', () => {
  const math = {evaluate: (expression, scope) => Function(...Object.keys(scope),
    'return (' + expression + ')')(...Object.values(scope))};
  const Widget = loadWidget(math);
  const plot = Object.create(Widget.prototype);
  plot.functionScope = {plotmax: 12};
  expect(plot._resolveNumericExpressions({
    initialFrame: {xDomain: [0, 'plotmax / 2']},
    samples: [{points: [{x: '-plotmax', y: '2 + plotmax'}]}]
  })).toEqual({
    initialFrame: {xDomain: [0, 6]},
    samples: [{points: [{x: -12, y: 14}]}]
  });
});
