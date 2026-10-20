define([
    'qtype_numericaljps/jps/plotCodeController',
    'qtype_numericaljps/jps/plotlyRuntime',
    'qtype_numericaljps/jps/plotFullscreen'
], function(PlotCodeController, PlotlyRuntime, PlotFullscreen) {
    'use strict';

    const getFigure = function(definition) {
        const figure = (definition && definition.figure) ? definition.figure : definition || {};
        const layout = figure.layout || {};
        const title = typeof layout.title === 'string' ? {text: layout.title} : layout.title;
        return {
            data: Array.isArray(figure.data) ? figure.data : [],
            layout: Object.assign({}, layout, {
                margin: Object.assign({}, layout.margin || {}, {
                    l: 65, r: 45, b: 30, t: 45, autoexpand: true
                }),
                title: title ? Object.assign({}, title, {
                    yref: 'paper', y: 1, yanchor: 'bottom', automargin: false
                }) : title,
                xaxis: Object.assign({}, layout.xaxis || {}, {automargin: true}),
                yaxis: Object.assign({}, layout.yaxis || {}, {automargin: true})
            }),
            config: Object.assign({}, figure.config || {}, {responsive: true, displaylogo: false}),
            frames: Array.isArray(figure.frames) ? figure.frames : []
        };
    };

    const isJpsEditor = function() {
        return document.body && document.body.id === 'jpsEditorBody';
    };

    const render = async function(container, definition, index) {
        const Plotly = await PlotlyRuntime.load();
        const figure = getFigure(definition);
        const plotHost = container;

        PlotFullscreen.destroy(plotHost);
        await Plotly.newPlot(plotHost, figure.data, figure.layout, figure.config);
        if (figure.frames.length && typeof Plotly.addFrames === 'function') {
            await Plotly.addFrames(plotHost, figure.frames);
        }
        PlotFullscreen.attach(plotHost, () => {
            if (Plotly.Plots && typeof Plotly.Plots.resize === 'function') {
                Plotly.Plots.resize(plotHost);
            }
        }, 'left');

        if (isJpsEditor()) {
            const applyPreview = function(nextFigure) {
                definition.figure = nextFigure;
                const preview = getFigure(nextFigure);
                Plotly.react(
                    plotHost,
                    preview.data,
                    preview.layout,
                    preview.config
                );
            };
            PlotCodeController.registerResolvedPlot(definition, applyPreview, index);
        }

        return {
            engine: 'plotly',
            instance: plotHost,
            destroy: function() {
                PlotFullscreen.destroy(plotHost);
                Plotly.purge(plotHost);
            }
        };
    };

    const destroy = async function(container) {
        if (!container) { return; }
        const Plotly = await PlotlyRuntime.load();
        PlotFullscreen.destroy(container);
        Plotly.purge(container);
    };

    return {
        render: render,
        destroy: destroy,
        getFigure: getFigure,
        isJpsEditor: isJpsEditor,
        loadPlotly: PlotlyRuntime.load
    };
});
