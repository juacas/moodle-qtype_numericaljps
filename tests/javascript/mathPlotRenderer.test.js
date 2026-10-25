/** @jest-environment jsdom */
const fs = require('fs');
const path = require('path');
const vm = require('vm');

test('MathPlot resizes to the fullscreen viewport and restores its configured size', () => {
  const file = path.resolve(__dirname, '../../amd/src/jps/mathPlotRenderer.js');
  let renderer;
  const fullscreen = {attach: jest.fn(), destroy: jest.fn()};
  const iframe = {destroy: jest.fn(), render: jest.fn()};
  const disconnect = jest.fn();
  const Widget = jest.fn().mockImplementation(() => ({
    opts: {width: 600, height: 300}, render: jest.fn(), _resizeObserver: {disconnect}
  }));
  vm.runInNewContext(fs.readFileSync(file, 'utf8'), {
    define: (deps, factory) => { renderer = factory(Widget, iframe, fullscreen); }, WeakMap
  }, {filename: file});
  const canvas = document.createElement('div');
  const widget = renderer.render(canvas, {});
  expect(fullscreen.attach).toHaveBeenCalledWith(canvas, expect.any(Function));
  const resize = fullscreen.attach.mock.calls[0][1];
  resize(true);
  expect(widget.opts).toMatchObject({width: 'auto', height: 'auto'});
  resize(false);
  expect(widget.opts).toMatchObject({width: 600, height: 300});
  expect(widget.render).toHaveBeenCalledTimes(2);
  renderer.destroy(canvas);
  expect(disconnect).toHaveBeenCalled();
  expect(fullscreen.destroy).toHaveBeenCalledWith(canvas);
});

test('MathPlot renderer retains function definitions embedded in a question plot', () => {
  const file = path.resolve(__dirname, '../../amd/src/jps/mathPlotRenderer.js');
  let renderer;
  const Widget = jest.fn().mockImplementation(() => ({opts: {}, render: jest.fn()}));
  vm.runInNewContext(fs.readFileSync(file, 'utf8'), {
    define: (deps, factory) => { renderer = factory(Widget, {destroy: jest.fn()}, {attach: jest.fn(), destroy: jest.fn()}); },
    WeakMap
  }, {filename: file});
  const functions = ['f1(t) = t', 's(t) = f1(t)'];
  renderer.render(document.createElement('div'), {jpsFunctionDefinitions: functions}, {}, []);
  expect(Widget.mock.calls[0][1].jpsFunctionDefinitions).toEqual(functions);
});
