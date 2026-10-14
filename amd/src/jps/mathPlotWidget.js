define([
    'qtype_numericaljps/jps/mathPlotWidgetLegacy',
    'qtype_numericaljps/jps/plotlyRenderer'
], function(MathPlotWidgetLegacy, plotlyRenderer) {
    'use strict';

    /**
     * Backwards-compatible facade used by the existing IDE.
     * Legacy definitions (no engine or engine=mathplot) are rendered synchronously
     * with the original MathPlotWidget implementation. Plotly definitions are
     * delegated to the Plotly renderer and therefore return a Promise.
     *
     * @param {HTMLElement} container Plot container.
     * @param {Object} options Plot definition.
     * @returns {Object|Promise<Object>} Renderer instance or render promise.
     */
    function MathPlotWidget(container, options) {
        const definition = options || {};
        const engine = definition.engine ? String(definition.engine).toLowerCase() : 'mathplot';

        if (engine === 'mathplot') {
            return new MathPlotWidgetLegacy(container, definition);
        }
        if (engine === 'plotly') {
            return plotlyRenderer.render(container, definition);
        }
        throw new Error('Unknown plot engine: ' + engine);
    }

    return MathPlotWidget;
});
