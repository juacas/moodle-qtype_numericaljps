# MathPlotWidget - Documentación

## Descripción
Widget de visualización matemática basado en D3.js que permite graficar funciones, puntos y curvas con soporte para zoom, pan y múltiples estilos de visualización.

## Instalación

Requiere:
- D3.js v7.9.0
- Math.js v13.0.2

```javascript
require.config({
    paths: {
        'd3': 'https://cdnjs.cloudflare.com/ajax/libs/d3/7.9.0/d3.min',
        'mathjs': 'https://cdnjs.cloudflare.com/ajax/libs/mathjs/13.0.2/math.min',
        'mathPlotWidget': './mathPlotWidget'
    }
});

require(['mathPlotWidget'], function (MathPlotWidget) {
    var widget = new MathPlotWidget('#container', options);
});
```

## Constructor

```javascript
new MathPlotWidget(container, options)
```

### Parámetros

- **container** (string|element): Selector CSS o elemento DOM donde se renderizará el widget
- **options** (object): Objeto de configuración

## Opciones de Configuración

### Dimensiones y Márgenes

```javascript
{
    width: 600,              // Ancho en píxeles o "auto"
    height: 400,             // Alto en píxeles o "auto"
    margin: {                // Márgenes internos
        top: 20,
        right: 30,
        bottom: 40,
        left: 50
    }
}
```

### Escala, encuadre inicial y límites

```javascript
{
    initialFrame: {          // Vista inicial, independiente de los límites interactivos
        xDomain: [-5, 5],
        yDomain: [-5, 5]
    },
    xDomain: [-10, 10],      // Límites X durante zoom y desplazamiento (null = sin límite)
    yDomain: [-8, 8],        // Límites Y durante zoom y desplazamiento (null = sin límite)
    autoScaleX: false,       // Calcular encuadre inicial X desde los datos
    autoScaleY: false,       // Calcular encuadre inicial Y desde los datos
    forceAspectRatio: false  // Forzar aspect ratio 1:1 basado en el encuadre inicial
}
```

`initialFrame` fija la vista al abrir el plot. `xDomain` y `yDomain` limitan el área por la que se puede desplazar o ampliar el usuario. Se pueden dejar extremos vacíos para no restringir ese lado. Para mantener definiciones antiguas, si falta `initialFrame`, el widget usa `xDomain`/`yDomain` como encuadre inicial.

`autoScaleX` y `autoScaleY` controlan cada eje de forma independiente. Si están activados, el encuadre inicial de ese eje se calcula a partir de los datos; si están desactivados, se usa el valor correspondiente de `initialFrame`. En definiciones antiguas, `autoScale: true` activa ambos ejes cuando no se indica el ajuste individual.

Cuando X contiene fechas ISO 8601, el encuadre y los límites X también pueden definirse con fechas, por ejemplo `xDomain: ['2026-10-19', '2026-10-25']`. El editor MathPlot muestra selectores de fecha y hora y guarda los valores en ISO 8601 UTC.

#### Force Aspect Ratio

Cuando `forceAspectRatio: true`, el widget ajusta automáticamente las dimensiones del área de dibujo para mantener la relación de aspecto definida por el encuadre inicial:

- Si `xDomain: [-5, 5]` y `yDomain: [-5, 5]` → 1 unidad en X = 1 unidad en Y en pantalla
- Si `xDomain: [-10, 10]` y `yDomain: [-5, 5]` → el rango X es el doble del Y en pantalla
- Útil para representaciones geométricas precisas (círculos, cuadrados, ángulos)
- Ajusta automáticamente el ancho o alto del SVG según sea necesario

**Ejemplo:**
```javascript
{
    initialFrame: {xDomain: [-5, 5], yDomain: [-5, 5]},
    forceAspectRatio: true    // Mantiene escala 1:1
}
// Resultado: círculos se ven circulares, cuadrados se ven cuadrados
```

### Ejes

```javascript
{
    axes: {
        xLabel: 'x',             // Etiqueta del eje X
        xType: 'auto',            // 'auto', 'number' o 'date'; auto detecta cadenas ISO 8601
        xDateFormat: '%Y-%m-%d', // Formato D3 para marcas X cuando se usan timestamps
        yLabel: 'y',             // Etiqueta del eje Y
        style: 'frame',          // 'frame' o 'arrow'
        color: '#000',           // Color de líneas de ejes y tics
        width: 1,                // Grosor de líneas de ejes
        lineStyle: 'solid',      // 'solid', 'dashed', 'dotted', '.-'
        font: '12px sans-serif', // Fuente para etiquetas y valores
        labelColor: '#000'       // Color de texto (por defecto usa 'color')
    },
    highlightAxes: false,        // Resaltar ejes X=0 e Y=0 (independiente de style)
    highlightAxesColor: 'black', // Color de los ejes resaltados
    highlightAxesWidth: 2,       // Grosor de los ejes resaltados
    highlightAxesOpacity: 1      // Opacidad de los ejes resaltados
}
```

`data.parseTimes` y `data.loadTimes` devuelven cadenas ISO 8601 UTC. MathPlot las reconoce en `points[].x` y en `x_data`, las convierte a coordenadas temporales y muestra etiquetas de fecha en el eje X. Para un vector numérico de timestamps Unix en segundos, indique `axes: {xType: 'date'}`. Use `axes.xDateFormat` para personalizar las marcas, por ejemplo `%d/%m/%Y` o `%Y-%m-%d %H:%M`.

#### Estilos de Ejes

**`style: 'frame'`** (por defecto)
- Ejes en los bordes del área de gráfica
- Tics y etiquetas en los bordes
- Estilo clásico de gráfica científica

**`style: 'arrow'`**
- Ejes centrados en X=0 e Y=0
- Flechas en los extremos positivos
- Tics sobre los propios ejes
- Etiquetas junto a las puntas de las flechas
- Posicionamiento inteligente:
  - Si eje Y en extremo derecho → etiquetas a la izquierda
  - Si eje X en extremo superior → etiquetas debajo
- Estilo matemático tradicional

**Nota:** `highlightAxes` funciona independientemente del estilo de ejes. En modo `'arrow'`, los ejes ya están en X=0/Y=0, por lo que `highlightAxes` solo es útil en modo `'frame'`.

### Grid

```javascript
{
    showGrid: true           // Mostrar/ocultar cuadrícula
}
```

### Leyenda

`legendPosition` muestra en una caja las etiquetas definidas para las series y las funciones. Las series usan `sample.label` (texto o `{text: ...}`) y las funciones usan `label`. Los elementos sin etiqueta no aparecen.

```javascript
{
    legendPosition: 'none' // 'none', 'footer', 'header' o 'top-right'
}
```

La posición inicial puede cambiarse en **Estilo y ejes → Leyenda**. Durante la visualización se puede arrastrar la caja con el ratón o con un dedo; permanece en su posición al hacer zoom o desplazar el gráfico y dentro del área de dibujo al cambiar su tamaño. Esta posición manual dura mientras el gráfico está abierto y no modifica su definición guardada.

### Zoom y Pan

```javascript
{
    enableZoomPan: false,    // Habilitar zoom y paneo con mouse/touch
    zoomScaleExtent: [0.5, 20]  // Límites de zoom [min, max]
}
```

**Nota:** Con `forceAspectRatio: true`, el zoom mantiene la relación de aspecto.

### Cursor Readout

```javascript
{
    showCursorReadout: false,    // Mostrar coordenadas del cursor
    cursorFormatter: function(x, y) {  // Función personalizada de formato
        return 'x=' + x.toFixed(2) + ' y=' + y.toFixed(2);
    }
}
```

### Datos - Samples

Array unificado para puntos, segmentos y áreas:

```javascript
{
    samples: [
        {
            // Formato 1: Array de objetos {x, y, label?}
            points: [
                { x: 1, y: 2 },
                { x: 2, y: 3, label: 'P1' }  // Etiqueta individual opcional
            ],

            // Formato 2: Arrays separados (alternativo o adicional)
            x_data: [1, 2, 3],
            y_data: [2, 3, 1],

            // Etiqueta opcional (fallback para puntos sin label)
            label: 'Serie 1',

            // Estilo de visualización
            style: {
                shape: 'circle',     // Ver "Shapes disponibles"
                color: 'steelblue',  // Color de trazo/borde
                fill: 'lightblue',   // Color de relleno (para segment: rellena área)
                size: 5,             // Tamaño del punto
                width: 2,            // Grosor de línea
                lineStyle: 'solid',  // Ver "Line Styles"
                curveType: 'linear'  // Ver "Curve Types" (solo para segment)
            }
        }
    ],
    showPointLabels: true        // Mostrar/ocultar etiquetas de puntos
}
```

#### Shapes disponibles

| Shape | Descripción | Parámetros usados | Comportamiento de `fill` |
|-------|-------------|-------------------|--------------------------|
| `circle` | Círculo | `size`, `color`, `fill` | Rellena el círculo |
| `square` | Cuadrado | `size`, `color`, `fill` | Rellena el cuadrado |
| `triangle` | Triángulo | `size`, `color`, `fill` | Rellena el triángulo |
| `cross` | Cruz (+) | `size`, `color` | No usa fill |
| `x` | Aspa (×) | `size`, `color` | No usa fill |
| `sample` | Punto con línea vertical hasta eje X | `size`, `color`, `fill`, `width`, `lineStyle` | Rellena el punto |
| `segment` | Línea/área conectando puntos | `color`, `width`, `lineStyle`, `curveType`, `fill` | **Rellena el área delimitada** |

**Importante:** Para `shape: 'segment'`, el atributo `fill` rellena el área cerrada por la secuencia de puntos. Útil para polígonos, áreas bajo curvas, etc.

#### Line Styles

- `'solid'` o `''` - Línea continua (default)
- `'dashed'` o `'--'` - Línea discontinua
- `'dotted'` o `'..'` - Línea punteada
- `'.-'` - Línea punto-raya

#### Curve Types (solo para `shape: 'segment'`)

| Tipo | Descripción | Uso recomendado |
|------|-------------|-----------------|
| `'linear'` | Líneas rectas entre puntos | Default, datos precisos |
| `'basis'` | B-spline suave | Curvas decorativas (no pasa exactamente por puntos) |
| `'cardinal'` | Cardinal spline | Curvas suaves |
| `'catmull-rom'` | Catmull-Rom spline | Curvas muy suaves que pasan por todos los puntos |
| `'monotone'` | Monotone cubic | Datos científicos (preserva monotonía) |
| `'natural'` | Natural cubic spline | Interpolación natural |
| `'step'` | Escalera centrada | Datos discretos |
| `'step-before'` | Escalera antes | Datos discretos |
| `'step-after'` | Escalera después | Datos discretos |

### Funciones por Tramos

```javascript
{
    piecewiseFunctions: [
        {
            expr: 'sin(x)',      // Expresión matemática (usa Math.js)
            domain: [-5, 5],     // Dominio [min, max]
            step: 0.1,           // Separación exacta entre puntos; tiene prioridad sobre samples
            samples: 100,        // Sin step: número de puntos. Con step: máximo de puntos calculados
            label: 'sin(x)',     // Etiqueta opcional
            color: 'red',        // Color de la línea
            width: 2,            // Grosor de la línea
            lineStyle: 'dashed'  // 'solid', 'dashed', 'dotted' o '.-'
        }
    ]
}
```

`step` y `samples` controlan juntos el muestreo. Si `step` es un número positivo, los puntos se generan con esa separación desde el inicio del dominio y `samples` limita cuántos se calculan. El extremo final solo se incluye si coincide con esa separación y cabe dentro del límite. Si no se especifica un `step` positivo, `samples` indica el número de puntos repartidos uniformemente por el dominio.

El dominio puede ser parcial o estar vacío, por ejemplo `domain: [null, null]`. Los extremos vacíos no restringen la función: se evalúa en el intervalo X que está visible en ese momento. Al hacer zoom o desplazar la vista, se vuelve a evaluar solo el tramo visible. El renderizador limita cada función a 20000 evaluaciones y dibuja las muestras como un trazo SVG continuo. Si la densidad de muestras supera el ancho del plot, el trazo puede verse más denso, pero no se agregan las muestras por columnas.

Los campos numéricos del editor aceptan tanto un valor directo como una expresión. Las expresiones pueden combinar operaciones aritméticas, paréntesis, constantes como `pi` y variables escalares calculadas por JPScript. El selector permite consultar las variables disponibles, incluidos atributos escalares de objetos, por ejemplo `param.m`.

Por ejemplo, si JPScript calcula `Ac`, `fc` y `plot_xmax`, se pueden usar en la expresión de una función y en otros campos numéricos:

```javascript
{
    axes: {xDomain: [0, 'plot_xmax']},
    piecewiseFunctions: [{
        expr: 'Ac * cos(2 * fc * pi * x)',
        domain: [-5, 5],
        step: '1 / (20 * fc)',
        samples: 20000,
        width: 'Ac / 2'
    }]
}
```

Este tipo de expresión también se admite en dimensiones, dominios, límites de zoom, cuadrícula, tamaño de puntos y estilos con valores numéricos. Los campos de texto, colores y opciones no numéricas mantienen su formato habitual.

Cuando el rango visible de un eje alcanza magnitudes de 1000 o menores que 0.001, sus marcas se muestran en unidades de potencias de mil (por ejemplo, `1`, `2`, `3`) y el extremo del eje indica el factor correspondiente (`×10³`, `×10⁻⁶`). La escala se recalcula al ampliar o desplazar el gráfico.

Con `enableZoomPan: true`, arrastrar desplaza la vista, la rueda escala el eje Y y `Shift` + rueda escala el eje X. Con dos dedos, el pellizco horizontal escala X y el vertical escala Y. `forceAspectRatio: true` mantiene la proporción 1:1 al escalar.

## Ejemplos de Uso

### Ejemplo Básico

```javascript
var widget = new MathPlotWidget('#grafica', {
    width: 800,
    height: 600,
    showGrid: true,
    samples: [
        {
            points: [{ x: 0, y: 0 }, { x: 1, y: 1 }],
            label: 'Línea',
            style: { shape: 'segment', color: 'blue' }
        }
    ]
});
```

### Geometría Precisa con Aspect Ratio

```javascript
var widget = new MathPlotWidget('#grafica', {
    width: 'auto',
    height: 'auto',
    xDomain: [-5, 5],
    yDomain: [-5, 5],
    forceAspectRatio: true,  // Círculos se ven circulares
    samples: [
        {
            // Círculo perfecto (20 segmentos)
            points: Array.from({ length: 21 }, (_, i) => {
                var angle = (i / 20) * 2 * Math.PI;
                return {
                    x: 3 * Math.cos(angle),
                    y: 3 * Math.sin(angle)
                };
            }),
            style: {
                shape: 'segment',
                color: 'blue',
                fill: 'rgba(0, 0, 255, 0.2)',
                width: 2
            }
        }
    ]
});
```

### Polígonos con Áreas Rellenas

```javascript
samples: [
    {
        // Triángulo relleno
        points: [
            { x: 0, y: 4 },
            { x: -2, y: 0 },
            { x: 2, y: 0 },
            { x: 0, y: 4 }  // Cerrar el path
        ],
        label: 'Triangle',
        style: {
            shape: "segment",
            color: "green",
            fill: "rgba(144, 238, 144, 0.5)",  // Verde semitransparente
            width: 2
        }
    },
    {
        // Cuadrado relleno
        points: [
            { x: -2, y: -2 },
            { x: -2, y: 2 },
            { x: 2, y: 2 },
            { x: 2, y: -2 },
            { x: -2, y: -2 }
        ],
        style: {
            shape: "segment",
            color: "darkblue",
            fill: "rgba(173, 216, 230, 0.3)",
            width: 2,
            lineStyle: "dashed"
        }
    }
]
```

### Puntos con Etiquetas Individuales

```javascript
samples: [
    {
        points: [
            { x: -3, y: 1, label: 'A' },
            { x: -1, y: 2, label: 'B' },
            { x: 1, y: -1, label: 'C' },
            { x: 3, y: 0 }  // Sin etiqueta individual
        ],
        label: 'Points',  // Fallback para puntos sin label
        style: {
            shape: 'circle',
            size: 8,
            color: 'black',
            fill: 'orange'
        }
    }
]
```

### Ejes con Estilo Arrow

```javascript
var widget = new MathPlotWidget('#grafica', {
    width: 800,
    height: 600,
    xDomain: [-5, 5],
    yDomain: [-5, 5],
    forceAspectRatio: true,
    axes: {
        xLabel: 'x',
        yLabel: 'f(x)',
        style: 'arrow',              // Ejes con flechas
        color: '#cf1313ff',          // Color rojo
        width: 2,                    // Líneas gruesas
        lineStyle: 'solid',
        font: '14px Arial',
        labelColor: '#cf1313ff'
    },
    samples: [/* ... */]
});
```

## Editor visual en el IDE de JPScript

El botón **Editar** de cada visualización MathPlot abre un editor con navegación
de **Series**, **Funciones** y **Estilo y ejes**, además de una vista previa. Se
pueden añadir y eliminar series, puntos y funciones por tramos, y cambiar sus
datos y estilos. Cada serie tiene pestañas **Puntos XY** y **Arrays X/Y**. La
primera permite editar `points: [{x, y, label, ...}]`, incluidos atributos
adicionales como objeto JSON; la segunda edita `x_data` e `y_data` y permite
vincularlos con arrays de `output_vars`. Al cambiar de pestaña se conserva el
borrador de cada formato y la vista previa dibuja el formato activo. Las series
inline recuperan su valor al volver de una variable a «Serie inline».

Los colores de las series, su relleno y las funciones tienen selector RGB, campo CSS y deslizador
**Alfa** para la transparencia. Cada control incluye ayuda. **Aplicar** guarda
la definición en `plots` del contexto y actualiza la vista previa; **Cancelar**
descarta los cambios.

## Métodos Públicos

### update(options)

Actualiza las opciones y re-renderiza el widget:

```javascript
widget.update({
    samples: [
        { points: [{ x: 0, y: 0 }], style: { shape: 'circle' } }
    ],
    forceAspectRatio: true
});
```

### resize()

Recalcula dimensiones y re-renderiza (útil cuando el contenedor cambia de tamaño):

```javascript
widget.resize();
```

## Notas Técnicas

- Los datos se pueden especificar como `points: [{x, y, label?}]` o como `x_data: []` + `y_data: []`
- Si se especifican ambos formatos, se concatenan todos los puntos
- `autoScaleX: true` y `autoScaleY: true` calculan por separado el encuadre inicial de cada eje desde los datos (series y funciones)
- `forceAspectRatio: true` ajusta las dimensiones para mantener la relación de aspecto de los dominios
- En modo `axes.style: 'arrow'`:
  - Los ejes se dibujan en X=0 e Y=0 dentro del área visible
  - Incluye posicionamiento inteligente de etiquetas según la posición del eje
  - Ejes, tics y etiquetas se recortan dentro del área de gráfica
- En modo `axes.style: 'frame'`, los ejes se dibujan en los bordes del área de gráfica
- `highlightAxes` resalta los ejes X=0 e Y=0 independientemente del estilo de ejes
- El shape `'sample'` dibuja una línea vertical desde el punto hasta el eje X (y=0)
- El shape `'segment'` conecta puntos con líneas y **rellena el área si se especifica `fill`**
- Para polígonos cerrados, repite el primer punto al final del array
- Las funciones matemáticas usan la sintaxis de Math.js (soporta sin, cos, tan, sqrt, pow, etc.)
- El cursor readout muestra coordenadas en tiempo real con fondo blanco semitransparente
- `sample.label` y `piecewiseFunctions[].label` solo aparecen en la leyenda; `point.label` aparece junto a cada punto si `showPointLabels` está activo
- Las etiquetas de ejes, series, funciones y puntos admiten fragmentos LaTeX delimitados con `\(` y `\)`. Por ejemplo: `"Señal \\(s(t)/A_0\\)"`. El texto situado fuera de los delimitadores se representa normalmente.

## Compatibilidad

- Navegadores modernos con soporte SVG
- Requiere ES5+
- Optimizado para visualización científica, educativa y geométrica
