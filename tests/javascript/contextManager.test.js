/** @jest-environment jsdom */
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const {TextEncoder} = require('util');
const loadAttachments = require('./attachmentCollectionHelper');
const flush = () => new Promise(resolve => setTimeout(resolve, 0));

function loadManager(responses, renderer, cardBlob = Blob) {
  const file = path.resolve(__dirname, '../../amd/src/contextmanager.js');
  delete window.monaco;
  window.monaco = {
    languages: {getLanguages: () => [], register: jest.fn(), setMonarchTokensProvider: jest.fn()},
    editor: {
      defineTheme: jest.fn(), setTheme: jest.fn(), setModelLanguage: jest.fn(),
      createModel: jest.fn((value, language) => ({value, language, setValue(next) { this.value = next; },
        dispose: jest.fn()})),
      createDiffEditor: jest.fn(() => ({setModel: jest.fn(), updateOptions: jest.fn(), layout: jest.fn(),
        dispose: jest.fn(), getLineChanges: () => [],
        getOriginalEditor: () => ({revealLineInCenter: jest.fn()}),
        getModifiedEditor: () => ({revealLineInCenter: jest.fn()})}))
    }
  };
  let manager;
  const actions = {
    get_jpscontext_collection: 'collection',
    get_jpscontext_usages: 'usages',
    get_jpscontext_definitions: 'definitions',
    get_jpscontext_plots: 'plots',
    get_output_varnames: 'variables',
    load_jpscontext: 'export',
    save_jpscontext: 'import',
    update_jpscontext_description: 'description',
    delete_jpscontext: 'delete'
  };
  const ajax = {call: jest.fn(([call]) => {
    const action = actions[call.methodname.replace('qtype_numericaljps_', '')];
    const value = typeof responses[action] === 'function' ? responses[action](call) : responses[action];
    const result = action === 'export' && value === undefined ? {script: 'old = 1;', files: {}, plots: {}} : value;
    return [result instanceof Error ? Promise.reject(result) :
      Promise.resolve(action === 'delete' || action === 'variables' ? result : JSON.stringify(result))];
  })};
  const Notification = {alert: jest.fn()};
  const requireModule = jest.fn((names, callback) => callback(renderer));
  window.requirejs = {config: jest.fn()};
  const translations = {
    selected: 'Seleccionado', script: 'Script', outputvars: 'Output vars', create: 'Crear nuevo',
    export: 'Descargar contexto JSON', import: 'Cargar contexto JSON', imported: 'Contexto {$a} importado.',
    importreplace: 'Actualizar {$a}?', invalidjson: 'JSON no válido', filereaderror: 'No se pudo leer el fichero',
    replace: 'Sustituir contexto', importtarget: 'Sustituir todo el contenido de {$a}, conservando su UUID?',
    importforeignuuid: 'El UUID pertenece a otro usuario. Importar con un UUID nuevo y propio?',
    importreviewtitle: 'Revisar importación de contexto', scriptdiff: 'Cambios en JPScript',
    inlineplot: 'Inline: {$a}',
    currentscript: 'Código actual', importedscript: 'Código del archivo', attachments: 'Adjuntos',
    nochanges: 'Sin cambios', added: 'Añadido', removed: 'Eliminado', changed: 'Modificado',
    cancel: 'Cancelar', confirmimport: 'Confirmar importación', diffunavailable: 'Sin comparador',
    nousages: 'Este contexto no está vinculado a preguntas.', editdetails: 'Editar descripción',
    delete: 'Borrar contexto', inuse_title: 'Contexto en uso',
    inuse_message: 'No se puede borrar: {$a->definitions} definiciones; {$a->activities} usos.',
    sharedwarning: 'Contexto compartido: {$a->definitions} preguntas; {$a->activities} usos. Los cambios afectarán a todas.',
    close: 'Cerrar', viewplots: 'Ver plots', viewvariables: 'Ver variables de salida',
    viewdefinitions: 'Ver definiciones', viewactivityuses: 'Ver usos en actividades',
    definitionsfor: 'Definiciones de {$a}', activityusagesfor: 'Usos de {$a}',
    nodefinitions: 'Sin definiciones', noactivityusages: 'Sin usos de actividad',
    variablesfor: 'Variables de salida de {$a}', usagesfor: 'Usos de {$a}'
  };
  const getString = jest.fn((key, component, value) => {
    let text = translations[key.replace('contextui_', '')] || key;
    if (value && typeof value === 'object') {
      Object.entries(value).forEach(([name, replacement]) => {
        text = text.replace('{$a->' + name + '}', replacement);
      });
      return text;
    }
    return text.replace('{$a}', value);
  });
  const M = {cfg: {wwwroot: 'https://example.test'}, util: {get_string: getString}};
  let contextCard;
  const cardFile = path.resolve(__dirname, '../../amd/src/contextcard.js');
  vm.runInNewContext(fs.readFileSync(cardFile, 'utf8'), {
    define: (deps, factory) => { contextCard = factory(); }, document, M, Blob: cardBlob, TextEncoder
  }, {filename: cardFile});
  let contextSelector;
  const selectorFile = path.resolve(__dirname, '../../amd/src/contextselector.js');
  vm.runInNewContext(fs.readFileSync(selectorFile, 'utf8'), {
    define: (deps, factory) => { contextSelector = factory(() => ({}), Notification, ajax, contextCard); },
    document, window, Event, M
  }, {filename: selectorFile});
  let contextDiff;
  const diffFile = path.resolve(__dirname, '../../amd/src/contextdiff.js');
  vm.runInNewContext(fs.readFileSync(diffFile, 'utf8'), {
    define: (deps, factory) => {
      contextDiff = factory(loadAttachments(), {load: () => Promise.resolve(window.monaco)});
    },
    document, window, M
  }, {filename: diffFile});
  vm.runInNewContext(fs.readFileSync(file, 'utf8'), {
    define: (deps, factory) => { manager = factory(ajax, Notification, contextSelector, contextCard, contextDiff); },
    document, window, URL, Blob, M,
    require: requireModule
  }, {filename: file});
  return {manager, ajax, Notification, requireModule, getString};
}

const contexts = [
  {id: 2, uuid: 'uuid-b', name: 'Beta', description: 'segundo', version: 3,
    timecreated: 200, timemodified: 300, usecount: 1, scriptsize: 2048, outputvars: 2, outputplots: 1},
  {id: 1, uuid: 'uuid-a', name: 'Alfa', description: 'primero', version: 1,
    timecreated: 100, timemodified: 150, usecount: 0, scriptsize: 100, outputvars: 1, outputplots: 0}
];

async function answerReview(accept) {
  let review;
  for (let i = 0; i < 10; i++) {
    review = document.querySelector('.jps-import-review-dialog');
    if (review) { break; }
    await flush();
  }
  expect(review).not.toBeNull();
  const action = review.querySelector(accept ? '.jps-import-review-controls .btn-primary' :
    '.jps-import-review-controls .btn-outline-secondary');
  if (accept) {
    for (let i = 0; i < 10 && action.disabled; i++) { await flush(); }
  }
  expect(action.disabled).toBe(false);
  action.click();
  await flush();
}

test('download exports the complete server context and is available in cards and rows', async () => {
  document.body.innerHTML = '';
  const full = {ctx_id: 2, uuid: 'uuid-b', name: 'Beta/contexto', context_version: 3,
    description: 'Descripción', script: 'x = 3;', output_vars: {x: 3}, input_vars: {seed: 1},
    files: {'data.csv': {format: 'csv', content: 'x,y\n1,2'}},
    plots: {chart: {engine: 'iframe', definition: {params: {x: {ref: 'x'}}}}},
    runtimeinfo: {steps: 3}, output_console: ['3']};
  let blob;
  window.URL.createObjectURL = jest.fn(value => { blob = value; return 'blob:context'; });
  window.URL.revokeObjectURL = jest.fn();
  let downloaded;
  const click = jest.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(function() {
    downloaded = {name: this.download, href: this.href};
  });
  const {manager, ajax, Notification} = loadManager({collection: contexts, export: full});
  manager.open({courseid: 3, selected: '', editorUrl: '/jpseditor.php'});
  await flush();
  const button = document.querySelector('.jps-context-export');
  expect(button.querySelector('.fa-download')).not.toBeNull();
  await button.onclick({currentTarget: button});
  const text = await new Promise(resolve => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.readAsText(blob);
  });
  expect(JSON.parse(text)).toEqual(full);
  expect(downloaded).toEqual({name: 'Beta_contexto.json', href: 'blob:context'});
  expect(button.disabled).toBe(false);
  expect(document.querySelector('a[download]')).toBeNull();
  expect(ajax.call).toHaveBeenCalledWith([{methodname: 'qtype_numericaljps_load_jpscontext',
    args: {courseid: 3, id: '1'}}]);
  expect(Notification.alert).not.toHaveBeenCalled();
  await flush();
  expect(window.URL.revokeObjectURL).toHaveBeenCalledWith('blob:context');
  document.querySelector('[data-view="table"]').click();
  expect(document.querySelectorAll('.jps-context-table .jps-context-export .fa-download')).toHaveLength(2);
  expect(document.querySelectorAll('.jps-context-table .jps-context-replace .fa-upload')).toHaveLength(2);
  click.mockRestore();
});

test('upload imports through the context API and updates the collection and callback', async () => {
  document.body.innerHTML = '';
  const raw = JSON.stringify({uuid: 'uuid-new', name: 'Importado', script: 'x=1;'});
  const saved = {ctx_id: 8, uuid: 'uuid-new', name: 'Importado', script: 'x=1;', context_version: 1,
    output_vars: {x: 1}, plots: {}, description: ''};
  const onSaved = jest.fn();
  const {manager, ajax, Notification} = loadManager({collection: contexts, import: saved});
  manager.open({courseid: 3, selected: '', onSaved});
  await flush();
  expect(document.querySelector('.jps-context-import .fa-upload')).not.toBeNull();
  const input = document.querySelector('input[type="file"]');
  Object.defineProperty(input, 'files', {value: [new File([raw], 'context.json')]});
  await input.onchange();
  expect(ajax.call).toHaveBeenCalledWith([{methodname: 'qtype_numericaljps_save_jpscontext',
    args: {courseid: 3, context: raw, import: true}}]);
  expect(document.querySelectorAll('.jps-context-card')).toHaveLength(3);
  expect(document.querySelector('.jps-context-recently-edited').textContent).toContain('Importado');
  expect(onSaved).toHaveBeenCalledWith(expect.objectContaining({ctx_id: 8, name: 'Importado'}));
  expect(document.querySelector('.jps-context-import-status').textContent).toContain('Contexto Importado importado.');
  expect(document.querySelector('.jps-context-import').disabled).toBe(false);
  expect(Notification.alert).not.toHaveBeenCalled();
});

test('upload asks before replacing an existing UUID and preserves a single card', async () => {
  document.body.innerHTML = '';
  const saved = {ctx_id: 1, uuid: 'uuid-a', name: 'Alfa nueva', context_version: 2, script: '', description: '',
    sharedwarning: 'Cambios compartidos'};
  const {manager, ajax} = loadManager({collection: contexts, import: saved});
  manager.open({courseid: 3, selected: '1'});
  await flush();
  const input = document.querySelector('input[type="file"]');
  Object.defineProperty(input, 'files', {value: [new File([
    JSON.stringify({uuid: 'UUID-A', name: 'Alfa nueva', script: ''})
  ], 'context.json')]});
  const confirm = jest.spyOn(window, 'confirm');
  const cancelled = input.onchange();
  await answerReview(false);
  await cancelled;
  expect(ajax.call.mock.calls.some(([calls]) => calls[0].methodname ===
    'qtype_numericaljps_load_jpscontext')).toBe(true);
  expect(document.querySelector('.jps-import-review-dialog')).toBeNull();
  expect(ajax.call.mock.calls.some(([calls]) => calls[0].methodname === 'qtype_numericaljps_save_jpscontext')).toBe(false);
  const accepted = input.onchange();
  await answerReview(true);
  await accepted;
  expect(confirm).not.toHaveBeenCalled();
  expect(document.querySelectorAll('.jps-context-card')).toHaveLength(2);
  expect(document.querySelector('.jps-context-current').textContent).toContain('Alfa nueva');
  expect(document.querySelector('.jps-context-import-status .alert-warning').textContent).toBe('Cambios compartidos');
  confirm.mockRestore();
});

test('review shows a Monaco script diff, usage warning and attachment and plot changes', async () => {
  document.body.innerHTML = '';
  const source = {script: 'old = 1;\nprint(old);', files: {
    'removed.csv': {format: 'csv', content: 'a\n1'},
    'modified.json': {format: 'json', content: '{"a":1}'},
    'same.json': {format: 'json', content: '{}'}
  }, output_vars: {plotdefs: [{name: 'legacy', engine: 'plotly', figure: {data: [1]}}]},
  plots: {old: {engine: 'plotly', definition: {data: []}},
    same: {engine: 'iframe', definition: {url: 'https://example.test', params: {a: 1, b: 2}}}}};
  const incoming = {uuid: 'uuid-a', name: 'Nuevo', script: 'old = 2;\nprint(old);', files: {
    'added.csv': {format: 'csv', content: 'a\n2'},
    'modified.json': {format: 'json', content: '{"a":2}'},
    'same.json': {format: 'json', content: '{}'}
  }, output_vars: {plotdefs: [{name: 'legacy', engine: 'plotly', figure: {data: [2]}}]},
  plots: {new: {engine: 'plotly', definition: {data: []}},
    same: {definition: {params: {b: 2, a: 1}, url: 'https://example.test'}, engine: 'iframe'}}};
  const ctx = Object.assign({}, contexts[1], {definitioncount: 2, activitycount: 2});
  const {manager, ajax} = loadManager({collection: [ctx], export: source});
  const models = [];
  const editor = {setModel: jest.fn(), dispose: jest.fn(), updateOptions: jest.fn(), layout: jest.fn(),
    getLineChanges: () => []};
  const register = jest.fn();
  const tokens = jest.fn();
  const createDiffEditor = jest.fn(() => editor);
  window.monaco = {languages: {getLanguages: () => [], register, setMonarchTokensProvider: tokens},
    editor: {defineTheme: jest.fn(), setTheme: jest.fn(), setModelLanguage: jest.fn(),
      createModel: jest.fn((value, language) => {
      const model = {value, language, dispose: jest.fn()};
      model.setValue = jest.fn(next => { model.value = next; });
      models.push(model);
      return model;
    }), createDiffEditor}};
  manager.open({courseid: 3, selected: '1'});
  await flush();
  const input = document.querySelector('input[type="file"]');
  Object.defineProperty(input, 'files', {value: [new File([JSON.stringify(incoming)], 'update.json')]});
  const importing = input.onchange();
  let review;
  for (let i = 0; i < 10; i++) {
    review = document.querySelector('.jps-import-review-dialog');
    if (review) { break; }
    await flush();
  }
  expect(review).not.toBeNull();
  expect(review.querySelector('.jps-import-review-operation').textContent).toContain('Actualizar Alfa');
  expect(review.querySelector('.alert-warning').textContent).toContain('2 preguntas');
  const sections = review.querySelectorAll('.jps-import-review-changes');
  expect(sections[0].textContent).toContain('Añadidoadded.csv');
  expect(sections[0].textContent).toContain('Eliminadoremoved.csv');
  expect(sections[0].textContent).toContain('Modificadomodified.json');
  expect(sections[0].textContent).not.toContain('same.json');
  expect(sections[1].textContent).toContain('Añadidonew');
  expect(sections[1].textContent).toContain('Eliminadoold');
  expect(sections[1].textContent).toContain('ModificadoInline: legacy');
  expect(sections[1].textContent).not.toContain('same');
  expect(models.map(model => [model.value, model.language])).toEqual([
    [source.script, 'jpscript'], [incoming.script, 'jpscript']
  ]);
  expect(register).toHaveBeenCalledWith({id: 'jpscript'});
  expect(tokens).toHaveBeenCalled();
  expect(createDiffEditor).toHaveBeenCalledWith(expect.anything(), expect.objectContaining({
    readOnly: true, renderSideBySide: true
  }));
  expect(editor.setModel).toHaveBeenCalledWith({original: models[0], modified: models[1]});
  expect(ajax.call.mock.calls.some(([calls]) => calls[0].methodname ===
    'qtype_numericaljps_save_jpscontext')).toBe(false);
  review.querySelector('.jps-import-review-controls .btn-outline-secondary').click();
  await importing;
  expect(editor.dispose).toHaveBeenCalled();
  expect(models.every(model => model.dispose.mock.calls.length === 1)).toBe(true);
  expect(ajax.call.mock.calls.some(([calls]) => calls[0].methodname ===
    'qtype_numericaljps_save_jpscontext')).toBe(false);
});

test('invalid JSON cannot save or change the collection', async () => {
  document.body.innerHTML = '';
  const {manager, ajax, Notification} = loadManager({collection: contexts});
  manager.open({courseid: 3, selected: ''});
  await flush();
  const input = document.querySelector('input[type="file"]');
  Object.defineProperty(input, 'files', {value: [new File(['{invalid'], 'context.json')]});
  await input.onchange();
  expect(Notification.alert).toHaveBeenCalledWith(expect.anything(), 'JSON no válido', expect.anything());
  expect(ajax.call.mock.calls.some(([calls]) => calls[0].methodname === 'qtype_numericaljps_save_jpscontext')).toBe(false);
  expect(document.querySelectorAll('.jps-context-card')).toHaveLength(2);
  expect(document.querySelector('.jps-context-import').disabled).toBe(false);
});

test('card upload targets that context even when the file belongs to a different UUID', async () => {
  document.body.innerHTML = '';
  const raw = JSON.stringify({uuid: 'foreign-uuid', name: 'Nueva versión de otra persona', script: 'x=9;'});
  const saved = {ctx_id: 1, uuid: 'uuid-a', name: 'Nueva versión de otra persona', script: 'x=9;',
    context_version: 2, description: '', output_vars: {x: 9}, plots: {}};
  const onSaved = jest.fn();
  const confirm = jest.spyOn(window, 'confirm');
  const {manager, ajax, Notification} = loadManager({collection: contexts, import: saved});
  manager.open({courseid: 3, selected: '1', onSaved});
  await flush();
  const upload = document.querySelector('.jps-context-current [data-jps-action="import"]');
  upload.querySelector('.fa-upload').click();
  const input = document.querySelector('input[type="file"]');
  Object.defineProperty(input, 'files', {value: [new File([raw], 'update.json')]});
  const importing = input.onchange();
  await answerReview(true);
  await importing;
  expect(confirm).not.toHaveBeenCalled();
  expect(ajax.call).toHaveBeenCalledWith([{methodname: 'qtype_numericaljps_save_jpscontext',
    args: {courseid: 3, context: raw, import: true, targetid: 1}}]);
  expect(document.querySelectorAll('.jps-context-card')).toHaveLength(2);
  expect(document.querySelector('.jps-context-current').textContent).toContain('uuid-a · v2');
  expect(onSaved).toHaveBeenCalledWith(expect.objectContaining({ctx_id: 1, uuid: 'uuid-a'}));
  expect(Notification.alert).not.toHaveBeenCalled();
  confirm.mockRestore();
});

test('cancelling replacement leaves the target intact and general upload does not retain its target', async () => {
  document.body.innerHTML = '';
  const confirm = jest.spyOn(window, 'confirm');
  const saved = {ctx_id: 8, uuid: 'new-uuid', name: 'Otro', context_version: 1};
  const {manager, ajax} = loadManager({collection: contexts, import: saved});
  manager.open({courseid: 3, selected: '1'});
  await flush();
  document.querySelector('.jps-context-current [data-jps-action="import"]').click();
  const input = document.querySelector('input[type="file"]');
  const raw = JSON.stringify({uuid: 'new-uuid', name: 'Otro', script: ''});
  Object.defineProperty(input, 'files', {value: [new File([raw], 'update.json')]});
  const importing = input.onchange();
  await answerReview(false);
  await importing;
  expect(document.querySelector('.jps-context-current').textContent).toContain('Alfa');
  expect(ajax.call.mock.calls.some(([calls]) => calls[0].methodname === 'qtype_numericaljps_save_jpscontext')).toBe(false);
  document.querySelector('.jps-context-import').click();
  await input.onchange();
  expect(ajax.call).toHaveBeenCalledWith([{methodname: 'qtype_numericaljps_save_jpscontext',
    args: {courseid: 3, context: raw, import: true}}]);
  expect(confirm).not.toHaveBeenCalled();
  confirm.mockRestore();
});

test.each([true, false])('foreign UUID offers a fresh UUID and honours the answer %s', async accept => {
  document.body.innerHTML = '';
  const conflict = Object.assign(new Error('UUID belongs to another user'), {errorcode: 'contextui_foreignuuid'});
  const saved = {ctx_id: 8, uuid: 'fresh-uuid', name: 'Copia', context_version: 1, description: ''};
  const save = jest.fn().mockReturnValueOnce(conflict).mockReturnValue(saved);
  const onSaved = jest.fn();
  const confirm = jest.spyOn(window, 'confirm').mockReturnValue(accept);
  const {manager, ajax, Notification} = loadManager({collection: contexts, import: save});
  manager.open({courseid: 3, selected: '', onSaved});
  await flush();
  const raw = JSON.stringify({uuid: 'foreign-uuid', name: 'Copia', script: ''});
  const input = document.querySelector('input[type="file"]');
  Object.defineProperty(input, 'files', {value: [new File([raw], 'shared.json')]});
  await input.onchange();
  expect(confirm).toHaveBeenCalledWith('El UUID pertenece a otro usuario. Importar con un UUID nuevo y propio?');
  expect(save).toHaveBeenCalledTimes(accept ? 2 : 1);
  if (accept) {
    expect(ajax.call).toHaveBeenLastCalledWith([{methodname: 'qtype_numericaljps_save_jpscontext',
      args: {courseid: 3, context: raw, import: true, newuuid: true}}]);
    expect(onSaved).toHaveBeenCalledWith(expect.objectContaining({ctx_id: 8, uuid: 'fresh-uuid'}));
    expect(document.querySelectorAll('.jps-context-card')).toHaveLength(3);
  } else {
    expect(onSaved).not.toHaveBeenCalled();
    expect(document.querySelectorAll('.jps-context-card')).toHaveLength(2);
  }
  expect(Notification.alert).not.toHaveBeenCalled();
  expect(document.querySelector('.jps-context-import').disabled).toBe(false);
  confirm.mockRestore();
});

test('standalone card upload updates its callback and removes the temporary file picker', async () => {
  document.body.innerHTML = '<button id="upload"></button>';
  const saved = {ctx_id: 1, uuid: 'uuid-a', name: 'Renovado', context_version: 2};
  const {manager, ajax} = loadManager({import: saved});
  const onSaved = jest.fn();
  const confirm = jest.spyOn(window, 'confirm');
  const opener = document.getElementById('upload');
  manager.importContext({courseid: 3, context: contexts[1], opener, onSaved});
  const input = document.querySelector('input[type="file"]');
  Object.defineProperty(input, 'files', {value: [new File(['{"name":"Renovado","script":""}'], 'update.json')]});
  const importing = input.onchange();
  await answerReview(true);
  await importing;
  expect(onSaved).toHaveBeenCalledWith(saved);
  expect(ajax.call).toHaveBeenCalledWith([{methodname: 'qtype_numericaljps_save_jpscontext',
    args: expect.objectContaining({targetid: 1, import: true})}]);
  expect(document.querySelector('input[type="file"]')).toBeNull();
  expect(opener.disabled).toBe(false);
  expect(document.querySelector('.jps-context-overlay')).toBeNull();
  expect(confirm).not.toHaveBeenCalled();
  confirm.mockRestore();
});

test('collection filters title, description and UUID, switches layout, and selects a context', async () => {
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
  document.querySelector('.jps-context-toolbar input').value = 'UUID-A';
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

test('IDE save callback updates the edited context in cards and list without another collection request', async () => {
  document.body.innerHTML = '<button id="opener">Abrir</button>';
  const child = {};
  const open = jest.spyOn(window, 'open').mockReturnValue(child);
  const onSaved = jest.fn();
  const onIDESave = jest.fn();
  const {manager, ajax} = loadManager({collection: contexts});
  manager.open({courseid: 3, selected: '1', editorUrl: 'https://example.test/jpseditor.php',
    onSelect: jest.fn(), onSaved, onIDESave, onDeleted: jest.fn()});
  await flush();

  const original = Array.from(document.querySelectorAll('.jps-context-card'))
    .find(card => card.textContent.includes('Alfa'));
  original.querySelector('.jps-context-actions').children[1].click();
  await child.applyContextResult({ctx_id: 1, uuid: 'uuid-a', name: 'Alfa IDE', description: 'Código nuevo',
    context_version: 2, script: 'x = 12;', output_vars: {x: 12, y: 4}, plots: {nuevo: {}}});
  expect(onIDESave).toHaveBeenCalledWith(expect.objectContaining({ctx_id: 1, context_version: 2}));

  const updated = Array.from(document.querySelectorAll('.jps-context-card'))
    .find(card => card.textContent.includes('Alfa IDE'));
  expect(updated).not.toBeUndefined();
  expect(updated.classList.contains('jps-context-current')).toBe(true);
  expect(updated.classList.contains('jps-context-recently-edited')).toBe(true);
  expect(document.querySelectorAll('.jps-context-card.jps-context-recently-edited')).toHaveLength(1);
  expect(updated.textContent).toContain('Código nuevo');
  expect(updated.textContent).toContain('v2');
  expect(updated.textContent).toContain('Script: 7 B');
  expect(updated.textContent).toContain('Output vars: 2');
  expect(onSaved).toHaveBeenCalledWith(expect.objectContaining({ctx_id: 1, name: 'Alfa IDE',
    context_version: 2, outputplots: 1}));
  expect(ajax.call.mock.calls.filter(([calls]) => calls[0].methodname ===
    'qtype_numericaljps_get_jpscontext_collection')).toHaveLength(1);

  document.querySelector('.jps-context-view-button[data-view="table"]').click();
  expect(document.querySelector('.jps-context-table .jps-context-current').textContent)
    .toContain('Alfa IDE');
  document.querySelector('.jps-context-view-button[data-view="cards"]').click();
  expect(document.querySelector('.jps-context-card.jps-context-recently-edited').textContent)
    .toContain('Alfa IDE');
  open.mockRestore();
});

test('IDE save refreshes the card using the server byte count when Blob is unavailable', async () => {
  document.body.innerHTML = '<button id="opener">Abrir</button>';
  const child = {};
  const open = jest.spyOn(window, 'open').mockReturnValue(child);
  const onSaved = jest.fn();
  const {manager} = loadManager({collection: contexts}, undefined, {});
  manager.open({courseid: 3, selected: '1', editorUrl: 'https://example.test/jpseditor.php',
    onSelect: jest.fn(), onSaved, onDeleted: jest.fn()});
  await flush();
  Array.from(document.querySelectorAll('.jps-context-card'))
    .find(card => card.textContent.includes('Alfa')).querySelector('[data-jps-action="edit"]').click();
  await child.applyContextResult({ctx_id: 1, name: 'Subnetting', context_version: 6,
    script: 'á', scriptsize: 2754, output_vars: {}, plots: []});
  expect(onSaved).toHaveBeenCalledWith(expect.objectContaining({ctx_id: 1, scriptsize: 2754}));
  expect(Array.from(document.querySelectorAll('.jps-context-card'))
    .find(card => card.textContent.includes('Subnetting')).textContent).toContain('Script: 2.7 KB');
  open.mockRestore();
});

test('IDE save counts inline plotdefs in the shared card', async () => {
  document.body.innerHTML = '<button id="opener">Abrir</button>';
  const child = {};
  const open = jest.spyOn(window, 'open').mockReturnValue(child);
  const {manager} = loadManager({collection: contexts});
  manager.open({courseid: 3, selected: '1', editorUrl: 'https://example.test/jpseditor.php',
    onSelect: jest.fn(), onSaved: jest.fn(), onDeleted: jest.fn()});
  await flush();
  const card = Array.from(document.querySelectorAll('.jps-context-card'))
    .find(item => item.textContent.includes('Alfa'));
  card.querySelector('[data-jps-action="edit"]').click();
  await child.applyContextResult({ctx_id: 1, name: 'Alfa', context_version: 2,
    output_vars: {answer: 42, plotdefs: [
      {name: 'one'}, {name: 'two'}, {name: 'three'}, {name: 'four'}, {name: 'five'}, {name: 'five'}
    ]}, plots: {}});
  const updated = Array.from(document.querySelectorAll('.jps-context-card'))
    .find(item => item.textContent.includes('Alfa'));
  expect(updated.querySelector('[data-jps-detail="variables"]').textContent).toContain('2');
  expect(updated.querySelector('[data-jps-detail="plots"]').textContent).toContain('5');
  open.mockRestore();
});

test('selected card detail opens the usages view from the manager', async () => {
  document.body.innerHTML = '<button id="opener">Abrir</button>';
  const {manager, ajax} = loadManager({collection: contexts, definitions: []});
  manager.open({courseid: 3, selected: '1', initialDetail: 'definitions',
    editorUrl: '/jpseditor.php', onSelect: jest.fn(), onSaved: jest.fn(), onDeleted: jest.fn()});
  await flush();
  expect(document.querySelectorAll('.jps-context-overlay')).toHaveLength(2);
  expect(document.body.lastElementChild.textContent).toContain('Sin definiciones');
  expect(ajax.call.mock.calls.some(([calls]) => calls[0].methodname ===
    'qtype_numericaljps_get_jpscontext_definitions')).toBe(true);
});

test('question card opens usages directly without loading the context collection', async () => {
  document.body.innerHTML = '<button id="opener">Usos</button>';
  const {manager, ajax} = loadManager({usages: []});
  const opener = document.getElementById('opener');
  await manager.openDetail({courseid: 3, type: 'usages', context: contexts[0], opener});

  expect(document.querySelectorAll('.jps-context-overlay')).toHaveLength(1);
  expect(document.querySelector('.jps-context-toolbar')).toBeNull();
  expect(document.querySelector('.jps-context-dialog h2').textContent).toContain('Beta');
  expect(document.querySelector('.jps-context-body').textContent).toContain('Sin usos de actividad');
  expect(ajax.call.mock.calls.map(([calls]) => calls[0].methodname))
    .toEqual(['qtype_numericaljps_get_jpscontext_usages']);
});

test('question definition count opens a question preview link directly', async () => {
  document.body.innerHTML = '<button id="opener">Definiciones</button>';
  const {manager, ajax} = loadManager({definitions: [
    {questionid: 14777, questionname: 'Prueba iframes'}
  ]});
  await manager.openDetail({courseid: 3, type: 'definitions', context: contexts[0],
    opener: document.getElementById('opener')});

  const link = document.querySelector('.jps-context-body a');
  expect(link.textContent).toBe('Prueba iframes (#14777)');
  expect(link.href).toContain('/question/bank/previewquestion/preview.php?id=14777');
  expect(document.querySelector('.jps-context-definitions-scroll > table.jps-context-definitions-table'))
    .not.toBeNull();
  expect(document.querySelectorAll('.jps-context-definitions-table thead th')).toHaveLength(4);
  expect(document.querySelectorAll('.jps-context-definitions-table tbody tr')).toHaveLength(1);
  expect(ajax.call.mock.calls.map(([calls]) => calls[0].methodname))
    .toEqual(['qtype_numericaljps_get_jpscontext_definitions']);
});

test('question card opens output variables directly without loading the context collection', async () => {
  document.body.innerHTML = '<button id="opener">Variables</button>';
  const {manager, ajax} = loadManager({variables: {
    vars: [{name: 'answer', type: 'real'}], plotdefs: ['curve']
  }});
  const opener = document.getElementById('opener');
  await manager.openDetail({courseid: 3, type: 'variables', context: contexts[0], opener});

  expect(document.querySelectorAll('.jps-context-overlay')).toHaveLength(1);
  expect(document.querySelector('.jps-context-toolbar')).toBeNull();
  expect(document.querySelector('.badgejpsvariable').textContent).toContain('answer');
  expect(document.querySelector('.badgejpsfunction').textContent).toContain('curve');
  expect(ajax.call.mock.calls.map(([calls]) => calls[0].methodname))
    .toEqual(['qtype_numericaljps_get_output_varnames']);
});

test('variable dialog shows a script runtime error instead of partial output', async () => {
  document.body.innerHTML = '<button id="opener">Variables</button>';
  const {manager} = loadManager({variables: new Error('El script necesita revisión: función no definida')});
  await manager.openDetail({courseid: 3, type: 'variables', context: contexts[0],
    opener: document.getElementById('opener')});

  expect(document.querySelector('.jps-context-body').textContent)
    .toContain('El script necesita revisión');
  expect(document.querySelector('.badgejpsvariable')).toBeNull();
});

test('question card opens plots directly without loading the context collection', async () => {
  document.body.innerHTML = '<button id="opener">Plots</button>';
  const renderer = {render: jest.fn().mockResolvedValue({}), destroy: jest.fn().mockResolvedValue()};
  const {manager, ajax} = loadManager({plots: {
    plots: {curve: {engine: 'mathplot', samples: [{x_data: [0, 1], y_data: [1, 2]}]}},
    functionvars: {curve: {}}
  }}, renderer);
  const opener = document.getElementById('opener');
  await manager.openDetail({courseid: 3, type: 'plots', context: contexts[0], opener});

  expect(document.querySelectorAll('.jps-context-overlay')).toHaveLength(1);
  expect(document.querySelector('.jps-context-toolbar')).toBeNull();
  expect(document.querySelector('.jps-context-plot h3').textContent).toBe('curve');
  expect(ajax.call.mock.calls.map(([calls]) => calls[0].methodname))
    .toEqual(['qtype_numericaljps_get_jpscontext_plots']);
  document.querySelector('.jps-context-header button').click();
  await flush();
  expect(renderer.destroy).toHaveBeenCalled();
});

test('details editor follows the name in cards and table and saves name and description', async () => {
  document.body.innerHTML = '<button id="opener">Abrir</button>';
  const onSaved = jest.fn();
  const responses = {
    collection: contexts,
    description: {ctx_id: 1, name: 'Alfa nuevo', description: 'cambiada'}
  };
  const {manager, ajax} = loadManager(responses);
  manager.open({courseid: 3, editorUrl: '/jpseditor.php', onSelect: jest.fn(),
    onSaved, onDeleted: jest.fn()});
  await flush();
  const row = Array.from(document.querySelectorAll('.jps-context-card'))
    .find(element => element.textContent.includes('Alfa'));
  expect(row.querySelector('.jps-context-identity-heading .jps-context-edit-details')).not.toBeNull();
  row.querySelector('.jps-context-edit-details').click();
  const dialog = document.body.lastElementChild;
  const name = dialog.querySelector('input');
  const input = dialog.querySelector('textarea');
  expect(name.value).toBe('Alfa');
  expect(input.value).toBe('primero');
  name.value = 'Alfa nuevo';
  input.value = 'cambiada';
  dialog.querySelector('.btn-primary').click();
  responses.collection = contexts.map(ctx => ctx.id === 1 ? {...ctx, name: 'Alfa nuevo', description: 'cambiada'} : ctx);
  await flush();
  expect(ajax.call.mock.calls.some(([calls]) => calls[0].methodname ===
    'qtype_numericaljps_update_jpscontext_description' && calls[0].args.id === 1 &&
    calls[0].args.courseid === 3 && calls[0].args.name === 'Alfa nuevo' &&
    calls[0].args.description === 'cambiada')).toBe(true);
  expect(onSaved).toHaveBeenCalledWith(expect.objectContaining({ctx_id: 1, name: 'Alfa nuevo',
    description: 'cambiada'}));
  document.querySelector('.jps-context-view-button[data-view="table"]').click();
  expect(document.querySelector('.jps-context-table td .jps-context-identity-heading .jps-context-edit-details'))
    .not.toBeNull();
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
    expect.stringContaining('1 definiciones; 0 usos'), 'Cerrar');
  expect(ajax.call.mock.calls.every(([calls]) =>
    calls[0].methodname !== 'qtype_numericaljps_delete_jpscontext')).toBe(true);
  expect(onDeleted).not.toHaveBeenCalled();
  expect(confirm).not.toHaveBeenCalled();
  confirm.mockRestore();
});

test('shared contexts allow editing details and show an advisory', async () => {
  document.body.innerHTML = '';
  const shared = {...contexts[0], definitioncount: 2, activitycount: 3};
  const {manager, ajax} = loadManager({collection: [shared], description: {ctx_id: shared.id}});
  manager.open({courseid: 3, editorUrl: '/jpseditor.php', onSelect: jest.fn(),
    onSaved: jest.fn(), onDeleted: jest.fn()});
  await flush();
  const edit = document.querySelector('.jps-context-edit-details');
  expect(edit.disabled).toBe(false);
  edit.click();
  const dialog = document.body.lastElementChild;
  expect(dialog.querySelector('.alert-warning').textContent).toContain('2 preguntas; 3 usos');
  dialog.querySelector('textarea').value = 'Nueva descripción compartida';
  dialog.querySelector('.btn-primary').click();
  await flush();
  expect(ajax.call.mock.calls.some(([calls]) => calls[0].methodname ===
    'qtype_numericaljps_update_jpscontext_description')).toBe(true);
});

test('plot count opens a modal and renders the resolved definitions', async () => {
  document.body.innerHTML = '<button id="opener">Abrir</button>';
  const renderer = {render: jest.fn().mockResolvedValue({}), destroy: jest.fn().mockResolvedValue()};
  const {manager} = loadManager({
    collection: contexts,
    plots: {
      plots: {curve: {engine: 'mathplot', samples: [{x_data: [0, 1], y_data: [1, 2]}]}},
      functionvars: {curve: {Ac: 5, fc: 10}}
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
  }), {Ac: 5, fc: 10}, []);
  document.body.lastElementChild.querySelector('.jps-context-header button').click();
  await flush();
  expect(renderer.destroy).toHaveBeenCalled();
});

test('output variable count opens the shared inspector without insertion buttons in both views', async () => {
  document.body.innerHTML = '<button id="opener">Abrir</button>';
  const {manager, ajax} = loadManager({
    collection: contexts,
    variables: {vars: [{name: 'answer', type: 'real'}, {name: 'data.x', type: 'array'}], plotdefs: ['curve']}
  });
  manager.open({courseid: 3, selected: '1', editorUrl: '/jpseditor.php', onSelect: jest.fn(),
    onSaved: jest.fn(), onDeleted: jest.fn()});
  await flush();

  const card = Array.from(document.querySelectorAll('.jps-context-card'))
    .find(item => item.textContent.includes('Alfa'));
  card.querySelector('[title="Ver variables de salida"]').click();
  await flush();
  const variableDialog = document.body.lastElementChild;
  expect(variableDialog.querySelector('h2').textContent).toBe('Variables de salida de Alfa');
  expect(variableDialog.querySelector('.badgejpsvariable').textContent).toContain('answer');
  expect(variableDialog.textContent).toContain('plot-curve');
  expect(variableDialog.querySelector('.badge-insert-btn')).toBeNull();
  expect(ajax.call).toHaveBeenCalledWith([expect.objectContaining({
    methodname: 'qtype_numericaljps_get_output_varnames', args: {context: '1', courseid: 3}
  })]);
  variableDialog.querySelector('.jps-context-header button').click();

  document.querySelector('.jps-context-view-button[data-view="table"]').click();
  document.querySelector('.jps-context-table .jps-context-current [title="Ver variables de salida"]').click();
  await flush();
  expect(document.body.lastElementChild.querySelector('.badgejpsvariable').textContent).toContain('answer');
  expect(ajax.call.mock.calls.filter(([calls]) => calls[0].methodname ===
    'qtype_numericaljps_get_output_varnames')).toHaveLength(1);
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
