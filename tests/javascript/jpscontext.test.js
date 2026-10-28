const fs = require('fs');
const path = require('path');
const vm = require('vm');

test('JPScript context retains derived plot functions for editor clones without persisting them', () => {
  let JpsContext;
  const filename = path.resolve(__dirname, '../../amd/src/jps/jpscontext.js');
  vm.runInNewContext(fs.readFileSync(filename, 'utf8'), {
    define: (dependencies, factory) => { JpsContext = factory(); },
    JSON,
    Object,
    Array
  }, {filename});

  const definitions = ['pulse(t) = t'];
  const perPlotDefinitions = {signal: definitions};
  const context = new JpsContext({available_plot_functions: definitions,
    plot_function_definitions: perPlotDefinitions});
  const clone = context.clone();

  expect(clone.available_plot_functions).toEqual(definitions);
  expect(clone.plot_function_definitions).toEqual(perPlotDefinitions);
  expect(clone.toObject()).not.toHaveProperty('available_plot_functions');
  expect(clone.toObject()).not.toHaveProperty('plot_function_definitions');
});

test('empty array plot maps retain plots added under string identifiers when cloned', () => {
  let JpsContext;
  const filename = path.resolve(__dirname, '../../amd/src/jps/jpscontext.js');
  vm.runInNewContext(fs.readFileSync(filename, 'utf8'), {
    define: (dependencies, factory) => { JpsContext = factory(); },
    JSON,
    Object,
    Array
  }, {filename});

  const context = new JpsContext({plots: []});
  context.plots['new-mathplot'] = {engine: 'mathplot', definition: {samples: []}};

  const saved = JSON.parse(context.clone().toJSON());
  expect(saved.plots).toEqual({
    'new-mathplot': {engine: 'mathplot', definition: {samples: []}}
  });
});
