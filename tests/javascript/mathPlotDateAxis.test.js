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

test('Y label and engineering multiplier share one SVG text element', () => {
  const Widget = loadWidget();
  const plot = Object.create(Widget.prototype);
  plot.dateXAxis = false;
  plot.opts = {axes: {}};
  plot.yScale = {domain: () => [-2e6, 2e6]};

  class FakeTextSelection {
    constructor() {
      this.value = '';
      this.children = [];
      this.attributes = {};
    }
    text(value) { this.value = String(value); return this; }
    append(tag) {
      const child = new FakeTextSelection();
      child.tag = tag;
      this.children.push(child);
      return child;
    }
    attr(name, value) { this.attributes[name] = value; return this; }
    style() { return this; }
  }

  const label = new FakeTextSelection();
  plot._setAxisLabel(label, 'Amplitude', 'y');

  expect(label.value).toBe('Amplitude');
  expect(label.children.map(child => child.value)).toEqual([' ×10', '6']);
  expect(label.children[1].attributes['baseline-shift']).toBe('super');
});

test('complete inline LaTeX markers are detected without changing ordinary text', () => {
  const Widget = loadWidget();
  const plot = Object.create(Widget.prototype);

  expect(plot._latexSource('\\(s(t) / A_0\\)')).toBe('s(t) / A_0');
  expect(plot._latexSource('  \\(\\Phi_1(t)\\)  ')).toBe('\\Phi_1(t)');
  expect(plot._latexSource('Amplitude A_0')).toBeNull();
  expect(plot._latexSource('prefix \\(x\\) suffix')).toBeNull();
});

test('LaTeX Y label includes its engineering multiplier in the same formula', () => {
  const Widget = loadWidget();
  const plot = Object.create(Widget.prototype);
  plot.dateXAxis = false;
  plot.opts = {axes: {}};
  plot.yScale = {domain: () => [-2e-6, 2e-6]};

  class FakeTextSelection {
    constructor() {
      this.value = '';
      this.attributes = {};
      this.children = [];
    }
    text(value) { this.value = String(value); return this; }
    attr(name, value) { this.attributes[name] = value; return this; }
    append() { const child = new FakeTextSelection(); this.children.push(child); return child; }
    style() { return this; }
  }

  const label = new FakeTextSelection();
  plot._setAxisLabel(label, '\\(s(t) / A_0\\)', 'y');

  expect(label.attributes['data-jps-latex']).toBe('\\(s(t) / A_0\\;\\times 10^{-6}\\)');
  expect(label.children).toHaveLength(0);
});

test('ordinary text can contain one or more inline LaTeX fragments', () => {
  const Widget = loadWidget();
  const plot = Object.create(Widget.prototype);
  const label = {
    value: '',
    attributes: {},
    text(value) { this.value = String(value); return this; },
    attr(name, value) { this.attributes[name] = value; return this; }
  };

  plot._setPlotText(label, 'Señal \\(s(t)\\) y energía \\(E_s/N_0\\)');

  expect(label.value).toBe('Señal s(t) y energía E_s/N_0');
  expect(label.attributes['data-jps-latex']).toBe('Señal \\(s(t)\\) y energía \\(E_s/N_0\\)');
});
