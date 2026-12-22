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
 * @module     qtype_numericaljps/jps/mathPlotWidgetLegacy
 * @copyright  2026 Juan Pablo de Castro <juan.pablo.de.castro@gmail.com>
 * @license    http://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later
 */
/**
 * MathPlotWidgetLegacy.js
 * @copyright 2025 Juan Pablo de Castro <juan.pablo.de.castro@gmail.com>
 */
define(['d3', 'math', 'filter_mathjaxloader/loader'], function (d3, math, MathJaxLoader) {
    'use strict';
    /**
     * MathPlotWidget class for rendering 2D plots with D3.js
     * @param {HTMLElement} container - The container element for the plot
     * @param {Object} options - Configuration options for the plot
     * @param {Object<string, number>} functionScope - Read-only real scalar scope for function expressions
     */
    function MathPlotWidget(container, options, functionScope) {
        this.container = d3.select(container);
        this.functionScope = functionScope && typeof functionScope === 'object' ? functionScope : {};
        this.functionErrors = [];
        this.functionDefinitions = Array.isArray(options && options.jpsFunctionDefinitions)
            ? options.jpsFunctionDefinitions
            : [];
        this._latexRenderGeneration = 0;
        this.opts = Object.assign(
            {
                width: 600,
                height: 400,
                backgroundColor: '#fff',
                margin: {top: 20, right: 30, bottom: 40, left: 50},
                xDomain: null,
                yDomain: null,
                initialFrame: null,
                autoScale: false,
                forceAspectRatio: false, // Boolean|number Force aspect ratio based on domains or given ratio
                showGrid: true,
                gridTickSize: null, // [xStep, yStep] separación en unidades de datos
                axes: {
                    xLabel: 'x',
                    xType: 'auto', // 'auto', 'number' or 'date'
                    xDateFormat: '%Y-%m-%d', // D3 time-format string when X contains timestamps
                    yLabel: 'y',
                    style: 'frame',
                    color: '#000',
                    width: 1,
                    lineStyle: 'solid',
                    font: '12px sans-serif',
                    labelColor: '#000'
                },
                highlightAxes: false,
                highlightAxesColor: 'black',
                highlightAxesWidth: 2,
                highlightAxesOpacity: 1,
                enableZoomPan: false,
                zoomScaleExtent: [0.5, 20],
                showCursorReadout: false,
                cursorFormatter: null,
                samples: [],
                piecewiseFunctions: [],
                showPointLabels: true,
                legendPosition: 'none'
            },
            options
        );

        // Merge axes options with defaults
        this.opts.axes = Object.assign(
            {
                xLabel: 'x',
                xType: 'auto',
                xDateFormat: '%Y-%m-%d',
                yLabel: 'y',
                style: 'frame',
                color: '#000',
                width: 1,
                lineStyle: 'solid',
                font: '12px sans-serif',
                labelColor: '#000'
            },
            this.opts.axes || {}
        );

        var axesOpts = this.opts.axes;
        if (Array.isArray(axesOpts.xDomain)) {
            this.opts.xDomain = axesOpts.xDomain.slice();
        }
        if (Array.isArray(axesOpts.yDomain)) {
            this.opts.yDomain = axesOpts.yDomain.slice();
        }
        if (typeof axesOpts.autoScale === 'boolean') {
            this.opts.autoScale = axesOpts.autoScale;
        }
        if (axesOpts.forceAspectRatio !== undefined) {
            this.opts.forceAspectRatio = axesOpts.forceAspectRatio;
        }
        if (Array.isArray(axesOpts.gridTickSize)) {
            this.opts.gridTickSize = axesOpts.gridTickSize.slice();
        }
        this._initSvg();
        this._setupZoom();
        // Observe container size changes when using auto sizing
        var self = this;
        this._resizeScheduled = false;
        if (typeof ResizeObserver !== 'undefined') {
            this._resizeObserver = new ResizeObserver(function () {
                if (self.opts.width === 'auto' || self.opts.height === 'auto') {
                    if (!self._resizeScheduled) {
                        self._resizeScheduled = true;
                        requestAnimationFrame(function () {
                            self._resizeScheduled = false;
                            try {
                                self.render();
                            } catch (e) {
                                /* Swallow errors during resize */
                            }
                        });
                    }
                }
            });
            var node = this.container.node();
            if (node) {
                this._resizeObserver.observe(node);
            }
        }
        this.render();
    }

    MathPlotWidget.prototype._initSvg = function () {
        this.svg = this.container.append('svg').style('display', 'block');

        this.defs = this.svg.append('defs');
        this.clipId = 'mpw-clip-' + Math.random().toString(36).slice(2);
        this.clipRect = this.defs
            .append('clipPath')
            .attr('id', this.clipId)
            .append('rect')
            .attr('x', -1) // Allow strokes on borders
            .attr('y', -1)
            .attr('width', 0)
            .attr('height', 0);

        this.gPlot = this.svg.append('g');

        this.gGrid = this.gPlot
            .append('g')
            .attr('class', 'grid')
            .attr('clip-path', 'url(#' + this.clipId + ')');

        this.gAxes = this.gPlot.append('g').attr('class', 'axes');
        this.gAxesClipped = this.gAxes
            .append('g')
            .attr('class', 'axes-clipped')
            .attr('clip-path', 'url(#' + this.clipId + ')');
        this.gAxesLabels = this.gAxes.append('g').attr('class', 'axes-labels');

        this.gFunctions = this.gPlot
            .append('g')
            .attr('class', 'functions')
            .attr('clip-path', 'url(#' + this.clipId + ')');

        this.gSamples = this.gPlot
            .append('g')
            .attr('class', 'samples')
            .attr('clip-path', 'url(#' + this.clipId + ')');

        // The legend is anchored to the plot viewport, so it must not be clipped
        // or move when the data is zoomed and panned.
        this.gLegend = this.gPlot.append('g').attr('class', 'mathplot-legend');
    };

    MathPlotWidget.prototype._updateDimensions = function () {
        var containerNode = this.container.node();
        var w = this.opts.width;
        var h = this.opts.height;

        var widthAuto = w === 'auto';
        var heightAuto = h === 'auto';

        if (widthAuto) {
            w = containerNode ? containerNode.getBoundingClientRect().width : 600;
        }
        if (heightAuto) {
            h = containerNode ? containerNode.getBoundingClientRect().height : 400;
        }

        this.width = w;
        this.height = h;
        this.innerWidth = this.width - this.opts.margin.left - this.opts.margin.right;
        this.innerHeight = this.height - this.opts.margin.top - this.opts.margin.bottom;

        // Store original inner dimensions before aspect ratio adjustment
        this.originalInnerWidth = this.innerWidth;
        this.originalInnerHeight = this.innerHeight;

        if (this.clipRect) {
            this.clipRect
                .attr('width', this.originalInnerWidth + 2) // Extend clip area
                .attr('height', this.originalInnerHeight + 2);
        }

        this.svg
            .attr('width', this.width)
            .attr('height', this.height)
            .style('background-color', this.opts.backgroundColor || '#fff');

        // If user requested auto sizing, prefer CSS 100% so the SVG follows container
        if (widthAuto) {
            this.svg.style('width', '100%');
        } else {
            this.svg.style('width', null);
        }
        if (heightAuto) {
            this.svg.style('height', '100%');
        } else {
            this.svg.style('height', null);
        }

        this.gPlot.attr('transform', 'translate(' + this.opts.margin.left + ',' + this.opts.margin.top + ')');
    };

    MathPlotWidget.prototype._adjustScalesForAspectRatio = function () {
        if (!this.opts.forceAspectRatio || !this.currentXDomain || !this.currentYDomain) {
            return;
        }

        var xRange = this.currentXDomain[1] - this.currentXDomain[0];
        var yRange = this.currentYDomain[1] - this.currentYDomain[0];

        if (xRange <= 0 || yRange <= 0) {
            return;
        }

        var dataAspect = xRange / yRange;

        var screenAspect;
        if (typeof this.opts.forceAspectRatio === 'number') {
            screenAspect = this.opts.forceAspectRatio / dataAspect;
        } else {
            // Calculate current screen aspect ratio
            screenAspect = this.originalInnerWidth / this.originalInnerHeight;
        }

        // Adjust domains to match screen aspect while maintaining scale
        if (Math.abs(dataAspect - screenAspect) > 0.001) {
            var xCenter = (this.currentXDomain[0] + this.currentXDomain[1]) / 2;
            var yCenter = (this.currentYDomain[0] + this.currentYDomain[1]) / 2;

            if (screenAspect > dataAspect) {
                // Screen is wider: expand X domain
                var newXRange = yRange * screenAspect;
                this.currentXDomain = [xCenter - newXRange / 2, xCenter + newXRange / 2];
            } else {
                // Screen is taller: expand Y domain
                var newYRange = xRange / screenAspect;
                this.currentYDomain = [yCenter - newYRange / 2, yCenter + newYRange / 2];
            }
        }
    };

    MathPlotWidget.prototype.render = function () {
        this.opts = this._resolveNumericExpressions(this.opts);
        this.opts.axes = this.opts.axes || {xType: 'auto'};
        this.opts.samples = this.opts.samples || [];
        this.opts.piecewiseFunctions = this.opts.piecewiseFunctions || [];
        this.dateXAxis =
            this.opts.axes.xType === 'date' || (this.opts.axes.xType !== 'number' && this._hasDateCoordinates());
        var frame = this.opts.initialFrame || {};
        var autoScaleX =
            this.opts.autoScaleX === undefined ? Boolean(this.opts.autoScale) : Boolean(this.opts.autoScaleX);
        var autoScaleY =
            this.opts.autoScaleY === undefined ? Boolean(this.opts.autoScale) : Boolean(this.opts.autoScaleY);
        // Legacy definitions used xDomain/yDomain as the initial view. Keep that
        // fallback when an explicit initialFrame has not been saved yet.
        var fixedXDomain = (frame.xDomain || this.opts.xDomain || [-5, 5]).map(function (value) {
            if (value === null || value === undefined || value === '') {
                return value;
            }
            return this.dateXAxis ? this._xCoordinate(value) : Number(value);
        }, this);
        var domains = this._computeDomains(autoScaleX ? null : fixedXDomain);
        var xDomain = autoScaleX ? domains.xDomain || fixedXDomain : fixedXDomain;
        this.currentXDomain = xDomain.map(function (value) {
            if (value === null || value === undefined || value === '') {
                return value;
            }
            return this.dateXAxis ? this._xCoordinate(value) : Number(value);
        }, this);
        this.currentYDomain = autoScaleY
            ? domains.yDomain || frame.yDomain || this.opts.yDomain || [-5, 5]
            : frame.yDomain || this.opts.yDomain || [-5, 5];

        this._updateDimensions();

        // Adjust domains to maintain aspect ratio if needed
        this._adjustScalesForAspectRatio();

        // Create scales with adjusted dimensions
        this.xScale = d3.scaleLinear().domain(this.currentXDomain).range([0, this.originalInnerWidth]);

        this.yScale = d3.scaleLinear().domain(this.currentYDomain).range([this.originalInnerHeight, 0]);

        // Store original scales for zoom
        this.xScaleOriginal = this.xScale.copy();
        this.yScaleOriginal = this.yScale.copy();
        this.svg.property('__zoom', d3.zoomIdentity);

        this._drawGrid();

        this._drawAxes();
        this._drawFunctions();
        this._drawSamples();
        this._drawLegend();
        this._renderLatexTexts();

        if (this.opts.showCursorReadout && !this.cursorGroup) {
            this._setupCursorReadout();
        }
    };

    /**
     * Resolve numeric literal expressions against only the scalar scope attached to this plot.
     * @param {Object} definition Plot definition to resolve.
     * @returns {Object} Definition with numeric expressions evaluated.
     */
    MathPlotWidget.prototype._resolveNumericExpressions = function (definition) {
        var numericKeys = [
            'x',
            'y',
            'x_data',
            'y_data',
            'width',
            'height',
            'step',
            'samples',
            'size',
            'gridTickSize',
            'xDomain',
            'yDomain',
            'domain',
            'zoomScaleExtent',
            'forceAspectRatio',
            'top',
            'right',
            'bottom',
            'left',
            'highlightAxesWidth',
            'highlightAxesOpacity',
            'opacity'
        ];
        var numericKeySet = Object.create(null);
        numericKeys.forEach(function (key) {
            numericKeySet[key] = true;
        });
        var scope = {};
        Object.keys(this.functionScope || {}).forEach(function (name) {
            if (typeof this.functionScope[name] === 'number' && isFinite(this.functionScope[name])) {
                scope[name] = this.functionScope[name];
            }
        }, this);
        var resolve = function (value, key) {
            if (Array.isArray(value)) {
                return value.map(function (child) {
                    return resolve(child, key);
                });
            }
            if (value && typeof value === 'object') {
                var copy = {};
                Object.keys(value).forEach(function (childKey) {
                    copy[childKey] = resolve(value[childKey], childKey);
                });
                return copy;
            }
            if (
                numericKeySet[key] &&
                typeof value === 'string' &&
                value.trim() !== '' &&
                value !== 'auto' &&
                !/^\d{4}-\d\d-\d\d(?:T|$)/.test(value)
            ) {
                var result = math.evaluate(value, scope);
                if (typeof result !== 'number' || !isFinite(result)) {
                    throw new Error('La expresión numérica «' + value + '» no produce un número real finito.');
                }
                return result;
            }
            return value;
        };
        return resolve(definition, '');
    };

    /**
     * Return true for an ISO 8601 date or date-time string.
     * @param {string} value Value to check.
     * @returns {boolean} Whether the value is an ISO date or date-time.
     */
    MathPlotWidget.prototype._isIsoDateTime = function (value) {
        return (
            typeof value === 'string' &&
            /^\d{4}-\d{2}-\d{2}(?:T\d{2}:\d{2}:\d{2}(?:\.\d+)?(?:Z|[+-]\d{2}:?\d{2}))?$/.test(value) &&
            Number.isFinite(Date.parse(value))
        );
    };

    /**
     * Convert ISO dates or native Date values to Unix seconds for the linear plot scale.
     * @param {string|number|Date} value X coordinate.
     * @returns {number} X coordinate in Unix seconds or numeric units.
     */
    MathPlotWidget.prototype._xCoordinate = function (value) {
        if (this._isIsoDateTime(value)) {
            return Date.parse(value) / 1000;
        }
        if (value instanceof Date) {
            return value.getTime() / 1000;
        }
        return Number(value);
    };

    /** Detect date-valued X coordinates before domains and scales are computed. */
    MathPlotWidget.prototype._hasDateCoordinates = function () {
        var found = false;
        var initialXDomain = this.opts.initialFrame && this.opts.initialFrame.xDomain;
        if (
            Array.isArray(initialXDomain) &&
            initialXDomain.some(function (value) {
                return this._isIsoDateTime(value);
            }, this)
        ) {
            return true;
        }
        if (
            Array.isArray(this.opts.xDomain) &&
            this.opts.xDomain.some(function (value) {
                return this._isIsoDateTime(value);
            }, this)
        ) {
            return true;
        }
        this.opts.samples.forEach(function (sample) {
            if (found) {
                return;
            }
            if (
                Array.isArray(sample.points) &&
                sample.points.some(function (point) {
                    return this._isIsoDateTime(point && point.x);
                }, this)
            ) {
                found = true;
                return;
            }
            if (
                Array.isArray(sample.x_data) &&
                sample.x_data.some(function (value) {
                    return this._isIsoDateTime(value);
                }, this)
            ) {
                found = true;
            }
        }, this);
        return found;
    };

    /**
     * Format a Unix-seconds tick using the configured D3 time format.
     * @param {number} value Tick value in Unix seconds.
     * @returns {string} Formatted tick label.
     */
    MathPlotWidget.prototype._formatXTick = function (value) {
        if (!this.dateXAxis) {
            return this._formatScaledTick(value, 'x');
        }
        var format = this.opts.axes.xDateFormat || '%Y-%m-%d';
        return d3.timeFormat(format)(new Date(Number(value) * 1000));
    };

    /**
     * Return a power-of-1000 scale exponent for one visible axis.
     * @param {string} axis Axis name, x or y.
     * @returns {number} Exponent to display, or zero for unscaled values.
     */
    MathPlotWidget.prototype._axisScaleExponent = function (axis) {
        if (axis === 'x' && this.dateXAxis) {
            return 0;
        }
        var scale = axis === 'x' ? this.xScale : this.yScale;
        if (!scale || typeof scale.domain !== 'function') {
            return 0;
        }
        var domain = scale.domain().map(Number);
        var magnitude = Math.max(Math.abs(domain[0]), Math.abs(domain[1]));
        if (!isFinite(magnitude) || magnitude === 0) {
            return 0;
        }
        var exponent = Math.floor(Math.log(magnitude) / Math.LN10 / 3) * 3;
        exponent = Math.max(-321, Math.min(306, exponent));
        return exponent >= 3 || exponent <= -3 ? exponent : 0;
    };

    /**
     * Format one tick in the selected 10^3 units, preserving useful tick precision.
     * @param {number} value Tick value in data coordinates.
     * @param {string} axis Axis name, x or y.
     * @returns {string} Scaled tick label.
     */
    MathPlotWidget.prototype._formatScaledTick = function (value, axis) {
        var exponent = this._axisScaleExponent(axis);
        var scaled = Number(value) / Math.pow(10, exponent);
        var scale = axis === 'x' ? this.xScale : this.yScale;
        var ticks = scale && typeof scale.ticks === 'function' ? scale.ticks() : [];
        var step = 0;
        for (var i = 1; i < ticks.length; i++) {
            var difference = Math.abs((Number(ticks[i]) - Number(ticks[i - 1])) / Math.pow(10, exponent));
            if (difference > 0 && isFinite(difference)) {
                step = difference;
                break;
            }
        }
        var precision = 0;
        if (step > 0) {
            var stepText = String(Number(step.toPrecision(6)));
            if (stepText.indexOf('e') >= 0) {
                precision = Math.max(0, Math.min(10, -Number(stepText.split('e')[1])));
            } else if (stepText.indexOf('.') >= 0) {
                precision = Math.max(0, Math.min(10, stepText.length - stepText.indexOf('.') - 1));
            }
        }
        var result = Number(scaled.toFixed(precision));
        return String(Object.is(result, -0) ? 0 : result);
    };

    /**
     * Add the scale factor beside an axis endpoint.
     * @param {Object} parent D3 selection receiving the label.
     * @param {string} axis Axis name, x or y.
     * @param {number} x Label horizontal position.
     * @param {number} y Label vertical position.
     * @param {string} anchor SVG text anchor.
     * @returns {void} No return value.
     */
    MathPlotWidget.prototype._appendAxisScaleFactor = function (parent, axis, x, y, anchor) {
        var exponent = this._axisScaleExponent(axis);
        if (!exponent) {
            return;
        }
        var label = parent
            .append('text')
            .attr('class', 'axis-scale-factor axis-scale-factor-' + axis)
            .attr('x', x)
            .attr('y', y)
            .attr('text-anchor', anchor || 'middle')
            .style('font-size', '11px')
            .style('fill', this.opts.axes.labelColor || this.opts.axes.color || '#000');
        label.append('tspan').text('×10');
        label.append('tspan').attr('baseline-shift', 'super').style('font-size', '8px').text(String(exponent));
    };

    /**
     * Append a scale factor to an existing axis-label text node.
     * @param {Object} label D3 text selection for the axis label.
     * @param {string} axis Axis name, x or y.
     * @returns {void} No return value.
     */
    MathPlotWidget.prototype._appendAxisScaleFactorToLabel = function (label, axis) {
        var exponent = this._axisScaleExponent(axis);
        if (!exponent) {
            return;
        }
        label.append('tspan').text(' ×10');
        label.append('tspan').attr('baseline-shift', 'super').style('font-size', '8px').text(String(exponent));
    };

    /**
     * Return the contents of an inline LaTeX marker, or null for ordinary text.
     * Only a complete \(...\) value is interpreted so normal labels containing
     * backslashes remain unchanged.
     * @param {*} value Configured plot label.
     * @returns {?string} LaTeX source without delimiters.
     */
    MathPlotWidget.prototype._latexSource = function (value) {
        if (typeof value !== 'string') {
            return null;
        }
        var match = value.match(/^\s*\\\(([\s\S]*)\\\)\s*$/);
        return match ? match[1] : null;
    };

    /**
     * Set SVG text and mark complete \(...\) labels for deferred MathJax rendering.
     * @param {Object} label D3 SVG text selection.
     * @param {*} value Configured label.
     * @returns {Object} The supplied selection.
     */
    MathPlotWidget.prototype._setPlotText = function (label, value) {
        var text = value === null || value === undefined ? '' : String(value);
        var hasLatex = /\\\([\s\S]*?\\\)/.test(text);
        label.text(hasLatex ? text.replace(/\\\(([\s\S]*?)\\\)/g, '$1') : text);
        if (hasLatex) {
            label.attr('data-jps-latex', text);
        }
        return label;
    };

    /**
     * Set an axis label and its engineering-units multiplier as one SVG text element.
     * Keeping both parts in one node lets SVG measure and position them together.
     * @param {Object} label D3 text selection for the axis label.
     * @param {string} text Configured axis label.
     * @param {string} axis Axis name, x or y.
     * @returns {Object} The supplied label selection.
     */
    MathPlotWidget.prototype._setAxisLabel = function (label, text, axis) {
        var latex = this._latexSource(text);
        var exponent = this._axisScaleExponent(axis);
        if (latex !== null) {
            if (exponent) {
                latex += '\\;\\times 10^{' + exponent + '}';
            }
            this._setPlotText(label, '\\(' + latex + '\\)');
            return label;
        }
        if (/\\\([\s\S]*?\\\)/.test(String(text || ''))) {
            var mixedText = String(text || '');
            if (exponent) {
                mixedText += ' \\(\\times 10^{' + exponent + '}\\)';
            }
            this._setPlotText(label, mixedText);
            return label;
        }
        this._setPlotText(label, text || '');
        this._appendAxisScaleFactorToLabel(label, axis);
        return label;
    };

    /**
     * Replace marked SVG text nodes with MathJax CHTML held by SVG foreignObject.
     * The original remains as a readable fallback until typesetting succeeds.
     * @returns {void} No return value.
     */
    MathPlotWidget.prototype._renderLatexTexts = function () {
        var svgNode = this.svg && this.svg.node ? this.svg.node() : null;
        if (!svgNode || !MathJaxLoader || typeof MathJaxLoader.loadMathJax !== 'function') {
            return;
        }
        var textNodes = svgNode.querySelectorAll('text[data-jps-latex]');
        if (!textNodes.length) {
            return;
        }
        var generation = ++this._latexRenderGeneration;
        var self = this;
        MathJaxLoader.loadMathJax()
            .then(function () {
                if (!window.MathJax || typeof window.MathJax.typesetPromise !== 'function') {
                    return null;
                }
                Array.prototype.forEach.call(textNodes, function (textNode) {
                    if (!textNode.isConnected || generation !== self._latexRenderGeneration) {
                        return;
                    }
                    self._replaceTextWithLatex(textNode, generation);
                });
                return null;
            })
            .catch(function () {
                // Keep the readable SVG fallback when MathJax is unavailable.
            });
    };

    /**
     * Typeset one marked SVG text node and replace it after measuring the output.
     * @param {SVGTextElement} textNode Source SVG text node.
     * @param {number} generation Render generation used to discard stale promises.
     * @returns {void} No return value.
     */
    MathPlotWidget.prototype._replaceTextWithLatex = function (textNode, generation) {
        var namespace = 'http://www.w3.org/2000/svg';
        var foreign = document.createElementNS(namespace, 'foreignObject');
        var div = document.createElement('div');
        var latex = textNode.getAttribute('data-jps-latex') || '';
        var anchor = textNode.getAttribute('text-anchor') || textNode.style.textAnchor || 'start';
        var x = Number(textNode.getAttribute('x')) || 0;
        var y = Number(textNode.getAttribute('y')) || 0;
        var initialWidth = Math.max(200, this.originalInnerWidth || 600);
        var initialHeight = 80;

        foreign.setAttribute('x', String(x));
        foreign.setAttribute('y', String(y - initialHeight * 0.75));
        foreign.setAttribute('width', String(initialWidth));
        foreign.setAttribute('height', String(initialHeight));
        foreign.setAttribute('class', ((textNode.getAttribute('class') || '') + ' jps-math-latex').trim());
        if (textNode.getAttribute('transform')) {
            foreign.setAttribute('transform', textNode.getAttribute('transform'));
        }
        div.setAttribute('xmlns', 'http://www.w3.org/1999/xhtml');
        div.style.display = 'inline-block';
        div.style.whiteSpace = 'nowrap';
        div.style.lineHeight = '1';
        div.style.font = textNode.style.font || window.getComputedStyle(textNode).font;
        div.style.color = textNode.style.fill || textNode.getAttribute('fill') || '#000';
        div.textContent = latex;
        foreign.appendChild(div);
        textNode.parentNode.insertBefore(foreign, textNode.nextSibling);

        var self = this;
        window.MathJax.typesetPromise([div])
            .then(function () {
                if (!foreign.isConnected || generation !== self._latexRenderGeneration) {
                    foreign.remove();
                    return null;
                }
                var bounds = div.getBoundingClientRect();
                var width = Math.max(1, Math.ceil(bounds.width));
                var height = Math.max(1, Math.ceil(bounds.height));
                var adjustedX = x;
                if (anchor === 'middle') {
                    adjustedX -= width / 2;
                } else if (anchor === 'end') {
                    adjustedX -= width;
                }
                foreign.setAttribute('x', String(adjustedX));
                foreign.setAttribute('y', String(y - height * 0.78));
                foreign.setAttribute('width', String(width + 2));
                foreign.setAttribute('height', String(height + 2));
                textNode.remove();
                return null;
            })
            .catch(function () {
                foreign.remove();
            });
    };

    MathPlotWidget.prototype._setupZoom = function () {
        var self = this;
        if (!this.opts.enableZoomPan) {
            return;
        }

        this.zoom = d3
            .zoom()
            .scaleExtent(this.opts.zoomScaleExtent)
            .on('zoom', function (event) {
                self._onZoom(event);
            });
        // Wheel and touch gestures are handled here so each can select an axis.
        if (typeof this.zoom.filter === 'function') {
            this.zoom.filter(function (event) {
                return event.type !== 'wheel' && !/^touch/.test(event.type);
            });
        }

        // Apply zoom to svg
        this.svg.call(this.zoom);
        this.svg.on('wheel.axiszoom', function (event) {
            self._onAxisWheel(event);
        });
        if (typeof this.svg.style === 'function') {
            this.svg.style('touch-action', 'none');
        }
        this._installTouchHandlers();
    };

    /**
     * Zoom one axis around the pointer. Shift+wheel selects X; regular wheel selects Y.
     * @param {WheelEvent} event Native wheel event.
     * @returns {void} No return value.
     */
    MathPlotWidget.prototype._onAxisWheel = function (event) {
        if (!this.opts.enableZoomPan || !this.xScale || !this.yScale) {
            return;
        }
        event.preventDefault();
        var node = this.svg.node();
        var rect = node.getBoundingClientRect();
        var point =
            typeof d3.pointer === 'function'
                ? d3.pointer(event, node)
                : [event.clientX - rect.left, event.clientY - rect.top];
        if (typeof d3.pointer !== 'function' && rect.width && rect.height) {
            point[0] *= this.width / rect.width;
            point[1] *= this.height / rect.height;
        }
        var axis = event.shiftKey ? 'x' : 'y';
        var scale = axis === 'x' ? this.xScale : this.yScale;
        var offset = axis === 'x' ? point[0] - this.opts.margin.left : point[1] - this.opts.margin.top;
        var pixel =
            axis === 'x'
                ? Math.max(0, Math.min(this.originalInnerWidth, offset))
                : Math.max(0, Math.min(this.originalInnerHeight, offset));
        var anchor = scale.invert(pixel);
        var delta = Number(event.deltaY || 0) || Number(event.deltaX || 0);
        var factor = Math.exp(delta * 0.002);
        if (!isFinite(factor) || factor <= 0) {
            return;
        }

        this._applyAxisZoom(axis, factor, anchor);
    };

    /**
     * Zoom one axis around a data-coordinate anchor.
     * @param {string} axis Axis to scale, x or y.
     * @param {number} factor Domain multiplier below one zooms in.
     * @param {number} anchor Data coordinate kept under the gesture center.
     * @returns {void} No return value.
     */
    MathPlotWidget.prototype._applyAxisZoom = function (axis, factor, anchor) {
        /**
         * Scale a numeric interval around a data-coordinate anchor.
         * @param {number[]} domain Current ascending interval.
         * @param {number} value Anchor data coordinate.
         * @returns {number[]} Scaled interval.
         */
        function zoomDomain(domain, value) {
            return [value + (domain[0] - value) * factor, value + (domain[1] - value) * factor];
        }
        if (axis === 'x') {
            this.currentXDomain = this._constrainAxisDomain(zoomDomain(this.currentXDomain, anchor), 'x');
        } else {
            this.currentYDomain = this._constrainAxisDomain(zoomDomain(this.currentYDomain, anchor), 'y');
        }

        // A 1:1 plot keeps equal data scale on both axes for axis-selective zoom.
        if (this.opts.forceAspectRatio) {
            if (axis === 'x') {
                const xSpan = this.currentXDomain[1] - this.currentXDomain[0];
                const yCenter = (this.currentYDomain[0] + this.currentYDomain[1]) / 2;
                const desiredYSpan = (xSpan * this.originalInnerHeight) / this.originalInnerWidth;
                this.currentYDomain = this._constrainAxisDomain(
                    [yCenter - desiredYSpan / 2, yCenter + desiredYSpan / 2],
                    'y'
                );
            } else {
                const ySpan = this.currentYDomain[1] - this.currentYDomain[0];
                const xCenter = (this.currentXDomain[0] + this.currentXDomain[1]) / 2;
                const desiredXSpan = (ySpan * this.originalInnerWidth) / this.originalInnerHeight;
                this.currentXDomain = this._constrainAxisDomain(
                    [xCenter - desiredXSpan / 2, xCenter + desiredXSpan / 2],
                    'x'
                );
            }
        }

        this.xScale.domain(this.currentXDomain);
        this.yScale.domain(this.currentYDomain);
        // Rebase D3's transform so the next pan or pinch starts from the new view.
        this.svg.property('__zoom', d3.zoomIdentity);
        this.xScaleOriginal = this.xScale.copy();
        this.yScaleOriginal = this.yScale.copy();
        this._drawGrid();
        this._drawAxes();
        this._drawFunctions();
        this._drawSamples();
        this._renderLatexTexts();
        this._notifyViewChange();
    };

    /**
     * Install native touch handlers for one-finger panning and axis-selective two-finger zoom.
     * @returns {void} No return value.
     */
    MathPlotWidget.prototype._installTouchHandlers = function () {
        var node = this.svg && typeof this.svg.node === 'function' ? this.svg.node() : null;
        if (!node) {
            return;
        }
        this._removeTouchHandlers();
        var self = this;
        this._touchStartHandler = function (event) {
            self._onTouchStart(event);
        };
        this._touchMoveHandler = function (event) {
            self._onTouchMove(event);
        };
        this._touchEndHandler = function (event) {
            self._onTouchEnd(event);
        };
        node.addEventListener('touchstart', this._touchStartHandler, {passive: false});
        node.addEventListener('touchmove', this._touchMoveHandler, {passive: false});
        node.addEventListener('touchend', this._touchEndHandler, {passive: false});
        node.addEventListener('touchcancel', this._touchEndHandler, {passive: false});
    };

    /**
     * Remove native touch handlers installed by this widget.
     * @returns {void} No return value.
     */
    MathPlotWidget.prototype._removeTouchHandlers = function () {
        var node = this.svg && typeof this.svg.node === 'function' ? this.svg.node() : null;
        if (!node || !this._touchStartHandler) {
            return;
        }
        node.removeEventListener('touchstart', this._touchStartHandler);
        node.removeEventListener('touchmove', this._touchMoveHandler);
        node.removeEventListener('touchend', this._touchEndHandler);
        node.removeEventListener('touchcancel', this._touchEndHandler);
        this._touchStartHandler = null;
        this._touchMoveHandler = null;
        this._touchEndHandler = null;
    };

    /**
     * Convert a touch point to local coordinates inside the plot area.
     * @param {Touch} touch Browser touch point.
     * @returns {number[]} Local X and Y pixel coordinates.
     */
    MathPlotWidget.prototype._touchPoint = function (touch) {
        var node = this.svg.node();
        var point;
        if (typeof d3.pointer === 'function') {
            point = d3.pointer(touch, node);
        } else {
            var rect = node.getBoundingClientRect();
            point = [touch.clientX - rect.left, touch.clientY - rect.top];
            if (rect.width && rect.height) {
                point[0] *= this.width / rect.width;
                point[1] *= this.height / rect.height;
            }
        }
        return [point[0] - this.opts.margin.left, point[1] - this.opts.margin.top];
    };

    /**
     * Begin a native touch gesture. Two-finger pinch axis is selected by its dominant separation change.
     * @param {TouchEvent} event Native touch event.
     * @returns {void} No return value.
     */
    MathPlotWidget.prototype._onTouchStart = function (event) {
        if (!this.opts.enableZoomPan || !this.xScale || !this.yScale || !event.touches.length) {
            return;
        }
        if (event.cancelable) {
            event.preventDefault();
        }
        if (event.touches.length >= 2) {
            var first = event.touches[0];
            var second = event.touches[1];
            var pointA = this._touchPoint(first);
            var pointB = this._touchPoint(second);
            this._touchGesture = {
                type: 'pinch',
                ids: [first.identifier, second.identifier],
                xDistance: Math.abs(pointB[0] - pointA[0]),
                yDistance: Math.abs(pointB[1] - pointA[1]),
                midpoint: [(pointA[0] + pointB[0]) / 2, (pointA[1] + pointB[1]) / 2],
                xDomain: this.currentXDomain.slice(),
                yDomain: this.currentYDomain.slice(),
                xScale: this.xScale.copy(),
                yScale: this.yScale.copy(),
                axis: null
            };
            return;
        }
        var touch = event.touches[0];
        this._touchGesture = {
            type: 'pan',
            id: touch.identifier,
            point: this._touchPoint(touch),
            xDomain: this.currentXDomain.slice(),
            yDomain: this.currentYDomain.slice(),
            xScale: this.xScale.copy(),
            yScale: this.yScale.copy()
        };
    };

    /**
     * Apply touch panning or a horizontal-X/vertical-Y two-finger pinch.
     * @param {TouchEvent} event Native touch event.
     * @returns {void} No return value.
     */
    MathPlotWidget.prototype._onTouchMove = function (event) {
        var gesture = this._touchGesture;
        if (!this.opts.enableZoomPan || !gesture || !event.touches.length) {
            return;
        }
        if (event.cancelable) {
            event.preventDefault();
        }
        if (gesture.type === 'pinch') {
            var first;
            var second;
            Array.prototype.forEach.call(event.touches, function (touch) {
                if (touch.identifier === gesture.ids[0]) {
                    first = touch;
                }
                if (touch.identifier === gesture.ids[1]) {
                    second = touch;
                }
            });
            if (!first || !second) {
                return;
            }
            var pointA = this._touchPoint(first);
            var pointB = this._touchPoint(second);
            var currentXDistance = Math.abs(pointB[0] - pointA[0]);
            var currentYDistance = Math.abs(pointB[1] - pointA[1]);
            if (!gesture.axis) {
                var xChange =
                    gesture.xDistance >= 8 ? Math.abs(currentXDistance - gesture.xDistance) / gesture.xDistance : 0;
                var yChange =
                    gesture.yDistance >= 8 ? Math.abs(currentYDistance - gesture.yDistance) / gesture.yDistance : 0;
                if (Math.max(xChange, yChange) < 0.02) {
                    return;
                }
                gesture.axis = xChange > yChange ? 'x' : 'y';
                if (
                    (gesture.axis === 'x' && gesture.xDistance < 8) ||
                    (gesture.axis === 'y' && gesture.yDistance < 8)
                ) {
                    return;
                }
            }
            var axis = gesture.axis;
            var originalDistance = axis === 'x' ? gesture.xDistance : gesture.yDistance;
            var currentDistance = axis === 'x' ? currentXDistance : currentYDistance;
            if (currentDistance < 1) {
                return;
            }
            var factor = originalDistance / currentDistance;
            var pixel = axis === 'x' ? gesture.midpoint[0] : gesture.midpoint[1];
            var scale = axis === 'x' ? gesture.xScale : gesture.yScale;
            var anchor = scale.invert(pixel);
            this.currentXDomain = gesture.xDomain.slice();
            this.currentYDomain = gesture.yDomain.slice();
            this.xScale.domain(this.currentXDomain);
            this.yScale.domain(this.currentYDomain);
            this._applyAxisZoom(axis, factor, anchor);
            // Keep the gesture's original scales and domains as the reference, so
            // repeated touchmove events do not compound the same distance delta.
            return;
        }

        var activeTouch;
        Array.prototype.forEach.call(event.touches, function (touch) {
            if (touch.identifier === gesture.id) {
                activeTouch = touch;
            }
        });
        if (!activeTouch) {
            return;
        }
        var currentPoint = this._touchPoint(activeTouch);
        var xShift = gesture.xScale.invert(gesture.point[0]) - gesture.xScale.invert(currentPoint[0]);
        var yShift = gesture.yScale.invert(gesture.point[1]) - gesture.yScale.invert(currentPoint[1]);
        this.currentXDomain = this._constrainAxisDomain(
            [gesture.xDomain[0] + xShift, gesture.xDomain[1] + xShift],
            'x'
        );
        this.currentYDomain = this._constrainAxisDomain(
            [gesture.yDomain[0] + yShift, gesture.yDomain[1] + yShift],
            'y'
        );
        this.xScale.domain(this.currentXDomain);
        this.yScale.domain(this.currentYDomain);
        this._redrawAfterTouch();
    };

    /**
     * End touch gestures and continue a remaining one-finger drag as a pan.
     * @param {TouchEvent} event Native touch event.
     * @returns {void} No return value.
     */
    MathPlotWidget.prototype._onTouchEnd = function (event) {
        if (!this._touchGesture) {
            return;
        }
        if (event.cancelable) {
            event.preventDefault();
        }
        if (event.touches.length === 1) {
            var touch = event.touches[0];
            this._touchGesture = {
                type: 'pan',
                id: touch.identifier,
                point: this._touchPoint(touch),
                xDomain: this.currentXDomain.slice(),
                yDomain: this.currentYDomain.slice(),
                xScale: this.xScale.copy(),
                yScale: this.yScale.copy()
            };
        } else if (!event.touches.length) {
            this._touchGesture = null;
        }
    };

    /**
     * Redraw the plot after a native touch gesture updates its visible domains.
     * @returns {void} No return value.
     */
    MathPlotWidget.prototype._redrawAfterTouch = function () {
        this.xScaleOriginal = this.xScale.copy();
        this.yScaleOriginal = this.yScale.copy();
        this.svg.property('__zoom', d3.zoomIdentity);
        this._drawGrid();
        this._drawAxes();
        this._drawFunctions();
        this._drawSamples();
        this._renderLatexTexts();
        this._notifyViewChange();
    };

    /**
     * Keep a domain within the configured interactive limits without changing its span.
     * @param {number[]} domain Candidate lower and upper values.
     * @param {string} axis Axis name, X or Y.
     * @returns {number[]} Constrained ascending domain.
     */
    MathPlotWidget.prototype._constrainAxisDomain = function (domain, axis) {
        var next = domain.slice().sort(function (a, b) {
            return a - b;
        });
        var limit = this._getZoomLimit(axis);
        if (!limit) {
            return next;
        }
        var span = next[1] - next[0];
        var allowed = limit[1] - limit[0];
        if (isFinite(allowed) && span >= allowed) {
            return limit.slice();
        }
        if (isFinite(limit[0]) && next[0] < limit[0]) {
            next[0] = limit[0];
            next[1] = next[0] + span;
        }
        if (isFinite(limit[1]) && next[1] > limit[1]) {
            next[1] = limit[1];
            next[0] = next[1] - span;
        }
        return next;
    };

    /** Notify the editor about the current visible axes after user interaction. */
    MathPlotWidget.prototype._notifyViewChange = function () {
        if (typeof this.opts.onViewChange !== 'function' || !this.currentXDomain || !this.currentYDomain) {
            return;
        }
        this.opts.onViewChange({
            xDomain: this.currentXDomain.slice(),
            yDomain: this.currentYDomain.slice()
        });
    };

    MathPlotWidget.prototype._onZoom = function (event) {
        var t = this._constrainZoomTransform(event.transform);
        if (t !== event.transform) {
            this.svg.call(this.zoom.transform, t);
            return;
        }

        // Update current domains based on transform
        this.currentXDomain = t.rescaleX(this.xScaleOriginal).domain();
        this.currentYDomain = t.rescaleY(this.yScaleOriginal).domain();

        // Update scales with new domains
        this.xScale.domain(this.currentXDomain);
        this.yScale.domain(this.currentYDomain);

        // Redraw
        this._drawGrid();
        this._drawAxes();
        this._drawFunctions();
        this._drawSamples();
        this._renderLatexTexts();
        this._notifyViewChange();
    };

    /**
     * Keep the interactive view within configured data-domain limits.
     * @param {Object} transform D3 zoom transform.
     * @returns {Object} Original or constrained transform.
     */
    MathPlotWidget.prototype._constrainZoomTransform = function (transform) {
        var xLimit = this._getZoomLimit('x');
        var yLimit = this._getZoomLimit('y');
        if (!xLimit && !yLimit) {
            return transform;
        }

        var k = transform.k;
        if (xLimit) {
            k = Math.max(
                k,
                (this.xScaleOriginal.domain()[1] - this.xScaleOriginal.domain()[0]) / (xLimit[1] - xLimit[0])
            );
        }
        if (yLimit) {
            k = Math.max(
                k,
                (this.yScaleOriginal.domain()[1] - this.yScaleOriginal.domain()[0]) / (yLimit[1] - yLimit[0])
            );
        }
        var x = transform.rescaleX(this.xScaleOriginal).domain();
        var y = transform.rescaleY(this.yScaleOriginal).domain();
        if (k !== transform.k) {
            var xCenter = (x[0] + x[1]) / 2;
            var yCenter = (y[0] + y[1]) / 2;
            var xWidth = (this.xScaleOriginal.domain()[1] - this.xScaleOriginal.domain()[0]) / k;
            var yWidth = (this.yScaleOriginal.domain()[1] - this.yScaleOriginal.domain()[0]) / k;
            x = [xCenter - xWidth / 2, xCenter + xWidth / 2];
            y = [yCenter - yWidth / 2, yCenter + yWidth / 2];
        }
        var bounds = [
            [x, xLimit],
            [y, yLimit]
        ];
        bounds.forEach(function (entry) {
            var domain = entry[0];
            var limit = entry[1];
            if (!limit) {
                return;
            }
            var width = domain[1] - domain[0];
            var allowed = limit[1] - limit[0];
            if (isFinite(allowed) && width > allowed) {
                domain[0] = limit[0];
                domain[1] = limit[1];
            } else if (isFinite(limit[0]) && domain[0] < limit[0]) {
                domain[1] += limit[0] - domain[0];
                domain[0] = limit[0];
            } else if (isFinite(limit[1]) && domain[1] > limit[1]) {
                domain[0] -= domain[1] - limit[1];
                domain[1] = limit[1];
            }
        });
        var nextX = -k * this.xScaleOriginal(x[0]);
        var nextY = this.originalInnerHeight - k * this.yScaleOriginal(y[0]);
        if (
            Math.abs(k - transform.k) < 1e-10 &&
            Math.abs(nextX - transform.x) < 1e-7 &&
            Math.abs(nextY - transform.y) < 1e-7
        ) {
            return transform;
        }
        return d3.zoomIdentity.translate(nextX, nextY).scale(k);
    };

    /**
     * Return a configured axis interaction limit as ascending numeric coordinates.
     * @param {string} axis Axis name, X or Y.
     * @returns {number[]|null} Lower and upper interactive limits.
     */
    MathPlotWidget.prototype._getZoomLimit = function (axis) {
        var domain = this.opts[axis + 'Domain'];
        if (!Array.isArray(domain) || domain.length < 2) {
            return null;
        }
        var values = domain.map(function (value) {
            if (value === null || value === undefined || value === '') {
                return null;
            }
            if (axis === 'x' && this.dateXAxis) {
                return this._xCoordinate(value);
            }
            return Number(value);
        }, this);
        if (values[0] === null && values[1] === null) {
            return null;
        }
        values[0] = values[0] === null ? -Infinity : values[0];
        values[1] = values[1] === null ? Infinity : values[1];
        if (
            (values[0] !== -Infinity && !isFinite(values[0])) ||
            (values[1] !== Infinity && !isFinite(values[1])) ||
            values[0] >= values[1]
        ) {
            return null;
        }
        return values;
    };

    MathPlotWidget.prototype._setupCursorReadout = function () {
        var self = this;

        // Remove old if any
        this.svg.selectAll('.cursor-readout-group').remove();

        // Group that moves with cursor
        this.cursorGroup = this.svg.append('g').attr('class', 'cursor-readout-group').style('pointer-events', 'none');

        this.cursorBg = this.cursorGroup
            .append('rect')
            .attr('rx', 3)
            .attr('ry', 3)
            .attr('fill', '#fff')
            .attr('stroke', '#ccc')
            .attr('stroke-width', 1)
            .attr('opacity', 0.9);

        this.cursorText = this.cursorGroup
            .append('text')
            .attr('class', 'cursor-readout-text')
            .attr('x', 4)
            .attr('y', 14)
            .style('font-size', '12px')
            .style('fill', '#000')
            .style('font-family', 'monospace');

        // Mouse move over plot area only
        this.svg.on('mousemove', function (event) {
            var coords = d3.pointer(event, self.gPlot.node());
            var xData = self.xScale.invert(coords[0]);
            var yData = self.yScale.invert(coords[1]);

            // Ignore if outside plot
            if (
                coords[0] < 0 ||
                coords[0] > self.originalInnerWidth ||
                coords[1] < 0 ||
                coords[1] > self.originalInnerHeight
            ) {
                self.cursorGroup.style('display', 'none');
                return;
            }
            self.cursorGroup.style('display', null);

            var txt = self.opts.cursorFormatter
                ? self.opts.cursorFormatter(xData, yData)
                : 'x=' + self._formatXTick(xData) + '  y=' + self._formatScaledTick(yData, 'y');

            self.cursorText.text(txt);

            // Measure text
            var bbox = self.cursorText.node().getBBox();
            self.cursorBg
                .attr('x', 0)
                .attr('y', 0)
                .attr('width', bbox.width + 8)
                .attr('height', bbox.height + 6);

            // Position near cursor with small offset, clamp inside
            var offset = 10;
            var gx = self.opts.margin.left + coords[0] + offset;
            var gy = self.opts.margin.top + coords[1] + offset;

            // Clamp to right/bottom edge
            var maxX = self.opts.margin.left + self.originalInnerWidth - (bbox.width + 8);
            var maxY = self.opts.margin.top + self.originalInnerHeight - (bbox.height + 6);
            if (gx > maxX) {
                gx = maxX;
            }
            if (gy > maxY) {
                gy = maxY;
            }

            self.cursorGroup.attr('transform', 'translate(' + gx + ',' + gy + ')');
        });

        this.svg.on('mouseleave', function () {
            self.cursorGroup.style('display', 'none');
        });
    };

    MathPlotWidget.prototype._computeDomains = function (visibleXDomainOverride) {
        var self = this;
        var xMin = Infinity,
            xMax = -Infinity,
            yMin = Infinity,
            yMax = -Infinity;

        // From samples
        this.opts.samples.forEach(function (sample) {
            // Check points array
            if (sample.points && Array.isArray(sample.points)) {
                sample.points.forEach(function (pt) {
                    var x = self._xCoordinate(pt.x);
                    if (x < xMin) {
                        xMin = x;
                    }
                    if (x > xMax) {
                        xMax = x;
                    }
                    if (pt.y < yMin) {
                        yMin = pt.y;
                    }
                    if (pt.y > yMax) {
                        yMax = pt.y;
                    }
                });
            }

            // Check x_data and y_data arrays
            if (sample.x_data && sample.y_data && Array.isArray(sample.x_data) && Array.isArray(sample.y_data)) {
                var minLen = Math.min(sample.x_data.length, sample.y_data.length);
                for (var i = 0; i < minLen; i++) {
                    var x = self._xCoordinate(sample.x_data[i]);
                    var y = sample.y_data[i];
                    if (x < xMin) {
                        xMin = x;
                    }
                    if (x > xMax) {
                        xMax = x;
                    }
                    if (y < yMin) {
                        yMin = y;
                    }
                    if (y > yMax) {
                        yMax = y;
                    }
                }
            }
        });

        // From piecewise functions
        this.opts.piecewiseFunctions.forEach(function (fn) {
            var d = fn.domain;
            if (!Array.isArray(d)) {
                return;
            }
            var from = d[0] === null || d[0] === '' ? -Infinity : Number(d[0]);
            var to = d[1] === null || d[1] === '' ? Infinity : Number(d[1]);
            // An unbounded function has no finite X extent for autoscaling.
            if (!isFinite(from) || !isFinite(to)) {
                return;
            }
            if (from < xMin) {
                xMin = from;
            }
            if (to > xMax) {
                xMax = to;
            }
        });

        var xDomain = null;
        if (isFinite(xMin) && isFinite(xMax)) {
            var xPad = (xMax - xMin) * 0.1 || 1;
            xDomain = [xMin - xPad, xMax + xPad];
        }

        // Sample function signals over the range that will be visible. Without this,
        // function-only plots fall back to [-5, 5] on Y even when their values are
        // close to zero, so the signal appears flattened against the horizontal axis.
        var visibleXDomain = Array.isArray(visibleXDomainOverride) ? visibleXDomainOverride : xDomain;
        if (!visibleXDomain) {
            var fallbackX = (this.opts.initialFrame && this.opts.initialFrame.xDomain) || this.opts.xDomain || [-5, 5];
            if (
                Array.isArray(fallbackX) &&
                fallbackX.length >= 2 &&
                isFinite(Number(fallbackX[0])) &&
                isFinite(Number(fallbackX[1]))
            ) {
                visibleXDomain = [Number(fallbackX[0]), Number(fallbackX[1])];
            }
        }
        if (visibleXDomain && typeof math.evaluate === 'function') {
            var functionScope = this._buildMathFunctionScope();
            this.opts.piecewiseFunctions.forEach(function (fn) {
                var range = Array.isArray(fn.domain) ? fn.domain : [];
                var from =
                    range[0] === null || range[0] === '' || range[0] === undefined
                        ? visibleXDomain[0]
                        : Number(range[0]);
                var to =
                    range[1] === null || range[1] === '' || range[1] === undefined
                        ? visibleXDomain[1]
                        : Number(range[1]);
                from = Math.max(from, visibleXDomain[0]);
                to = Math.min(to, visibleXDomain[1]);
                if (!isFinite(from) || !isFinite(to) || from > to) {
                    return;
                }

                var interval = Number(fn.step);
                var hasStep = isFinite(interval) && interval > 0;
                var requestedSamples = Number(fn.samples);
                var hasSampleLimit = isFinite(requestedSamples) && requestedSamples > 0;
                var pointsAtStep = hasStep ? Math.floor((to - from) / interval + 1e-10) + 1 : 0;
                var count = hasStep
                    ? Math.min(
                          20000,
                          hasSampleLimit ? Math.min(Math.floor(requestedSamples), pointsAtStep) : pointsAtStep
                      )
                    : Math.min(20000, hasSampleLimit ? Math.max(1, Math.floor(requestedSamples)) : 100);
                if (count < 1) {
                    return;
                }
                for (var index = 0; index < count; index++) {
                    var x = hasStep
                        ? from + index * interval
                        : count === 1
                          ? from
                          : from + ((to - from) * index) / (count - 1);
                    try {
                        functionScope.x = x;
                        var y = math.evaluate(fn.expr, functionScope);
                        if (typeof y === 'number' && isFinite(y)) {
                            if (y < yMin) {
                                yMin = y;
                            }
                            if (y > yMax) {
                                yMax = y;
                            }
                        }
                    } catch (error) {
                        // Function errors are displayed by _drawFunctions; skip invalid
                        // samples here so one broken expression does not block plotting.
                    }
                }
            });
        }

        if (!isFinite(yMin)) {
            yMin = -5;
            yMax = 5;
        }

        var yPad = (yMax - yMin) * 0.1 || 1;

        return {
            xDomain: xDomain,
            yDomain: [yMin - yPad, yMax + yPad]
        };
    };

    /**
     * Collect labeled samples and functions for the plot legend.
     * @returns {Object[]} Legend entries.
     */
    MathPlotWidget.prototype._getLegendEntries = function () {
        var entries = [];
        (this.opts.samples || []).forEach(function (sample) {
            var label = sample.label;
            if (label && typeof label === 'object') {
                label = label.text;
            }
            if (!label) {
                return;
            }
            var style = sample.style || {};
            entries.push({
                label: String(label),
                color: style.color || 'steelblue',
                fill: style.fill || 'none',
                shape: style.shape || 'circle',
                lineStyle: style.lineStyle || 'solid',
                width: style.width || 2,
                type: 'sample'
            });
        });
        (this.opts.piecewiseFunctions || []).forEach(function (fn) {
            if (!fn.label) {
                return;
            }
            entries.push({
                label: String(fn.label),
                color: fn.color || 'steelblue',
                lineStyle: fn.lineStyle || 'solid',
                width: fn.width || 2,
                type: 'function'
            });
        });
        return entries;
    };

    /**
     * Draw a boxed legend in the selected viewport position.
     * @returns {void} No return value.
     */
    MathPlotWidget.prototype._drawLegend = function () {
        if (!this.gLegend) {
            return;
        }
        this.gLegend.selectAll('*').remove();
        var position = this.opts.legendPosition || 'none';
        if (position === 'none') {
            return;
        }
        var entries = this._getLegendEntries();
        if (!entries.length) {
            return;
        }

        var padding = 8;
        var rowHeight = 19;
        var symbolWidth = 28;
        var fontSize = 12;
        var textWidth = entries.reduce(function (max, entry) {
            return Math.max(max, entry.label.length * 7);
        }, 0);
        var boxWidth = Math.min(this.originalInnerWidth - 8, textWidth + symbolWidth + padding * 2);
        var boxHeight = entries.length * rowHeight + padding * 2;
        var x = 4;
        var y = 8;
        if (position === 'header' || position === 'footer') {
            x = Math.max(4, (this.originalInnerWidth - boxWidth) / 2);
        } else {
            x = Math.max(4, this.originalInnerWidth - boxWidth - 8);
        }
        if (position === 'footer') {
            y = Math.max(4, this.originalInnerHeight - boxHeight - 8);
        }

        var self = this;
        /**
         * Keep the legend inside the drawing area.
         * @param {{x: number, y: number}} point Desired position.
         * @returns {{x: number, y: number}} Constrained position.
         */
        function constrain(point) {
            return {
                x: Math.max(0, Math.min(Math.max(0, self.originalInnerWidth - boxWidth), point.x)),
                y: Math.max(0, Math.min(Math.max(0, self.originalInnerHeight - boxHeight), point.y))
            };
        }
        var initial = constrain(this._legendPosition || {x: x, y: y});
        if (this._legendPosition) {
            this._legendPosition = initial;
        }

        var legend = this.gLegend
            .append('g')
            .attr('class', 'mathplot-legend-box')
            .attr('transform', 'translate(' + initial.x + ',' + initial.y + ')')
            .style('cursor', 'grab')
            .style('touch-action', 'none');
        legend.call(
            d3
                .drag()
                .container(this.gPlot.node())
                .subject(function () {
                    return self._legendPosition || initial;
                })
                .on('start', function (event) {
                    if (event.sourceEvent) {
                        event.sourceEvent.stopPropagation();
                    }
                    legend.style('cursor', 'grabbing');
                })
                .on('drag', function (event) {
                    self._legendPosition = constrain({x: event.x, y: event.y});
                    legend.attr(
                        'transform',
                        'translate(' + self._legendPosition.x + ',' + self._legendPosition.y + ')'
                    );
                })
                .on('end', function () {
                    legend.style('cursor', 'grab');
                })
        );
        legend
            .append('rect')
            .attr('width', boxWidth)
            .attr('height', boxHeight)
            .attr('rx', 3)
            .attr('fill', '#fff')
            .attr('fill-opacity', 0.92)
            .attr('stroke', '#777')
            .attr('stroke-width', 0.75);

        entries.forEach(function (entry, index) {
            var centerY = padding + index * rowHeight + rowHeight / 2;
            var symbol = legend.append('g').attr('class', 'mathplot-legend-symbol');
            if (entry.type === 'function' || entry.shape === 'segment') {
                var line = symbol
                    .append('line')
                    .attr('x1', padding)
                    .attr('x2', padding + symbolWidth - 7)
                    .attr('y1', centerY)
                    .attr('y2', centerY)
                    .attr('stroke', entry.color)
                    .attr('stroke-width', entry.width);
                self._applyLegendLineStyle(line, entry.lineStyle);
            } else {
                var markerX = padding + (symbolWidth - 7) / 2;
                if (entry.shape === 'square') {
                    symbol
                        .append('rect')
                        .attr('x', markerX - 4)
                        .attr('y', centerY - 4)
                        .attr('width', 8)
                        .attr('height', 8)
                        .attr('fill', entry.fill === 'none' ? entry.color : entry.fill)
                        .attr('stroke', entry.color);
                } else if (entry.shape === 'triangle') {
                    symbol
                        .append('path')
                        .attr(
                            'd',
                            'M' +
                                markerX +
                                ',' +
                                (centerY - 5) +
                                ' L' +
                                (markerX - 5) +
                                ',' +
                                (centerY + 4) +
                                ' L' +
                                (markerX + 5) +
                                ',' +
                                (centerY + 4) +
                                ' Z'
                        )
                        .attr('fill', entry.fill === 'none' ? entry.color : entry.fill)
                        .attr('stroke', entry.color);
                } else {
                    symbol
                        .append('circle')
                        .attr('cx', markerX)
                        .attr('cy', centerY)
                        .attr('r', 4)
                        .attr('fill', entry.fill === 'none' ? entry.color : entry.fill)
                        .attr('stroke', entry.color);
                }
            }
            var legendLabel = legend
                .append('text')
                .attr('x', padding + symbolWidth)
                .attr('y', centerY + fontSize * 0.35)
                .style('font-size', fontSize + 'px')
                .style('fill', '#222');
            self._setPlotText(legendLabel, entry.label);
        });
    };

    /**
     * Apply the MathPlot dash styles to a legend line.
     * @param {Object} line D3 line selection.
     * @param {string} lineStyle Line style identifier.
     * @returns {void} No return value.
     */
    MathPlotWidget.prototype._applyLegendLineStyle = function (line, lineStyle) {
        if (lineStyle === 'dashed' || lineStyle === '--') {
            line.attr('stroke-dasharray', '5,5');
        } else if (lineStyle === 'dotted' || lineStyle === '..') {
            line.attr('stroke-dasharray', '2,2');
        } else if (lineStyle === '.-') {
            line.attr('stroke-dasharray', '8,3,2,3');
        }
    };

    MathPlotWidget.prototype._drawGrid = function () {
        this.gGrid.selectAll('*').remove();
        if (!this.opts.showGrid) {
            return;
        }

        var gridTickSize = this.opts.gridTickSize;

        var xAxis = d3.axisBottom(this.xScale).tickSize(-this.originalInnerHeight).tickFormat('');
        var yAxis = d3.axisLeft(this.yScale).tickSize(-this.originalInnerWidth).tickFormat('');

        // GridTickSize tiene prioridad: separaciones exactas en unidades de datos
        if (Array.isArray(gridTickSize) && gridTickSize.length === 2) {
            var xStep = Number(gridTickSize[0]);
            var yStep = Number(gridTickSize[1]);

            if (Number.isFinite(xStep) && xStep > 0) {
                var xDomain = this.xScale.domain();
                var xTicks = [];
                var xStart = Math.ceil(xDomain[0] / xStep) * xStep;

                for (var xv = xStart; xv <= xDomain[1] + xStep * 1e-3; xv += xStep) {
                    xTicks.push(+xv.toFixed(12));
                }
                // Extiende hacia abajo si la primera marca creada queda por encima del mínimo
                var xPrev = xStart - xStep;
                while (xPrev >= xDomain[0] - xStep * 1e-3) {
                    xTicks.push(+xPrev.toFixed(12));
                    xPrev -= xStep;
                }
                xAxis.tickValues(
                    xTicks.sort(function (a, b) {
                        return a - b;
                    })
                );
            }

            if (Number.isFinite(yStep) && yStep > 0) {
                var yDomain = this.yScale.domain();
                var yTicks = [];
                var yStart = Math.ceil(yDomain[0] / yStep) * yStep;

                for (var yv = yStart; yv <= yDomain[1] + yStep * 1e-3; yv += yStep) {
                    yTicks.push(+yv.toFixed(12));
                }
                var yPrev = yStart - yStep;
                while (yPrev >= yDomain[0] - yStep * 1e-3) {
                    yTicks.push(+yPrev.toFixed(12));
                    yPrev -= yStep;
                }
                yAxis.tickValues(
                    yTicks.sort(function (a, b) {
                        return a - b;
                    })
                );
            }
        }

        this.gGrid
            .append('g')
            .attr('class', 'grid-x')
            .attr('transform', 'translate(0,' + this.originalInnerHeight + ')')
            .call(xAxis)
            .selectAll('line')
            .style('stroke', '#000000aa')
            .style('stroke-dasharray', '2,2');

        this.gGrid
            .append('g')
            .attr('class', 'grid-y')
            .call(yAxis)
            .selectAll('line')
            .style('stroke', '#000000aa')
            .style('stroke-dasharray', '2,2');
    };

    MathPlotWidget.prototype._drawAxes = function () {
        this.gAxesClipped.selectAll('*').remove();
        this.gAxesLabels.selectAll('*').remove();
        if (this.gAxesFrame) {
            this.gAxesFrame.remove();
            this.gAxesFrame = null;
        }

        var axisOpts = this.opts.axes;
        var style = axisOpts.style || 'frame';
        var color = axisOpts.color || '#000';
        var width = axisOpts.width || 1;
        var lineStyle = axisOpts.lineStyle || 'solid';
        var font = axisOpts.font || '12px sans-serif';
        var labelColor = axisOpts.labelColor || color;

        var dashArray = null;
        if (lineStyle === 'dashed' || lineStyle === '--') {
            dashArray = '5,5';
        } else if (lineStyle === 'dotted' || lineStyle === '..') {
            dashArray = '2,2';
        }

        if (style === 'arrow') {
            this._drawArrowAxesWithSmartLabels(color, width, dashArray, font, labelColor);
        } else {
            this._drawFrameAxes(color, width, dashArray, font, labelColor);
        }

        if (this.opts.highlightAxes) {
            var y0 = this.yScale(0);
            var x0 = this.xScale(0);

            if (y0 >= 0 && y0 <= this.originalInnerHeight) {
                this.gAxesClipped
                    .append('line')
                    .attr('x1', 0)
                    .attr('x2', this.originalInnerWidth)
                    .attr('y1', y0)
                    .attr('y2', y0)
                    .attr('stroke', this.opts.highlightAxesColor)
                    .attr('stroke-width', this.opts.highlightAxesWidth)
                    .attr('opacity', this.opts.highlightAxesOpacity);
            }

            if (x0 >= 0 && x0 <= this.originalInnerWidth) {
                this.gAxesClipped
                    .append('line')
                    .attr('x1', x0)
                    .attr('x2', x0)
                    .attr('y1', 0)
                    .attr('y2', this.originalInnerHeight)
                    .attr('stroke', this.opts.highlightAxesColor)
                    .attr('stroke-width', this.opts.highlightAxesWidth)
                    .attr('opacity', this.opts.highlightAxesOpacity);
            }
        }
    };

    MathPlotWidget.prototype._drawArrowAxesWithSmartLabels = function (color, width, dashArray, font, labelColor) {
        var self = this;

        var arrowId = 'arrow-' + Math.random().toString(36).slice(2);
        this.defs
            .append('marker')
            .attr('id', arrowId)
            .attr('markerWidth', 10)
            .attr('markerHeight', 10)
            .attr('refX', 9)
            .attr('refY', 3)
            .attr('orient', 'auto')
            .attr('markerUnits', 'strokeWidth')
            .append('path')
            .attr('d', 'M0,0 L0,6 L9,3 z')
            .attr('fill', color);

        var y0 = this.yScale(0);
        var x0 = this.xScale(0);

        // Determine if axes lie on edges
        var axisOnTop = y0 < 50;
        var axisOnRight = this.originalInnerWidth - x0 < 50;

        // Clamp to visible area
        y0 = Math.max(0, Math.min(this.originalInnerHeight, y0));
        x0 = Math.max(0, Math.min(this.originalInnerWidth, x0));
        var xTicksAboveAxis = this.originalInnerHeight - y0 < 24;
        var yTickLabelsRightOfAxis = x0 < 50;

        var g = this.gAxesClipped;

        g.append('line')
            .attr('x1', 0)
            .attr('y1', y0)
            .attr('x2', this.originalInnerWidth)
            .attr('y2', y0)
            .attr('stroke', color)
            .attr('stroke-width', width)
            .attr('stroke-dasharray', dashArray)
            .attr('marker-end', 'url(#' + arrowId + ')');

        g.append('line')
            .attr('x1', x0)
            .attr('y1', this.originalInnerHeight)
            .attr('x2', x0)
            .attr('y2', 0)
            .attr('stroke', color)
            .attr('stroke-width', width)
            .attr('stroke-dasharray', dashArray)
            .attr('marker-end', 'url(#' + arrowId + ')');

        var tickSize = 5;
        this.xScale.ticks().forEach(function (tick) {
            var xPos = self.xScale(tick);
            if (Math.abs(tick) < 1e-6) {
                return;
            }
            g.append('line')
                .attr('x1', xPos)
                .attr('y1', y0 - tickSize)
                .attr('x2', xPos)
                .attr('y2', y0 + tickSize)
                .attr('stroke', color)
                .attr('stroke-width', width);
            g.append('text')
                .attr('x', xPos)
                .attr('y', xTicksAboveAxis ? y0 - tickSize - 4 : y0 + (axisOnTop ? tickSize + 14 : tickSize + 12))
                .attr('text-anchor', 'middle')
                .style('font', font)
                .style('fill', labelColor)
                .text(self._formatXTick(tick));
        });

        this.yScale.ticks().forEach(function (tick) {
            var yPos = self.yScale(tick);
            if (Math.abs(tick) < 1e-6) {
                return;
            }
            g.append('line')
                .attr('x1', x0 - tickSize)
                .attr('y1', yPos)
                .attr('x2', x0 + tickSize)
                .attr('y2', yPos)
                .attr('stroke', color)
                .attr('stroke-width', width);
            g.append('text')
                .attr('x', x0 + (yTickLabelsRightOfAxis ? tickSize + 8 : -tickSize - 8))
                .attr('y', yPos + 4)
                .attr('text-anchor', yTickLabelsRightOfAxis ? 'start' : 'end')
                .style('font', font)
                .style('fill', labelColor)
                .text(self._formatScaledTick(tick, 'y'));
        });

        var xAxisLabel = null;
        if (this.opts.axes.xLabel) {
            var xLabelY = y0 - 10;
            if (axisOnTop) {
                xLabelY = y0 + 16;
            }
            xAxisLabel = g
                .append('text')
                .attr('class', 'axis-label-x')
                .attr('x', Math.max(0, this.originalInnerWidth - 8))
                .attr('y', xLabelY)
                .style('text-anchor', 'end')
                .style('font', font)
                .style('fill', labelColor);
            this._setAxisLabel(xAxisLabel, this.opts.axes.xLabel, 'x');
            var labelNode = xAxisLabel.node();
            var availableLabelWidth = Math.max(1, this.originalInnerWidth - 16);
            if (labelNode && typeof labelNode.getComputedTextLength === 'function') {
                var labelWidth = labelNode.getComputedTextLength();
                if (labelWidth > availableLabelWidth) {
                    xAxisLabel.attr('textLength', availableLabelWidth).attr('lengthAdjust', 'spacingAndGlyphs');
                }
            }
        }

        var yAxisLabel = null;
        if (this.opts.axes.yLabel) {
            var yLabelX = x0 + 10;
            if (axisOnRight) {
                yLabelX = x0 - 10;
            }
            yAxisLabel = g
                .append('text')
                .attr('class', 'axis-label-y')
                .attr('x', yLabelX)
                .attr('y', 15)
                .style('text-anchor', axisOnRight ? 'end' : 'start')
                .style('font', font)
                .style('fill', labelColor);
            this._setAxisLabel(yAxisLabel, this.opts.axes.yLabel, 'y');
        }
        if (!xAxisLabel) {
            this._appendAxisScaleFactor(
                g,
                'x',
                this.originalInnerWidth - 2,
                Math.max(12, Math.min(this.originalInnerHeight - 4, y0 - 8)),
                'end'
            );
        }
        if (!yAxisLabel) {
            this._appendAxisScaleFactor(
                g,
                'y',
                Math.max(10, Math.min(this.originalInnerWidth - 8, x0 + 8)),
                12,
                axisOnRight ? 'end' : 'start'
            );
        }
    };

    MathPlotWidget.prototype._drawFrameAxes = function (color, width, dashArray, font, labelColor) {
        var self = this;
        this.gAxesFrame = this.gAxes.append('g').attr('class', 'axes-frame');

        var xAxis = d3.axisBottom(this.xScale);
        xAxis.tickFormat(function (value) {
            return self._formatXTick(value);
        });
        var yAxis = d3.axisLeft(this.yScale);
        yAxis.tickFormat(function (value) {
            return self._formatScaledTick(value, 'y');
        });

        var xAxisGroup = this.gAxesFrame
            .append('g')
            .attr('class', 'axis-x')
            .attr('transform', 'translate(0,' + this.originalInnerHeight + ')')
            .call(xAxis);

        var yAxisGroup = this.gAxesFrame.append('g').attr('class', 'axis-y').call(yAxis);

        xAxisGroup
            .selectAll('line, path')
            .attr('stroke', color)
            .attr('stroke-width', width)
            .attr('stroke-dasharray', dashArray);

        yAxisGroup
            .selectAll('line, path')
            .attr('stroke', color)
            .attr('stroke-width', width)
            .attr('stroke-dasharray', dashArray);

        xAxisGroup.selectAll('text').style('font', font).style('fill', labelColor);

        yAxisGroup.selectAll('text').style('font', font).style('fill', labelColor);

        if (this.opts.axes.xLabel) {
            var xAxisLabel = this.gAxesLabels
                .append('text')
                .attr('x', this.originalInnerWidth / 2)
                .attr('y', this.originalInnerHeight + 35)
                .style('text-anchor', 'middle')
                .style('font', font)
                .style('fill', labelColor);
            this._setPlotText(xAxisLabel, this.opts.axes.xLabel);
        }

        var yAxisLabel = null;
        if (this.opts.axes.yLabel) {
            yAxisLabel = this.gAxesLabels
                .append('text')
                .attr('class', 'axis-label-y')
                .attr('transform', 'rotate(-90)')
                .attr('x', -this.originalInnerHeight / 2)
                .attr('y', -35)
                .style('text-anchor', 'middle')
                .style('font', font)
                .style('fill', labelColor);
            this._setAxisLabel(yAxisLabel, this.opts.axes.yLabel, 'y');
        }
        this._appendAxisScaleFactor(
            this.gAxesFrame,
            'x',
            this.originalInnerWidth - 2,
            this.originalInnerHeight - 5,
            'end'
        );
        if (!yAxisLabel) {
            this._appendAxisScaleFactor(this.gAxesFrame, 'y', 4, 12, 'start');
        }
    };

    MathPlotWidget.prototype._drawFunctions = function () {
        var self = this;
        this.gFunctions.selectAll('*').remove();
        this.functionErrors = [];
        var evaluationScope = this._buildMathFunctionScope();

        this.opts.piecewiseFunctions.forEach(function (fn) {
            var color = fn.color || 'steelblue';
            var width = fn.width || 2;

            self._currentFunctionLabel = fn.label || fn.expr || 'Función';
            var data = self._evaluateFunction(fn.expr, fn.domain, fn.step, fn.samples, evaluationScope, self.xScale);
            self._currentFunctionLabel = null;
            var line = d3.line();
            if (typeof line.defined === 'function') {
                line.defined(function (d) {
                    return d !== null;
                });
            }
            line.x(function (d) {
                return self.xScale(d.x);
            }).y(function (d) {
                return self.yScale(d.y);
            });

            var path = self.gFunctions
                .append('path')
                .datum(data)
                .attr('fill', 'none')
                .attr('stroke', color)
                .attr('stroke-width', width)
                .attr('d', line);
            var lineStyle = fn.lineStyle || 'solid';
            if (lineStyle === 'dashed' || lineStyle === '--') {
                path.attr('stroke-dasharray', '5,5');
            } else if (lineStyle === 'dotted' || lineStyle === '..') {
                path.attr('stroke-dasharray', '2,2');
            } else if (lineStyle === '.-') {
                path.attr('stroke-dasharray', '8,3,2,3');
            }
        });
        if (this.functionErrors.length) {
            this.gFunctions
                .append('text')
                .attr('class', 'jps-math-function-error')
                .attr('x', 4)
                .attr('y', 14)
                .style('font-size', '12px')
                .style('fill', '#a12622')
                .text(M.util.get_string('jpside_mathplotfunctionerror', 'qtype_numericaljps', this.functionErrors[0]));
        }
    };

    /** Compile generated Math.js function definitions once per plot render. */
    MathPlotWidget.prototype._buildMathFunctionScope = function () {
        var scope = {};
        Object.keys(this.functionScope || {}).forEach(function (name) {
            var value = this.functionScope[name];
            if (name !== 'x' && name !== 'pi' && name !== 'e' && typeof value === 'number' && isFinite(value)) {
                scope[name] = value;
            }
        }, this);
        var definitions = this.opts.jpsFunctionDefinitions || this.functionDefinitions || [];
        if (!definitions.length || typeof math.parser !== 'function') {
            return scope;
        }
        var parser = math.parser();
        Object.keys(scope).forEach(function (name) {
            parser.set(name, scope[name]);
        });
        definitions.forEach(function (definition) {
            if (typeof definition !== 'string' || /^\s*\/\//.test(definition)) {
                return;
            }
            try {
                parser.evaluate(definition);
                var match = definition.match(/^\s*([A-Za-z_][A-Za-z0-9_]*)\s*\(/);
                if (match) {
                    scope[match[1]] = parser.get(match[1]);
                }
            } catch (error) {
                this.functionErrors.push('Definición Math.js: ' + (error.message || String(error)));
            }
        }, this);
        return scope;
    };

    MathPlotWidget.prototype._evaluateFunction = function (expr, domain, step, samples, functionScope, xScale) {
        var data = [];
        var view = xScale && typeof xScale.domain === 'function' ? xScale.domain() : [-5, 5];
        var viewStart = Math.min(Number(view[0]), Number(view[1]));
        var viewEnd = Math.max(Number(view[0]), Number(view[1]));
        var start =
            domain && domain.length > 0 && domain[0] !== null && domain[0] !== '' ? Number(domain[0]) : -Infinity;
        var end = domain && domain.length > 1 && domain[1] !== null && domain[1] !== '' ? Number(domain[1]) : Infinity;
        if (!isFinite(start) && start !== -Infinity) {
            return data;
        }
        if (!isFinite(end) && end !== Infinity) {
            return data;
        }
        start = Math.max(start, viewStart);
        end = Math.min(end, viewEnd);
        if (start > end) {
            return data;
        }

        var requestedSamples = Number(samples);
        var hasSampleLimit = isFinite(requestedSamples) && requestedSamples > 0;
        var maxSamples = 20000;
        var sampleLimit = hasSampleLimit ? Math.min(maxSamples, Math.max(1, Math.floor(requestedSamples))) : null;
        var interval = Number(step);
        var hasStep = isFinite(interval) && interval > 0;
        var count;
        var dx;
        var pixelStart = xScale && typeof xScale === 'function' ? xScale(start) : start;
        var pixelEnd = xScale && typeof xScale === 'function' ? xScale(end) : end;

        if (hasStep) {
            var span = Math.abs(end - start);
            var pointsAtStep = Math.floor(span / interval + 1e-10) + 1;
            count = Math.min(maxSamples, hasSampleLimit ? Math.min(sampleLimit, pointsAtStep) : pointsAtStep);
            dx = interval;
        } else {
            count = sampleLimit || 100;
            dx = count > 1 ? (pixelEnd - pixelStart) / (count - 1) : 0;
        }
        var zeroSampleIndex =
            !hasStep && start <= 0 && end >= 0 && count > 0 && xScale && typeof xScale === 'function'
                ? Math.max(0, Math.min(count - 1, Math.round((xScale(0) - pixelStart) / (dx || 1))))
                : -1;

        var scope = {};
        Object.keys(functionScope || {}).forEach(function (name) {
            if (
                name !== 'x' &&
                name !== 'pi' &&
                name !== 'e' &&
                (typeof functionScope[name] === 'function' ||
                    (typeof functionScope[name] === 'number' && isFinite(functionScope[name])))
            ) {
                scope[name] = functionScope[name];
            }
        });
        for (var i = 0; i < count; i++) {
            // Derive each X value from the same live scale used by the axes and
            // the rendered path. This avoids a second, subtly different mapping
            // of the visible interval during zooming or panning.
            var samplePixel = hasStep
                ? xScale(start + i * dx)
                : i === zeroSampleIndex
                  ? xScale(0)
                  : pixelStart + i * dx;
            var x = xScale && typeof xScale.invert === 'function' ? xScale.invert(samplePixel) : samplePixel;
            try {
                // Context values are a read-only mathjs scope. x is always the sampled
                // independent variable, while pi and e remain mathjs universal constants.
                scope.x = x;
                var y = math.evaluate(expr, scope);
                if (isFinite(y)) {
                    data.push({x: x, y: y});
                }
            } catch (e) {
                var message = String(e && e.message ? e.message : e);
                var report = (this._currentFunctionLabel || 'Expresión') + ': ' + message;
                this.functionErrors = this.functionErrors || [];
                if (this.functionErrors.indexOf(report) < 0) {
                    this.functionErrors.push(report);
                }
            }
        }

        return data;
    };

    MathPlotWidget.prototype._drawSamples = function () {
        var self = this;
        this.gSamples.selectAll('*').remove();

        this.opts.samples.forEach(function (sample) {
            var style = sample.style || {};
            var shape = style.shape || 'circle';
            var color = style.color || 'steelblue';
            var fill = style.fill || 'none';
            var size = style.size || 5;
            var width = style.width || 2;
            var lineStyle = style.lineStyle || 'solid';
            var curveType = style.curveType || 'linear';

            var allPoints = [];
            if (sample.points && Array.isArray(sample.points)) {
                allPoints = allPoints.concat(
                    sample.points.map(function (point) {
                        return Object.assign({}, point, {x: self._xCoordinate(point.x)});
                    })
                );
            }
            if (sample.x_data && sample.y_data && Array.isArray(sample.x_data) && Array.isArray(sample.y_data)) {
                var minLen = Math.min(sample.x_data.length, sample.y_data.length);
                for (var i = 0; i < minLen; i++) {
                    allPoints.push({x: self._xCoordinate(sample.x_data[i]), y: sample.y_data[i]});
                }
            }
            if (!allPoints.length) {
                return;
            }

            if (shape === 'segment') {
                var line = d3
                    .line()
                    .x(function (d) {
                        return self.xScale(d.x);
                    })
                    .y(function (d) {
                        return self.yScale(d.y);
                    });

                switch (curveType) {
                    case 'basis':
                        line.curve(d3.curveBasis);
                        break;
                    case 'cardinal':
                        line.curve(d3.curveCardinal);
                        break;
                    case 'catmull-rom':
                    case 'catmullRom':
                        line.curve(d3.curveCatmullRom);
                        break;
                    case 'monotone':
                    case 'monotoneX':
                        line.curve(d3.curveMonotoneX);
                        break;
                    case 'natural':
                        line.curve(d3.curveNatural);
                        break;
                    case 'step':
                        line.curve(d3.curveStep);
                        break;
                    case 'step-before':
                    case 'stepBefore':
                        line.curve(d3.curveStepBefore);
                        break;
                    case 'step-after':
                    case 'stepAfter':
                        line.curve(d3.curveStepAfter);
                        break;
                    default:
                        line.curve(d3.curveLinear);
                }

                var path = self.gSamples
                    .append('path')
                    .datum(allPoints)
                    .attr('fill', fill)
                    .attr('stroke', color)
                    .attr('stroke-width', width)
                    .attr('d', line);

                if (lineStyle === 'dashed' || lineStyle === '--') {
                    path.attr('stroke-dasharray', '5,5');
                } else if (lineStyle === 'dotted' || lineStyle === '..') {
                    path.attr('stroke-dasharray', '2,2');
                } else if (lineStyle === '.-') {
                    path.attr('stroke-dasharray', '8,3,2,3');
                }
            } else {
                allPoints.forEach(function (pt) {
                    var g = self.gSamples
                        .append('g')
                        .attr('transform', 'translate(' + self.xScale(pt.x) + ',' + self.yScale(pt.y) + ')');

                    switch (shape) {
                        case 'circle':
                            g.append('circle')
                                .attr('r', size)
                                .attr('fill', fill === 'none' ? color : fill)
                                .attr('stroke', color)
                                .attr('stroke-width', 1.5);
                            break;

                        case 'square':
                            g.append('rect')
                                .attr('x', -size)
                                .attr('y', -size)
                                .attr('width', size * 2)
                                .attr('height', size * 2)
                                .attr('fill', fill === 'none' ? color : fill)
                                .attr('stroke', color)
                                .attr('stroke-width', 1.5);
                            break;

                        case 'triangle':
                            var h = size * 1.5;
                            g.append('polygon')
                                .attr('points', '0,' + -h + ' ' + -size + ',' + h + ' ' + size + ',' + h)
                                .attr('fill', fill === 'none' ? color : fill)
                                .attr('stroke', color)
                                .attr('stroke-width', 1.5);
                            break;

                        case 'cross':
                            g.append('line')
                                .attr('x1', -size)
                                .attr('y1', 0)
                                .attr('x2', size)
                                .attr('y2', 0)
                                .attr('stroke', color)
                                .attr('stroke-width', 2);
                            g.append('line')
                                .attr('x1', 0)
                                .attr('y1', -size)
                                .attr('x2', 0)
                                .attr('y2', size)
                                .attr('stroke', color)
                                .attr('stroke-width', 2);
                            break;

                        case 'x':
                            g.append('line')
                                .attr('x1', -size)
                                .attr('y1', -size)
                                .attr('x2', size)
                                .attr('y2', size)
                                .attr('stroke', color)
                                .attr('stroke-width', 2);
                            g.append('line')
                                .attr('x1', -size)
                                .attr('y1', size)
                                .attr('x2', size)
                                .attr('y2', -size)
                                .attr('stroke', color)
                                .attr('stroke-width', 2);
                            break;

                        case 'sample':
                            var y0Pixel = self.yScale(0);
                            var sampleLine = g
                                .append('line')
                                .attr('x1', 0)
                                .attr('y1', 0)
                                .attr('x2', 0)
                                .attr('y2', y0Pixel - self.yScale(pt.y))
                                .attr('stroke', color)
                                .attr('stroke-width', width);
                            if (lineStyle === 'dashed' || lineStyle === '--') {
                                sampleLine.attr('stroke-dasharray', '5,5');
                            } else if (lineStyle === 'dotted' || lineStyle === '..') {
                                sampleLine.attr('stroke-dasharray', '2,2');
                            } else if (lineStyle === '.-') {
                                sampleLine.attr('stroke-dasharray', '8,3,2,3');
                            }
                            g.append('circle')
                                .attr('r', size)
                                .attr('fill', fill === 'none' ? color : fill)
                                .attr('stroke', color)
                                .attr('stroke-width', 1.5);
                            break;

                        default:
                            g.append('circle')
                                .attr('r', size)
                                .attr('fill', fill === 'none' ? color : fill)
                                .attr('stroke', color)
                                .attr('stroke-width', 1.5);
                    }

                    if (self.opts.showPointLabels) {
                        var pointLabelText = '';
                        var pointLabelColor = color;
                        var pointLabelFont = '11px sans-serif';

                        if (pt.label && typeof pt.label === 'object') {
                            pointLabelText = pt.label.text || '';
                            if (pt.label.color) {
                                pointLabelColor = pt.label.color;
                            }
                            if (pt.label.font) {
                                pointLabelFont = pt.label.font;
                            }
                        } else if (typeof pt.label === 'string') {
                            pointLabelText = pt.label;
                        }

                        if (pointLabelText) {
                            var pointLabel = g
                                .append('text')
                                .attr('x', 0)
                                .attr('y', -(size + 6))
                                .attr('text-anchor', 'middle')
                                .style('font', pointLabelFont)
                                .style('fill', pointLabelColor);
                            self._setPlotText(pointLabel, pointLabelText);
                        }
                    }
                });
            }
        });
    };

    MathPlotWidget.prototype.update = function (newOpts) {
        var hadZoom = !!this.opts.enableZoomPan;
        if (
            Object.prototype.hasOwnProperty.call(newOpts, 'legendPosition') &&
            newOpts.legendPosition !== this.opts.legendPosition
        ) {
            this._legendPosition = null;
        }
        Object.assign(this.opts, newOpts);
        if (this.opts.enableZoomPan && !hadZoom) {
            this._setupZoom();
        } else if (!this.opts.enableZoomPan && hadZoom) {
            this.svg.on('.zoom', null);
            this.svg.on('wheel.axiszoom', null);
            this._removeTouchHandlers();
            this._touchGesture = null;
            if (typeof this.svg.style === 'function') {
                this.svg.style('touch-action', 'auto');
            }
            this.svg.property('__zoom', d3.zoomIdentity);
            this.zoom = null;
        } else if (this.opts.enableZoomPan && this.zoom && newOpts.zoomScaleExtent) {
            this.zoom.scaleExtent(this.opts.zoomScaleExtent);
        }
        this.render();
    };

    MathPlotWidget.prototype.resize = function () {
        this.render();
    };

    MathPlotWidget.prototype._clampToViewport = function (x, y, padding) {
        padding = padding || 0;
        var minX = padding;
        var maxX = this.originalInnerWidth - padding;
        var minY = padding;
        var maxY = this.originalInnerHeight - padding;
        return {
            x: Math.max(minX, Math.min(maxX, x)),
            y: Math.max(minY, Math.min(maxY, y))
        };
    };

    MathPlotWidget.prototype._computeVisibleCentroid = function (points) {
        if (!points || points.length === 0) {
            return null;
        }

        var width = this.originalInnerWidth;
        var height = this.originalInnerHeight;

        var clipped = this._clipPolygon(points, width, height);
        if (!clipped.length) {
            return null;
        }

        var area = 0,
            cx = 0,
            cy = 0;
        for (var i = 0; i < clipped.length; i++) {
            var p0 = clipped[i];
            var p1 = clipped[(i + 1) % clipped.length];
            var cross = p0.x * p1.y - p1.x * p0.y;
            area += cross;
            cx += (p0.x + p1.x) * cross;
            cy += (p0.y + p1.y) * cross;
        }
        area *= 0.5;

        if (Math.abs(area) > 1e-6) {
            return {
                x: cx / (6 * area),
                y: cy / (6 * area)
            };
        }

        var minX = Infinity,
            maxX = -Infinity,
            minY = Infinity,
            maxY = -Infinity;
        clipped.forEach(function (p) {
            if (p.x < minX) {
                minX = p.x;
            }
            if (p.x > maxX) {
                maxX = p.x;
            }
            if (p.y < minY) {
                minY = p.y;
            }
            if (p.y > maxY) {
                maxY = p.y;
            }
        });

        return this._clampToViewport((minX + maxX) / 2, (minY + maxY) / 2, 6);
    };

    MathPlotWidget.prototype._clipPolygon = function (points, width, height) {
        // Var self = this;

        /**
         * Clip a polygon with a given edge.
         * @param {Array} points - The polygon points.
         * @param {Function} insideFn - Function to check if a point is inside the edge.
         * @param {Function} intersectFn - Function to find intersection with the edge.
         * @returns {Array} - The clipped polygon points.
         */
        function clipWithEdge(points, insideFn, intersectFn) {
            var output = [];
            if (!points.length) {
                return output;
            }

            for (var i = 0; i < points.length; i++) {
                var current = points[i];
                var prev = points[(i + points.length - 1) % points.length];
                var currentInside = insideFn(current);
                var prevInside = insideFn(prev);

                if (currentInside) {
                    if (!prevInside) {
                        output.push(intersectFn(prev, current));
                    }
                    output.push(current);
                } else if (prevInside) {
                    output.push(intersectFn(prev, current));
                }
            }
            return output;
        }

        var clipped = points.slice();

        clipped = clipWithEdge(
            clipped,
            function (p) {
                return p.x >= 0;
            },
            function (p1, p2) {
                var t = (0 - p1.x) / (p2.x - p1.x);
                return {x: 0, y: p1.y + t * (p2.y - p1.y)};
            }
        );

        clipped = clipWithEdge(
            clipped,
            function (p) {
                return p.x <= width;
            },
            function (p1, p2) {
                var t = (width - p1.x) / (p2.x - p1.x);
                return {x: width, y: p1.y + t * (p2.y - p1.y)};
            }
        );

        clipped = clipWithEdge(
            clipped,
            function (p) {
                return p.y >= 0;
            },
            function (p1, p2) {
                var t = (0 - p1.y) / (p2.y - p1.y);
                return {x: p1.x + t * (p2.x - p1.x), y: 0};
            }
        );

        clipped = clipWithEdge(
            clipped,
            function (p) {
                return p.y <= height;
            },
            function (p1, p2) {
                var t = (height - p1.y) / (p2.y - p1.y);
                return {x: p1.x + t * (p2.x - p1.x), y: height};
            }
        );

        return clipped;
    };

    return MathPlotWidget;
});
