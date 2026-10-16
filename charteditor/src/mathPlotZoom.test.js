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
