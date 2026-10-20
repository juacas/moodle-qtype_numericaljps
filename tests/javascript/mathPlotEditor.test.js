/** @jest-environment jsdom */
const fs = require('fs');
const path = require('path');
const vm = require('vm');

function loadEditor(Widget) {
  const file = path.resolve(__dirname, '../../amd/src/jps/mathPlotEditor.js');
  let api;
  vm.runInNewContext(fs.readFileSync(file, 'utf8'), {
    define: (deps, factory) => { api = factory(Widget, {attach: jest.fn(), destroy: jest.fn()}); },
    document,
    window,
    JSON,
    Array,
    Object
  }, {filename: file});
  return api;
}

test('MathPlot editor previews changes and applies selected output series', () => {
  document.body.innerHTML = '';
  const update = jest.fn();
  const disconnect = jest.fn();
  const Widget = jest.fn().mockImplementation(() => ({update, _resizeObserver: {disconnect}}));
  const onApply = jest.fn();
  const editor = loadEditor(Widget);
  editor.open({name: 'math', samples: [{x_data: [0, 1], y_data: [1, 2]}]}, onApply,
    {outputVars: {xs: [0, 1], ys: [4, 5]}, bindings: [{x_data: 'xs'}]});

  expect(Widget.mock.calls[0][1].margin).toEqual({top: 20, right: 30, bottom: 40, left: 50});
  expect(Widget.mock.calls[0][1].width).toBe('auto');
  expect(Widget.mock.calls[0][1].height).toBe('auto');

  const selectors = document.querySelectorAll('.jps-math-vector select');
  expect(selectors).toHaveLength(2);
  expect(selectors[0].value).toBe('xs');
  selectors[1].value = 'ys';
  selectors[1].dispatchEvent(new Event('change'));
  expect(update).toHaveBeenCalled();

  Array.from(document.querySelectorAll('.jps-math-actions button'))
    .find(button => button.textContent === 'Aplicar').click();
  expect(onApply).toHaveBeenCalledTimes(1);
  expect(onApply.mock.calls[0][0].samples[0].y_data).toEqual([4, 5]);
  expect(onApply.mock.calls[0][0].margin).toBeUndefined();
  expect(onApply.mock.calls[0][0].axes).toBeUndefined();
  expect(onApply.mock.calls[0][1][0].y_data).toBe('ys');
  expect(document.querySelector('.jps-math-editor-overlay')).toBeNull();
  expect(disconnect).toHaveBeenCalled();
});

test('switching back to inline restores its previous array and keeps it editable', () => {
  document.body.innerHTML = '';
  const Widget = jest.fn().mockImplementation(() => ({update: jest.fn()}));
  const onApply = jest.fn();
  loadEditor(Widget).open({samples: [{x_data: [7, 8], y_data: [1, 2]}]}, onApply,
    {outputVars: {xs: [40, 50]}, bindings: [{}]});

  const select = document.querySelector('.jps-math-vector select');
  select.value = 'xs';
  select.dispatchEvent(new Event('change'));
  select.value = '';
  select.dispatchEvent(new Event('change'));
  const inline = document.querySelector('.jps-math-inline');
  expect(inline.value).toBe('[7,8]');
  inline.value = '[9,10]';
  inline.dispatchEvent(new Event('change'));

  document.querySelector('.jps-math-actions .btn-primary').click();
  expect(onApply.mock.calls[0][0].samples[0].x_data).toEqual([9, 10]);
  expect(onApply.mock.calls[0][1][0].x_data).toBeUndefined();
});

test('series colors have pickers and every visible field has a help button', () => {
  document.body.innerHTML = '';
  const Widget = jest.fn().mockImplementation(() => ({update: jest.fn()}));
  const onApply = jest.fn();
  loadEditor(Widget).open({samples: [{style: {color: 'steelblue', fill: 'rgba(0, 0, 255, .2)'}}]},
    onApply, {});

  const colorFields = document.querySelectorAll('.jps-math-color-field');
  expect(colorFields).toHaveLength(2);
  const picker = colorFields[0].querySelector('input[type="color"]');
  picker.value = '#ff0000';
  picker.dispatchEvent(new Event('input'));
  const rows = document.querySelectorAll('.jps-math-field');
  expect(document.querySelectorAll('.jps-math-field > .jps-math-help')).toHaveLength(rows.length);
  rows[0].querySelector('.jps-math-help').click();
  const tooltip = document.body.querySelector('.jps-math-help-popover');
  expect(tooltip).not.toBeNull();
  expect(tooltip.parentElement).toBe(document.body);
  expect(tooltip.style.left).toMatch(/px$/);
  expect(tooltip.style.top).toMatch(/px$/);
  document.querySelector('.jps-math-preview').click();
  expect(document.body.querySelector('.jps-math-help-popover')).toBeNull();

  rows[0].querySelector('.jps-math-help').click();
  expect(document.body.querySelector('.jps-math-help-popover')).not.toBeNull();

  document.querySelector('.jps-math-actions .btn-primary').click();
  expect(onApply.mock.calls[0][0].samples[0].style.color).toBe('#ff0000');
  expect(document.body.querySelector('.jps-math-help-popover')).toBeNull();
});

test('help closes when the form scrolls or the help button is pressed again', () => {
  document.body.innerHTML = '';
  const Widget = jest.fn().mockImplementation(() => ({update: jest.fn()}));
  loadEditor(Widget).open({samples: [{}]}, jest.fn(), {});
  const help = document.querySelector('.jps-math-field .jps-math-help');
  help.click();
  expect(document.querySelectorAll('.jps-math-help-popover')).toHaveLength(1);
  help.click();
  expect(document.querySelectorAll('.jps-math-help-popover')).toHaveLength(0);
  help.click();
  document.querySelector('.jps-math-controls').dispatchEvent(new Event('scroll'));
  expect(document.querySelectorAll('.jps-math-help-popover')).toHaveLength(0);
  document.querySelector('.jps-math-actions .btn-outline-secondary').click();
});

test('zoom switch updates the live MathPlot preview', () => {
  document.body.innerHTML = '';
  const update = jest.fn();
  const Widget = jest.fn().mockImplementation(() => ({update}));
  loadEditor(Widget).open({samples: []}, jest.fn(), {});
  Array.from(document.querySelectorAll('.jps-math-nav-button'))
    .find(button => button.textContent === 'Estilo y ejes').click();
  const zoom = document.querySelector('input[aria-label="Zoom y desplazamiento"]');
  zoom.checked = true;
  zoom.dispatchEvent(new Event('change'));
  expect(update.mock.calls[update.mock.calls.length - 1][0].enableZoomPan).toBe(true);
  document.querySelector('.jps-math-actions .btn-outline-secondary').click();
});

test('a new series can be edited as XY points with labels and JSON attributes', () => {
  document.body.innerHTML = '';
  const Widget = jest.fn().mockImplementation(() => ({update: jest.fn()}));
  const onApply = jest.fn();
  loadEditor(Widget).open({samples: []}, onApply, {});
  document.querySelector('.jps-math-add').click();
  const pointsTab = Array.from(document.querySelectorAll('.jps-math-series-tab'))
    .find(button => button.textContent === 'Puntos XY');
  pointsTab.click();
  expect(document.querySelector('.jps-math-series-tab.active').textContent).toBe('Puntos XY');
  expect(document.querySelectorAll('.jps-math-vector')).toHaveLength(0);
  expect(document.querySelectorAll('.jps-math-points tr')).toHaveLength(4);
  Array.from(document.querySelectorAll('.jps-math-card button'))
    .find(button => button.textContent === '+ Punto').click();
  expect(document.querySelectorAll('.jps-math-points tr')).toHaveLength(5);
  const firstRow = document.querySelectorAll('.jps-math-points tr')[1];
  const cells = firstRow.querySelectorAll('input');
  cells[2].value = 'A';
  cells[2].dispatchEvent(new Event('input'));
  cells[3].value = '{"category":"origin"}';
  cells[3].dispatchEvent(new Event('change'));
  document.querySelector('.jps-math-actions .btn-primary').click();
  const sample = onApply.mock.calls[0][0].samples[0];
  expect(sample.points[0]).toEqual({x: 0, y: 0, label: 'A', category: 'origin'});
  expect(sample.x_data).toBeUndefined();
  expect(sample.y_data).toBeUndefined();
});

test('switching data tabs restores each representation and preserves point attributes', () => {
  document.body.innerHTML = '';
  const Widget = jest.fn().mockImplementation(() => ({update: jest.fn()}));
  const onApply = jest.fn();
  loadEditor(Widget).open({samples: [{points: [{x: 2, y: 3, label: 'A', category: 'first'}]}]},
    onApply, {});
  expect(document.querySelector('.jps-math-series-tab.active').textContent).toBe('Puntos XY');
  Array.from(document.querySelectorAll('.jps-math-series-tab'))
    .find(button => button.textContent === 'Arrays X/Y').click();
  expect(document.querySelectorAll('.jps-math-vector')).toHaveLength(2);
  Array.from(document.querySelectorAll('.jps-math-series-tab'))
    .find(button => button.textContent === 'Puntos XY').click();
  document.querySelector('.jps-math-actions .btn-primary').click();
  expect(onApply.mock.calls[0][0].samples[0].points[0]).toEqual(
    {x: 2, y: 3, label: 'A', category: 'first'});
  expect(onApply.mock.calls[0][0].samples[0].x_data).toBeUndefined();
});

test('color and fill pickers expose alpha and apply it to the preview and definition', () => {
  document.body.innerHTML = '';
  const update = jest.fn();
  const Widget = jest.fn().mockImplementation(() => ({update}));
  const onApply = jest.fn();
  loadEditor(Widget).open({samples: [{style: {color: '#ff000080', fill: 'rgba(0, 0, 255, .2)'}}]},
    onApply, {});
  const color = document.querySelectorAll('.jps-math-color-field')[0];
  const fill = document.querySelectorAll('.jps-math-color-field')[1];
  expect(color.querySelector('input[type="range"]').value).toBe('50');
  expect(fill.querySelector('input[type="range"]').value).toBe('20');
  const colorPicker = color.querySelector('input[type="color"]');
  colorPicker.value = '#00ff00';
  colorPicker.dispatchEvent(new Event('input'));
  expect(color.querySelector('input[type="text"]').value).toBe('rgba(0, 255, 0, 0.5)');
  const fillAlpha = fill.querySelector('input[type="range"]');
  fillAlpha.value = '35';
  fillAlpha.dispatchEvent(new Event('input'));
  expect(fill.querySelector('output').textContent).toBe('35%');
  expect(update.mock.calls[update.mock.calls.length - 1][0].samples[0].style.fill)
    .toBe('rgba(0, 0, 255, 0.35)');
  document.querySelector('.jps-math-actions .btn-primary').click();
  expect(onApply.mock.calls[0][0].samples[0].style.color).toBe('rgba(0, 255, 0, 0.5)');
  expect(onApply.mock.calls[0][0].samples[0].style.fill).toBe('rgba(0, 0, 255, 0.35)');
});

test('function color picker exposes alpha and applies the color to preview and definition', () => {
  document.body.innerHTML = '';
  const update = jest.fn();
  const Widget = jest.fn().mockImplementation(() => ({update}));
  const onApply = jest.fn();
  loadEditor(Widget).open({piecewiseFunctions: [{expr: 'sin(x)', color: 'rgba(255, 0, 0, 0.4)'}]},
    onApply, {});
  Array.from(document.querySelectorAll('.jps-math-nav button'))
    .find(button => button.textContent === 'Funciones').click();
  const color = document.querySelector('.jps-math-color-field');
  expect(color).not.toBeNull();
  const picker = color.querySelector('input[type="color"]');
  const alpha = color.querySelector('input[type="range"]');
  expect(alpha.value).toBe('40');
  picker.value = '#00ff00';
  picker.dispatchEvent(new Event('input'));
  alpha.value = '25';
  alpha.dispatchEvent(new Event('input'));
  expect(update.mock.calls[update.mock.calls.length - 1][0].piecewiseFunctions[0].color)
    .toBe('rgba(0, 255, 0, 0.25)');
  document.querySelector('.jps-math-actions .btn-primary').click();
  expect(onApply.mock.calls[0][0].piecewiseFunctions[0].color)
    .toBe('rgba(0, 255, 0, 0.25)');
});

test('function line style changes the preview and is saved', () => {
  document.body.innerHTML = '';
  const update = jest.fn();
  const Widget = jest.fn().mockImplementation(() => ({update}));
  const onApply = jest.fn();
  loadEditor(Widget).open({piecewiseFunctions: [{expr: 'sin(x)', lineStyle: 'dotted'}]},
    onApply, {});
  Array.from(document.querySelectorAll('.jps-math-nav button'))
    .find(button => button.textContent === 'Funciones').click();
  const line = Array.from(document.querySelectorAll('.jps-math-field'))
    .find(row => row.querySelector('span').textContent === 'Línea').querySelector('select');
  expect(line.value).toBe('dotted');
  line.value = 'dashed';
  line.dispatchEvent(new Event('change'));
  expect(update.mock.calls[update.mock.calls.length - 1][0].piecewiseFunctions[0].lineStyle)
    .toBe('dashed');
  document.querySelector('.jps-math-actions .btn-primary').click();
  expect(onApply.mock.calls[0][0].piecewiseFunctions[0].lineStyle).toBe('dashed');
});

test('an imported plot without showGrid displays the renderer default and toggles the grid live', () => {
  document.body.innerHTML = '';
  const update = jest.fn();
  const Widget = jest.fn().mockImplementation(() => ({update}));
  const onApply = jest.fn();
  loadEditor(Widget).open({name: 'Imported'}, onApply, {});
  Array.from(document.querySelectorAll('.jps-math-nav button'))
    .find(button => button.textContent === 'Estilo y ejes').click();
  const grid = Array.from(document.querySelectorAll('.jps-math-field'))
    .find(row => row.querySelector('span').textContent === 'Cuadrícula').querySelector('input');
  expect(grid.checked).toBe(true);
  expect(Widget.mock.calls[0][1].showGrid).toBeUndefined();
  grid.checked = false;
  grid.dispatchEvent(new Event('change'));
  expect(update.mock.calls[update.mock.calls.length - 1][0].showGrid).toBe(false);
  document.querySelector('.jps-math-actions .btn-primary').click();
  expect(onApply.mock.calls[0][0].showGrid).toBe(false);
});

test('an existing mixed series keeps both representations until a format is chosen', () => {
  document.body.innerHTML = '';
  const Widget = jest.fn().mockImplementation(() => ({update: jest.fn()}));
  const onApply = jest.fn();
  loadEditor(Widget).open({samples: [{points: [{x: 1, y: 2}], x_data: [3], y_data: [4]}]},
    onApply, {});
  expect(document.querySelector('.jps-math-series-note')).not.toBeNull();
  expect(document.querySelectorAll('.jps-math-vector')).toHaveLength(2);
  expect(document.querySelectorAll('.jps-math-points tr')).toHaveLength(2);
  Array.from(document.querySelectorAll('.jps-math-series-tab'))
    .find(button => button.textContent === 'Arrays X/Y').click();
  document.querySelector('.jps-math-actions .btn-primary').click();
  const sample = onApply.mock.calls[0][0].samples[0];
  expect(sample.x_data).toEqual([3]);
  expect(sample.y_data).toEqual([4]);
  expect(sample.points).toBeUndefined();
});
