# Plotly integration

This document describes the Plotly.js integration in `qtype_numericaljps`, including runtime rendering, coexistence with the legacy MathPlot implementation, the React Chart Editor prototype, JPScript source round-trip, IDE controls, build steps, tests, and known limitations.

The implementation lives on the `feature/plotly` branch.

## 1. Goals

The integration has four primary goals:

1. Preserve full backwards compatibility with existing MathPlot definitions.
2. Add Plotly.js as a second plotting engine inside the existing `plotdefs` mechanism.
3. Render Plotly definitions both in questions and inside the JPScript IDE.
4. Allow Plotly figures to be loaded from JPScript, edited visually with `react-chart-editor`, and written back to the JPScript source without unnecessarily destroying dynamic expressions.

The server-side JPScript interpreter remains authoritative. No `eval`, `new Function`, or client-side JPScript execution is introduced.

---

## 2. Plot definition format

Plot definitions continue to use the existing `plotdefs` output variable.

A definition without `engine` is treated as a legacy MathPlot definition:

```javascript
plotdefs = [
    {
        name: "legacy-plot",
        width: "auto",
        height: 300,
        samples: [
            {
                x_data: [0, 1, 2, 3],
                y_data: [0, 1, 4, 9],
                style: {
                    shape: "segment",
                    color: "blue"
                }
            }
        ]
    }
];
```

A Plotly definition is identified explicitly with:

```javascript
engine: "plotly"
```

and contains a `figure` object:

```javascript
{
    name: "plotly-example",
    engine: "plotly",
    figure: {
        data: [...],
        layout: {...},
        config: {...},
        frames: [...]
    }
}
```

`frames` is optional.

The default engine is therefore:

```text
engine missing -> mathplot
engine=mathplot -> MathPlot
engine=plotly -> Plotly.js
```

No separate `plotlydefs` variable is used.

---

## 3. Basic Plotly example

```javascript
plotdefs = [
    {
        name: "plotly-example",
        engine: "plotly",
        figure: {
            data: [
                {
                    type: "scatter",
                    mode: "lines+markers",
                    x: [1, 2, 3, 4, 5],
                    y: [2, 1, 4, 3, 5],
                    name: "Serie A"
                }
            ],
            layout: {
                title: {
                    text: "Ejemplo Plotly"
                },
                xaxis: {
                    title: {text: "x"}
                },
                yaxis: {
                    title: {text: "y"}
                }
            },
            config: {
                responsive: true,
                displaylogo: false
            }
        }
    }
];
```

The `figure` object maps directly to Plotly.js:

- `figure.data`: Plotly traces.
- `figure.layout`: Plotly layout.
- `figure.config`: renderer configuration.
- `figure.frames`: optional animation frames.

---

## 4. Plotly 3D scatter example

The following definition is suitable for `sample.jps` and exercises the `scatter3d` trace type:

```javascript
plotdefs = [
    {
        name: "scatter-3d",
        engine: "plotly",

        figure: {
            data: [
                {
                    type: "scatter3d",
                    mode: "markers+lines",
                    name: "Trayectoria 3D",

                    x: [0, 1, 2, 3, 4, 5, 6],
                    y: [0, 1, 4, 2, 5, 3, 6],
                    z: [0, 2, 1, 4, 3, 6, 5],

                    marker: {
                        size: 6,
                        opacity: 0.85
                    },

                    line: {
                        width: 4
                    }
                }
            ],

            layout: {
                title: {
                    text: "Scatter Plot 3D"
                },

                scene: {
                    xaxis: {
                        title: {text: "X"}
                    },
                    yaxis: {
                        title: {text: "Y"}
                    },
                    zaxis: {
                        title: {text: "Z"}
                    },
                    aspectmode: "cube"
                },

                margin: {
                    l: 0,
                    r: 0,
                    t: 50,
                    b: 0
                }
            },

            config: {
                responsive: true,
                displaylogo: false
            }
        }
    }
];
```

---

## 5. Mixing MathPlot and Plotly

Both engines can coexist in the same `plotdefs` array:

```javascript
plotdefs = [
    {
        name: "legacy-mathplot",
        width: "auto",
        height: 250,
        samples: [
            {
                x_data: [0, 1, 2, 3],
                y_data: [0, 1, 4, 9],
                style: {
                    shape: "segment",
                    color: "blue"
                }
            }
        ]
    },
    {
        name: "plotly-bars",
        engine: "plotly",
        figure: {
            data: [
                {
                    type: "bar",
                    x: ["A", "B", "C"],
                    y: [4, 7, 3]
                }
            ],
            layout: {
                title: {text: "Barras con Plotly"}
            },
            config: {
                responsive: true,
                displaylogo: false
            }
        }
    }
];
```

---

## 6. Runtime renderer architecture

### 6.1 Renderer dispatch

The central renderer dispatch is implemented in:

```text
amd/src/jps/plotRenderer.js
```

The engine is normalized to lower case. Missing `engine` resolves to `mathplot`.

Built-in renderer mapping:

```text
mathplot -> qtype_numericaljps/jps/mathPlotRenderer
plotly   -> qtype_numericaljps/jps/plotlyRenderer
```

### 6.2 Backwards-compatible MathPlot facade

The historical `mathPlotWidget.js` entry point is retained because the JPScript IDE already instantiated it directly.

The original implementation was moved to:

```text
amd/src/jps/mathPlotWidgetLegacy.js
```

The current facade is:

```text
amd/src/jps/mathPlotWidget.js
```

It delegates legacy definitions to MathPlot and Plotly definitions to `plotlyRenderer`.

This preserves existing IDE integration while allowing Plotly without requiring an invasive rewrite of the large original IDE module.

### 6.3 Safe MathPlot wrapper

Responsive MathPlot definitions using:

```javascript
width: "auto"
```

can temporarily observe a zero-width container during IDE relayout. The legacy code subtracts plot margins from that width and can produce a negative SVG `<rect width>`.

The wrapper:

```text
amd/src/jps/mathPlotWidgetSafe.js
```

protects the legacy widget from transient invalid dimensions. It uses a safe temporary width/height while preserving the original `auto` configuration so that the next resize event can recompute the real dimensions.

The legacy implementation itself is intentionally kept unchanged.

---

## 7. Plotly loading under Moodle RequireJS

### 7.1 Problem encountered

Using:

```javascript
require(["plotly"], ...)
```

inside Moodle caused the bare module id `plotly` to be routed through Moodle's RequireJS aggregation endpoint:

```text
/lib/requirejs.php/.../plotly.js
```

This returned Moodle's aggregated AMD payload instead of Plotly and produced:

```text
No define call for plotly
```

Loading Plotly with a manually inserted `<script>` also failed because Plotly 2.x is UMD. Since Moodle already provides `define.amd`, Plotly registered itself as an anonymous AMD module rather than assigning `window.Plotly`.

### 7.2 Current solution

`plotlyRenderer.js` loads Plotly through RequireJS using the absolute URL as the module id:

```javascript
require([
    "https://cdn.plot.ly/plotly-2.27.0.min.js"
], function(Plotly) {
    // Plotly API
});
```

This allows RequireJS to associate Plotly's anonymous AMD `define()` call with the requested absolute URL while avoiding Moodle's bare-module resolution.

The runtime is currently pinned to:

```text
Plotly.js 2.27.0
```

### 7.3 Production recommendation

The CDN dependency is acceptable for the prototype but should be replaced before production with a vendored file, for example:

```text
javascript/plotly-2.27.0.min.js
```

The loader should continue to use an explicit URL/module id rather than the bare AMD id `plotly`.

This removes:

- external network dependency,
- CSP issues,
- CDN availability dependency,
- version drift risk.

---

## 8. Rendering inside Moodle questions

Embedded question rendering remains based on the existing plot placeholders and `plotdefs` extraction.

Relevant components:

```text
classes/jpscontext.php
question.php
amd/src/init_mathplotwidgets.js
amd/src/init_mathplotwidgets_local.js
amd/src/jps/plotRenderer.js
```

`init_mathplotwidgets.js` accepts both the historical MathPlot marker and the generic JPS plot marker and delegates rendering according to the plot definition engine.

The PHP layer does not need to understand Plotly trace semantics. It preserves the Plotly definition and emits it as part of the existing plot JSON mechanism.

---

## 9. JPScript IDE controls

The JPScript editor header now contains three plot-specific controls:

```text
＋📊  addPlotBtn   Insert a new plot definition
↻📊  loadPlotBtn  Load a Plotly configuration from plotdefs
✎📊  editPlotBtn  Edit the loaded Plotly configuration in Chart Editor
```

The relevant template is:

```text
templates/jpseditor.mustache
```

The edit button starts disabled and is enabled only after a valid Plotly definition has been loaded.

### 9.1 Insert plot

`＋📊` asks for:

1. plot engine: `mathplot` or `plotly`,
2. unique plot name.

It inserts a canonical definition into `plotdefs`.

For Plotly, a simple scatter template is inserted and can then be opened in the visual editor.

### 9.2 Load Plotly configuration

`↻📊` performs the explicit source-to-runtime binding step.

The controller:

1. parses `plotdefs` in the Monaco source,
2. finds named Plotly definitions,
3. selects one definition,
4. matches it with the resolved Plotly definition registered during the last JPScript execution,
5. stores it as the currently loaded visual-edit target,
6. enables `✎📊`.

If the source has changed after the last JPScript execution, the resolved definition may be stale. The controller rejects the edit and requires another Run rather than editing mismatched state.

### 9.3 Edit in Chart Editor

`✎📊` opens the selected figure in `react-chart-editor`.

On Apply:

1. the edited `figure` is received from React Chart Editor,
2. only the `figure` property of the selected JPScript plot definition is rewritten,
3. unchanged source expressions are preserved where possible,
4. the Monaco model is updated,
5. the live Plotly preview is refreshed with `Plotly.react()`.

The renderer no longer owns an `Edit Plotly` button. UI ownership belongs to the IDE/controller; the renderer is responsible only for rendering and registering the resolved figure/preview callback.

---

## 10. Visual editor architecture

The React editor source is isolated under:

```text
charteditor/
```

Important files:

```text
charteditor/package.json
charteditor/webpack.config.js
charteditor/babel.config.js
charteditor/jest.config.js
charteditor/src/index.jsx
charteditor/src/figure.js
charteditor/src/figure.test.js
```

Pinned prototype versions:

```text
react               16.14.0
react-dom           16.14.0
plotly.js            2.27.0
react-chart-editor   0.46.1
```

`react-chart-editor 0.46.1` expects Plotly.js below 3.0.0, which is the reason for keeping the runtime/editor on Plotly 2.27.0 during this phase.

`charteditor/src/index.jsx` exposes a small global adapter API:

```javascript
window.JPSPlotlyChartEditor = {
    mount,
    Plotly
};
```

The Moodle AMD adapter is:

```text
amd/src/jps/plotlyChartEditorAdapter.js
```

It lazy-loads:

```text
javascript/plotly-chart-editor.bundle.js
```

only when visual editing is requested.

This keeps React and the heavy editor bundle out of the normal question rendering path.

The editor is instantiated with explicit empty data source collections:

```jsx
dataSources={{}}
dataSourceOptions={[]}
```

because `react-chart-editor` forwards these values into `EditorControls`.

---

## 11. Source round-trip

The main source manipulation modules are:

```text
amd/src/jps/plotSourceEditor.js
amd/src/jps/plotCodeController.js
```

### 11.1 Why resolved output is required

JPScript may contain expressions rather than literal Plotly arrays:

```javascript
xvalues = [0, 1, 2, 3, 4, 5];
yvalues = [0, 1, 4, 9, 16, 25];

plotdefs = [
    {
        name: "dynamic-plot",
        engine: "plotly",
        figure: {
            data: [
                {
                    type: "scatter",
                    mode: "lines+markers",
                    x: xvalues,
                    y: yvalues
                }
            ],
            layout: {
                title: {text: "Dynamic values"}
            },
            config: {
                responsive: true
            }
        }
    }
];
```

The visual editor cannot edit the symbolic expression `xvalues`; it needs the resolved arrays produced by the server-side JPScript execution.

Therefore the flow is:

```text
JPScript source
    -> server execution
    -> output_vars.plotdefs
    -> Plotly renderer
    -> register resolved definition
    -> Load Plot
    -> Chart Editor
```

### 11.2 Expression preservation

The source editor parses the object literal and compares:

- the source AST/value representation,
- the original resolved figure,
- the edited figure.

If a value has not changed, the original expression is preserved.

For example, changing only the chart title preserves:

```javascript
x: xvalues,
y: yvalues
```

instead of replacing those expressions with literal arrays.

If an expression-backed value is actually changed in Chart Editor, the edited concrete Plotly value is intentionally materialized into the JPScript source.

### 11.3 Current parser constraints

For reliable source matching:

- editable plots should have a unique `name`,
- `plotdefs` should use the canonical assignment form:

```javascript
plotdefs = [ ... ];
```

- the editable plot definition should be an object literal,
- Plotly definitions must contain a `figure` property.

The current parser is deliberately narrow. It is not a general JavaScript/JPScript parser.

---

## 12. Main files

### Runtime and dispatch

```text
amd/src/jps/plotRenderer.js
amd/src/jps/plotlyRenderer.js
amd/src/jps/mathPlotRenderer.js
amd/src/jps/mathPlotWidget.js
amd/src/jps/mathPlotWidgetSafe.js
amd/src/jps/mathPlotWidgetLegacy.js
```

### IDE/source editing

```text
amd/src/jps/plotCodeController.js
amd/src/jps/plotSourceEditor.js
templates/jpseditor.mustache
amd/src/jps/jpscriptIDE.js
```

### React Chart Editor

```text
charteditor/
amd/src/jps/plotlyChartEditorAdapter.js
javascript/plotly-chart-editor.bundle.js   # generated by webpack
```

### Embedded Moodle rendering

```text
amd/src/init_mathplotwidgets.js
amd/src/init_mathplotwidgets_local.js
classes/jpscontext.php
question.php
```

### Built AMD modules

Moodle normally executes the files under:

```text
amd/build/
```

Changes to `amd/src` must therefore be reflected in the corresponding `amd/build/*.min.js` files before testing in Moodle.

---

## 13. React editor build

From the plugin root:

```bash
cd charteditor
npm install
npm test
npm run build
```

Webpack writes:

```text
javascript/plotly-chart-editor.bundle.js
```

The bundle is intentionally loaded only when the visual editor is opened.

`node_modules/`, coverage, caches and temporary build files are excluded through `.gitignore`.

`package-lock.json` should remain version controlled for reproducible builds.

---

## 14. Moodle cache during development

After changing AMD build files, purge Moodle caches:

```bash
php admin/cli/purge_caches.php
```

Then perform a hard browser reload.

Typical browser shortcut:

```text
Ctrl + Shift + R
```

Otherwise the browser may continue executing an older aggregated `first.js`.

---

## 15. Tests

### 15.1 React/editor tests

The `charteditor` package contains Jest tests for figure normalization:

```text
charteditor/src/figure.test.js
```

Jest 26 requires Babel transformation for the ES module syntax used by the source/tests. The repository therefore contains Babel/Jest configuration and `babel-jest` in development dependencies.

Run:

```bash
cd charteditor
npm test
```

### 15.2 PHP compatibility tests

A PHPUnit-oriented test file was added for preserving legacy and Plotly definitions:

```text
tests/plotdefs_test.php
```

These tests require a configured Moodle PHPUnit environment. They are not substitutes for browser-level IDE testing.

### 15.3 Manual IDE acceptance test

Use the `scatter-3d` example above.

Expected flow:

1. Run the JPScript with `▶`.
2. Confirm the Plotly 3D plot is rendered.
3. Press `↻📊`.
4. Confirm `scatter-3d` is selected/loaded.
5. Confirm `✎📊` becomes enabled.
6. Open the Chart Editor.
7. Change a layout property, marker size, axis title, or chart title.
8. Press Apply.
9. Confirm the Plotly preview updates.
10. Confirm only the relevant `figure` source changes in Monaco.
11. Run the script again and confirm the edited figure survives execution.

For a dynamic test, replace literal `x`, `y`, or `z` arrays with JPScript variables and verify that unchanged expressions remain symbolic after editing an unrelated property.

---

## 16. Known limitations and remaining production work

1. **Plotly runtime is still loaded from the CDN.** Vendor Plotly locally before production.
2. **React Chart Editor is old.** Version `0.46.1` constrains Plotly to the 2.x line. A future upgrade may require a maintained fork or replacement editor.
3. **Source parser is intentionally constrained.** It targets canonical `plotdefs = [...]` object literals rather than arbitrary JPScript constructions.
4. **The visual editor works on resolved values.** A JPScript Run is required before loading an existing dynamic Plotly definition.
5. **AMD build files must stay synchronized with source.** Moodle executes `amd/build` in normal operation.
6. **Generated React bundle must exist.** `javascript/plotly-chart-editor.bundle.js` is required for the Edit operation.
7. **Browser-level regression testing is still required** for Moodle versions/themes/layouts used in production.

---

## 17. Design decisions to preserve

When extending this implementation, keep the following invariants unless there is a deliberate migration plan:

- Keep `plotdefs` as the single plot output collection.
- Treat missing `engine` as `mathplot`.
- Do not move JPScript execution into the browser.
- Do not rewrite resolved arrays back into source unless the corresponding value was actually changed.
- Keep visual-editor dependencies lazy-loaded.
- Keep Plotly rendering independent from editor UI ownership.
- Give editable plots unique names.
- Prefer local vendored runtime dependencies for production.
