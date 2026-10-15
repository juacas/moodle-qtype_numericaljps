define(['qtype_numericaljps/jps/plotCodeController'], function(PlotCodeController) {
    'use strict';

    const PLOTLY_CDN_URL = 'https://cdn.plot.ly/plotly-2.27.0.min.js';
    let plotlyPromise = null;

    /**
     * Load Plotly through RequireJS using the absolute CDN URL.
     *
     * Plotly 2.x is a UMD bundle. In Moodle, RequireJS is already present, so the
     * bundle detects define.amd and registers itself as an anonymous AMD module
     * instead of assigning window.Plotly. Loading the script manually therefore
     * leaves window.Plotly undefined.
     *
     * Using the absolute URL as the RequireJS module id lets RequireJS associate
     * Plotly's anonymous define() with that URL, while avoiding Moodle's handling
     * of the bare module name "plotly" through lib/requirejs.php.
     *
     * @returns {Promise<Object>} Plotly API object.
     */
    const loadPlotly = function() {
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
        let plotHost = container;

        if (isJpsEditor()) {
            container.innerHTML = '';
            const toolbar = document.createElement('div');
            toolbar.className = 'jps-plotly-prototype-toolbar';
            toolbar.style.textAlign = 'right';
            toolbar.style.padding = '0 0 .25rem 0';

            const editButton = document.createElement('button');
            editButton.type = 'button';
            editButton.className = 'btn btn-sm btn-outline-secondary';
            editButton.textContent = 'Edit Plotly';
            editButton.title = 'Edit this Plotly definition and write changes back to JPScript';
            toolbar.appendChild(editButton);

            plotHost = document.createElement('div');
            plotHost.className = 'jps-plotly-host';
            plotHost.style.width = '100%';
            plotHost.style.minHeight = '300px';
            container.append(toolbar, plotHost);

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

            editButton.onclick = function() {
                PlotCodeController.editResolvedPlot(definition, undefined, applyPreview).catch(function(error) {
                    console.error('Unable to edit Plotly definition.', error);
                    window.alert(error.message);
                });
            };
        }

        await Plotly.newPlot(plotHost, figure.data, figure.layout, figure.config);
        if (figure.frames.length && typeof Plotly.addFrames === 'function') {
            await Plotly.addFrames(plotHost, figure.frames);
        }

        return {
            engine: 'plotly',
            instance: plotHost,
            destroy: function() {
                Plotly.purge(plotHost);
                if (plotHost !== container) {
                    container.innerHTML = '';
                }
            }
        };
    };

    const destroy = async function(container) {
        if (!container) { return; }
        const Plotly = await loadPlotly();
        const host = container.querySelector('.jps-plotly-host') || container;
        Plotly.purge(host);
        if (host !== container) {
            container.innerHTML = '';
        }
    };

    return {
        render: render,
        destroy: destroy,
        getFigure: getFigure,
        isJpsEditor: isJpsEditor,
        loadPlotly: loadPlotly
    };
});
