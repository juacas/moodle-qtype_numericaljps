/** @jest-environment jsdom */
const fs = require('fs');
const path = require('path');
const vm = require('vm');

test('TinyMCE saves an inline plot as its marker and image properties only', () => {
  const file = path.resolve(__dirname, '../../amd/src/inlineplots.js');
  let module;
  vm.runInNewContext(fs.readFileSync(file, 'utf8'), {
    define: (dependencies, factory) => { module = factory({}, {}, {}); },
    document,
    window
  }, {filename: file});

  const event = {format: 'html', content: '<p><span class="jps-inline-plot" data-jps-plot="signal" '
    + 'data-jps-width="640" data-jps-height="360" data-jps-alt="Signal &amp; spectrum" '
    + 'data-jps-align="right">'
    + '<span class="jps-inline-plot-host"><svg><path d="M0 0"/></svg></span>'
    + '<img class="jps-inline-plot-control" src="data:image/gif;base64,R0lGODlhAQABAAD/ACwAAAAAAQABAAACADs=" '
    + 'alt="Signal &amp; spectrum"></span></p>'};
  module.serialize(event);

  expect(event.content).toContain('data-jps-plot="signal"');
  expect(event.content).toContain('data-jps-width="640"');
  expect(event.content).toContain('data-jps-height="360"');
  expect(event.content).toContain('data-jps-alt="Signal &amp; spectrum"');
  expect(event.content).toContain('data-jps-align="right"');
  expect(event.content).toContain('[plot-signal]');
  expect(event.content).not.toContain('<svg');
  expect(event.content).not.toContain('jps-inline-plot-control');
  expect(event.content).not.toContain('data:image/gif');
});

test('TinyMCE removes block-based previews before parsing inline plot content', () => {
  const file = path.resolve(__dirname, '../../amd/src/inlineplots.js');
  let module;
  vm.runInNewContext(fs.readFileSync(file, 'utf8'), {
    define: (dependencies, factory) => { module = factory({}, {}, {}); },
    document,
    window
  }, {filename: file});

  const node = document.createElement('div');
  node.innerHTML = '<p><span class="jps-inline-plot" data-jps-plot="signal" data-jps-width="640" '
    + 'data-jps-height="360"><span class="jps-inline-plot-host"></span></span></p>';
  const preview = document.createElement('div');
  preview.className = 'plotly';
  preview.innerHTML = '<svg></svg>';
  node.querySelector('.jps-inline-plot-host').appendChild(preview);
  module.beforeSerialize({node});

  expect(node.innerHTML).toContain('[plot-signal]');
  expect(node.innerHTML).not.toContain('plotly');
  expect(node.innerHTML).not.toContain('<svg');
});

test('TinyMCE adds one editable paragraph after a plot at the end of the document', () => {
  const file = path.resolve(__dirname, '../../amd/src/inlineplots.js');
  let module;
  vm.runInNewContext(fs.readFileSync(file, 'utf8'), {
    define: (dependencies, factory) => { module = factory({}, {}, {}); },
    document,
    window,
    Node
  }, {filename: file});

  const body = document.createElement('div');
  body.innerHTML = '<p>Question</p><p><span class="jps-inline-plot" data-jps-plot="signal"></span></p>';
  const editor = {getBody: () => body, getDoc: () => document};

  expect(module.ensureTrailingEditableBlock(editor)).not.toBeNull();
  expect(body.lastElementChild.outerHTML).toBe('<p><br data-mce-bogus="1"></p>');
  expect(module.ensureTrailingEditableBlock(editor)).toBeNull();
  expect(body.querySelectorAll(':scope > p')).toHaveLength(3);
});
