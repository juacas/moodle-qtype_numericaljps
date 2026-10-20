const fs = require('fs');
const path = require('path');
const vm = require('vm');

function loadRuntime(fakeRequire) {
  const filename = path.resolve(__dirname, '../../amd/src/jps/plotlyRuntime.js');
  const code = fs.readFileSync(filename, 'utf8');
  let api;
  const sandbox = {
    window: {
      M: {cfg: {wwwroot: '/moodle502'}},
      JPSPlotlyRuntime: null
    },
    M: {cfg: {wwwroot: '/moodle502'}},
    require: fakeRequire,
    define: (deps, factory) => { api = factory(); },
    Promise,
    Error,
    String
  };
  vm.runInNewContext(code, sandbox, {filename});
  return {api, sandbox};
}

function fakePlotly() {
  return {
    newPlot: jest.fn(),
    react: jest.fn(),
    purge: jest.fn()
  };
}

describe('plotlyRuntime', () => {
  test('loads the vendored runtime before the CDN', async () => {
    const Plotly = fakePlotly();
    const requested = [];
    const fakeRequire = (ids, success) => {
      requested.push(ids[0]);
      success(Plotly);
    };
    const {api, sandbox} = loadRuntime(fakeRequire);

    const result = await api.load();

    expect(result).toBe(Plotly);
    expect(requested).toEqual([
      '/moodle502/question/type/numericaljps/javascript/plotly-2.27.0.min.js'
    ]);
    expect(sandbox.window.JPSPlotlyRuntime).toBe(Plotly);
  });

  test('falls back to the pinned CDN if the local runtime is unavailable', async () => {
    const Plotly = fakePlotly();
    const requested = [];
    const fakeRequire = (ids, success, failure) => {
      const url = ids[0];
      requested.push(url);
      if (url.startsWith('/moodle502/')) {
        failure(new Error('404'));
      } else {
        success(Plotly);
      }
    };
    const {api} = loadRuntime(fakeRequire);

    const result = await api.load();

    expect(result).toBe(Plotly);
    expect(requested).toEqual([
      '/moodle502/question/type/numericaljps/javascript/plotly-2.27.0.min.js',
      'https://cdn.plot.ly/plotly-2.27.0.min.js'
    ]);
  });

  test('reuses an already loaded shared runtime without RequireJS', async () => {
    const Plotly = fakePlotly();
    const fakeRequire = jest.fn();
    const {api, sandbox} = loadRuntime(fakeRequire);
    sandbox.window.JPSPlotlyRuntime = Plotly;

    const result = await api.load();

    expect(result).toBe(Plotly);
    expect(fakeRequire).not.toHaveBeenCalled();
  });

  test('resets the cached promise after both local and CDN loading fail', async () => {
    let calls = 0;
    const fakeRequire = (ids, success, failure) => {
      calls++;
      failure(new Error('load failed'));
    };
    const {api} = loadRuntime(fakeRequire);

    await expect(api.load()).rejects.toThrow(/Unable to load Plotly/);
    await expect(api.load()).rejects.toThrow(/Unable to load Plotly/);

    expect(calls).toBe(4);
  });
});
