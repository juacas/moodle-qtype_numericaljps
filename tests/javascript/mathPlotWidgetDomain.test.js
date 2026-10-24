const fs = require('fs');
const path = require('path');
const vm = require('vm');

class ZoomTransform {
  constructor(k, x, y, xDomain, yDomain) {
    this.k = k;
    this.x = x;
    this.y = y;
    this.xDomain = xDomain;
    this.yDomain = yDomain;
  }
  rescaleX() { return {domain: () => this.xDomain.slice()}; }
  rescaleY() { return {domain: () => this.yDomain.slice()}; }
}

function loadWidget() {
  const d3 = {
    zoomIdentity: {
      translate(x, y) {
        return {
          scale(k) { return new ZoomTransform(k, x, y); }
        };
      }
    }
  };
  let Widget;
  const source = fs.readFileSync(path.resolve(__dirname, '../../amd/src/jps/mathPlotWidgetLegacy.js'), 'utf8');
  vm.runInNewContext(source, {
    define: (dependencies, factory) => { Widget = factory(d3, {}); },
    Number,
    Math,
    isFinite
  }, {filename: 'mathPlotWidgetLegacy.js'});
  return Widget;
}

function linearScale(domain, range) {
  const scale = value => range[0] + ((value - domain[0]) / (domain[1] - domain[0])) * (range[1] - range[0]);
  scale.domain = () => domain.slice();
  return scale;
}

test('interactive zoom and pan are constrained by X and Y domains', () => {
  const Widget = loadWidget();
  const plot = Object.create(Widget.prototype);
  plot.opts = {xDomain: [-5, 5], yDomain: [-5, 5]};
  plot.dateXAxis = false;
  plot.xScaleOriginal = linearScale([-5, 5], [0, 100]);
  plot.yScaleOriginal = linearScale([-5, 5], [100, 0]);
  plot.originalInnerHeight = 100;

  const zoomedOut = new ZoomTransform(0.5, 0, 0, [-10, 10], [-10, 10]);
  const clampedZoom = plot._constrainZoomTransform(zoomedOut);
  expect(clampedZoom.k).toBe(1);
  expect(clampedZoom.x).toBeCloseTo(0);
  expect(clampedZoom.y).toBeCloseTo(0);

  const panned = new ZoomTransform(2, 0, 0, [2, 7], [-5, 0]);
  const clampedPan = plot._constrainZoomTransform(panned);
  expect(clampedPan.k).toBe(2);
  expect(clampedPan.x).toBe(-100);
  expect(clampedPan.y).toBe(-100);
});

