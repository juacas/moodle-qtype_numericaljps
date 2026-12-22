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
 * @module     qtype_numericaljps/jps/mathPlotRenderer
 * @copyright  2026 Juan Pablo de Castro <juan.pablo.de.castro@gmail.com>
 * @license    http://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later
 */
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
