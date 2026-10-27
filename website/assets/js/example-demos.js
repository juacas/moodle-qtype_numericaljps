(function () {
    'use strict';
    var root = new URL('../', document.currentScript.src).href;
    var version = new URL(document.currentScript.src).searchParams.get('v') || '';
    require.config({baseUrl: root, urlArgs: version ? 'v=' + version : '', paths: {
        d3: 'vendor/d3.min',
        math: 'vendor/math.min',
        plotly: 'vendor/plotly-2.27.0.min',
        'filter_mathjaxloader/loader': 'amd/mathjaxloader.min',
        'qtype_numericaljps/jps/mathPlotWidgetLegacy': 'amd/mathPlotWidgetLegacy.min',
        'qtype_numericaljps/jps/mathPlotWidgetSafe': 'amd/mathPlotWidgetSafe.min',
        'qtype_numericaljps/jps/iframePlotRenderer': 'amd/iframePlotRenderer.min',
        'qtype_numericaljps/jps/plotFullscreen': 'amd/plotFullscreen.min'
    }});
    function showError(host, error) {
        host.textContent = String(error.message || error);
        console.error('Example plot failed to render.', error);
    }

    document.querySelectorAll('.example-chart').forEach(function (host) {
        var id = host.id.replace('example-plot-', '');
        var payload = document.getElementById('example-figure-' + id);
        if (!payload) { return; }
        var example;
        try {
            example = JSON.parse(payload.textContent);
        } catch (error) {
            showError(host, error);
            return;
        }
        // Load each engine independently so Plotly cannot delay MathPlot curves.
        if (example.plot.engine === 'mathplot') {
            require(['qtype_numericaljps/jps/mathPlotWidgetSafe'], function (MathPlotWidget) {
                try {
                    new MathPlotWidget(host, example.plot.definition, example.scope || {});
                } catch (error) { showError(host, error); }
            }, function (error) { showError(host, error); });
        } else if (example.plot.engine === 'plotly') {
            require(['plotly'], function (Plotly) {
                var figure = example.plot.definition.figure;
                Plotly.newPlot(host, figure.data, figure.layout, figure.config)
                    .catch(function (error) { showError(host, error); });
            }, function (error) { showError(host, error); });
        } else if (example.plot.engine === 'iframe') {
            require(['qtype_numericaljps/jps/iframePlotRenderer'], function (IframePlotRenderer) {
                try {
                    IframePlotRenderer.render(host, example.plot.definition);
                } catch (error) { showError(host, error); }
            }, function (error) { showError(host, error); });
        }
    });
}());
