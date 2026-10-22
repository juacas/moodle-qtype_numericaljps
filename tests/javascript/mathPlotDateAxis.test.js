const fs = require('fs');
const path = require('path');
const vm = require('vm');

function loadWidget() {
  let MathPlotWidget;
  const d3 = {
    timeFormat: (format) => (date) => `${format}:${date.toISOString()}`
  };
  const source = fs.readFileSync(path.resolve(__dirname, '../../amd/src/jps/mathPlotWidgetLegacy.js'), 'utf8');
  vm.runInNewContext(source, {
    define: (dependencies, factory) => { MathPlotWidget = factory(d3, {}); },
    Number,
    Date,
    Math,
    isFinite
  }, {filename: 'mathPlotWidgetLegacy.js'});
  return MathPlotWidget;
}

const dateValue = value => value;

test('date-valued X coordinates are detected and included in automatic domains', () => {
  const Widget = loadWidget();
  const plot = Object.create(Widget.prototype);
  plot.opts = {
    samples: [{x_data: [dateValue('2026-01-01T00:00:00.000Z'), dateValue('2026-01-02T00:00:00.000Z')], y_data: [2, 4]}],
    piecewiseFunctions: []
  };

  expect(plot._hasDateCoordinates()).toBe(true);
  expect(plot._xCoordinate(dateValue('2026-01-01T00:00:00.000Z'))).toBe(1767225600);
  expect(plot._computeDomains().xDomain).toEqual([1767216960, 1767320640]);
});

test('date X tick labels use the configured D3 format and ordinary values stay numeric', () => {
  const Widget = loadWidget();
  const plot = Object.create(Widget.prototype);
  plot.dateXAxis = true;
  plot.opts = {axes: {xDateFormat: '%d/%m/%Y'}};

  expect(plot._formatXTick(1767225600)).toBe('%d/%m/%Y:2026-01-01T00:00:00.000Z');
  plot.dateXAxis = false;
  expect(plot._formatXTick(42)).toBe('42');
});

test('ISO dates in explicit point lists are recognized', () => {
  const Widget = loadWidget();
  const plot = Object.create(Widget.prototype);
  plot.opts = {
    samples: [{points: [{x: dateValue('2026-01-01T00:00:00.000Z'), y: 7}]}],
    piecewiseFunctions: []
  };

  expect(plot._hasDateCoordinates()).toBe(true);
  expect(plot._computeDomains().yDomain).toEqual([6.3, 7.7]);
});
