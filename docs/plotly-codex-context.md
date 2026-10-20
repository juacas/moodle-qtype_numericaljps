# Codex technical context: Plotly integration in qtype_numericaljps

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
docs/plotly.md
```

Read this document and `docs/plotly.md` before modifying the Plotly integration.

## Objective

Add Plotly.js and a visual Chart Editor to the JPScript IDE without breaking the historical MathPlot/D3 path.

Target workflow:

```text
write JPScript
    -> plotdefs
    -> Run server-side
    -> output_vars.plotdefs
    -> render MathPlot/Plotly
    -> click Edit on the rendered Plotly chart
    -> Edit in react-chart-editor
    -> Apply
    -> rewrite only figure in Monaco
    -> update preview
    -> Run again
```

Dynamic JPScript expressions must survive visual edits when their resolved values were not changed.

The native Chart Editor data selectors list array variables from `output_vars` and inline series from the source figure. A selected variable writes its name into JPScript; a selected inline series preserves its source array. Do not add a separate inline array editor.

## Non-negotiable invariants

1. `plotdefs` remains the only plot collection.
2. Missing `engine` means `mathplot`.
3. Existing MathPlot definitions must work unchanged.
4. JPScript execution remains server-side.
5. Do not use browser `eval` or `new Function` for JPScript.
6. Do not serialize resolved `output_vars.plotdefs` blindly back to source.
7. Plotly editor code must stay optional/lazy.
8. Editable Plotly definitions should have unique `name` values.
9. Moodle normally executes `amd/build/*.min.js`; source-only AMD changes are not enough for browser testing.
10. Keep Plotly pinned to 2.27.0 while using `react-chart-editor 0.46.1`.

## Data model

Legacy MathPlot:

```javascript
{
    name: "legacy",
    width: "auto",
    height: 300,
    samples: [...]
}
```

Plotly:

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

Do not add a separate variable such as `plotlydefs`.

## Runtime architecture

### Dispatch

```text
amd/src/jps/plotRenderer.js
```

Mapping:

```text
mathplot -> qtype_numericaljps/jps/mathPlotRenderer
plotly   -> qtype_numericaljps/jps/plotlyRenderer
```

### MathPlot compatibility

```text
amd/src/jps/mathPlotWidgetLegacy.js
amd/src/jps/mathPlotWidgetSafe.js
amd/src/jps/mathPlotWidget.js
amd/src/jps/mathPlotRenderer.js
```

Responsibilities:

- `mathPlotWidgetLegacy.js`: historical D3 implementation.
- `mathPlotWidgetSafe.js`: protects `width:"auto"` from transient zero-size containers and negative SVG inner dimensions.
- `mathPlotWidget.js`: backwards-compatible facade used by old IDE code.
- `mathPlotRenderer.js`: generic renderer adapter.

Avoid invasive edits to `mathPlotWidgetLegacy.js`.

### Plotly runtime loader

```text
amd/src/jps/plotlyRuntime.js
```

This module owns Plotly loading and is shared by both rendering and Chart Editor.

Load order:

```text
1. window.JPSPlotlyRuntime if already available
2. local vendored URL:
   /question/type/numericaljps/javascript/plotly-2.27.0.min.js
3. fallback CDN:
   https://cdn.plot.ly/plotly-2.27.0.min.js
```

The loaded API is published as:

```javascript
window.JPSPlotlyRuntime
```

Do not revert to:

```javascript
require(["plotly"], ...)
```

Moodle intercepts bare AMD ids and routes them through `lib/requirejs.php`, which previously caused `No define call for plotly`.

Do not insert Plotly with a plain `<script>` and expect `window.Plotly`; Plotly 2.x sees Moodle's `define.amd` and registers an anonymous AMD module instead.

The explicit URL passed to RequireJS is required.

### Plotly renderer

```text
amd/src/jps/plotlyRenderer.js
```

Responsibilities:

- call `plotlyRuntime.load()`,
- normalize `figure`,
- call `Plotly.newPlot`,
- add frames,
- register resolved definitions with the IDE controller,
- expose a preview callback using `Plotly.react`,
- purge plots on destroy.

The renderer does not own IDE editing buttons.

## IDE integration

Template:

```text
templates/jpseditor.mustache
```

Current controls:

```text
＋📊       add plot definition
Editar     button on each rendered Plotly chart
▶         Run JPScript
```

The Add button opens a modal with Mathplot and Plotly buttons, then asks for a unique name, inserts a starter definition, and moves Monaco to the new definition. Each rendered Plotly chart enables its Edit button after its resolved definition is registered.

## Plot controller

```text
amd/src/jps/plotCodeController.js
```

Responsibilities:

- access the Monaco model,
- insert MathPlot/Plotly templates,
- bind a source definition to the resolved definition from the last Run,
- open a rendered chart directly by its unique name,
- reject stale source/runtime bindings,
- open Chart Editor,
- rewrite only `figure`,
- refresh preview.

Important state:

```text
resolvedPlots: Map(name -> {definition, onPreview, sourceText})
```

Edit must be rejected if:

- source no longer contains that plot,
- no matching resolved plot exists,
- source definition changed after the last Run.

A newly inserted Plotly template is fully known by the IDE and can be edited before its first Run.

## Source parser / round trip

```text
amd/src/jps/plotSourceEditor.js
```

This is a purpose-built parser for canonical `plotdefs` object literals, not a general JavaScript AST parser.

Canonical target:

```javascript
plotdefs = [
    {
        name: "unique-name",
        engine: "plotly",
        figure: {...}
    }
];
```

Critical invariant: preserve expressions whose resolved values did not change.

Example:

```javascript
xvalues = [0, 1, 2, 3];
yvalues = [0, 1, 4, 9];

plotdefs = [{
    name: "dynamic",
    engine: "plotly",
    figure: {
        data: [{type: "scatter", x: xvalues, y: yvalues}],
        layout: {title: {text: "Before"}}
    }
}];
```

After a title-only visual edit, keep:

```javascript
x: xvalues,
y: yvalues
```

If an expression-backed property itself is changed, replacing that property by its literal edited value is acceptable.

The controller rewrites only `figure`, not the complete plot object.

## React Chart Editor

Directory:

```text
charteditor/
```

Pinned versions:

```text
react               16.14.0
react-dom           16.14.0
react-chart-editor   0.46.1
plotly.js            2.27.0
```

Entry:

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

`react-chart-editor` receives available array variables and inline series:

```jsx
dataSources={availableArrays}
dataSourceOptions={arrayOptions}
```

Webpack externalizes:

```text
plotly.js/dist/plotly -> JPSPlotlyRuntime
```

This is critical. Do not bundle Plotly into `plotly-chart-editor.bundle.js`: production Webpack/Terser builds become extremely slow/high-memory and two Plotly runtimes end up in the page.

Adapter:

```text
amd/src/jps/plotlyChartEditorAdapter.js
```

The adapter first calls `plotlyRuntime.load()`, then loads:

```text
javascript/plotly-chart-editor.bundle.js
```

The modal supports Apply, Cancel and Escape.

## Build pipeline

From plugin root:

```bash
cd charteditor
npm install
npm test
npm run build
```

`npm run build` performs:

```text
webpack --mode production
    -> ../javascript/plotly-chart-editor.bundle.js

npm run copy:plotly
    -> ../javascript/plotly-2.27.0.min.js
```

Copy helper:

```text
charteditor/scripts/copy-plotly.js
```

The local Plotly file is copied from the exact pinned npm dependency, avoiding version drift.

If Webpack appears to hang, first verify `charteditor/webpack.config.js` still externalizes Plotly.

## Tests

Run:

```bash
cd charteditor
npm test
```

Current JS suites:

```text
tests/javascript/figure.test.js
tests/javascript/plotSourceEditor.test.js
tests/javascript/plotlyRuntime.test.js
tests/javascript/plotCodeController.test.js
```

Coverage includes:

- figure normalization,
- MathPlot default engine,
- Plotly insertion,
- expression preservation,
- selective literal materialization,
- scatter3d round-trip,
- duplicate-name rejection,
- local-first Plotly loading,
- CDN fallback,
- loader retry after failure,
- Add template insertion and Monaco navigation,
- direct editing of a named rendered chart,
- stale source detection,
- Edit/Apply source rewrite and preview callback.

PHP tests:

```text
tests/plotdefs_test.php
```

Do not claim PHP tests pass until executed in a configured Moodle PHPUnit environment.

## AMD build rule

When changing `amd/src/...`, synchronize/rebuild the matching `amd/build/...min.js` before browser testing.

Prototype builds have sometimes been maintained manually because the complete Moodle Grunt toolchain was not always available. Prefer the standard Moodle AMD build process when possible.

After AMD changes:

```bash
php admin/cli/purge_caches.php
```

Then hard reload the browser.

Stale code often appears in Moodle's aggregated `first.js`.

## Manual acceptance case

Use a `scatter3d` definition from `docs/plotly.md`.

Expected flow:

```text
1. Run JPScript.
2. Confirm the 3D plot renders.
3. Confirm Edit appears on the scatter-3d chart.
4. Click Edit to open Chart Editor.
7. Change title/marker/scene property.
8. Apply.
9. Confirm preview changes.
10. Confirm Monaco rewrites only figure.
11. Run again.
12. Confirm edited result renders.
```

Repeat with symbolic x/y/z variables and verify layout-only edits keep those expressions.

## Current production backlog

Highest priority remaining items:

1. Execute Jest/build in the actual Moodle development checkout and fix any environment-specific failures.
2. Execute `tests/plotdefs_test.php` and relevant plugin PHPUnit suites in configured Moodle PHPUnit.
3. Add real browser/Behat coverage for the popup JPScript editor workflow.
4. Decide packaging policy for generated files:
   - `javascript/plotly-chart-editor.bundle.js`
   - `javascript/plotly-2.27.0.min.js`
5. Replace manually synchronized AMD build artefacts with normal Moodle Grunt output.
6. Review long-term replacement/fork of `react-chart-editor 0.46.1` before any Plotly 3.x migration.

## Files to inspect first

For most future Plotly work inspect:

```text
docs/plotly.md
amd/src/jps/plotlyRuntime.js
amd/src/jps/plotlyRenderer.js
amd/src/jps/plotCodeController.js
amd/src/jps/plotSourceEditor.js
amd/src/jps/plotlyChartEditorAdapter.js
amd/src/jps/plotRenderer.js
templates/jpseditor.mustache
charteditor/src/index.jsx
charteditor/webpack.config.js
charteditor/package.json
```

For legacy compatibility also inspect:

```text
amd/src/jps/mathPlotWidget.js
amd/src/jps/mathPlotWidgetSafe.js
amd/src/jps/mathPlotWidgetLegacy.js
```

For question-page transport/rendering inspect:

```text
question.php
classes/jpscontext.php
amd/src/init_mathplotwidgets.js
```

## Codex operating rules

When changing this integration:

1. classify the change as runtime, IDE state, source rewrite, React UI or PHP transport;
2. avoid mixing those responsibilities;
3. preserve legacy MathPlot behavior;
4. update `amd/src` first;
5. update/rebuild `amd/build` before browser tests;
6. run focused Jest tests;
7. test both literal and expression-backed Plotly data;
8. never silently materialize unchanged symbolic expressions;
9. keep Plotly externalized from the React bundle;
10. update `docs/plotly.md` when architecture/workflow changes.
