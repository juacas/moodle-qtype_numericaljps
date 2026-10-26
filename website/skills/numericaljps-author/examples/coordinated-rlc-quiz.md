# Coordinated majpscript quiz: series RLC circuit

This example uses one context UUID for three majpscript question definitions in the same quiz. Each question uses the same attempt-seeded circuit and asks for the next step of the analysis. In Moodle, select the same context in all three questions; the UUID is assigned by the context manager and is intentionally not hard-coded in this portable example.

## Shared JPScript context

```jps
seedRandom(userid + attemptid);
R = random(20, 80);          // Ω
L_mH = random(40, 220);     // mH
C_uF = random(30, 150);     // µF
f = random(40, 120);        // Hz
V = random(100, 240);       // V RMS

var L = L_mH / 1000;
var C = C_uF / 1000000;
var omega = 2 * pi * f;
XL = omega * L;
XC = 1 / (omega * C);
var X = XL - XC;
impedancia = R + X * 1i;
modulo = abs(impedancia);
var Z2 = R * R + X * X;
corriente = V / modulo;
corriente_activa = V * R / Z2;
corriente_reactiva = -V * X / Z2;
potencia = V * corriente_activa;
f_resonancia = 1 / (2 * pi * sqrt(L * C));

if (X > 0) {
    componente = "bobina";
    comportamiento = "inductivo";
    distractor_comportamiento = "capacitivo";
} else {
    componente = "condensador";
    comportamiento = "capacitivo";
    distractor_comportamiento = "inductivo";
}
```

`seedRandom(userid + attemptid)` makes the values reproducible within an attempt. Put this exact context UUID in all three question definitions. A new quiz attempt gets its own scenario; each question in that attempt reads the same context outputs. The `var` declarations keep intermediate SI conversions and formulas out of `outputvars`.

## Shared MathPlot definition

Create one MathPlot named `respuesta-rlc` in the same context. The expressions below use scalar outputs from the context, while `x` is the plotted frequency in hertz.

```json
{
  "engine": "mathplot",
  "definition": {
    "width": "auto",
    "height": 410,
    "showGrid": true,
    "enableZoomPan": true,
    "showCursorReadout": true,
    "autoScaleX": false,
    "autoScaleY": true,
    "initialFrame": {"xDomain": [10, 180], "yDomain": [-5, 8]},
    "margin": {"top": 25, "right": 35, "bottom": 50, "left": 60},
    "legendPosition": "footer",
    "axes": {"xLabel": "Frequency (Hz)", "yLabel": "Current (A)", "style": "frame"},
    "piecewiseFunctions": [
      {"expr": "V / sqrt(R^2 + (2*pi*x*L_mH/1000 - 1/(2*pi*x*C_uF/1000000))^2)", "domain": [10, 180], "samples": 1200, "label": "RMS current", "color": "#176fc1", "width": 3},
      {"expr": "V * R / (R^2 + (2*pi*x*L_mH/1000 - 1/(2*pi*x*C_uF/1000000))^2)", "domain": [10, 180], "samples": 1200, "label": "Active current", "color": "#df6844", "width": 2.5},
      {"expr": "-V * (2*pi*x*L_mH/1000 - 1/(2*pi*x*C_uF/1000000)) / (R^2 + (2*pi*x*L_mH/1000 - 1/(2*pi*x*C_uF/1000000))^2)", "domain": [10, 180], "samples": 1200, "label": "Reactive current", "color": "#26a58a", "width": 2.5}
    ]
  }
}
```

Insert `[plot-respuesta-rlc]` in each question's text. The plot uses the same attempt values as the answer fields.

## Question sequence

Add three majpscript questions to the same quiz and choose the shared context UUID in all of them. The fields below use Moodle Cloze syntax; each question has one distinct learning step.

### 1. Identify the circuit regime

**Question name:** `RLC 1 · Régimen`

```html
<p>Un circuito RLC serie tiene R = [R] Ω, L = [L_mH] mH, C = [C_uF] µF y una fuente de [f] Hz con [V] V eficaces.</p>
<p>Observa [plot-respuesta-rlc]. ¿Qué componente aporta la reactancia de mayor módulo? {1:SHORTANSWER:=[componente]}</p>
<p>El comportamiento global es: {1:MULTICHOICE_S:=[comportamiento]~[distractor_comportamiento]}</p>
```

**Outputs used:** `R`, `L_mH`, `C_uF`, `f`, `V`, `componente`, `comportamiento`, `distractor_comportamiento`.

### 2. Calculate impedance and current

**Question name:** `RLC 2 · Impedancia y corriente`

```html
<p>Para el mismo circuito del paso anterior, el módulo de la impedancia es {1:NUMERICAL:=[modulo]:0.01} Ω.</p>
<p>La corriente eficaz de la fuente es {1:NUMERICAL:=[corriente]:0.001} A.</p>
<p>Consulta [plot-respuesta-rlc] para comparar la corriente en función de la frecuencia.</p>
```

**Outputs used:** `modulo`, `corriente`.

### 3. Resolve current components and power

**Question name:** `RLC 3 · Potencia`

```html
<p>La componente activa de la corriente es {1:NUMERICAL:=[corriente_activa]:0.001} A.</p>
<p>La componente reactiva con signo es {1:NUMERICAL:=[corriente_reactiva]:0.001} A.</p>
<p>La potencia activa consumida es {1:NUMERICAL:=[potencia]:0.1} W.</p>
<p>La frecuencia de resonancia del modelo ideal es {1:NUMERICAL:=[f_resonancia]:0.1} Hz.</p>
```

**Outputs used:** `corriente_activa`, `corriente_reactiva`, `potencia`, `f_resonancia`.

## Authoring checklist

1. Create or select one JPScript context and paste the shared script.
2. Create the `respuesta-rlc` MathPlot with the definition above.
3. Select the same context UUID in all three majpscript questions.
4. Add the questions to the quiz in the order shown and preview a fresh attempt.
5. Confirm that displayed values, plot curves and Cloze answers describe the same circuit.

This example uses the Numerical JPScript variable names and MathPlot fields documented in this repository. Check the installed version's [language reference](../reference/language.es.md), [function catalogue](../reference/functions.en.md), and [MathPlot options](https://github.com/juacas/moodle-qtype_numericaljps/blob/main/docs/mathplotWidget.md) before adapting it to another release.
