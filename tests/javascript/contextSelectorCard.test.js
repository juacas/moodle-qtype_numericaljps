/** @jest-environment jsdom */
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const {TextEncoder} = require('util');

test('card metadata uses the saved byte count and computes UTF-8 when it is absent', () => {
  const cardFile = path.resolve(__dirname, '../../amd/src/contextcard.js');
  let card;
  vm.runInNewContext(fs.readFileSync(cardFile, 'utf8'), {
    define: (deps, factory) => { card = factory(); }, document, M: {}, Blob: {}, TextEncoder
  }, {filename: cardFile});
  expect(card.mergeMetadata({}, {ctx_id: 1, script: 'á😀', scriptsize: 2754}).scriptsize).toBe(2754);
  expect(card.mergeMetadata({}, {ctx_id: 1, script: 'á😀', scriptsize: 0}).scriptsize).toBe(0);
  expect(card.mergeMetadata({}, {ctx_id: 1, script: 'á😀'}).scriptsize).toBe(6);
  expect(card.mergeMetadata({scriptsize: 9}, {ctx_id: 1}).scriptsize).toBe(9);
});

test('manager selection updates the hidden context ID and its visible card', () => {
  document.body.innerHTML = `
    <input id="id_jpscontextid" type="hidden" value="">
    <article id="jps-selected-context-card">Ningún contexto seleccionado</article>
    <button id="id_managejpscontexts" data-editor-url="https://example.test/jpseditor.php">Gestionar contextos</button>`;
  const file = path.resolve(__dirname, '../../amd/src/contextselector.js');
  let selector;
  let managerOptions;
  let detailOptions;
  let exportOptions;
  let importOptions;
  const ajax = {call: jest.fn(() => [Promise.resolve({vars: [], plotdefs: {}})])};
  const translations = {script: 'Script', outputvars: 'Output vars'};
  let contextCard;
  const cardFile = path.resolve(__dirname, '../../amd/src/contextcard.js');
  const M = {util: {get_string: key => translations[key.replace('contextui_', '')] || key}};
  vm.runInNewContext(fs.readFileSync(cardFile, 'utf8'), {
    define: (deps, factory) => { contextCard = factory(); }, document, M, Blob, TextEncoder
  }, {filename: cardFile});
  vm.runInNewContext(fs.readFileSync(file, 'utf8'), {
    define: (deps, factory) => { selector = factory(() => ({}), {alert: jest.fn()}, ajax, contextCard); },
    document, window, Event, URL,
    M,
    require: (names, callback) => callback({
      open: options => { managerOptions = options; },
      openDetail: options => { detailOptions = options; },
      exportContext: options => { exportOptions = options; },
      importContext: options => { importOptions = options; }
    })
  }, {filename: file});
  selector.init('id_jpscontextid', 'id_managejpscontexts', 3);
  document.getElementById('id_managejpscontexts').click();
  managerOptions.onSelect({ctx_id: 7, name: 'Contexto nuevo', uuid: 'uuid-7',
    context_version: 2, description: 'Ejemplo', usecount: 2, definitioncount: 2, activitycount: 1, scriptsize: 2048,
    outputvars: 3, outputplots: 1, timecreated: 100, timemodified: 200});
  expect(document.getElementById('id_jpscontextid').value).toBe('7');
  expect(document.getElementById('jps-selected-context-card').textContent)
    .toContain('Contexto nuevo');
  expect(document.getElementById('jps-selected-context-card').textContent).toContain('uuid-7 · v2');
  expect(document.getElementById('jps-selected-context-card').textContent).toContain('Script: 2.0 KB');
  expect(document.getElementById('jps-selected-context-card').textContent).toContain('Output vars: 3');
  expect(document.querySelector('#jps-selected-context-card [data-jps-detail="plots"]').textContent)
    .toContain('1');
  expect(document.querySelector('#jps-selected-context-card [data-jps-detail="variables"]').textContent)
    .toContain('3');
  expect(document.querySelectorAll('#jps-selected-context-card .jps-context-metric')).toHaveLength(4);
  expect(document.querySelector('#jps-selected-context-card [data-jps-action="edit"]')).not.toBeNull();
  document.querySelector('#jps-selected-context-card [data-jps-action="export"] .fa-download').click();
  expect(exportOptions).toEqual(expect.objectContaining({courseid: 3,
    context: expect.objectContaining({id: 7, uuid: 'uuid-7'})}));
  document.querySelector('#jps-selected-context-card [data-jps-detail="variables"]').click();
  expect(detailOptions.type).toBe('variables');
  document.querySelector('#jps-selected-context-card [data-jps-detail="definitions"]').click();
  expect(detailOptions).toEqual(expect.objectContaining({
    courseid: 3, type: 'definitions', context: {id: 7, name: 'Contexto nuevo'}
  }));
  document.querySelector('#jps-selected-context-card [data-jps-detail="activityuses"]').click();
  expect(detailOptions.type).toBe('activityuses');
  expect(document.querySelector('.jps-context-overlay')).toBeNull();
  const child = {};
  const open = jest.spyOn(window, 'open').mockReturnValue(child);
  document.querySelector('#jps-selected-context-card [data-jps-action="edit"]').click();
  expect(open.mock.calls[0][0]).toContain('jpscontextid=7');
  open.mockRestore();
  expect(ajax.call).toHaveBeenCalled();
  document.querySelector('#jps-selected-context-card [data-jps-action="import"] .fa-upload').click();
  expect(importOptions).toEqual(expect.objectContaining({courseid: 3,
    context: expect.objectContaining({id: 7, uuid: 'uuid-7'}), onSaved: expect.any(Function)}));
  importOptions.onSaved({ctx_id: 7, uuid: 'uuid-7', name: 'Actualizado desde JSON', context_version: 3});
  expect(document.getElementById('jps-selected-context-card').textContent).toContain('Actualizado desde JSON');
  expect(document.getElementById('id_jpscontextid').value).toBe('7');
});

test('an unselected context never requests variables for ID zero', () => {
  document.body.innerHTML = `
    <input id="id_jpscontextid" type="hidden" value="0">
    <div data-jpsvarinspector></div>
    <button id="id_managejpscontexts">Elegir script</button>`;
  const file = path.resolve(__dirname, '../../amd/src/contextselector.js');
  let selector;
  let managerOptions;
  const ajax = {call: jest.fn()};
  let contextCard;
  const cardFile = path.resolve(__dirname, '../../amd/src/contextcard.js');
  const M = {util: {get_string: key => key}};
  vm.runInNewContext(fs.readFileSync(cardFile, 'utf8'), {
    define: (deps, factory) => { contextCard = factory(); }, document, M, Blob, TextEncoder
  }, {filename: cardFile});
  vm.runInNewContext(fs.readFileSync(file, 'utf8'), {
    define: (deps, factory) => { selector = factory(() => ({}), {alert: jest.fn()}, ajax, contextCard); },
    document, window, Event, URL,
    M,
    require: (names, callback) => callback({open: options => { managerOptions = options; }})
  }, {filename: file});

  selector.init('id_jpscontextid', 'id_managejpscontexts', 3);
  expect(ajax.call).not.toHaveBeenCalled();
  document.getElementById('id_managejpscontexts').click();
  expect(managerOptions.selected).toBeNull();
});

test('returning from a saved IDE edit warns only for the original selected context', () => {
  document.body.innerHTML = '<input id="id_jpscontextid" value="7">'
    + '<article id="jps-selected-context-card" data-context-meta=\'{"id":7}\'></article>'
    + '<button id="manage" data-editor-url="https://example.test/jpseditor.php"></button>';
  const alert = jest.fn();
  const child = {};
  const open = jest.spyOn(window, 'open').mockReturnValue(child);
  let selector;
  let managerOptions;
  const card = {render: (node, ctx) => {
    node.innerHTML = ctx ? '<button data-jps-action="edit">Edit</button>' : '';
  }, mergeMetadata: (previous, current) => ({...previous, ...current})};
  const file = path.resolve(__dirname, '../../amd/src/contextselector.js');
  vm.runInNewContext(fs.readFileSync(file, 'utf8'), {
    define: (deps, factory) => { selector = factory(() => ({}), {alert},
      {call: jest.fn(() => [Promise.resolve({vars: [], plotdefs: []})])}, card); },
    document, window, Event, URL, M: {util: {get_string: key => key}},
    require: (names, callback) => callback({open: options => { managerOptions = options; }})
  }, {filename: file});
  selector.init('id_jpscontextid', 'manage', 3);
  document.querySelector('[data-jps-action="edit"]').click();
  window.dispatchEvent(new Event('focus'));
  expect(alert).not.toHaveBeenCalled();
  child.applyContextResult({ctx_id: 7, uuid: 'uuid-7'});
  expect(alert).not.toHaveBeenCalled();
  window.dispatchEvent(new Event('focus'));
  expect(alert).toHaveBeenCalledTimes(1);
  expect(alert).toHaveBeenCalledWith('contextui_idesavedtitle', 'contextui_idesavedmessage', 'contextui_close');
  window.dispatchEvent(new Event('focus'));
  expect(alert).toHaveBeenCalledTimes(1);
  document.getElementById('manage').click();
  managerOptions.onIDESave({ctx_id: 8});
  window.dispatchEvent(new Event('focus'));
  expect(alert).toHaveBeenCalledTimes(1);
  managerOptions.onIDESave({ctx_id: 7});
  window.dispatchEvent(new Event('focus'));
  expect(alert).toHaveBeenCalledTimes(2);
  open.mockRestore();
});

