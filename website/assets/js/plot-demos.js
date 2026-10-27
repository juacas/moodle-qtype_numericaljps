(function () {
    'use strict';

    var root = new URL('../', document.currentScript.src).href;
    var version = new URL(document.currentScript.src).searchParams.get('v') || '';
    require.config({
        baseUrl: root,
        urlArgs: version ? 'v=' + version : '',
        paths: {
            d3: 'vendor/d3.min',
            math: 'vendor/math.min',
            plotly: 'vendor/plotly-2.27.0.min',
            'filter_mathjaxloader/loader': 'amd/mathjaxloader.min',
            'qtype_numericaljps/jps/mathPlotWidgetLegacy': 'amd/mathPlotWidgetLegacy.min',
            'qtype_numericaljps/jps/mathPlotWidgetSafe': 'amd/mathPlotWidgetSafe.min',
            'qtype_numericaljps/jps/iframePlotRenderer': 'amd/iframePlotRenderer.min',
            'qtype_numericaljps/jps/plotFullscreen': 'amd/plotFullscreen.min'
        }
    });

    function startMathPlot(MathPlotWidget) {
        var host = document.getElementById('math-demo');
        if (!host) {
            return;
        }
        var amplitude = document.getElementById('math-amplitude');
        var frequency = document.getElementById('math-frequency');
        var ampLabel = document.getElementById('math-amplitude-value');
        var freqLabel = document.getElementById('math-frequency-value');
        var options = {
            width: 'auto', height: 'auto', margin: {top: 22, right: 24, bottom: 42, left: 54},
            xDomain: [-8, 8], yDomain: [-3.5, 3.5], showGrid: true,
            enableZoomPan: true, showCursorReadout: true, showPointLabels: false,
            axes: {xLabel: 'Time', yLabel: 'Amplitude', style: 'arrow', color: '#53677d', labelColor: '#354a61'},
            piecewiseFunctions: [
                {expr: '1.5*sin(x)', domain: [-8, 8], color: '#176fc1', width: 3},
                {expr: 'cos(x/2)', domain: [-8, 8], color: '#e66c45', width: 2, lineStyle: 'dashed'}
            ],
            samples: [{
                x_data: [-6, -4, -2, 0, 2, 4, 6], y_data: [0.4, 0.9, 0.2, -0.3, -0.1, 0.7, 0.3],
                label: 'Samples', style: {shape: 'circle', size: 5, color: '#18845e', fill: '#bcebd8'}
            }]
        };
        try {
            var widget = new MathPlotWidget(host, options);
            function update() {
                var a = Number(amplitude.value);
                var f = Number(frequency.value);
                ampLabel.value = a.toFixed(1);
                freqLabel.value = f.toFixed(1);
                ampLabel.textContent = ampLabel.value;
                freqLabel.textContent = freqLabel.value;
                widget.update({piecewiseFunctions: [
                    Object.assign({}, options.piecewiseFunctions[0], {expr: a + '*sin(' + f + '*x)'}),
                    options.piecewiseFunctions[1]
                ]});
            }
            amplitude.addEventListener('input', update);
            frequency.addEventListener('input', update);
            document.getElementById('math-reset').addEventListener('click', function () {
                widget.update({xDomain: [-8, 8], yDomain: [-3.5, 3.5]});
            });
        } catch (error) {
            host.innerHTML = '<p class="muted">MathPlot could not start: ' + String(error.message || error) + '</p>';
            console.error('MathPlot demo failed to initialize.', error);
        }
    }

    function startPlotly(Plotly) {
        var host = document.getElementById('plotly-demo');
        if (!host) {
            return;
        }
        var select = document.getElementById('plotly-series');
        var phase = 0;
        function render() {
            var x = [];
            var a = [];
            var b = [];
            for (var i = 0; i <= 160; i++) {
                var t = i / 10 - 8;
                x.push(t);
                a.push(select.value === 'damped' ? Math.exp(-Math.abs(t) / 7) * Math.sin(t + phase) : Math.sin(t + phase));
                b.push(select.value === 'scatter' ? Math.cos(t * 0.65 + phase) + (Math.sin(i * 7) * 0.13) : Math.cos(t * 0.65 + phase));
            }
            var traces = select.value === 'scatter' ? [
                {x: x.filter(function (_, i) { return i % 8 === 0; }), y: b.filter(function (_, i) { return i % 8 === 0; }), mode: 'markers', type: 'scatter', name: 'Measured samples', marker: {size: 8, color: '#176fc1'}},
                {x: x, y: a, mode: 'lines', type: 'scatter', name: 'Model', line: {color: '#e66c45', width: 3}}
            ] : [
                {x: x, y: a, mode: 'lines', type: 'scatter', name: select.value === 'damped' ? 'Damped signal' : 'sin(t)', line: {color: '#176fc1', width: 3}},
                {x: x, y: b, mode: 'lines', type: 'scatter', name: 'cos(0.65t)', line: {color: '#e66c45', width: 2, dash: 'dash'}}
            ];
            Plotly.react(host, traces, {
                title: {text: 'Interactive signal explorer', x: 0.04, xanchor: 'left', font: {size: 16}},
                margin: {t: 48, r: 24, b: 44, l: 54}, paper_bgcolor: '#fff', plot_bgcolor: '#fff',
                xaxis: {title: 'Time', gridcolor: '#e8eef4', zerolinecolor: '#c5d1dd'},
                yaxis: {title: 'Amplitude', gridcolor: '#e8eef4', zerolinecolor: '#c5d1dd'},
                legend: {orientation: 'h', y: -0.25}, hovermode: 'x unified'
            }, {responsive: true, displaylogo: false, scrollZoom: true});
        }
        render();
        select.addEventListener('change', render);
        document.getElementById('plotly-update').addEventListener('click', function () {
            phase = Math.random() * Math.PI * 2;
            render();
        });
        window.addEventListener('resize', function () { Plotly.Plots.resize(host); });
    }

    function startPlotly3D(Plotly) {
        var host = document.getElementById('plotly-3d-demo');
        if (!host) {
            return;
        }
        var x = [];
        var y = [];
        var z = [];
        for (var i = 0; i <= 80; i++) {
            var angle = i * Math.PI / 20;
            x.push(Math.cos(angle));
            y.push(Math.sin(angle));
            z.push(i / 20);
        }
        Plotly.newPlot(host, [{
            type: 'scatter3d', mode: 'lines+markers', name: 'Helix',
            x: x, y: y, z: z,
            line: {color: '#176fc1', width: 5},
            marker: {size: 3, color: z, colorscale: 'Viridis', showscale: false}
        }], {
            title: {text: '3D scatter · helix', font: {size: 16}},
            margin: {t: 48, r: 8, b: 8, l: 8},
            paper_bgcolor: '#fff',
            showlegend: false,
            scene: {
                aspectmode: 'cube',
                xaxis: {title: 'X'}, yaxis: {title: 'Y'}, zaxis: {title: 'Z'},
                camera: {eye: {x: 1.6, y: 1.6, z: 1.2}}
            }
        }, {responsive: true, displaylogo: false});
        window.addEventListener('resize', function () { Plotly.Plots.resize(host); });
    }

    var realData = document.getElementById('real-plot-guide-data');
    var realPlots = realData ? JSON.parse(realData.textContent) : {};

    require(['qtype_numericaljps/jps/mathPlotWidgetSafe'], function (MathPlotWidget) {
        startMathPlot(MathPlotWidget);
        ['grafff', 'Funciones', 'Areas'].forEach(function (name) {
            var host = document.getElementById('guide-plot-' + name);
            if (!host || !realPlots[name]) { return; }
            try {
                new MathPlotWidget(host, realPlots[name].definition, {});
            } catch (error) {
                host.textContent = String(error.message || error);
                console.error('Real MathPlot example failed.', error);
            }
        });
    }, function (error) {
        console.error('MathPlot demo bundle failed to load.', error);
    });
    require(['qtype_numericaljps/jps/iframePlotRenderer'], function (IframePlotRenderer) {
        var host = document.getElementById('guide-plot-iFrameSimuladores');
        if (!host || !realPlots.iFrameSimuladores) { return; }
        try {
            IframePlotRenderer.render(host, realPlots.iFrameSimuladores.definition);
        } catch (error) {
            host.textContent = String(error.message || error);
            console.error('External plot demo failed.', error);
        }
    }, function (error) {
        console.error('External plot demo bundle failed to load.', error);
    });
    require(['plotly'], function (Plotly) {
        startPlotly(Plotly);
        startPlotly3D(Plotly);
    }, function (error) {
        document.querySelectorAll('#plotly-demo, #plotly-3d-demo').forEach(function (host) {
            host.innerHTML = '<p class="muted">The project visualization bundles failed to load.</p>';
        });
        console.error('Plot demo bundles failed to load.', error);
    });
}());
