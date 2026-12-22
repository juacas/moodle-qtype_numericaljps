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
 * @module     qtype_numericaljps/executionchart
 * @copyright  2026 Juan Pablo de Castro <juan.pablo.de.castro@gmail.com>
 * @license    http://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later
 */
/** Box plots for site-wide and per-context JPScript execution times. */
define(['qtype_numericaljps/jps/plotlyRuntime'], function (PlotlyRuntime) {
    'use strict';

    const boxTrace = (name, values, colour) => ({
        type: 'box',
        name,
        x: values,
        orientation: 'h',
        boxpoints: false,
        line: {color: colour},
        hovertemplate: '%{x:.3f} ms<extra>%{fullData.name}</extra>'
    });

    const pointsTrace = (name, values, contextids, failures, colour) => ({
        type: 'scatter',
        mode: 'markers',
        name: name + ' samples',
        x: values,
        y: values.map(() => name),
        customdata: contextids,
        marker: {
            size: 7,
            opacity: 0.72,
            color: values.map((value, index) => (failures[index] ? '#c62828' : colour)),
            line: {color: values.map((value, index) => (failures[index] ? '#8e0000' : colour)), width: 0.5}
        },
        showlegend: false,
        hovertemplate: '%{x:.3f} ms<extra>' + name + '</extra>'
    });

    /**
     * Build one global box and sample trace plus one pair for every visible context.
     * @param {Object} data Serialized execution measurements.
     * @returns {Object[]} Plotly traces.
     */
    function buildTraces(data) {
        const traces = [
            boxTrace(data.labels.allpoints, data.all, '#6a737b'),
            pointsTrace(data.labels.allpoints, data.all, data.allcontextids, data.allfailed || [], '#6a737b')
        ];
        const colours = ['#0f6cbf', '#357a32', '#ca3120', '#613d7c', '#008196', '#f0ad4e'];
        (data.contexts || []).forEach((context, index) => {
            const colour = colours[index % colours.length];
            traces.push(boxTrace(context.name, context.values, colour));
            traces.push(
                pointsTrace(
                    context.name,
                    context.values,
                    context.values.map(() => context.id),
                    context.failed || [],
                    colour
                )
            );
        });
        return traces;
    }

    /**
     * Scroll from an individual observation to its context row.
     * @param {number|string} contextid Saved context identifier.
     * @returns {void}
     */
    function revealContext(contextid) {
        const id = Number(contextid);
        if (!Number.isInteger(id) || id <= 0) {
            return;
        }
        const button = document.querySelector('[data-jps-context-id="' + id + '"]');
        if (!button) {
            return;
        }
        const row = button.closest('tr') || button;
        row.scrollIntoView({behavior: 'smooth', block: 'center'});
        row.classList.add('table-primary');
        window.setTimeout(() => row.classList.remove('table-primary'), 1800);
        button.focus({preventScroll: true});
    }

    /** @returns {Promise<void>} Resolves when the chart has been rendered. */
    async function init() {
        const chart = document.querySelector('[data-jps-execution-chart]');
        if (!chart) {
            return;
        }
        const data = JSON.parse(chart.dataset.jpsExecutionChart);
        const traces = buildTraces(data);
        const Plotly = await PlotlyRuntime.load();
        await Plotly.newPlot(
            chart,
            traces,
            {
                title: {text: data.labels.title},
                height: Math.max(380, 125 + ((data.contexts || []).length + 1) * 36),
                margin: {l: 180, r: 25, t: 55, b: 60, autoexpand: true},
                showlegend: false,
                xaxis: {title: {text: data.labels.axis}, rangemode: 'tozero', automargin: true},
                yaxis: {automargin: true},
                hovermode: 'closest'
            },
            {responsive: true, displaylogo: false}
        );
        if (typeof chart.on === 'function') {
            chart.on('plotly_click', (event) => revealContext(event.points && event.points[0]?.customdata));
        }
    }

    return {init, buildTraces, revealContext};
});
