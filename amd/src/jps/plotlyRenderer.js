define([
    'qtype_numericaljps/jps/plotCodeController',
    'qtype_numericaljps/jps/plotlyRuntime'
], function(PlotCodeController, PlotlyRuntime) {
    'use strict';

    const getFigure = function(definition) {
        const figure = (definition && definition.figure) ? definition.figure : definition || {};
        return {
            data: Array.isArray(figure.data) ? figure.data : [],
            layout: figure.layout || {},
            config: figure.config || {},
            frames: Array.isArray(figure.frames) ? figure.frames : []
        };
    };

    const isJpsEditor = function() {
        return document.body && document.body.id === 'jpsEditorBody';
    };

    const render = async function(container, definition) {
        const Plotly = await PlotlyRuntime.load();
        const figure = getFigure(definition);
        const plotHost = container;

        await Plotly.newPlot(plotHost, figure.data, figure.layout, figure.config);
        if (figure.frames.length && typeof Plotly.addFrames === 'function') {
            await Plotly.addFrames(plotHost, figure.frames);
        }

        if (isJpsEditor()) {
            const applyPreview = function(nextFigure) {
                definition.figure = nextFigure;
                Plotly.react(
                    plotHost,
                    nextFigure.data || [],
                    nextFigure.layout || {},
                    nextFigure.config || {}
                );
            };
            PlotCodeController.registerResolvedPlot(definition, applyPreview);
        }

        return {
            engine: 'plotly',
            instance: plotHost,
            destroy: function() {
                Plotly.purge(plotHost);
            }
        };
    };

    const destroy = async function(container) {
        if (!container) { return; }
        const Plotly = await PlotlyRuntime.load();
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
