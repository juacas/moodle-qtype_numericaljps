# Codex technical context: Plotly integration in qtype_numericaljps

Use this document as implementation context when working on the Plotly/Chart Editor integration from Codex in Visual Studio Code.

Repository:

```text
juacas/moodle-qtype_numericaljps
```

Development branch:

```text
feature/plotly
```

Primary implementation reference:

```text
amd/src/jps/plotly.md
```

## 1. Objective

Extend the Moodle question type `qtype_numericaljps` with Plotly.js while preserving the historical MathPlot implementation and existing JPScript behavior.

The target user workflow is:

```text
write JPScript
    -> define plotdefs
    -> Run on server
    -> obtain output_vars.plotdefs
    -> render MathPlot or Plotly
    -> Load Plotly definition in IDE
    -> edit visually in react-chart-editor
    -> Apply
    -> update only figure in Monaco/JPScript
    -> refresh preview
    -> Run again
```

The integration must preserve dynamic JPScript expressions whenever the visual edit does not change the resolved value they represent.

## 2. Non-negotiable compatibility rules

Do not break these rules without an explicit migration plan.

1. `plotdefs` remains the only plot definition collection.
2. Missing `engine` means `mathplot`.
3. Existing MathPlot definitions must continue working unchanged.
4. JPScript execution stays server-side.
5. Do not use `eval`, `new Function`, or a browser-side JPScript evaluator.
6. Plotly editor dependencies must not be loaded during ordinary MathPlot/question rendering.
7. Do not blindly serialize `output_vars.plotdefs` back to source. Resolved arrays may have originated from JPScript expressions.
8. Moodle normally executes `amd/build/*.min.js`; source-only changes are insufficient for a browser test.
9. Editable Plotly definitions should have unique `name` values.

## 3. Data model

Legacy MathPlot definition:

```javascript
{
    name: "legacy",
    width: "auto",
    height: 300,
    samples: [...]
}
```

Plotly definition:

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

Do not introduce a second output variable such as `plotlydefs`.

## 4. Main architecture

### 4.1 Renderer dispatch

```text
amd/src/jps/plotRenderer.js
```

Responsibilities:

- normalize engine,
- default missing engine to `mathplot`,
- lazy-load the correct renderer,
- delegate `render` and `destroy`.

Renderer mapping:

```text
mathplot -> qtype_numericaljps/jps/mathPlotRenderer
plotly   -> qtype_numericaljps/jps/plotlyRenderer
```

### 4.2 MathPlot compatibility layer

Files:

```text
amd/src/jps/mathPlotWidget.js
amd/src/jps/mathPlotWidgetSafe.js
amd/src/jps/mathPlotWidgetLegacy.js
amd/src/jps/mathPlotRenderer.js
```

`mathPlotWidgetLegacy.js` contains the old implementation.

`mathPlotWidget.js` is now a backwards-compatible facade because the existing IDE historically imports this module directly.

`mathPlotWidgetSafe.js` protects the legacy implementation from temporary zero-width/zero-height containers during IDE layout changes. Without the wrapper, `width: "auto"` can produce negative inner SVG dimensions after subtracting margins.

Avoid modifying `mathPlotWidgetLegacy.js` unless fixing an actual legacy bug. Prefer wrappers/adapters around it.

### 4.3 Plotly renderer

```text
amd/src/jps/plotlyRenderer.js
```

Responsibilities:

- load Plotly,
- normalize `definition.figure`,
- call `Plotly.newPlot`,
- add frames when present,
- register resolved Plotly definitions with the IDE controller when running inside the JPS editor,
- expose preview update callback,
- purge Plotly on destroy.

The renderer should not own the IDE editing buttons.

## 5. Moodle RequireJS constraint

Do not change Plotly loading back to:

```javascript
require(["plotly"], ...)
```

That bare module id is intercepted by Moodle and routed through:

```text
/lib/requirejs.php/.../plotly.js
```

This caused:

```text
No define call for plotly
```

Do not load Plotly with a plain inserted `<script>` and then expect `window.Plotly` either. Plotly 2.x detects Moodle's `define.amd` and registers an anonymous AMD module instead of assigning the global.

Current working pattern:

```javascript
require([
    "https://cdn.plot.ly/plotly-2.27.0.min.js"
], function(Plotly) {
    // Plotly API
});
```

The absolute URL lets RequireJS associate the anonymous AMD module with the requested URL while bypassing Moodle's bare-module resolver.

Production target: vendor the same pinned Plotly build locally and use its explicit URL.

## 6. JPScript IDE integration

Template:

```text
templates/jpseditor.mustache
```

Current plot buttons:

```text
addPlotBtn   +📊   insert plot definition
loadPlotBtn  ↻📊   load/select Plotly configuration
editPlotBtn  ✎📊   edit loaded Plotly configuration
```

`editPlotBtn` starts disabled.

The template initializes:

```text
qtype_numericaljps/jps/plotCodeController
```

The controller is deliberately outside the large `jpscriptIDE.js` module to reduce coupling.

## 7. Plot controller

```text
amd/src/jps/plotCodeController.js
```

Responsibilities:

- access the Monaco model,
- insert new MathPlot/Plotly definitions,
- select a Plotly definition from source,
- match source definition to resolved definition from the last Run,
- track the currently loaded Plotly target,
- enable/disable Edit,
- open Chart Editor,
- write the edited figure back to source,
- refresh Plotly preview.

Important state:

```text
resolvedPlots
loadedPlot
```

`resolvedPlots` contains runtime definitions registered by `plotlyRenderer` after JPScript execution.

`loadedPlot` is the explicit source/runtime binding created by the Load button.

Do not allow Edit when:

- no Plotly definition has been loaded,
- the selected source definition is not Plotly,
- no matching runtime definition exists,
- the source changed after the last execution such that the binding is stale.

In these cases require another JPScript Run.

## 8. Source parser and round-trip

```text
amd/src/jps/plotSourceEditor.js
```

This is a small purpose-built parser/rewriter. It is not intended to parse arbitrary JavaScript.

Supported canonical pattern:

```javascript
plotdefs = [
    {
        name: "unique-name",
        engine: "plotly",
        figure: {...}
    }
];
```

Important functions include locating plotdefs, locating individual object literals, parsing object/array/literal/expression nodes, serializing edits, and replacing the selected definition/figure.

The critical behavior is expression preservation.

Example source:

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

After server execution, Chart Editor sees concrete arrays.

If the user changes only the title, source output should still contain:

```javascript
x: xvalues,
y: yvalues
```

If the user changes the x values visually, materializing the changed x array into source is acceptable because that property has actually changed.

The controller currently rewrites only `figure`, not the full plot object.

## 9. React Chart Editor

Source directory:

```text
charteditor/
```

Pinned dependencies:

```text
react               16.14.0
react-dom           16.14.0
plotly.js            2.27.0
react-chart-editor   0.46.1
```

Reason for Plotly 2.27.0: `react-chart-editor 0.46.1` declares support for Plotly versions below 3.x.

Main entry:

```text
charteditor/src/index.jsx
```

It exposes:

```javascript
window.JPSPlotlyChartEditor = {
    mount,
    Plotly
};
```

Pass these explicitly to `PlotlyEditor`:

```jsx
dataSources={{}}
dataSourceOptions={[]}
```

The editor bundle is loaded through:

```text
amd/src/jps/plotlyChartEditorAdapter.js
```

Generated bundle:

```text
javascript/plotly-chart-editor.bundle.js
```

The bundle is loaded only when Edit is requested.

## 10. Build commands

From the plugin root:

```bash
cd charteditor
npm install
npm test
npm run build
```

Webpack output:

```text
javascript/plotly-chart-editor.bundle.js
```

Jest uses Babel because the test/source files use ES module syntax.

Relevant config:

```text
charteditor/babel.config.js
charteditor/jest.config.js
```

Do not commit `node_modules`.

Keep `package-lock.json` versioned when available.

## 11. Moodle AMD build rule

Moodle normally serves modules from:

```text
amd/build/
```

When modifying any file under:

```text
amd/src/
```

ensure the corresponding built/minified module is updated before browser testing.

During this prototype some build artifacts have been prepared manually because the development environment did not always have the full Moodle Grunt toolchain available. Prefer the normal Moodle AMD build process when available.

After updating AMD files:

```bash
php admin/cli/purge_caches.php
```

Then hard reload the browser.

Otherwise debugging may show stale code inside Moodle's aggregated `first.js`.

## 12. Embedded question rendering

Relevant files:

```text
classes/jpscontext.php
question.php
amd/src/init_mathplotwidgets.js
amd/src/init_mathplotwidgets_local.js
amd/src/jps/plotRenderer.js
```

The PHP side should preserve the definition and transport JSON. It should not duplicate Plotly semantics.

Keep historical MathPlot placeholder/rendering behavior working.

## 13. Tests

React tests:

```text
charteditor/src/figure.test.js
```

Run:

```bash
cd charteditor
npm test
```

PHP compatibility tests:

```text
tests/plotdefs_test.php
```

These need a configured Moodle PHPUnit environment.

Do not claim PHP tests pass unless they have actually been executed in a Moodle PHPUnit environment.

## 14. Manual acceptance scenario

Use this definition:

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

Acceptance procedure:

```text
1. Run JPScript.
2. Confirm 3D Plotly chart renders.
3. Click Load Plot (↻📊).
4. Confirm scatter-3d is loaded.
5. Confirm Edit Plot (✎📊) is enabled.
6. Open Chart Editor.
7. Change title, marker size, or an axis property.
8. Apply.
9. Confirm live preview changes.
10. Confirm Monaco source changes only inside figure as expected.
11. Run JPScript again.
12. Confirm edited figure renders correctly.
```

Then repeat using JPScript variables for `x`, `y`, or `z` and confirm unchanged expressions survive a layout-only edit.

## 15. Known issues / production backlog

Prioritize these items after the current prototype is stable:

1. Vendor Plotly locally instead of using `cdn.plot.ly`.
2. Generate and commit/release the React editor bundle according to the plugin packaging strategy.
3. Run Moodle PHPUnit tests in a real configured Moodle test environment.
4. Add browser integration tests for the Load/Edit workflow.
5. Add tests for expression preservation in nested Plotly structures.
6. Review `react-chart-editor` maintenance status and plan migration away from 0.46.1 if long-term Plotly 3.x support is required.
7. Replace prompt-based plot selection with a proper IDE control if UX becomes important.
8. Keep source and `amd/build` synchronized using the standard Moodle build chain.

## 16. Files to inspect first in future tasks

For most Plotly-related changes, inspect these files before editing:

```text
amd/src/jps/plotly.md
amd/src/jps/plotRenderer.js
amd/src/jps/plotlyRenderer.js
amd/src/jps/plotCodeController.js
amd/src/jps/plotSourceEditor.js
amd/src/jps/plotlyChartEditorAdapter.js
amd/src/jps/mathPlotWidget.js
amd/src/jps/mathPlotWidgetSafe.js
templates/jpseditor.mustache
charteditor/src/index.jsx
charteditor/package.json
```

If the task concerns question-page rendering, also inspect:

```text
question.php
classes/jpscontext.php
amd/src/init_mathplotwidgets.js
```

## 17. Guidance for Codex changes

When making a change:

1. Identify whether it affects runtime rendering, IDE state, source rewriting, or React UI.
2. Avoid mixing responsibilities across those layers.
3. Update `amd/src` first.
4. Update or rebuild `amd/build` before testing Moodle.
5. Run focused JS/Jest tests.
6. Purge Moodle caches.
7. Test both a legacy MathPlot and a Plotly definition.
8. For source rewriting changes, test both literal values and expression-backed values.
9. Do not silently replace symbolic JPScript expressions with resolved arrays.
10. Update `amd/src/jps/plotly.md` when architecture or workflow changes.

The desired end state is a Plotly integration that feels native to the existing JPScript IDE while keeping the old MathPlot path fully compatible and keeping visual editing isolated behind adapters.