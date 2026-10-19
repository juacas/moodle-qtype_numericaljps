/** @jest-environment jsdom */
const fs = require('fs');
const path = require('path');
const vm = require('vm');

test('manager selection updates the hidden context ID and its visible card', () => {
  document.body.innerHTML = `
    <input id="id_jpscontextid" type="hidden" value="">
    <article id="jps-selected-context-card">Ningún contexto seleccionado</article>
    <button id="id_managejpscontexts" data-editor-url="https://example.test/jpseditor.php">Gestionar contextos</button>`;
  const file = path.resolve(__dirname, '../../amd/src/contextselector.js');
  let selector;
  let managerOptions;
  const ajax = {call: jest.fn(() => [Promise.resolve({vars: [], plotdefs: {}})])};
  vm.runInNewContext(fs.readFileSync(file, 'utf8'), {
    define: (deps, factory) => { selector = factory(() => ({}), {alert: jest.fn()}, ajax); },
    document, window, Event, URL,
    require: (names, callback) => callback({open: options => { managerOptions = options; }})
  }, {filename: file});
  selector.init('id_jpscontextid', 'id_managejpscontexts', 3);
  document.getElementById('id_managejpscontexts').click();
  managerOptions.onSelect({ctx_id: 7, name: 'Contexto nuevo', uuid: 'uuid-7',
    context_version: 2, description: 'Ejemplo', usecount: 2, scriptsize: 2048,
    outputvars: 3, outputplots: 1, timecreated: 100, timemodified: 200});
  expect(document.getElementById('id_jpscontextid').value).toBe('7');
  expect(document.getElementById('jps-selected-context-card').textContent)
    .toContain('Contexto nuevo');
  expect(document.getElementById('jps-selected-context-card').textContent).toContain('uuid-7 · v2');
  expect(document.getElementById('jps-selected-context-card').textContent).toContain('Script: 2.0 KB');
  expect(document.getElementById('jps-selected-context-card').textContent).toContain('Output vars: 3');
  expect(document.querySelector('#jps-selected-context-card [data-jps-detail="plots"]').textContent).toBe('1');
  expect(document.querySelector('#jps-selected-context-card [data-jps-action="edit"]')).not.toBeNull();
  document.querySelector('#jps-selected-context-card [data-jps-detail="usages"]').click();
  expect(managerOptions.initialDetail).toBe('usages');
  const child = {};
  const open = jest.spyOn(window, 'open').mockReturnValue(child);
  document.querySelector('#jps-selected-context-card [data-jps-action="edit"]').click();
  expect(open.mock.calls[0][0]).toContain('jpscontextid=7');
  open.mockRestore();
  expect(ajax.call).toHaveBeenCalled();
});

