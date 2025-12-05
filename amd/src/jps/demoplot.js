// main.js
require.config({
    paths: {
        'd3': 'https://cdnjs.cloudflare.com/ajax/libs/d3/7.9.0/d3.min',
        'mathjs': 'https://cdnjs.cloudflare.com/ajax/libs/mathjs/13.0.2/math.min',
        'mathPlotWidget': './mathPlotWidget'
    },
    shim: {
        d3: { exports: 'd3' },
        mathjs: { exports: 'math' }
    }
});

require(['qtype_numericaljps/jps/mathPlotWidget'], function (MathPlotWidget) {
    var widget = new MathPlotWidget('#grafica', {
        width: "auto",
        height: "auto",
        showGrid: true,

        axes: {
            xLabel: 'x',
            yLabel: 'f(x)',
            xDomain: [-5, 5],
            yDomain: [-5, 5],
            autoScale: true,
            gridTickSize: [1,1],
            forceAspectRatio: 5,     // boolean|number Force aspect ratio based on domains or given ratio
        },

        margin: { top: 15, right: 20, bottom: 50, left: 40 },
        // ejes resaltados
        highlightAxes: true,
        highlightAxesColor: '#333',
        highlightAxesWidth: 3,
        highlightAxesOpacity: 0.8,
        enableZoomPan: true,
        zoomScaleExtent: [1, 10],
        // Cursor readout
        showCursorReadout: true,
        cursorFormatter: function (x, y) {
            return 'x=' + x.toFixed(3) + '  y=' + y.toFixed(3);
        },

        // Unified samples array
        samples: [
            // Individual points with different shapes
            {
                points: [{ x: -2.2, y: 3 }],
                label: 'P1',
                style: {
                    shape: "circle",
                    size: 8,
                    color: "black",
                    fill: "orange"
                }
            },
            {
                points: [{ x: 1.3, y: -1 }],
                label: 'P2',
                style: {
                    shape: "square",
                    size: 6,
                    color: "darkblue",
                    fill: "lightblue"
                }
            },
            {
                points: [{ x: 3.2, y: 2.2 }, { x: 3.5, y: 2.5 }, { x: 3.8, y: 2.8 }],
                x_data: [4, 4.2, 4.4, 4.6],
                y_data: [2, 1.2, -0.4, 0.6],
                label: 'Sample',
                style: {
                    shape: "sample",
                    size: 5,
                    color: "black",
                    fill: "lightgreen",
                    width: 2,
                    lineStyle: "-"
                }
            },
            // Segment (multiple connected points)
            {
                points: [
                    { x: -4.5, y: -2 },
                    { x: -4.5, y: 1 },
                    { x: -3.5, y: 1 },
                    { x: -3.5, y: 0 }
                ],
                label: 'Linear',
                style: {
                    shape: "segment",
                    color: "black",
                    width: 2,
                    curveType: "linear"  // Default
                }
            },
            {
                x_data: [  -4,  -3,  -2,  -1,    0,    1,  2,   3],
                y_data: [0.23, 0.7, 1.1, 0.5, -0.5, -1.2, -1, 0.2],
                label: 'curve step-after',
                style: {
                    shape: "segment",
                    color: "brown",
                    width: 2,
                    curveType: "step-after"  // Pulses
                }
            },
            {
                x_data: [2.5, 3, 3.5, 4, 4.5],
                y_data: [1, 2.5, 2, 2.8, 1.5],
                label: 'Catmull-Rom',
                style: {
                    shape: "segment",
                    color: "green",
                    width: 2,
                    curveType: "catmull-rom"  // Smooth curve through points
                }
            },
            {
                x_data: [  -4,  -3,  -2,  -1,    0,    1,  2,   3],
                y_data: [0.23, 0.7, 1.1, 0.5, -0.5, -1.2, -1, 0.2],
                label: 'curve Natural',
                style: {
                    shape: "segment",
                    color: "purple",
                    width: 2,
                    curveType: "natural"  // Preserves monotonicity
                }
            },
             {
                x_data: [  -4,  -3,  -2,  -1,    0,    1,  2,   3],
                y_data: [0.23, 0.7, 1.1, 0.5, -0.5, -1.2, -1, 0.2],
                label: 'Samples',
                style: {
                    shape: "sample",
                    color: "blue",
                    width: 2
                }
            }
        ],

        piecewiseFunctions: [
            { expr: 'sin(x*20)/(x*20)', domain: [-5, 5], step: 0.01, label: 'sin(x)/x', color: 'red' },
            { expr: '-5*(x/3)^2+1', domain: [-5, 5], samples: 50, label: '-5*(x/3)^2+1', color: 'green' }
        ],

        showPointLabels: true
    });
    return widget;
    // Ejemplo de actualización posterior:
    // setTimeout(function () {
    //   widget.update({ samples: [{points:[{x:0,y:0}], label:'Origen', style:{shape:'circle'}}] });
    // }, 3000);
});
