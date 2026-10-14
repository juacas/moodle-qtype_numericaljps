define([], function() {
    'use strict';

    const loadPlotly = function() {
        return new Promise(function(resolve, reject) {
            require(['plotly'], function(Plotly) {
                resolve(Plotly);
            }, reject);
        });
    };

    const getFigure = function(definition) {
        const figure = (definition && definition.figure) ? definition.figure : definition || {};
        return {
            data: Array.isArray(figure.data) ? figure.data : [],
            layout: figure.layout || {},
            config: figure.config || {}
        };
    };

    const render = async function(container, definition) {
        const Plotly = await loadPlotly();
        const figure = getFigure(definition);
        await Plotly.newPlot(container, figure.data, figure.layout, figure.config);
        return {
            engine: 'plotly',
            instance: container,
            destroy: function() {
                Plotly.purge(container);
            }
        };
    };

    const destroy = async function(container) {
        const Plotly = await loadPlotly();
        Plotly.purge(container);
    };

    return {
        render: render,
        destroy: destroy,
        getFigure: getFigure
    };
});
