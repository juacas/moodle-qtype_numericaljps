/** @jest-environment jsdom */
const fs = require('fs');
const path = require('path');
const vm = require('vm');

function loadEditor(Widget) {
  const file = path.resolve(__dirname, '../../amd/src/jps/mathPlotEditor.js');
  let api;
  vm.runInNewContext(fs.readFileSync(file, 'utf8'), {
    define: (deps, factory) => { api = factory(Widget); },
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
