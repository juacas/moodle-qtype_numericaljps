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
        gridTickSize: [1,1],
        margin: { top: 50, right: 20, bottom: 50, left: 50 },
        highlightAxes: false,
        enableZoomPan: true,
        autoScale: false,
        xDomain: [-5, 5],
        yDomain: [0, 5],
        forceAspectRatio: true,
        // Extended axes options
        axes: {
            xLabel: 'x',
            yLabel: 'f(x)',
            style: 'arrow',              // 'frame' or 'arrow'
            color: '#cf1313ff',          // axis line color
            width: 2,                    // axis line width
            lineStyle: 'solid',          // 'solid', 'dashed', 'dotted', '.-'
            font: '14px Arial',          // font for ticks and labels
            labelColor: '#cf1313ff'      // label text color (defaults to color)
        },

        showCursorReadout: true,
        cursorFormatter: function (x, y) {
            return 'x=' + x.toFixed(3) + '  y=' + y.toFixed(3);
        },

        samples: [

            {
                points: [{x:98, y:98}, { x: -2, y:-2 }, { x: -2, y: -2 }, {x:-2, y:2}, { x: 98, y: 102 }],
                label: {
                        text: 'P2e',
                        color: 'red',
                        font: '16px Arial',
                        position: {x:4,y:2},

                    },
                style: {
                    shape: "segment",
                    size: 6,
                    color: "darkblue",
                    fill: '#aeaecd4a',
                    lineStyle: ".."
                }
            },
            {
                points: [{x:-2, y:100}, {x:-2, y:2}, { x: -100, y:2 }],
                label: 'A_12',
                style: {
                    shape: "segment",
                    size: 6,
                    color: "darkblue",
                    fill: '#aeaecd4a',
                    lineStyle: ".."
                }
            },
            {
                points: [{x:10, y:10}, {x:-2,y:-2}, {x:-10, y:-10}, { x: -10 +4, y:-10 }, { x: 10 +4, y:10 }],
                label: 'A_31',
                style: {
                    shape: "segment",
                    size: 6,
                    color: 'black',
                    fill: '#aeaecd4a',
                    lineStyle: ".."
                }
            },
              {
                points: [
                    { x: -3, y: 1, label: "S_11" },
                    { x: -3, y: 3, label: "S_12" },
                    { x: -1, y: 1, label: "S_21" },
                    { x: 1, y: -1, label: "S_31" },
                    { x: 3, y: -3, label: "S_33" }
                ],
                label: 'P1',
                style: {
                    shape: "o",
                    size: 8,
                    color: "black",
                    fill: "orange"
                }
            },
        ],

        showPointLabels: true
    });
    return widget;
    // Ejemplo de actualización posterior:
    // setTimeout(function () {
    //   widget.update({ samples: [{points:[{x:0,y:0}], label:'Origen', style:{shape:'circle'}}] });
    // }, 3000);
});
