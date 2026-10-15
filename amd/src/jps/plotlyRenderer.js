define(['qtype_numericaljps/jps/plotCodeController'], function(PlotCodeController) {
    'use strict';

    const PLOTLY_CDN_URL = 'https://cdn.plot.ly/plotly-2.27.0.min.js';
    let plotlyPromise = null;

    const loadPlotly = function() {
        if (window.JPSPlotlyRuntime && typeof window.JPSPlotlyRuntime.newPlot === 'function') {
            return Promise.resolve(window.JPSPlotlyRuntime);
        }
        if (plotlyPromise) {
            return plotlyPromise;
        }

        plotlyPromise = new Promise(function(resolve, reject) {
            if (typeof require !== 'function') {
                plotlyPromise = null;
                reject(new Error('RequireJS is not available to load Plotly.'));
                return;
            }

            require([PLOTLY_CDN_URL], function(Plotly) {
                if (Plotly && typeof Plotly.newPlot === 'function') {
                    // Shared runtime consumed by the Webpack Chart Editor bundle.
                    // charteditor/webpack.config.js externalizes plotly.js/dist/plotly
                    // as this global to avoid bundling Plotly twice.
                    window.JPSPlotlyRuntime = Plotly;
                    resolve(Plotly);
                    return;
                }
                plotlyPromise = null;
                reject(new Error('Plotly AMD module loaded but did not expose the expected API.'));
            }, function(error) {
                plotlyPromise = null;
                reject(error);
            });
        });

        return plotlyPromise;
    };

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
        const Plotly = await loadPlotly();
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
        const Plotly = await loadPlotly();
        Plotly.purge(container);
    };

    return {
        render: render,
        destroy: destroy,
        getFigure: getFigure,
        isJpsEditor: isJpsEditor,
        loadPlotly: loadPlotly
    };
});