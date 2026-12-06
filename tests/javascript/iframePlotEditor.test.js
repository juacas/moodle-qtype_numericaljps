/** @jest-environment jsdom */
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const M = require('./ideStringsHelper');

function loadEditor(renderer, bindings) {
  const file = path.resolve(__dirname, '../../amd/src/jps/iframePlotEditor.js');
  let api;
  vm.runInNewContext(fs.readFileSync(file, 'utf8'), {
    define: (deps, factory) => { api = factory(renderer, bindings); },
    document, window, URLSearchParams, M
  }, {filename: file});
  return api;
}

test('URL editor restores its literal and saves URL and parameter references', () => {
  document.body.innerHTML = '';
  const renderer = {render: jest.fn(), destroy: jest.fn(), urlFor: jest.fn(() => 'https://example.org/chart')};
  const bindings = {materialize: (value, vars) => {
    if (value && typeof value === 'object' && !Array.isArray(value) && value.ref) return vars[value.ref];
    if (Array.isArray(value)) return value.map(item => bindings.materialize(item, vars));
    if (value && typeof value === 'object') {
      return Object.fromEntries(Object.entries(value).map(([key, item]) =>
        [key, bindings.materialize(item, vars)]));
    }
    return value;
  }};
  const onApply = jest.fn();
  loadEditor(renderer, bindings).open({url: 'https://example.org/original', params: {}},
    onApply, {outputVars: {page: 'https://example.org/chart', xs: [1, 2]}});
  expect(document.querySelector('[role="dialog"]').getAttribute('aria-label'))
    .toBe('Editor de URL externo');
  expect(document.querySelector('select[aria-label="Tipo de plot"]')).toBeNull();
  let urlSelect = document.querySelector('select[aria-label="URL"]');
  urlSelect.value = 'page';
  urlSelect.dispatchEvent(new Event('change'));
  urlSelect = document.querySelector('select[aria-label="URL"]');
  urlSelect.value = '';
  urlSelect.dispatchEvent(new Event('change'));
  expect(document.querySelector('input[aria-label="URL literal"]').value)
    .toBe('https://example.org/original');
  urlSelect = document.querySelector('select[aria-label="URL"]');
  urlSelect.value = 'page';
  urlSelect.dispatchEvent(new Event('change'));
  Array.from(document.querySelectorAll('.jps-math-button'))
    .find(button => button.textContent === '+ Parámetro').click();
  const name = document.querySelector('input[aria-label="Parámetro"]');
  name.value = 'points';
  name.dispatchEvent(new Event('input'));
  const valueSelect = document.querySelector('select[aria-label="Valor"]');
  valueSelect.value = 'xs';
  valueSelect.dispatchEvent(new Event('change'));
  document.querySelector('.jps-math-actions .btn-primary').click();
  expect(onApply.mock.calls[0][0].url).toEqual({ref: 'page'});
  expect(onApply.mock.calls[0][0].params.points).toEqual({ref: 'xs'});
  expect(onApply.mock.calls[0][0]['aspect-ratio']).toBe('16:9');
});

test('cancel closes the external URL dialog without applying changes', () => {
  document.body.innerHTML = '';
  const onApply = jest.fn();
  loadEditor({render: jest.fn(), destroy: jest.fn(), urlFor: jest.fn()}, {materialize: value => value})
    .open({url: '', params: {}}, onApply, {});
  document.querySelector('.jps-math-actions .btn-outline-secondary').click();
  expect(document.querySelector('[role="dialog"]')).toBeNull();
  expect(onApply).not.toHaveBeenCalled();
});

test('URL arguments become editable parameters while the fragment stays in the URL', () => {
  document.body.innerHTML = '';
  const onApply = jest.fn();
  const renderer = {render: jest.fn(), destroy: jest.fn(), urlFor: jest.fn(() => 'https://example.org/view')};
  loadEditor(renderer, {materialize: value => value}).open({
    url: 'https://example.org/view?mode=3d&pts=1%2C2#camera',
    params: {mode: '2d'}
  }, onApply, {});
  expect(document.querySelector('input[aria-label="URL literal"]').value)
    .toBe('https://example.org/view#camera');
  const names = [...document.querySelectorAll('input[aria-label="Parámetro"]')].map(input => input.value);
  const values = [...document.querySelectorAll('input[aria-label="Valor literal"]')].map(input => input.value);
  expect(names).toEqual(['mode', 'pts']);
  expect(values).toEqual(['2d', '1,2']);
  document.querySelector('.jps-math-actions .btn-primary').click();
  expect(onApply.mock.calls[0][0]).toMatchObject({
    url: 'https://example.org/view#camera', params: {mode: '2d', pts: '1,2'}
  });
});

test('pasted URL arguments update parameter rows', () => {
  document.body.innerHTML = '';
  const onApply = jest.fn();
  loadEditor({render: jest.fn(), destroy: jest.fn(), urlFor: jest.fn()}, {materialize: value => value})
    .open({url: 'https://example.org/view', params: {mode: '2d'}}, onApply, {});
  const input = document.querySelector('input[aria-label="URL literal"]');
  input.value = 'https://example.org/new?mode=3d&zoom=2';
  input.dispatchEvent(new Event('input'));
  input.dispatchEvent(new Event('change'));
  expect(document.querySelector('input[aria-label="URL literal"]').value)
    .toBe('https://example.org/new');
  expect([...document.querySelectorAll('input[aria-label="Valor literal"]')].map(node => node.value))
    .toEqual(['3d', '2']);
  document.querySelector('.jps-math-actions .btn-primary').click();
  expect(onApply.mock.calls[0][0].params).toEqual({mode: '3d', zoom: '2'});
});
