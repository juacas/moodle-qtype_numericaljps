/**
 * MathPlotWidget.js
 * Plotting library developed ad-hoc for numericaljps question type.
 * It is based on d3.js and math.js libraries.
 * It is used to render plots in the JPScript IDE and in the question preview.
 * It is also used to render plots in the question attempt page, but only for legacy plot definitions (engine=mathplot).
 * New plot definitions (engine=plotly) are rendered with Plotly library.
 * @module qtype_numericaljps/jps/mathPlotWidget
 * @copyright 2025 Juan Pablo de Castro <juan.pablo.de.castro@gmail.com>
 */
define([
    'qtype_numericaljps/jps/mathPlotRenderer',
    'qtype_numericaljps/jps/plotlyRenderer',
    'qtype_numericaljps/jps/iframePlotRenderer'
], function (mathPlotRenderer, plotlyRenderer, iframePlotRenderer) {
    'use strict';

    /**
     * Backwards-compatible facade used by the existing IDE.
     * Legacy definitions (no engine or engine=mathplot) are rendered synchronously
     * with the original MathPlotWidget implementation. Plotly definitions are
     * delegated to the Plotly renderer and therefore return a Promise.
     *
     * @param {HTMLElement} container Plot container.
     * @param {Object} options Plot definition.
     * @param {number} index Position in plotdefs when rendered in the IDE.
     * @param {Object<string, number>} functionScope Real scalar variables used by function expressions.
     * @returns {Object|Promise<Object>} Renderer instance or render promise.
     */
    function MathPlotWidget(container, options, index, functionScope) {
        const definition = options || {};
        const engine = definition.engine ? String(definition.engine).toLowerCase() : 'mathplot';

        if (engine === 'mathplot') {
            if (definition.type === 'iframe') {
                return iframePlotRenderer.render(container, definition);
            }
            return mathPlotRenderer.render(container, definition, functionScope);
        }
        if (engine === 'plotly') {
            return plotlyRenderer.render(container, definition, index);
        }
        if (engine === 'iframe') {
            return iframePlotRenderer.render(container, definition);
        }
        throw new Error('Unknown plot engine: ' + engine);
    }

    return MathPlotWidget;
});
