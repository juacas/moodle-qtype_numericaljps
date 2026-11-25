define([
    'qtype_numericaljps/jps/mathPlotWidgetSafe',
    'qtype_numericaljps/jps/iframePlotRenderer',
    'qtype_numericaljps/jps/plotFullscreen'
], function (MathPlotWidget, IframePlotRenderer, PlotFullscreen) {
    'use strict';
    const instances = new WeakMap();

    const render = function (container, definition, functionScope, functionDefinitions) {
        destroy(container);
        if (definition && definition.type === 'iframe') {
            return IframePlotRenderer.render(container, definition);
        }
        const suppliedDefinitions =
            Array.isArray(functionDefinitions) && functionDefinitions.length ? functionDefinitions : null;
        const embeddedDefinitions = Array.isArray(definition && definition.jpsFunctionDefinitions)
            ? definition.jpsFunctionDefinitions
            : [];
        const renderDefinition = Object.assign({}, definition || {}, {
            jpsFunctionDefinitions: suppliedDefinitions || embeddedDefinitions
        });
        const widget = new MathPlotWidget(container, renderDefinition, functionScope || {});
        let dimensions;
        PlotFullscreen.attach(container, (expanded) => {
            if (expanded) {
                dimensions = {width: widget.opts.width, height: widget.opts.height};
                widget.opts.width = 'auto';
                widget.opts.height = 'auto';
            } else if (dimensions) {
                widget.opts.width = dimensions.width;
                widget.opts.height = dimensions.height;
                dimensions = null;
            }
            widget.render();
        });
        instances.set(container, widget);
        return widget;
    };

    const destroy = function (container) {
        if (!container) {
            return;
        }
        const widget = instances.get(container);
        if (widget && widget._resizeObserver) {
            widget._resizeObserver.disconnect();
        }
        instances.delete(container);
        PlotFullscreen.destroy(container);
        IframePlotRenderer.destroy(container);
    };

    return {
        render: render,
        destroy: destroy
    };
});
