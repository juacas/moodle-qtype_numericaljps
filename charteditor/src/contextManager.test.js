/** @jest-environment jsdom */
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const flush = () => new Promise(resolve => setTimeout(resolve, 0));

function loadManager(responses, renderer) {
  const file = path.resolve(__dirname, '../../amd/src/contextmanager.js');
  let manager;
  const actions = {
    get_jpscontext_collection: 'collection',
    get_jpscontext_usages: 'usages',
    get_jpscontext_plots: 'plots',
    update_jpscontext_description: 'description',
    delete_jpscontext: 'delete'
  };
  const ajax = {call: jest.fn(([call]) => {
    const action = actions[call.methodname.replace('qtype_numericaljps_', '')];
    const result = responses[action];
    return [result instanceof Error ? Promise.reject(result) :
      Promise.resolve(action === 'delete' ? result : JSON.stringify(result))];
  })};
  const Notification = {alert: jest.fn()};
  const requireModule = jest.fn((names, callback) => callback(renderer));
  window.requirejs = {config: jest.fn()};
  vm.runInNewContext(fs.readFileSync(file, 'utf8'), {
    define: (deps, factory) => { manager = factory(ajax, Notification); },
    document, window, URL, M: {cfg: {wwwroot: 'https://example.test'}},
    require: requireModule
  }, {filename: file});
  return {manager, ajax, Notification, requireModule};
}

const contexts = [
  {id: 2, uuid: 'uuid-b', name: 'Beta', description: 'segundo', version: 3,
    timecreated: 200, timemodified: 300, usecount: 1, scriptsize: 2048, outputvars: 2, outputplots: 1},
  {id: 1, uuid: 'uuid-a', name: 'Alfa', description: 'primero', version: 1,
    timecreated: 100, timemodified: 150, usecount: 0, scriptsize: 100, outputvars: 1, outputplots: 0}
];

test('collection filters title and description, switches layout, and selects a context', async () => {
  document.body.innerHTML = '<button id="opener">Abrir</button>';
  const onSelect = jest.fn();
  const {manager} = loadManager({collection: contexts});
  manager.open({courseid: 3, selected: '1', editorUrl: '/jpseditor.php', onSelect,
    onSaved: jest.fn(), onDeleted: jest.fn()});
  await flush();
  expect(document.querySelectorAll('.jps-context-card')).toHaveLength(2);
  expect(document.querySelector('.jps-context-view-button[data-view="cards"]')
    .getAttribute('aria-pressed')).toBe('true');
  expect(document.querySelector('.jps-context-view-button[data-view="cards"] .fa-th-large')).not.toBeNull();
  expect(document.querySelector('.jps-context-view-button[data-view="table"] .fa-list')).not.toBeNull();
  document.querySelector('.jps-context-view-button[data-view="table"]').click();
  expect(document.querySelectorAll('.jps-context-table tr')).toHaveLength(3);
  expect(document.querySelectorAll('.jps-context-table tr.jps-context-current')).toHaveLength(1);
  expect(document.querySelector('.jps-context-selected-badge').textContent).toBe('Seleccionado');
  document.querySelector('.jps-context-toolbar input').value = 'primero';
  document.querySelector('.jps-context-toolbar input').dispatchEvent(new Event('input'));
  expect(document.querySelectorAll('.jps-context-table tr')).toHaveLength(2);
  document.querySelector('.jps-context-view-button[data-view="cards"]').click();
  expect(document.querySelectorAll('.jps-context-card')).toHaveLength(1);
  expect(document.querySelector('.jps-context-card').classList.contains('jps-context-current')).toBe(true);
  expect(document.querySelector('.jps-context-card').textContent).toContain('Script: 100 B');
  document.querySelector('.jps-context-card .btn-primary').click();
  expect(onSelect).toHaveBeenCalledWith(expect.objectContaining({ctx_id: 1, name: 'Alfa', context_version: 1}));
  expect(document.querySelector('.jps-context-overlay')).toBeNull();
});

test('create new opens the editor from the dialog and selects the saved context', async () => {
  document.body.innerHTML = '<button id="opener">Abrir</button>';
  const child = {};
  const open = jest.spyOn(window, 'open').mockReturnValue(child);
  const onSelect = jest.fn();
  const {manager} = loadManager({collection: contexts});
  manager.open({courseid: 3, selected: '', editorUrl: 'https://example.test/jpseditor.php', onSelect,
    onSaved: jest.fn(), onDeleted: jest.fn()});
  await flush();
  Array.from(document.querySelectorAll('.jps-context-toolbar button'))
    .find(button => button.textContent === 'Crear nuevo').click();
  expect(open.mock.calls[0][0]).toContain('jpscontextid=new');
  child.applyContextResult({ctx_id: 7, name: 'Nuevo', context_version: 1});
  await flush();
  expect(onSelect).toHaveBeenCalledWith(expect.objectContaining({ctx_id: 7, name: 'Nuevo'}));
  expect(document.querySelector('.jps-context-overlay')).toBeNull();
  open.mockRestore();
});

test('selected card detail opens the usages view from the manager', async () => {
  document.body.innerHTML = '<button id="opener">Abrir</button>';
  const {manager, ajax} = loadManager({collection: contexts, usages: []});
  manager.open({courseid: 3, selected: '1', initialDetail: 'usages',
    editorUrl: '/jpseditor.php', onSelect: jest.fn(), onSaved: jest.fn(), onDeleted: jest.fn()});
  await flush();
  expect(document.querySelectorAll('.jps-context-overlay')).toHaveLength(2);
  expect(document.body.lastElementChild.textContent).toContain('Este contexto no está vinculado');
  expect(ajax.call.mock.calls.some(([calls]) => calls[0].methodname ===
    'qtype_numericaljps_get_jpscontext_usages')).toBe(true);
});

test('description editor saves through the service', async () => {
  document.body.innerHTML = '<button id="opener">Abrir</button>';
  const onSaved = jest.fn();
  const responses = {
    collection: contexts,
    description: {ctx_id: 1, description: 'cambiada'}
  };
  const {manager, ajax} = loadManager(responses);
  manager.open({courseid: 3, editorUrl: '/jpseditor.php', onSelect: jest.fn(),
    onSaved, onDeleted: jest.fn()});
  await flush();
  const row = Array.from(document.querySelectorAll('.jps-context-card'))
    .find(element => element.textContent.includes('Alfa'));
  Array.from(row.querySelectorAll('button')).find(button => button.title === 'Editar descripción').click();
  const dialog = document.body.lastElementChild;
  const input = dialog.querySelector('textarea');
  expect(input.value).toBe('primero');
  input.value = 'cambiada';
  dialog.querySelector('.btn-primary').click();
  responses.collection = contexts.map(ctx => ctx.id === 1 ? {...ctx, description: 'cambiada'} : ctx);
  await flush();
  expect(ajax.call.mock.calls.some(([calls]) => calls[0].methodname ===
    'qtype_numericaljps_update_jpscontext_description' && calls[0].args.id === 1 &&
    calls[0].args.courseid === 3 && calls[0].args.description === 'cambiada')).toBe(true);
  expect(onSaved).toHaveBeenCalledWith(expect.objectContaining({ctx_id: 1, description: 'cambiada'}));
});

test('deleting a referenced context warns and never calls the delete service', async () => {
  document.body.innerHTML = '<button id="opener">Abrir</button>';
  const onDeleted = jest.fn();
  const confirm = jest.spyOn(window, 'confirm');
  const {manager, ajax, Notification} = loadManager({collection: contexts});
  manager.open({courseid: 3, editorUrl: '/jpseditor.php', onSelect: jest.fn(),
    onSaved: jest.fn(), onDeleted});
  await flush();
  const row = Array.from(document.querySelectorAll('.jps-context-card'))
    .find(element => element.textContent.includes('Beta'));
  Array.from(row.querySelectorAll('button')).find(button => button.title === 'Borrar contexto').click();
  expect(Notification.alert).toHaveBeenCalledWith('Contexto en uso',
    expect.stringContaining('1 pregunta(s)'), 'Cerrar');
  expect(ajax.call.mock.calls.every(([calls]) =>
    calls[0].methodname !== 'qtype_numericaljps_delete_jpscontext')).toBe(true);
  expect(onDeleted).not.toHaveBeenCalled();
  expect(confirm).not.toHaveBeenCalled();
  confirm.mockRestore();
});

test('plot count opens a modal and renders the resolved definitions', async () => {
  document.body.innerHTML = '<button id="opener">Abrir</button>';
  const renderer = {render: jest.fn().mockResolvedValue({}), destroy: jest.fn().mockResolvedValue()};
  const {manager} = loadManager({
    collection: contexts,
    plots: {
      curve: {engine: 'mathplot', samples: [{x_data: [0, 1], y_data: [1, 2]}]}
    }
  }, renderer);
  manager.open({courseid: 3, editorUrl: '/jpseditor.php', onSelect: jest.fn(),
    onSaved: jest.fn(), onDeleted: jest.fn()});
  await flush();
  const row = Array.from(document.querySelectorAll('.jps-context-card'))
    .find(element => element.textContent.includes('Beta'));
  Array.from(row.querySelectorAll('button')).find(button => button.title === 'Ver plots').click();
  await flush();
  expect(document.querySelector('.jps-context-plot h3').textContent).toBe('curve');
  expect(renderer.render).toHaveBeenCalledWith(expect.any(HTMLElement), expect.objectContaining({
    engine: 'mathplot', width: 'auto', height: 300
  }));
  document.body.lastElementChild.querySelector('.jps-context-header button').click();
  await flush();
  expect(renderer.destroy).toHaveBeenCalled();
});

test('a collection error is displayed as readable text', async () => {
  document.body.innerHTML = '<button id="opener">Abrir</button>';
  const {manager} = loadManager({collection: new Error('No se pudo consultar la colección')});
  manager.open({courseid: 3, editorUrl: '/jpseditor.php', onSelect: jest.fn(),
    onSaved: jest.fn(), onDeleted: jest.fn()});
  await flush();
  expect(document.querySelector('.jps-context-list').textContent)
    .toBe('No se pudo consultar la colección');
});
