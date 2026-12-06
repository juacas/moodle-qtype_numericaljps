/** @jest-environment jsdom */
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const M = require('./ideStringsHelper');

function loadFullscreen() {
  const file = path.resolve(__dirname, '../../amd/src/jps/plotFullscreen.js');
  let api;
  vm.runInNewContext(fs.readFileSync(file, 'utf8'), {
    define: (deps, factory) => { api = factory(); }, document, window, Promise, M
  }, {filename: file});
  return api;
}

test('fullscreen controls remain anchored to each plot after restore', () => {
  const fullscreen = loadFullscreen();
  const canvas = document.createElement('div');
  canvas.style.height = '320px';
  const secondCanvas = document.createElement('div');
  secondCanvas.style.height = '280px';
  document.body.appendChild(canvas);
  document.body.appendChild(secondCanvas);
  const resize = jest.fn();
  fullscreen.attach(canvas, resize);
  fullscreen.attach(secondCanvas, resize);
  const button = canvas.querySelector('button[aria-label="Pantalla completa"]');
  const secondButton = secondCanvas.querySelector('button[aria-label="Pantalla completa"]');
  expect(button).not.toBeNull();
  expect(secondButton).not.toBeNull();
  button.click();
  expect(canvas.style.position).toBe('fixed');
  expect(canvas.style.height).toBe('100vh');
  expect(button.getAttribute('aria-label')).toBe('Restaurar tamaño');
  button.click();
  expect(canvas.style.height).toBe('320px');
  expect(canvas.style.position).toBe('relative');
  expect(button.getAttribute('aria-label')).toBe('Pantalla completa');
  expect(button.parentElement).toBe(canvas);
  expect(secondButton.parentElement).toBe(secondCanvas);
  expect(secondCanvas.style.position).toBe('relative');
  fullscreen.destroy(canvas);
  fullscreen.destroy(secondCanvas);
  expect(canvas.querySelector('button')).toBeNull();
  expect(secondCanvas.querySelector('button')).toBeNull();
  canvas.remove();
  secondCanvas.remove();
});
