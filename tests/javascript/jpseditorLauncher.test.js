/** @jest-environment jsdom */
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const M = require('./ideStringsHelper');

test('saving a shared context succeeds and updates a single non-blocking warning', async () => {
  document.body.innerHTML = '<div id="app"></div><button id="contextSharedWarningIcon" hidden></button>';
  document.getElementById('app').setAttribute('data-jpscontext', encodeURIComponent(JSON.stringify({ctx_id: 7})));
  let result = {ctx_id: 7, uuid: 'shared-uuid', context_version: 2, sharedwarning: 'Afecta a 2 preguntas.'};
  const ajax = {call: jest.fn(() => [Promise.resolve(JSON.stringify(result))])};
  const notification = {alert: jest.fn()};
  const ide = {init: jest.fn(), showToast: jest.fn()};
  let launcher;
  const filename = path.resolve(__dirname, '../../amd/src/jpseditor_launcher.js');
  vm.runInNewContext(fs.readFileSync(filename, 'utf8'), {
    define: (dependencies, factory) => {
      launcher = factory(ajax, notification, ide, null, {load: () => Promise.resolve({})});
    },
    window, document, console, M
  }, {filename});
  window.applyContextResult = jest.fn();
  await launcher.init('app', '/controller.php', 3);
  const callback = ide.init.mock.calls[0][2];
  const ctx = {toJSON: () => JSON.stringify({ctx_id: 7, uuid: 'shared-uuid', script: 'x=1;'})};
  await expect(callback(ctx, 'save')).resolves.toEqual(result);
  expect(window.applyContextResult).toHaveBeenCalledWith(result);
  const warning = document.getElementById('contextSharedWarningIcon');
  expect(warning.hidden).toBe(false);
  expect(warning.title).toBe('Afecta a 2 preguntas.');
  await callback(ctx, 'save');
  expect(document.querySelectorAll('#contextSharedWarningIcon')).toHaveLength(1);
  expect(notification.alert).not.toHaveBeenCalled();
  result = {...result, sharedwarning: ''};
  await callback(ctx, 'save');
  expect(warning.hidden).toBe(true);
  delete window.applyContextResult;
});

test('a failed parent refresh is reported as a warning after a successful save', async () => {
  document.body.innerHTML = '<div id="app"></div>';
  document.getElementById('app').setAttribute('data-jpscontext', encodeURIComponent(JSON.stringify({ctx_id: 7})));
  const saved = {ctx_id: 7, context_version: 6, script: 'x=1;', scriptsize: 4};
  const ajax = {call: jest.fn(() => [Promise.resolve(JSON.stringify(saved))])};
  const notification = {alert: jest.fn()};
  const ide = {init: jest.fn(), showToast: jest.fn()};
  let launcher;
  const filename = path.resolve(__dirname, '../../amd/src/jpseditor_launcher.js');
  vm.runInNewContext(fs.readFileSync(filename, 'utf8'), {
    define: (dependencies, factory) => {
      launcher = factory(ajax, notification, ide, null, {load: () => Promise.resolve({})});
    },
    window, document, console, M
  }, {filename});
  window.applyContextResult = jest.fn().mockRejectedValue(new Error('Refresh failed'));
  const warn = jest.spyOn(window.console, 'warn').mockImplementation(() => {});
  await launcher.init('app', '/controller.php', 3);
  const callback = ide.init.mock.calls[0][2];
  await expect(callback({toJSON: () => JSON.stringify({ctx_id: 7})}, 'save')).resolves.toEqual(saved);
  expect(notification.alert).toHaveBeenCalledWith('Aviso', expect.stringContaining('guardó'), 'Cerrar');
  expect(ide.showToast).toHaveBeenCalledWith('JPScript guardado.', 'success', 1000);
  warn.mockRestore();
  delete window.applyContextResult;
});

test('a failed server save remains an error and does not update the parent', async () => {
  document.body.innerHTML = '<div id="app"></div>';
  document.getElementById('app').setAttribute('data-jpscontext', encodeURIComponent(JSON.stringify({ctx_id: 7})));
  const failure = new Error('Server error');
  const ajax = {call: jest.fn(() => [Promise.reject(failure)])};
  const notification = {alert: jest.fn()};
  const ide = {init: jest.fn(), showToast: jest.fn()};
  let launcher;
  const filename = path.resolve(__dirname, '../../amd/src/jpseditor_launcher.js');
  vm.runInNewContext(fs.readFileSync(filename, 'utf8'), {
    define: (dependencies, factory) => {
      launcher = factory(ajax, notification, ide, null, {load: () => Promise.resolve({})});
    },
    window, document, console, M
  }, {filename});
  window.applyContextResult = jest.fn();
  await launcher.init('app', '/controller.php', 3);
  const callback = ide.init.mock.calls[0][2];
  await expect(callback({toJSON: () => JSON.stringify({ctx_id: 7})}, 'save')).rejects.toThrow('Server error');
  expect(window.applyContextResult).not.toHaveBeenCalled();
  expect(notification.alert).toHaveBeenCalledWith('Error', expect.stringContaining('Server error'), 'Cerrar');
  delete window.applyContextResult;
});
