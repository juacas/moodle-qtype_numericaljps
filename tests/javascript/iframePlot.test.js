/** @jest-environment jsdom */
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const M = require('./ideStringsHelper');

function load(name, dependencies = {}, moodle = true) {
  if (name === 'iframePlotRenderer.js') {
    dependencies['qtype_numericaljps/jps/plotFullscreen'] = load('plotFullscreen.js', {}, moodle);
  }
  let api;
  const file = path.resolve(__dirname, '../../amd/src/jps/', name);
  const context = {
    define: (names, factory) => { api = factory(...names.map(dep => dependencies[dep])); },
    document, window, URL, console, Promise
  };
  if (moodle) {
    context.M = M;
  }
  vm.runInNewContext(fs.readFileSync(file, 'utf8'), context, {filename: file});
  return api;
}

test('external plot renders on a static website without Moodle globals', () => {
  const originalLanguage = document.documentElement.lang;
  document.documentElement.lang = 'es';
  try {
    const renderer = load('iframePlotRenderer.js', {}, false);
    const host = document.createElement('div');
    const handle = renderer.render(host, {url: 'https://example.org/view'});
    expect(host.querySelector('iframe').title).toBe('Plot externo');
    expect(host.querySelector('button').getAttribute('aria-label')).toBe('Pantalla completa');
    expect(() => renderer.urlFor({url: 'javascript:alert(1)'})).toThrow(/HTTP/);
    handle.destroy();
  } finally {
    document.documentElement.lang = originalLanguage;
  }
});

test('published website bundles render without Moodle globals', () => {
  const modules = {};
  const context = {
    define: (name, dependencies, factory) => {
      modules[name] = factory(...dependencies.map(dependency => modules[dependency]));
    },
    document, window, URL, Promise
  };
  ['plotFullscreen', 'iframePlotRenderer'].forEach(name => {
    const file = path.resolve(__dirname, '../../website/assets/amd/', name + '.min.js');
    vm.runInNewContext(fs.readFileSync(file, 'utf8'), context, {filename: file});
  });
  const host = document.createElement('div');
  const handle = modules['qtype_numericaljps/jps/iframePlotRenderer'].render(host, {
    url: 'https://example.org/view', title: 'External example'
  });
  expect(host.querySelector('iframe').src).toBe('https://example.org/view');
  expect(host.querySelector('button').getAttribute('aria-label')).toBe('Fullscreen');
  handle.destroy();
});

test('iframe URL uses the current output variables and encodes query parameters', () => {
  const renderer = load('iframePlotRenderer.js');
  const bindings = load('plotBindings.js');
  const stored = {
    type: 'iframe', url: {ref: 'page'},
    params: {x: {ref: 'value'}, points: {ref: 'series'}, fixed: 'a & b'}
  };
  const first = bindings.materialize(stored, {
    page: 'https://example.org/chart?old=1#view', value: 12, series: [1, 2]
  });
  const url = new URL(renderer.urlFor(first));
  expect(url.searchParams.get('old')).toBe('1');
  expect(url.searchParams.get('x')).toBe('12');
  expect(url.searchParams.get('points')).toBe('[1,2]');
  expect(url.searchParams.get('fixed')).toBe('a & b');
  expect(url.hash).toBe('#view');
  expect(stored.url).toEqual({ref: 'page'});
  expect(renderer.urlFor(bindings.materialize(stored, {
    page: 'https://example.org/updated', value: 25, series: [3]
  }))).toContain('x=25');
});

test('iframe renderer rejects script URLs and gives the embed a responsive viewport', () => {
  const renderer = load('iframePlotRenderer.js');
  expect(() => renderer.urlFor({url: 'javascript:alert(1)'})).toThrow(/HTTP/);
  expect(renderer.urlFor({url: 'https://example.org/view?mode=3d', params: []}))
    .toBe('https://example.org/view?mode=3d');
  expect(() => renderer.urlFor({url: 'https://example.org/view', params: ['invalid']}))
    .toThrow(/objeto/);
  const host = document.createElement('div');
  renderer.render(host, {url: 'https://example.org/view', height: 320, title: 'Vista'});
  const iframe = host.querySelector('iframe');
  expect(iframe.title).toBe('Vista');
  expect(iframe.style.width).toBe('100%');
  expect(host.style.height).toBe('auto');
  expect(host.querySelector('.jps-iframe-plot-wrapper').style.aspectRatio).toBe('16 / 9');
  expect(host.querySelector('button[aria-label="Pantalla completa"]')).not.toBeNull();
});

test('iframe fullscreen button expands and restores the rendered plot', async () => {
  const renderer = load('iframePlotRenderer.js');
  const host = document.createElement('div');
  document.body.appendChild(host);
  const handle = renderer.render(host, {url: 'https://example.org/view', 'aspect-ratio': '1:4'});
  const wrapper = host.querySelector('.jps-iframe-plot-wrapper');
  const button = host.querySelector('button');
  Object.defineProperty(document, 'fullscreenElement', {configurable: true, value: null});
  wrapper.requestFullscreen = jest.fn(() => {
    Object.defineProperty(document, 'fullscreenElement', {configurable: true, value: wrapper});
    document.dispatchEvent(new Event('fullscreenchange'));
    return Promise.resolve();
  });
  document.exitFullscreen = jest.fn(() => {
    Object.defineProperty(document, 'fullscreenElement', {configurable: true, value: null});
    document.dispatchEvent(new Event('fullscreenchange'));
    return Promise.resolve();
  });
  button.click();
  await Promise.resolve();
  expect(wrapper.requestFullscreen).toHaveBeenCalled();
  expect(button.getAttribute('aria-label')).toBe('Restaurar tamaño');
  expect(wrapper.style.height).toBe('100vh');
  const iframe = wrapper.querySelector('iframe');
  expect(iframe.style.width).toBe('100%');
  expect(iframe.style.height).toBe('100%');
  expect(iframe.style.left).toBe('0px');
  expect(iframe.style.top).toBe('0px');
  button.click();
  expect(document.exitFullscreen).toHaveBeenCalled();
  expect(button.getAttribute('aria-label')).toBe('Pantalla completa');
  expect(wrapper.style.height).toBe('auto');
  handle.destroy();
  expect(host.querySelector('iframe')).toBeNull();
  host.remove();
  delete document.exitFullscreen;
  delete document.fullscreenElement;
});

test('question plot dispatcher loads the dedicated iframe renderer', async () => {
  let dispatcher;
  const render = jest.fn(() => ({engine: 'iframe'}));
  const file = path.resolve(__dirname, '../../amd/src/jps/plotRenderer.js');
  vm.runInNewContext(fs.readFileSync(file, 'utf8'), {
    define: (deps, factory) => { dispatcher = factory(); },
    require: (names, resolve) => {
      expect(names).toEqual(['qtype_numericaljps/jps/iframePlotRenderer']);
      resolve({render});
    },
    Promise
  }, {filename: file});
  const container = document.createElement('div');
  const definition = {engine: 'iframe', url: 'https://example.org/view'};
  await dispatcher.render(container, definition);
  expect(render).toHaveBeenCalledWith(container, definition, {}, undefined);
});
