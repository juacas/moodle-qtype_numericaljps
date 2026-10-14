define(['qtype_numericaljps/jps/mathPlotWidgetLegacy'], function(MathPlotWidget) {
    'use strict';

    const render = function(container, definition) {
        return new MathPlotWidget(container, definition || {});
    };

    const destroy = function(container) {
        if (!container) { return; }
        container.innerHTML = '';
    };

    return {
        render: render,
        destroy: destroy
    };
});
