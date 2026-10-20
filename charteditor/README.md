# Plotly React chart editor prototype

This directory contains an isolated prototype based on `react-chart-editor`.
It is intentionally separate from Moodle AMD modules so React is loaded only
when an author opens the visual Plotly editor.

## Versions

The prototype pins the versions known to be mutually compatible:

- `react-chart-editor`: 0.46.1
- `plotly.js`: 2.27.0
- `react`: 16.14.0
- `react-dom`: 16.14.0

`react-chart-editor` 0.46.1 declares `plotly.js < 3.0.0`, so upgrading the
runtime to Plotly 3/4 requires upgrading or forking the editor first.

## Build

From this directory (the test suites live in `../tests/javascript`):

```bash
npm install
npm test
npm run build
```

Webpack writes the bundle to:

```text
../javascript/plotly-chart-editor.bundle.js
```

The Moodle AMD adapter `qtype_numericaljps/jps/plotlyChartEditorAdapter`
loads that bundle lazily when `Edit Plotly` is clicked in the JPScript IDE.
The bundle is not required when a student views a question.

## Prototype behaviour

1. Run a JPScript context that produces a plot with `engine: "plotly"`.
2. The IDE renders it through Plotly.js.
3. The plot shows an `Edit Plotly` button only inside the JPScript IDE.
4. The button opens `react-chart-editor` in an overlay.
5. `Apply` updates `definition.figure` in memory and calls `Plotly.react()`.

The prototype deliberately does **not** rewrite the JPScript source yet.
That requires the later source/AST round-trip phase so dynamic expressions are
not replaced by static arrays accidentally.

## Current runtime limitation

The Plotly runtime is temporarily configured from the pinned Plotly CDN in
`amd/src/init_mathplotwidgets_local.js`. Before production merge, vendor the
same Plotly 2.27.0 distribution under the plugin `javascript/` directory and
change the RequireJS path to the local file. This avoids CSP/offline issues.
