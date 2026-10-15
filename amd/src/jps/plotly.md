# Plotly support

`qtype_numericaljps` supports Plotly plots alongside the existing `MathPlotWidget` definitions.

Existing plot definitions remain compatible: if `engine` is omitted, the renderer uses `mathplot`.

## Plotly example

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
                    title: { text: "x" }
                },
                yaxis: {
                    title: { text: "y" }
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

## Visual editor and JPScript round trip

The IDE provides two plot controls in the script header:

- `＋📊`: insert a new plot. The IDE asks for `mathplot` or `plotly` and a unique plot name.
- `✎📊`: select a named Plotly definition already present in `plotdefs` and open it in Chart Editor.

Each rendered Plotly chart also exposes an `Edit Plotly` button.

For existing plots the visual editor uses the resolved definition produced by JPScript in `output_vars.plotdefs`. This means expressions and variables can be used naturally in the source:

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

After execution, Chart Editor receives the resolved arrays from `output_vars.plotdefs`. During save, the IDE compares the edited figure with the resolved original figure. Source expressions whose resolved values were not changed are kept as expressions. For example, changing only the title preserves:

```javascript
x: xvalues,
y: yvalues
```

instead of replacing them with materialized arrays.

If a value backed by an expression is actually changed in Chart Editor, that value is intentionally written back as a literal Plotly value.

For reliable source matching, editable plots should have a unique `name`. The current source round-trip parser targets the canonical form:

```javascript
plotdefs = [ ... ];
```

The script must be executed at least once before using `✎📊` on an existing plot, because the editor needs the resolved `output_vars.plotdefs` values.

## Mixing MathPlot and Plotly

Both engines can be used in the same `plotdefs` array:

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
                title: { text: "Barras con Plotly" }
            },
            config: {
                responsive: true
            }
        }
    }
];
```

## Compatibility note

The Plotly runtime prototype is currently pinned to Plotly.js 2.27.0 because `react-chart-editor` 0.46.1 declares compatibility with Plotly.js versions below 3.0.0. The visual editor remains isolated behind an adapter so this dependency can be upgraded or forked later without changing the plot definition format.
