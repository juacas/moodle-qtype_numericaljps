# Plotly support in qtype_numericaljps

`qtype_numericaljps` supports Plotly.js plots alongside the historical MathPlot/D3 implementation.

The integration is intentionally backward compatible:

- `plotdefs` remains the only plot collection.
- if `engine` is omitted, the plot is treated as `mathplot`.
- Plotly definitions use `engine: "plotly"`.
- JPScript execution remains server-side.
- the visual editor is optional and loaded only on demand.

## Data model

```javascript
plotdefs = [
    {
        name: "plotly-example",
        engine: "plotly",
        figure: {
            data: [],
            layout: {},
            config: {},
            frames: []
        }
    }
];
```

`frames` is optional.

At execution, direct variable references inside `plotdefs` are stored as
`{"ref":"variable"}` when their value still matches the final output variable.
Property references such as `series.x` are supported. Inline arrays and expressions
with different final values remain expanded. PHP resolves the references when
embedding a plot in question HTML; the IDE resolves them before drawing or opening
Chart Editor. Existing expanded plot definitions remain valid.

The Plotly renderer reserves 65 px on the left, 45 px on the right, 30 px below
and 45 px above the plotting area so ticks and axis labels remain visible. The
title is anchored immediately above the plotting area, below the modebar. It
also forces `responsive: true` and `displaylogo: false`.

The `figure` object maps directly to Plotly.js:

- `figure.data`: Plotly traces.
- `figure.layout`: Plotly layout.
- `figure.config`: Plotly renderer configuration.
- `figure.frames`: optional animation frames.

## Basic Plotly example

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
                title: {text: "Ejemplo Plotly"},
                xaxis: {title: {text: "x"}},
                yaxis: {title: {text: "y"}}
            },
            config: {
                responsive: true,
                displaylogo: false
            }
        }
    }
];
```

## Scatter 3D example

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
                title: {text: "Scatter Plot 3D"},
                scene: {
                    xaxis: {title: {text: "X"}},
                    yaxis: {title: {text: "Y"}},
                    zaxis: {title: {text: "Z"}},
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

## Mixing MathPlot and Plotly

Both engines can coexist in the same `plotdefs` array:

```javascript
plotdefs = [
    {
        name: "legacy",
        width: "auto",
        height: 250,
        samples: [
            {
                x_data: [0, 1, 2, 3],
                y_data: [0, 1, 4, 9],
                style: {shape: "segment", color: "blue"}
            }
        ]
    },
    {
        name: "bars",
        engine: "plotly",
        figure: {
            data: [{type: "bar", x: ["A", "B", "C"], y: [4, 7, 3]}],
            layout: {title: {text: "Plotly bars"}},
            config: {responsive: true}
        }
    }
];
```

## Runtime architecture

Renderer dispatch is handled by:

```text
amd/src/jps/plotRenderer.js
```

Engine mapping:

```text
missing engine / mathplot -> mathPlotRenderer
plotly                  -> plotlyRenderer
```

Legacy MathPlot compatibility is split into:

```text
mathPlotWidgetLegacy.js   original D3 implementation
mathPlotWidgetSafe.js     protects against transient invalid auto dimensions
mathPlotWidget.js         backwards-compatible facade
mathPlotRenderer.js       generic renderer adapter
```

The Plotly path uses:

```text
plotlyRuntime.js
plotlyRenderer.js
```

`plotlyRuntime.js` owns Plotly loading and sharing. `plotlyRenderer.js` only renders/purges figures and registers resolved definitions with the IDE when running inside `jpsEditorBody`.

## Plotly runtime loading

Plotly 2.27.0 is pinned because `react-chart-editor 0.46.1` requires Plotly below 3.x.

Moodle RequireJS imposes two important constraints:

1. do not use a bare module id such as `require(["plotly"])`; Moodle routes it through `lib/requirejs.php`.
2. do not inject the Plotly UMD bundle with a plain `<script>` and then expect `window.Plotly`; because `define.amd` exists, Plotly registers an anonymous AMD module instead.

The runtime loader therefore uses explicit URLs through RequireJS.

Primary runtime:

```text
/question/type/numericaljps/javascript/plotly-2.27.0.min.js
```

Development/compatibility fallback:

```text
https://cdn.plot.ly/plotly-2.27.0.min.js
```

The successfully loaded API is published as:

```javascript
window.JPSPlotlyRuntime
```

This shared global is also consumed by the Webpack Chart Editor bundle.

## Local Plotly build

`charteditor/package.json` contains:

```text
npm run copy:plotly
```

The build process is:

```text
webpack --mode production
    -> javascript/plotly-chart-editor.bundle.js

node scripts/copy-plotly.js
    -> javascript/plotly-2.27.0.min.js
```

Therefore:

```bash
cd charteditor
npm install
npm test
npm run build
```

produces both browser artefacts required by the Plotly integration.

Webpack externalizes:

```text
plotly.js/dist/plotly -> JPSPlotlyRuntime
```

so Plotly is not bundled and minified a second time inside `plotly-chart-editor.bundle.js`. This avoids very slow/high-memory production builds and prevents two Plotly runtimes from coexisting on the same page.

## React Chart Editor

Source:

```text
charteditor/src/index.jsx
```

Pinned dependencies:

```text
react               16.14.0
react-dom           16.14.0
react-chart-editor   0.46.1
plotly.js            2.27.0
```

The bundle exports:

```javascript
window.JPSPlotlyChartEditor = {
    mount,
    Plotly
};
```

`PlotlyEditor` receives the available array variables from the latest `output_vars` and source-backed inline arrays:

```jsx
dataSources={availableArrays}
dataSourceOptions={arrayOptions}
```

The bundle imports `react-chart-editor/lib/react-chart-editor.min.css`. The JPScript IDE CSS limits its heading and box-sizing rules so they do not compress Chart Editor fold headers.

The browser adapter is:

```text
amd/src/jps/plotlyChartEditorAdapter.js
```

Before loading the React bundle the adapter calls `plotlyRuntime.load()`, so Chart Editor also works for a newly inserted Plotly definition before the first JPScript Run.

The modal supports:

- Apply,
- Cancel,
- Escape to close,
- plot name in the modal title.

## IDE controls

The JPScript editor header and plots panel contain:

```text
＋📊  add plot definition
Editar button on each rendered Plotly chart: open that chart in Chart Editor
▶    Run JPScript
```

Relevant template:

```text
templates/jpseditor.mustache
```

Controller:

```text
amd/src/jps/plotCodeController.js
```

The Add button opens a modal with `Añadir Mathplot` and `Añadir Plotly`, then asks for a unique name, inserts a starter definition in `plotdefs`, and moves Monaco to it. The IDE initializes the plot controller after creating Monaco. A rendered Plotly chart enables its own Edit button once its resolved definition has been registered.

## Edit workflow

For an existing definition:

```text
JPScript source
    -> Run server-side
    -> output_vars.plotdefs
    -> plotlyRenderer registers resolved definition
    -> click Edit on that chart in the plots panel
    -> source/runtime binding validated
    -> Chart Editor
    -> Apply
    -> rewrite only figure in Monaco
    -> Plotly.react preview
```

Editing is rejected when:

- the named plot no longer exists,
- the plot has no matching resolved result,
- the source definition changed after the last Run.

In those cases the user must Run JPScript again.

A newly inserted Plotly template is known completely by the IDE and can be edited immediately without a Run.

## JPScript expression preservation

Visual editing must not blindly serialize `output_vars.plotdefs` back into the source.

Example:

```javascript
xvalues = [0, 1, 2, 3];
yvalues = [0, 1, 4, 9];

plotdefs = [
    {
        name: "dynamic",
        engine: "plotly",
        figure: {
            data: [{
                type: "scatter",
                x: xvalues,
                y: yvalues
            }],
            layout: {
                title: {text: "Before"}
            }
        }
    }
];
```

The server resolves `xvalues` and `yvalues` to arrays. If Chart Editor only changes the title, the rewritten source keeps:

```javascript
x: xvalues,
y: yvalues
```

The native Chart Editor data selectors list array variables from `output_vars` and inline series from the source figure. Selecting a variable updates the preview with its resolved array and writes its name as a JPScript expression on Apply. Selecting an inline series preserves its source array. There is no separate inline array editor in the Chart Editor.

If an expression-backed value itself is changed visually, materializing that changed value as a literal is intentional.

The parser/rewriter is:

```text
amd/src/jps/plotSourceEditor.js
```

The controller rewrites only the `figure` property, not the complete plot definition.

Editable plots should have unique `name` values.

Current canonical source form:

```javascript
plotdefs = [ ... ];
```

The parser is purpose-built for this form and is not a general JavaScript/JPScript AST parser.

## Automated tests

Run:

```bash
cd charteditor
npm test
```

Current focused tests include:

```text
tests/javascript/figure.test.js
tests/javascript/plotSourceEditor.test.js
tests/javascript/plotlyRuntime.test.js
```

The source round-trip suite verifies:

- missing engine remains `mathplot`,
- Plotly insertion,
- expression preservation,
- selective materialization of edited expressions,
- `scatter3d` round-trip,
- rejection of duplicate plot names.

The runtime suite verifies:

- local Plotly is preferred,
- CDN fallback works,
- the shared runtime is reused,
- failed loads reset the cached promise and can be retried.

PHP-side compatibility tests are in:

```text
tests/plotdefs_test.php
```

They require a configured Moodle PHPUnit environment and must not be reported as passing unless actually executed there.

## Manual acceptance test

1. Put the `scatter-3d` example above in the JPScript source.
2. Run JPScript.
3. Confirm the 3D plot renders.
4. Click `Editar` on the `scatter-3d` chart.
5. Change title, marker size or a scene axis property in Chart Editor.
6. Apply.
7. Confirm the live preview updates.
8. Confirm only `figure` changes in Monaco.
9. Run JPScript again and confirm the edited definition renders.
10. Repeat with symbolic `x`, `y` or `z` arrays and verify that a layout-only edit preserves those expressions.

## Moodle cache/build notes

Moodle normally executes AMD modules from:

```text
amd/build/
```

After modifying `amd/src`, rebuild or synchronize the corresponding `amd/build` module before browser testing.

Then purge caches:

```bash
php admin/cli/purge_caches.php
```

and hard reload the browser.

Stale code commonly appears inside Moodle's aggregated `first.js`.

## Remaining production work

- Run the complete PHPUnit suite in a configured Moodle test environment.
- Add browser/Behat integration coverage for Add and chart Edit -> Apply.
- Decide whether generated `javascript/plotly-2.27.0.min.js` and `plotly-chart-editor.bundle.js` are committed or generated as release artefacts.
- Replace manually maintained prototype AMD build files with the standard Moodle Grunt build pipeline.
- Review long-term migration away from `react-chart-editor 0.46.1` before moving to Plotly 3.x.
