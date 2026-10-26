# CSV attachment and signal plot

This self-contained example loads a sampled signal from a context attachment and plots it in MathPlot. The CSV stays out of the JPScript source and plot definition.

## Attachment: `signal.csv`

Create a context attachment named `signal.csv` with this content:

```csv
time_ms,voltage_v
0,0
0.25,0.7
0.5,1
0.75,0.7
1,0
1.25,-0.7
1.5,-1
1.75,-0.7
2,0
```

## JPScript

```jps
// Columns are selected by 1-based ordinal in data.loadNumber.
time_ms = data.loadNumber("signal.csv", 1, true);
voltage_v = data.loadNumber("signal.csv", 2, true);
sample_count = len(time_ms);
first_time = time_ms[0];
last_time = time_ms[sample_count - 1];
peak_voltage = vec.max(voltage_v);
```

The optional `true` skips the CSV header. `data.loadNumber` uses 1-based column ordinals. `outputvars` exposes only the data and summary values used by the question and plot.

## MathPlot definition

Create a MathPlot named `sampled-signal`:

```json
{
  "engine": "mathplot",
  "definition": {
    "width": "auto",
    "height": 360,
    "showGrid": true,
    "enableZoomPan": true,
    "autoScaleX": true,
    "autoScaleY": true,
    "legendPosition": "footer",
    "axes": {"xLabel": "Time (ms)", "yLabel": "Voltage (V)"},
    "samples": [{
      "label": "Measured signal",
      "x_data": {"ref": "time_ms"},
      "y_data": {"ref": "voltage_v"},
      "style": {"shape": "segment", "color": "#176fc1", "width": 2}
    }]
  }
}
```

Insert `[plot-sampled-signal]` in the question text.

## majpscript question text

```html
<p>The attached file contains [sample_count] samples from [first_time] ms to [last_time] ms.</p>
<p>Inspect [plot-sampled-signal], then enter the largest measured voltage: {1:NUMERICAL:=[peak_voltage]:0.01} V.</p>
```

## Why use an attachment?

For a small illustration, inline arrays can be convenient. For large tables, attachments avoid placing the full dataset in the script and plot JSON. The interpreter parses the attached file when it is loaded; references let the renderer use the resulting output series directly without expanding that series into the saved plot definition. This reduces source size, context duplication and the amount of repeated inline JSON processed during authoring and rendering. Exact performance depends on dataset size, server and browser; benchmark representative files for a course deployment.
