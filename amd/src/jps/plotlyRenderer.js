// This file is part of Moodle - https://moodle.org/.
//
// Moodle is free software: you can redistribute it and/or modify
// it under the terms of the GNU General Public License as published by
// the Free Software Foundation, either version 3 of the License, or
// (at your option) any later version.
//
// Moodle is distributed in the hope that it will be useful,
// but WITHOUT ANY WARRANTY; without even the implied warranty of
// MERCHANTABILITY or FITNESS FOR A PARTICULAR PURPOSE.  See the
// GNU General Public License for more details.
//
// You should have received a copy of the GNU General Public License
// along with Moodle.  If not, see <https://www.gnu.org/licenses/>.

/**
 * JPScript editor and plot support.
 *
 * @module     qtype_numericaljps/jps/plotlyRenderer
 * @copyright  2026 Juan Pablo de Castro <juan.pablo.de.castro@gmail.com>
 * @license    http://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later
 */
define([
    'qtype_numericaljps/jps/plotCodeController',
    'qtype_numericaljps/jps/plotlyRuntime',
    'qtype_numericaljps/jps/plotFullscreen'
], function (PlotCodeController, PlotlyRuntime, PlotFullscreen) {
    'use strict';

    const isIsoDateTime = (value) =>
        typeof value === 'string' &&
        /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d+)?(?:Z|[+-]\d{2}:?\d{2})$/.test(value) &&
        Number.isFinite(Date.parse(value));

    const getFigure = function (definition) {
        const figure = definition && definition.figure ? definition.figure : definition || {};
        const layout = Object.assign({}, figure.layout || {});
        const data = (Array.isArray(figure.data) ? figure.data : []).map((trace) =>
            Object.assign({}, trace, Array.isArray(trace.x) ? {x: trace.x.slice()} : {})
        );
        data.forEach((trace) => {
            if (!Array.isArray(trace.x)) {
                return;
            }
            const axisId = typeof trace.xaxis === 'string' ? trace.xaxis : 'x';
            const axisKey = axisId === 'x' ? 'xaxis' : 'xaxis' + axisId.slice(1);
            const axis = Object.assign({}, layout[axisKey] || {});
            const hasIsoDate = trace.x.some(isIsoDateTime);
            if (axis.type === 'date' || hasIsoDate) {
                axis.type = 'date';
                // JPScript timestamps use seconds; Plotly date coordinates use milliseconds.
                trace.x = trace.x.map((value) => (typeof value === 'number' ? value * 1000 : value));
                layout[axisKey] = axis;
            }
        });
        const title = typeof layout.title === 'string' ? {text: layout.title} : layout.title;
        return {
            data,
            layout: Object.assign({}, layout, {
                margin: Object.assign({}, layout.margin || {}, {
                    l: 65,
                    r: 45,
                    b: 30,
                    t: 45,
                    autoexpand: true
                }),
                title: title
                    ? Object.assign({}, title, {
                          yref: 'paper',
                          y: 1,
                          yanchor: 'bottom',
                          automargin: false
                      })
                    : title,
                xaxis: Object.assign({}, layout.xaxis || {}, {automargin: true}),
                yaxis: Object.assign({}, layout.yaxis || {}, {automargin: true})
            }),
            config: Object.assign({}, figure.config || {}, {responsive: true, displaylogo: false}),
            frames: Array.isArray(figure.frames) ? figure.frames : []
        };
    };

    const isJpsEditor = function () {
        return document.body && document.body.classList.contains('jps-editor-page');
    };

    const render = async function (container, definition, index) {
        const Plotly = await PlotlyRuntime.load();
        const figure = getFigure(definition);
        const plotHost = container;

        PlotFullscreen.destroy(plotHost);
        await Plotly.newPlot(plotHost, figure.data, figure.layout, figure.config);
        if (figure.frames.length && typeof Plotly.addFrames === 'function') {
            await Plotly.addFrames(plotHost, figure.frames);
        }
        const originalSize = {
            width: figure.layout.width,
            height: figure.layout.height,
            autosize: figure.layout.autosize
        };
        PlotFullscreen.attach(
            plotHost,
            (expanded) => {
                const size = expanded
                    ? {
                          width: plotHost.clientWidth || window.innerWidth || 800,
                          height: plotHost.clientHeight || window.innerHeight || 600,
                          autosize: false
                      }
                    : {
                          width: originalSize.width === undefined ? null : originalSize.width,
                          height: originalSize.height === undefined ? null : originalSize.height,
                          autosize: originalSize.autosize === undefined ? true : originalSize.autosize
                      };
                const resized =
                    typeof Plotly.relayout === 'function' ? Plotly.relayout(plotHost, size) : Promise.resolve();
                Promise.resolve(resized)
                    .then(() => {
                        if (Plotly.Plots && typeof Plotly.Plots.resize === 'function') {
                            return Plotly.Plots.resize(plotHost);
                        }
                        return null;
                    })
                    .catch((error) => window.console.warn('Unable to resize Plotly plot.', error));
            },
            'left'
        );

        if (isJpsEditor()) {
            const applyPreview = function (nextFigure) {
                definition.figure = nextFigure;
                const preview = getFigure(nextFigure);
                Plotly.react(plotHost, preview.data, preview.layout, preview.config);
            };
            PlotCodeController.registerResolvedPlot(definition, applyPreview, index);
        }

        return {
            engine: 'plotly',
            instance: plotHost,
            destroy: function () {
                PlotFullscreen.destroy(plotHost);
                Plotly.purge(plotHost);
            }
        };
    };

    const destroy = async function (container) {
        if (!container) {
            return;
        }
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
