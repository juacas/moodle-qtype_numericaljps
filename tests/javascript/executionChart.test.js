/** @jest-environment jsdom */
const fs = require('fs');
const path = require('path');
const vm = require('vm');

function loadModule() {
  let module;
  const file = path.resolve(__dirname, '../../amd/src/executionchart.js');
  vm.runInNewContext(fs.readFileSync(file, 'utf8'), {
    define: (dependencies, factory) => { module = factory({}); },
    document,
    window
  }, {filename: file});
  return module;
}

test('builds a horizontal all-points box and one box for each visible context', () => {
  const module = loadModule();
  const traces = module.buildTraces({
    labels: {allpoints: 'All points'},
    all: [1, 2, 3],
    allcontextids: [4, 5, 4],
    allfailed: [false, true, false],
    contexts: [{id: 4, name: 'Signal domain', values: [1, 3], failed: [false, true]}]
  });

  expect(traces).toHaveLength(4);
  expect(traces[0]).toMatchObject({name: 'All points', orientation: 'h', boxpoints: false});
  expect(traces[1].customdata).toEqual([4, 5, 4]);
  expect(traces[1].marker.color).toEqual(['#6a737b', '#c62828', '#6a737b']);
  expect(traces[2]).toMatchObject({name: 'Signal domain', x: [1, 3], boxpoints: false});
  expect(traces[3]).toMatchObject({x: [1, 3], customdata: [4, 4]});
  expect(traces[3].marker.color[1]).toBe('#c62828');
});

test('clicking an observation reveals and highlights its table row', () => {
  jest.useFakeTimers();
  const module = loadModule();
  document.body.innerHTML = '<table><tbody><tr><td><button data-jps-context-id="7">Domain</button></td></tr></tbody></table>';
  const row = document.querySelector('tr');
  row.scrollIntoView = jest.fn();

  module.revealContext(7);

  expect(row.scrollIntoView).toHaveBeenCalledWith({behavior: 'smooth', block: 'center'});
  expect(row.classList.contains('table-primary')).toBe(true);
  jest.runAllTimers();
  expect(row.classList.contains('table-primary')).toBe(false);
  jest.useRealTimers();
});
