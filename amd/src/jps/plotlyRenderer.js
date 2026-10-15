define(['qtype_numericaljps/jps/plotlyChartEditorAdapter'], function(EditorAdapter) {
    'use strict';

    const PLOTLY_CDN_URL = 'https://cdn.plot.ly/plotly-2.27.0.min.js';
    let plotlyPromise = null;

    /**
     * Load Plotly as a plain browser script instead of an AMD dependency.
     * Moodle routes bare RequireJS module names through requirejs.php, so
     * require(['plotly']) does not reliably resolve an external UMD bundle.
     *
     * @returns {Promise<Object>} window.Plotly
     */
    const loadPlotly = function() {
        if (window.Plotly) {
            return Promise.resolve(window.Plotly);
        }
        if (plotlyPromise) {
            return plotlyPromise;
        }

        plotlyPromise = new Promise(function(resolve, reject) {
            let script = document.querySelector('script[data-jps-plotly-runtime="1"]');

            const finish = function() {
                if (window.Plotly) {
                    resolve(window.Plotly);
                } else {
                    plotlyPromise = null;
                    reject(new Error('Plotly script loaded but window.Plotly is not available.'));
                }
            };

            if (script) {
                if (script.dataset.loaded === '1') {
                    finish();
                    return;
                }
                script.addEventListener('load', finish, {once: true});
                script.addEventListener('error', function() {
                    plotlyPromise = null;
                    reject(new Error('Unable to load Plotly runtime.'));
                }, {once: true});
                return;
            }

            script = document.createElement('script');
            script.src = PLOTLY_CDN_URL;
            script.async = true;
            script.dataset.jpsPlotlyRuntime = '1';
            script.addEventListener('load', function() {
                script.dataset.loaded = '1';
                finish();
            }, {once: true});
            script.addEventListener('error', function() {
                plotlyPromise = null;
                reject(new Error('Unable to load Plotly runtime from ' + PLOTLY_CDN_URL));
            }, {once: true});
            document.head.appendChild(script);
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
            editButton.title = 'Open the Plotly visual editor prototype';
            toolbar.appendChild(editButton);

            plotHost = document.createElement('div');
            plotHost.className = 'jps-plotly-host';
            plotHost.style.width = '100%';
            plotHost.style.minHeight = '300px';
            container.append(toolbar, plotHost);

            editButton.onclick = function() {
                EditorAdapter.open(definition, function(nextFigure) {
                    definition.figure = nextFigure;
                    Plotly.react(
                        plotHost,
                        nextFigure.data || [],
                        nextFigure.layout || {},
                        nextFigure.config || {}
                    );
                }).catch(function(error) {
                    console.error('Unable to open Plotly chart editor prototype.', error);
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
