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

The Plotly runtime prototype is currently pinned to Plotly.js 2.27.0 because `react-chart-editor` 0.46.1 declares compatibility with Plotly.js versions below 3.0.0. The visual editor prototype should remain isolated behind an adapter so this dependency can be upgraded or forked later without changing the plot definition format.
