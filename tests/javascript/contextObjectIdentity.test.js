const fs = require('fs');
const path = require('path');
const vm = require('vm');
let identity;
vm.runInNewContext(fs.readFileSync(path.resolve(__dirname, '../../amd/src/jps/contextObjectIdentity.js'), 'utf8'), {
  define: (deps, factory) => { identity = factory(); }
});

test('tracks renamed objects in any collection until the baseline is reset', () => {
  const tracker = identity.create();
  const plot = {engine: 'mathplot'};
  const file = {content: 'old'};
  const groups = {plots: {old: plot}, files: {old: file}, other: {old: {value: 1}}};
  tracker.reset(groups);
  const current = {plots: {new: plot}, files: {middle: file, old: {content: 'new'}}};
  file.content = 'changed';
  current.files.final = current.files.middle;
  delete current.files.middle;
  expect(tracker.getRenames('files', current.files)).toEqual([{previousName: 'old', name: 'final'}]);
  expect(tracker.getRenames('plots', current.plots)).toEqual([{previousName: 'old', name: 'new'}]);
  expect(tracker.getRenames('other', groups.other)).toEqual([]);
  delete current.files.final;
  expect(tracker.getRenames('files', current.files)).toEqual([]);
  tracker.reset(current);
  expect(tracker.getRenames('plots', current.plots)).toEqual([]);
});
