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

## Motores de representación

Las definiciones incluidas en `plotdefs` pueden seleccionar el motor de representación mediante la propiedad `engine`.

- Si `engine` no está definido, se utiliza `mathplot` para mantener compatibilidad con las definiciones existentes.
- `engine: "mathplot"` utiliza `MathPlotWidget`.
- `engine: "plotly"` utiliza Plotly.js.

Ejemplo mínimo de una definición Plotly dentro de JPScript:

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
                    title: {
                        text: "x"
                    }
                },
                yaxis: {
                    title: {
                        text: "y"
                    }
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

La estructura `figure` se corresponde directamente con el modelo de Plotly.js:

```text
figure.data    -> trazas Plotly
figure.layout  -> layout Plotly
figure.config  -> configuración del renderer
```

Esto permite combinar ambos motores en el mismo `plotdefs`:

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
                title: {
                    text: "Barras con Plotly"
                }
            },
            config: {
                responsive: true
            }
        }
    }
];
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

### Dominios y Escalado

```javascript
{
    xDomain: [-5, 5],        // Dominio del eje X [min, max] (null = auto)
    yDomain: [-5, 5],        // Dominio del eje Y [min, max] (null = auto)
    autoScale: false,        // Si true, calcula dominios automáticamente desde los datos
    forceAspectRatio: false  // NEW: Forzar aspect ratio 1:1 basado en dominios
}
```

#### Force Aspect Ratio

Cuando `forceAspectRatio: true`, el widget ajusta automáticamente las dimensiones del área de dibujo para mantener la relación de aspecto definida por los dominios:

- Si `xDomain: [-5, 5]` y `yDomain: [-5, 5]` → 1 unidad en X = 1 unidad en Y en pantalla
- Si `xDomain: [-10, 10]` y `yDomain: [-5, 5]` → el rango X es el doble del Y en pantalla
- Útil para representaciones geométricas precisas (círculos, cuadrados, ángulos)
- Ajusta automáticamente el ancho o alto del SVG según sea necesario

**Ejemplo:**
```javascript
{
    xDomain: [-5, 5],         // 10 unidades
    yDomain: [-5, 5],         // 10 unidades
    forceAspectRatio: true    // Mantiene escala 1:1
}
// Resultado: círculos se ven circulares, cuadrados se ven cuadrados
```

### Ejes

```javascript
{
    axes: {
        xLabel: 'x',             // Etiqueta del eje X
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
            points: [
                { x: 1, y: 2 },
                { x: 2, y: 3, label: 'P1' }
            ],
            x_data: [1, 2, 3],
            y_data: [2, 3, 1],
            label: 'Serie 1',
            style: {
                shape: 'circle',
                color: 'steelblue',
                fill: 'lightblue',
                size: 5,
                width: 2,
                lineStyle: 'solid',
                curveType: 'linear'
            }
        }
    ],
    showPointLabels: true
}
```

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

Recalcula dimensiones y re-renderiza.

```javascript
widget.resize();
```

## Notas Técnicas

- Los datos se pueden especificar como `points: [{x, y, label?}]` o como `x_data: []` + `y_data: []`.
- Si `engine` no está definido, el renderer utiliza `mathplot`.
- Los gráficos Plotly se definen bajo `figure.data`, `figure.layout` y `figure.config`.
- `autoScale: true` calcula automáticamente los dominios desde los datos del renderer MathPlot.
- `forceAspectRatio: true` ajusta las dimensiones para mantener la relación de aspecto de los dominios.
