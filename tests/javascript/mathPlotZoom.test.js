const fs = require('fs');
const path = require('path');
const vm = require('vm');

test('MathPlot update enables, adjusts and removes zoom handlers immediately', () => {
  const behavior = {scaleExtent: jest.fn().mockReturnThis(), on: jest.fn().mockReturnThis()};
  const d3 = {zoom: jest.fn(() => behavior), zoomIdentity: {k: 1, x: 0, y: 0}};
  const file = path.resolve(__dirname, '../../amd/src/jps/mathPlotWidgetLegacy.js');
  let Widget;
  vm.runInNewContext(fs.readFileSync(file, 'utf8'), {
    define: (deps, factory) => { Widget = factory(d3, {}); },
    Object,
    Math
  }, {filename: file});

  const plot = Object.create(Widget.prototype);
  plot.opts = {enableZoomPan: false, zoomScaleExtent: [0.5, 20]};
  plot.svg = {call: jest.fn(), on: jest.fn(), property: jest.fn()};
  plot.render = jest.fn();

  plot.update({enableZoomPan: true});
  expect(d3.zoom).toHaveBeenCalledTimes(1);
  expect(plot.svg.call).toHaveBeenCalledWith(behavior);
  expect(plot.render).toHaveBeenCalledTimes(1);

  plot.update({zoomScaleExtent: [1, 8]});
  expect(behavior.scaleExtent).toHaveBeenLastCalledWith([1, 8]);

  plot.update({enableZoomPan: false});
  expect(plot.svg.on).toHaveBeenCalledWith('.zoom', null);
  expect(plot.svg.property).toHaveBeenCalledWith('__zoom', d3.zoomIdentity);
  expect(plot.zoom).toBeNull();

  plot.update({enableZoomPan: true});
  expect(d3.zoom).toHaveBeenCalledTimes(2);
});

test('MathPlot appends the axis scale factor to the existing axis label', () => {
  const file = path.resolve(__dirname, '../../amd/src/jps/mathPlotWidgetLegacy.js');
  let Widget;
  vm.runInNewContext(fs.readFileSync(file, 'utf8'), {
    define: (deps, factory) => { Widget = factory({}, {}); },
    Object,
    Math
  }, {filename: file});

  const label = {
    append: jest.fn(() => label),
    text: jest.fn(function(value) { this.value = value; return this; }),
    attr: jest.fn().mockReturnThis(),
    style: jest.fn().mockReturnThis()
  };
  const plot = Object.create(Widget.prototype);
  plot._axisScaleExponent = jest.fn(() => 3);

  plot._appendAxisScaleFactorToLabel(label, 'x');

  expect(label.append).toHaveBeenCalledTimes(2);
  expect(label.text).toHaveBeenNthCalledWith(1, ' ×10');
  expect(label.text).toHaveBeenNthCalledWith(2, '3');
});

test('MathPlot autoscale fits a small-amplitude function signal to its sampled values', () => {
  const file = path.resolve(__dirname, '../../amd/src/jps/mathPlotWidgetLegacy.js');
  let Widget;
  const math = {evaluate: (expression, scope) => 0.1 * Math.sin(scope.x)};
  vm.runInNewContext(fs.readFileSync(file, 'utf8'), {
    define: (deps, factory) => { Widget = factory({}, math); }, Object, Math, isFinite
  }, {filename: file});

  const plot = Object.create(Widget.prototype);
  plot.opts = {
    initialFrame: {xDomain: [-2, 2]},
    samples: [],
    piecewiseFunctions: [{expr: 'signal(x)', domain: [null, null], samples: 200}],
    jpsFunctionDefinitions: []
  };
  plot.functionScope = {};
  plot.functionErrors = [];

  const domains = plot._computeDomains();
  expect(domains.yDomain[0]).toBeGreaterThan(-0.2);
  expect(domains.yDomain[1]).toBeLessThan(0.2);
});

test('MathPlot resolves expressions in all numeric literal fields and point vectors', () => {
  const file = path.resolve(__dirname, '../../amd/src/jps/mathPlotWidgetLegacy.js');
  let Widget;
  const math = {evaluate: (expression, scope) => {
    if (expression === '2*Ts') { return 2 * scope.Ts; }
    if (expression === '3*Ts') { return 3 * scope.Ts; }
    if (expression === 'Ts/2') { return scope.Ts / 2; }
    return Number.isFinite(Number(expression)) ? Number(expression) : NaN;
  }};
  vm.runInNewContext(fs.readFileSync(file, 'utf8'), {
    define: (deps, factory) => { Widget = factory({}, math); }, Object, Math, isFinite
  }, {filename: file});

  const plot = Object.create(Widget.prototype);
  plot.functionScope = {Ts: 4};
  const resolved = plot._resolveNumericExpressions({
    zoomScaleExtent: ['1', '2*Ts'],
    forceAspectRatio: '3*Ts',
    samples: [{x_data: ['Ts/2'], y_data: ['2*Ts']}],
    label: 'Ts'
  });

  expect(resolved).toEqual({
    zoomScaleExtent: [1, 8],
    forceAspectRatio: 12,
    samples: [{x_data: [2], y_data: [8]}],
    label: 'Ts'
  });
});

test('MathPlot keeps the arrow X-axis label anchored inside the right viewport edge', () => {
  const file = path.resolve(__dirname, '../../amd/src/jps/mathPlotWidgetLegacy.js');
  let Widget;
  vm.runInNewContext(fs.readFileSync(file, 'utf8'), {
    define: (deps, factory) => { Widget = factory({}, {}); }, Object, Math, isFinite
  }, {filename: file});
  const textElements = [];
  const makeSelection = tag => {
    const attrs = {};
    const selection = {
      attr: jest.fn(function(name, value) { attrs[name] = value; return this; }),
      style: jest.fn(function(name, value) { attrs[name] = value; return this; }),
      text: jest.fn().mockReturnThis(),
      append: jest.fn(function(childTag) { return makeSelection(childTag); }),
      node: () => ({getComputedTextLength: () => 35})
    };
    if (tag === 'text') { textElements.push(attrs); }
    return selection;
  };
  const plot = Object.create(Widget.prototype);
  plot.originalInnerWidth = 180;
  plot.originalInnerHeight = 100;
  plot.opts = {axes: {xLabel: 'time (ms)', yLabel: '', labelColor: '#000'}};
  plot.defs = {append: tag => makeSelection(tag)};
  plot.gAxesClipped = {append: tag => makeSelection(tag)};
  plot.xScale = Object.assign(() => 90, {ticks: () => []});
  plot.yScale = Object.assign(() => 50, {ticks: () => []});
  plot._axisScaleExponent = () => 0;

  plot._drawArrowAxesWithSmartLabels('#000', 1, null, '12px sans-serif', '#000');

  const label = textElements[0];
  expect(label.x).toBe(172);
  expect(label['text-anchor']).toBe('end');
  expect(label.x).toBeLessThanOrEqual(plot.originalInnerWidth);
});

test('MathPlot keeps arrow-axis tick labels inside when the origin leaves left and bottom edges', () => {
  const file = path.resolve(__dirname, '../../amd/src/jps/mathPlotWidgetLegacy.js');
  let Widget;
  vm.runInNewContext(fs.readFileSync(file, 'utf8'), {
    define: (deps, factory) => { Widget = factory({}, {}); }, Object, Math, isFinite
  }, {filename: file});
  const textElements = [];
  const makeSelection = tag => {
    const attrs = {};
    const selection = {
      attr: jest.fn(function(name, value) { attrs[name] = value; return this; }),
      style: jest.fn().mockReturnThis(),
      text: jest.fn(function(value) { attrs.text = value; return this; }),
      append: jest.fn(function(childTag) { return makeSelection(childTag); }),
      node: () => ({getComputedTextLength: () => 30})
    };
    if (tag === 'text') { textElements.push(attrs); }
    return selection;
  };
  const plot = Object.create(Widget.prototype);
  plot.originalInnerWidth = 180;
  plot.originalInnerHeight = 100;
  plot.opts = {axes: {xLabel: '', yLabel: ''}};
  plot.defs = {append: tag => makeSelection(tag)};
  plot.gAxesClipped = {append: tag => makeSelection(tag)};
  plot.xScale = Object.assign(value => value === 0 ? -20 : 80, {ticks: () => [1]});
  plot.yScale = Object.assign(value => value === 0 ? 130 : 50, {ticks: () => [1]});
  plot._formatXTick = value => 'x' + value;
  plot._formatScaledTick = value => 'y' + value;
  plot._axisScaleExponent = () => 0;
  plot._appendAxisScaleFactor = jest.fn();

  plot._drawArrowAxesWithSmartLabels('#000', 1, null, '12px sans-serif', '#000');

  const xTickLabel = textElements.find(element => element.text === 'x1');
  const yTickLabel = textElements.find(element => element.text === 'y1');
  expect(xTickLabel.y).toBe(91);
  expect(yTickLabel.x).toBe(13);
  expect(yTickLabel['text-anchor']).toBe('start');
});

test('MathPlot does not draw series labels or function labels over the plot', () => {
  const file = path.resolve(__dirname, '../../amd/src/jps/mathPlotWidgetLegacy.js');
  const line = () => 'M0,0';
  line.x = () => line;
  line.y = () => line;
  line.defined = () => line;
  let Widget;
  vm.runInNewContext(fs.readFileSync(file, 'utf8'), {
    define: (deps, factory) => { Widget = factory({line: () => line}, {}); }, Object, Math, isFinite
  }, {filename: file});
  const appended = [];
  const selection = {
    append(tag) { appended.push(tag); return selection; },
    selectAll() { return {remove: jest.fn()}; },
    datum() { return selection; },
    attr() { return selection; },
    style() { return selection; },
    text() { return selection; },
    remove() { return selection; }
  };
  const plot = Object.create(Widget.prototype);
  plot.opts = {
    piecewiseFunctions: [{expr: 'x', label: 'f(x)', domain: [0, 1]}],
    samples: [
      {label: 'Series label', points: [{x: 0, y: 1}]},
      {label: 'Point series', points: [{x: 1, y: 2, label: 'Point label'}]}
    ],
    showPointLabels: true
  };
  plot.gFunctions = selection;
  plot.gSamples = selection;
  plot._evaluateFunction = () => [{x: 0, y: 1}];
  plot._xCoordinate = value => value;
  plot.xScale = value => value;
  plot.yScale = value => value;
  plot.functionScope = {};
  plot._drawFunctions();
  plot._drawSamples();

  expect(appended.filter(tag => tag === 'text')).toHaveLength(1);
  expect(appended).toContain('path');
  expect(appended).toContain('g');
});

test('MathPlot legend includes labeled series and functions only', () => {
  const file = path.resolve(__dirname, '../../amd/src/jps/mathPlotWidgetLegacy.js');
  let Widget;
  vm.runInNewContext(fs.readFileSync(file, 'utf8'), {
    define: (deps, factory) => { Widget = factory({}, {}); },
    Object,
    Math
  }, {filename: file});

  const plot = Object.create(Widget.prototype);
  plot.opts = {
    samples: [
      {label: 'Signal', style: {shape: 'segment', color: 'red', lineStyle: 'dashed'}},
      {label: {text: 'Points'}, style: {shape: 'circle', color: 'blue'}},
      {points: [{x: 0, y: 1}]}
    ],
    piecewiseFunctions: [
      {label: 'f(x)', color: 'green'},
      {expr: 'x'}
    ]
  };

  expect(plot._getLegendEntries().map(entry => entry.label)).toEqual(['Signal', 'Points', 'f(x)']);
  expect(plot._getLegendEntries()[0]).toMatchObject({type: 'sample', shape: 'segment', lineStyle: 'dashed'});
  expect(plot._getLegendEntries()[2]).toMatchObject({type: 'function', color: 'green'});
});

test('dragging the legend keeps it inside the plot and survives redraws', () => {
  const handlers = {};
  const drag = {container: jest.fn().mockReturnThis(), subject: jest.fn().mockReturnThis(),
    on: jest.fn(function(name, callback) { handlers[name] = callback; return this; })};
  const file = path.resolve(__dirname, '../../amd/src/jps/mathPlotWidgetLegacy.js');
  let Widget;
  vm.runInNewContext(fs.readFileSync(file, 'utf8'), {
    define: (deps, factory) => { Widget = factory({drag: () => drag}, {}); }, Object, Math
  }, {filename: file});
  const boxes = [];
  function selection() {
    return {
      attrs: {},
      append: jest.fn(function() { const child = selection(); boxes.push(child); return child; }),
      attr: jest.fn(function(name, value) { this.attrs[name] = value; return this; }),
      style: jest.fn().mockReturnThis(),
      call: jest.fn().mockReturnThis(),
      selectAll: jest.fn(() => ({remove: jest.fn()}))
    };
  }
  const plot = Object.create(Widget.prototype);
  plot.opts = {legendPosition: 'top-right'};
  plot.originalInnerWidth = 300;
  plot.originalInnerHeight = 200;
  plot.gPlot = {node: () => ({})};
  plot.gLegend = selection();
  plot._getLegendEntries = () => [{label: 'Signal', type: 'function', color: 'blue', width: 2}];
  plot._setPlotText = jest.fn();
  plot._drawLegend();
  const first = boxes[0];
  const stopPropagation = jest.fn();
  handlers.start({sourceEvent: {stopPropagation}});
  handlers.drag({x: 40, y: 50});
  expect(stopPropagation).toHaveBeenCalled();
  expect(first.attrs.transform).toBe('translate(40,50)');
  plot._drawLegend();
  expect(boxes[5].attrs.transform).toBe('translate(40,50)');
  handlers.drag({x: -100, y: 500});
  expect(plot._legendPosition.x).toBe(0);
  expect(plot._legendPosition.y).toBe(165);
});

test.each([
  ['solid', undefined],
  ['dashed', '5,5'],
  ['dotted', '2,2'],
  ['.-', '8,3,2,3']
])('MathPlot function line style %s uses SVG dash pattern %s', (lineStyle, dashPattern) => {
  const attributes = {};
  const pathSelection = {
    datum: jest.fn().mockReturnThis(),
    attr: jest.fn(function(name, value) { attributes[name] = value; return this; })
  };
  const line = () => '';
  line.x = jest.fn().mockReturnValue(line);
  line.y = jest.fn().mockReturnValue(line);
  const d3 = {line: jest.fn(() => line)};
  const file = path.resolve(__dirname, '../../amd/src/jps/mathPlotWidgetLegacy.js');
  let Widget;
  vm.runInNewContext(fs.readFileSync(file, 'utf8'), {
    define: (deps, factory) => { Widget = factory(d3, {}); }, Object, Math
  }, {filename: file});
  const plot = Object.create(Widget.prototype);
  plot.opts = {piecewiseFunctions: [{expr: 'x', domain: [0, 1], lineStyle}]};
  plot.gFunctions = {
    selectAll: () => ({remove: jest.fn()}),
    append: () => pathSelection
  };
  plot._evaluateFunction = () => [];
  plot._drawFunctions();
  expect(attributes['stroke-dasharray']).toBe(dashPattern);
});

test('MathPlot removes the existing grid when showGrid is turned off', () => {
  const scale = () => ({domain() {return this;}, range() {return this;}, copy() {return this;}});
  const file = path.resolve(__dirname, '../../amd/src/jps/mathPlotWidgetLegacy.js');
  let Widget;
  vm.runInNewContext(fs.readFileSync(file, 'utf8'), {
    define: (deps, factory) => { Widget = factory({scaleLinear: scale}, {}); }, Object, Math
  }, {filename: file});
  const plot = Object.create(Widget.prototype);
  const remove = jest.fn();
  plot.gGrid = {selectAll: () => ({remove})};
  plot.opts = {showGrid: false, autoScale: false, axes: {xType: 'auto'}, samples: [], piecewiseFunctions: []};
  plot.svg = {property: jest.fn()};
  plot._updateDimensions = jest.fn();
  plot._adjustScalesForAspectRatio = jest.fn();
  plot._drawAxes = jest.fn();
  plot._drawFunctions = jest.fn();
  plot._drawSamples = jest.fn();
  plot.render();
  expect(remove).toHaveBeenCalledTimes(1);
  plot.currentXDomain = [0, 1];
  plot.currentYDomain = [0, 1];
  const transformed = {rescaleX: () => ({domain: () => [0, 1]}),
    rescaleY: () => ({domain: () => [0, 1]})};
  plot.xScale.domain = jest.fn();
  plot.yScale.domain = jest.fn();
  plot._onZoom({transform: transformed});
  expect(remove).toHaveBeenCalledTimes(2);
});

test('function samples are restricted to the visible domain and capped at 20000', () => {
  const evaluations = [];
  const file = path.resolve(__dirname, '../../amd/src/jps/mathPlotWidgetLegacy.js');
  let Widget;
  vm.runInNewContext(fs.readFileSync(file, 'utf8'), {
    define: (deps, factory) => { Widget = factory({}, {evaluate: (expr, scope) => {
      evaluations.push(scope.x);
      return scope.x * scope.x;
    }}); }, Object, Math
  }, {filename: file});
  const plot = Object.create(Widget.prototype);
  plot.functionErrors = [];
  const axis = (domain, range) => {
    const scale = value => range[0] + (value - domain[0]) / (domain[1] - domain[0]) * (range[1] - range[0]);
    scale.domain = () => domain.slice();
    scale.invert = pixel => domain[0] + (pixel - range[0]) / (range[1] - range[0]) * (domain[1] - domain[0]);
    return scale;
  };

  const bounded = plot._evaluateFunction('x', [-100, 100], null, 11, {}, axis([0, 1], [0, 100]));
  expect(bounded).toHaveLength(11);
  expect(bounded[0].x).toBe(0);
  expect(bounded[bounded.length - 1].x).toBe(1);
  expect(bounded.some(point => point.x === 0)).toBe(true);
  const centered = plot._evaluateFunction('x', [null, null], null, 100, {},
    axis([-1, 1], [0, 100]));
  expect(centered.some(point => point.x === 0)).toBe(true);

  const firstView = plot._evaluateFunction('x', [null, null], 0.25, 100, {}, axis([0, 1], [0, 100]));
  const pannedAxis = axis([0.1, 1.1], [0, 100]);
  const pannedView = plot._evaluateFunction('x', [null, null], 0.25, 100, {}, pannedAxis);
  expect(firstView.map(point => point.x)).toEqual([0, 0.25, 0.5, 0.75, 1]);
  expect(pannedView).toHaveLength(5);
  pannedView.forEach((point, index) => expect(pannedAxis(point.x)).toBeCloseTo(index * 25));

  evaluations.length = 0;
  const dense = plot._evaluateFunction('x', [null, null], 0.0001, 30000, {}, axis([-1, 1], [0, 5]));
  expect(evaluations).toHaveLength(20000);
  expect(dense).toHaveLength(20000);
  expect(dense.every(point => point !== null)).toBe(true);
  expect(dense.every(point => point.x >= -1 && point.x <= 1)).toBe(true);
});

test('wheel zoom changes one axis at a time and keeps 1:1 scale coupled', () => {
  const file = path.resolve(__dirname, '../../amd/src/jps/mathPlotWidgetLegacy.js');
  let Widget;
  const d3 = {zoomIdentity: {k: 1, x: 0, y: 0}};
  vm.runInNewContext(fs.readFileSync(file, 'utf8'), {
    define: (deps, factory) => { Widget = factory(d3, {}); }, Object, Math
  }, {filename: file});
  function scale(domain, range) {
    return {
      domain(next) { if (next) { domain = next.slice(); return this; } return domain.slice(); },
      invert(pixel) { return domain[0] + (pixel - range[0]) / (range[1] - range[0]) * (domain[1] - domain[0]); },
      copy() { return scale(domain, range); }
    };
  }
  const plot = Object.create(Widget.prototype);
  plot.opts = {enableZoomPan: true, margin: {left: 0, top: 0}, forceAspectRatio: false};
  plot.width = 200;
  plot.height = 100;
  plot.originalInnerWidth = 200;
  plot.originalInnerHeight = 100;
  plot.currentXDomain = [-10, 10];
  plot.currentYDomain = [-5, 5];
  plot.xScale = scale(plot.currentXDomain, [0, 200]);
  plot.yScale = scale(plot.currentYDomain, [100, 0]);
  plot.svg = {node: () => ({getBoundingClientRect: () => ({left: 0, top: 0, width: 200, height: 100})}),
    property: jest.fn()};
  plot._getZoomLimit = () => null;
  plot._drawGrid = plot._drawAxes = plot._drawFunctions = plot._drawSamples = jest.fn();
  const wheel = (shiftKey) => ({preventDefault: jest.fn(), clientX: 100, clientY: 50,
    deltaY: -100, shiftKey});

  plot._onAxisWheel(wheel(false));
  expect(plot.currentYDomain[1] - plot.currentYDomain[0]).toBeLessThan(10);
  expect(plot.currentXDomain).toEqual([-10, 10]);

  plot.opts.forceAspectRatio = true;
  const previousX = plot.currentXDomain[1] - plot.currentXDomain[0];
  plot._onAxisWheel(wheel(true));
  const nextX = plot.currentXDomain[1] - plot.currentXDomain[0];
  const nextY = plot.currentYDomain[1] - plot.currentYDomain[0];
  expect(nextX).toBeLessThan(previousX);
  expect(nextX / nextY).toBeCloseTo(2);
});

test('two-finger horizontal and vertical pinches zoom X and Y independently', () => {
  const file = path.resolve(__dirname, '../../amd/src/jps/mathPlotWidgetLegacy.js');
  let Widget;
  const d3 = {zoomIdentity: {k: 1, x: 0, y: 0}, pointer: touch => [touch.clientX, touch.clientY]};
  vm.runInNewContext(fs.readFileSync(file, 'utf8'), {
    define: (deps, factory) => { Widget = factory(d3, {}); }, Object, Math, isFinite
  }, {filename: file});
  function scale(domain, range) {
    return {
      domain(next) { if (next) { domain = next.slice(); return this; } return domain.slice(); },
      range() { return range.slice(); },
      invert(pixel) { return domain[0] + (pixel - range[0]) / (range[1] - range[0]) * (domain[1] - domain[0]); },
      copy() { return scale(domain, range); }
    };
  }
  const plot = Object.create(Widget.prototype);
  plot.opts = {enableZoomPan: true, margin: {left: 0, top: 0}, forceAspectRatio: false};
  plot.width = 200;
  plot.height = 100;
  plot.originalInnerWidth = 200;
  plot.originalInnerHeight = 100;
  plot.currentXDomain = [-10, 10];
  plot.currentYDomain = [-5, 5];
  plot.xScale = scale(plot.currentXDomain, [0, 200]);
  plot.yScale = scale(plot.currentYDomain, [100, 0]);
  plot.svg = {node: () => ({}), property: jest.fn()};
  plot._getZoomLimit = () => null;
  plot._drawGrid = plot._drawAxes = plot._drawFunctions = plot._drawSamples = jest.fn();
  plot._notifyViewChange = jest.fn();
  const touch = (identifier, clientX, clientY) => ({identifier, clientX, clientY});
  const event = touches => ({touches, cancelable: true, preventDefault: jest.fn()});

  plot._onTouchStart(event([touch(1, 50, 20), touch(2, 150, 20)]));
  plot._onTouchMove(event([touch(1, 30, 20), touch(2, 170, 20)]));
  expect(plot.currentXDomain[1] - plot.currentXDomain[0]).toBeCloseTo(100 / 7);
  expect(plot.currentYDomain).toEqual([-5, 5]);

  plot.currentXDomain = [-10, 10];
  plot.currentYDomain = [-5, 5];
  plot.xScale.domain(plot.currentXDomain);
  plot.yScale.domain(plot.currentYDomain);
  plot._onTouchStart(event([touch(1, 100, 20), touch(2, 100, 80)]));
  plot._onTouchMove(event([touch(1, 100, 10), touch(2, 100, 90)]));
  expect(plot.currentXDomain).toEqual([-10, 10]);
  expect(plot.currentYDomain[1] - plot.currentYDomain[0]).toBeCloseTo(7.5);
});

test('autoscale keeps the initial X range when function domains are unbounded', () => {
  const file = path.resolve(__dirname, '../../amd/src/jps/mathPlotWidgetLegacy.js');
  let Widget;
  const d3 = {
    zoomIdentity: {},
    scaleLinear: () => {
      let domain = [];
      let range = [];
      return {
        domain(next) { if (next) { domain = next.slice(); return this; } return domain.slice(); },
        range(next) { if (next) { range = next.slice(); return this; } return range.slice(); },
        copy() {
          const copy = d3.scaleLinear();
          copy.domain(domain);
          copy.range(range);
          return copy;
        }
      };
    }
  };
  vm.runInNewContext(fs.readFileSync(file, 'utf8'), {
    define: (deps, factory) => { Widget = factory(d3, {}); }, Object, Math
  }, {filename: file});
  const plot = Object.create(Widget.prototype);
  plot.opts = {autoScale: true, axes: {xType: 'number'}, samples: [],
    piecewiseFunctions: [{expr: 'x', domain: [null, null]}],
    initialFrame: {xDomain: [-2, 2], yDomain: [-3, 3]}};
  plot.svg = {property: jest.fn()};
  plot._updateDimensions = jest.fn(() => {
    plot.originalInnerWidth = 200;
    plot.originalInnerHeight = 100;
  });
  plot._adjustScalesForAspectRatio = jest.fn();
  plot._drawGrid = plot._drawAxes = plot._drawFunctions = plot._drawSamples = jest.fn();
  plot.render();
  expect(plot.currentXDomain).toEqual([-2, 2]);

  plot.opts.piecewiseFunctions = [{expr: 'x', domain: [10, 20]}];
  expect(plot._computeDomains().xDomain).toEqual([9, 21]);
});

test('MathPlot auto-scales X and Y independently', () => {
  const makeScale = () => {
    let domain = [];
    let range = [];
    return {
      domain(value) { if (value) { domain = value.slice(); return this; } return domain.slice(); },
      range(value) { if (value) { range = value.slice(); return this; } return range.slice(); },
      copy() {
        const copy = makeScale();
        copy.domain(domain);
        copy.range(range);
        return copy;
      }
    };
  };
  const file = path.resolve(__dirname, '../../amd/src/jps/mathPlotWidgetLegacy.js');
  let Widget;
  vm.runInNewContext(fs.readFileSync(file, 'utf8'), {
    define: (deps, factory) => { Widget = factory({scaleLinear: makeScale}, {}); }, Object, Math
  }, {filename: file});
  const plot = Object.create(Widget.prototype);
  plot.opts = {autoScaleX: true, autoScaleY: false, axes: {xType: 'number'}, samples: [], piecewiseFunctions: [],
    initialFrame: {xDomain: [-2, 2], yDomain: [-3, 3]}};
  plot._resolveNumericExpressions = definition => definition;
  plot._computeDomains = jest.fn(() => ({xDomain: [-10, 10], yDomain: [-100, 100]}));
  plot.svg = {property: jest.fn()};
  plot._updateDimensions = jest.fn(() => { plot.originalInnerWidth = 200; plot.originalInnerHeight = 100; });
  plot._adjustScalesForAspectRatio = jest.fn();
  plot._drawGrid = plot._drawAxes = plot._drawFunctions = plot._drawSamples = plot._drawLegend = jest.fn();

  plot.render();
  expect(plot.currentXDomain).toEqual([-10, 10]);
  expect(plot.currentYDomain).toEqual([-3, 3]);

  plot.opts.autoScaleX = false;
  plot.opts.autoScaleY = true;
  plot.render();
  expect(plot.currentXDomain).toEqual([-2, 2]);
  expect(plot.currentYDomain).toEqual([-100, 100]);
  expect(plot._computeDomains).toHaveBeenLastCalledWith([-2, 2]);
});

test('MathPlot formats very large and small axis values in powers of one thousand', () => {
  const file = path.resolve(__dirname, '../../amd/src/jps/mathPlotWidgetLegacy.js');
  let Widget;
  vm.runInNewContext(fs.readFileSync(file, 'utf8'), {
    define: (deps, factory) => { Widget = factory({}, {}); }, Object, Math, isFinite
  }, {filename: file});
  const plot = Object.create(Widget.prototype);
  const axis = (domain, ticks) => ({domain: () => domain, ticks: () => ticks});
  plot.xScale = axis([1000, 5000], [1000, 2000, 3000, 4000, 5000]);
  plot.yScale = axis([0, 0.000004], [0, 0.000001, 0.000002, 0.000003, 0.000004]);

  expect(plot._axisScaleExponent('x')).toBe(3);
  expect(plot._formatScaledTick(3000, 'x')).toBe('3');
  expect(plot._axisScaleExponent('y')).toBe(-6);
  expect(plot._formatScaledTick(0.000002, 'y')).toBe('2');
});
