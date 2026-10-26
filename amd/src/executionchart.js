/** Box plots for site-wide and per-context JPScript execution times. */
define(['qtype_numericaljps/jps/plotlyRuntime'], function(PlotlyRuntime) {
    'use strict';

    const trace = (name, values, contextids, colour) => ({
        type: 'box',
        name,
        x: values,
        customdata: contextids,
        orientation: 'h',
        boxpoints: 'all',
        jitter: 0.35,
        pointpos: 0,
        marker: {size: 6, opacity: 0.65, color: colour},
        line: {color: colour},
        hovertemplate: '%{x:.3f} ms<extra>%{fullData.name}</extra>'
    });

    /** Build one global trace and one trace for every context visible in the table. */
    function buildTraces(data) {
        const traces = [trace(data.labels.allpoints, data.all, data.allcontextids, '#6a737b')];
        const colours = ['#0f6cbf', '#357a32', '#ca3120', '#613d7c', '#008196', '#f0ad4e'];
        (data.contexts || []).forEach((context, index) => {
            traces.push(trace(context.name, context.values,
                context.values.map(() => context.id), colours[index % colours.length]));
        });
        return traces;
    }

    /** Scroll from an individual observation to its context row. */
    function revealContext(contextid) {
        const id = Number(contextid);
        if (!Number.isInteger(id) || id <= 0) { return; }
        const button = document.querySelector('[data-jps-context-id="' + id + '"]');
        if (!button) { return; }
        const row = button.closest('tr') || button;
        row.scrollIntoView({behavior: 'smooth', block: 'center'});
        row.classList.add('table-primary');
        window.setTimeout(() => row.classList.remove('table-primary'), 1800);
        button.focus({preventScroll: true});
    }

    async function init() {
        const chart = document.querySelector('[data-jps-execution-chart]');
        if (!chart) { return; }
        const data = JSON.parse(chart.dataset.jpsExecutionChart);
        const traces = buildTraces(data);
        const Plotly = await PlotlyRuntime.load();
        await Plotly.newPlot(chart, traces, {
            title: {text: data.labels.title},
            height: Math.max(380, 125 + traces.length * 36),
            margin: {l: 180, r: 25, t: 55, b: 60, autoexpand: true},
            showlegend: false,
            xaxis: {title: {text: data.labels.axis}, rangemode: 'tozero', automargin: true},
            yaxis: {automargin: true},
            hovermode: 'closest'
        }, {responsive: true, displaylogo: false});
        if (typeof chart.on === 'function') {
            chart.on('plotly_click', event => revealContext(event.points && event.points[0]?.customdata));
        }
    }

    return {init, buildTraces, revealContext};
});
