define(['qtype_numericaljps/jps/plotlyChartEditorAdapter'], function(EditorAdapter) {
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
                    // Keep the plot usable even when the optional editor bundle has not been built.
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
        isJpsEditor: isJpsEditor
    };
});
