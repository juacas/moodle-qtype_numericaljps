/** @jest-environment jsdom */
const fs = require('fs');
const path = require('path');
const vm = require('vm');

test('saving a shared context succeeds and updates a single non-blocking warning', async () => {
  document.body.innerHTML = '<div id="app"></div><div id="contextSharedWarning" hidden></div>';
  document.getElementById('app').setAttribute('data-jpscontext', encodeURIComponent(JSON.stringify({ctx_id: 7})));
  let result = {ctx_id: 7, uuid: 'shared-uuid', context_version: 2, sharedwarning: 'Afecta a 2 preguntas.'};
  const ajax = {call: jest.fn(() => [Promise.resolve(JSON.stringify(result))])};
  const notification = {alert: jest.fn()};
  const ide = {init: jest.fn(), showToast: jest.fn()};
  let launcher;
  const filename = path.resolve(__dirname, '../../amd/src/jpseditor_launcher.js');
  vm.runInNewContext(fs.readFileSync(filename, 'utf8'), {
    define: (dependencies, factory) => { launcher = factory(ajax, notification, ide); },
    window, document, console
  }, {filename});
  window.applyContextResult = jest.fn();
  launcher.init('app', '/controller.php', 3);
  const callback = ide.init.mock.calls[0][2];
  const ctx = {toJSON: () => JSON.stringify({ctx_id: 7, uuid: 'shared-uuid', script: 'x=1;'})};
  await expect(callback(ctx, 'save')).resolves.toEqual(result);
  expect(window.applyContextResult).toHaveBeenCalledWith(result);
  const warning = document.getElementById('contextSharedWarning');
  expect(warning.hidden).toBe(false);
  expect(warning.textContent).toBe('Afecta a 2 preguntas.');
  await callback(ctx, 'save');
  expect(document.querySelectorAll('#contextSharedWarning')).toHaveLength(1);
  expect(notification.alert).not.toHaveBeenCalled();
  result = {...result, sharedwarning: ''};
  await callback(ctx, 'save');
  expect(warning.hidden).toBe(true);
  delete window.applyContextResult;
});
