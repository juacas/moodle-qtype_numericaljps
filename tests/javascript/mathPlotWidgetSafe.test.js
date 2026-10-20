const fs = require('fs');
const path = require('path');
const vm = require('vm');

test('MathPlot update keeps complete finite margins when the editor applies partial options', () => {
  function Widget() {
    this.opts = {width: 'auto', height: 'auto', margin: {top: 15, right: 20, bottom: 40, left: 40}};
    this.container = {node: () => ({getBoundingClientRect: () => ({width: 500, height: 300})})};
  }
  Widget.prototype._updateDimensions = function() {
    this.innerWidth = 500 - this.opts.margin.left - this.opts.margin.right;
    this.innerHeight = 300 - this.opts.margin.top - this.opts.margin.bottom;
  };
  Widget.prototype.update = function(options) {
    Object.assign(this.opts, options);
    this._updateDimensions();
  };
  const filename = path.resolve(__dirname, '../../amd/src/jps/mathPlotWidgetSafe.js');
  vm.runInNewContext(fs.readFileSync(filename, 'utf8'), {
    define: (deps, factory) => factory(Widget),
    Object,
    Number,
    Math
  }, {filename});

  const plot = new Widget();
  plot.update({margin: {}});
  expect(plot.opts.margin).toEqual({top: 15, right: 20, bottom: 40, left: 40});
  expect(plot.innerWidth).toBe(440);
  expect(plot.innerHeight).toBe(245);

  plot.update({margin: {left: 80}});
  expect(plot.opts.margin).toEqual({top: 15, right: 20, bottom: 40, left: 80});
  expect(plot.innerWidth).toBe(400);

  plot.update({margin: {top: 'invalid'}});
  expect(plot.opts.margin.top).toBe(20);
  expect(Number.isFinite(plot.innerHeight)).toBe(true);
});
