/**
 * MathPlotWidgetLegacy.js
 * @copyright 2025 Juan Pablo de Castro <juan.pablo.de.castro@gmail.com>
 */
define(['d3', 'math'], function (d3, math) {
    'use strict';
    /**
     * MathPlotWidget class for rendering 2D plots with D3.js
     * @param {HTMLElement} container - The container element for the plot
     * @param {Object} options - Configuration options for the plot
     */
    function MathPlotWidget(container, options) {
        this.container = d3.select(container);
        this.opts = Object.assign({
            width: 600,
            height: 400,
            backgroundColor: '#fff',
            margin: { top: 20, right: 30, bottom: 40, left: 50 },
            xDomain: null,
            yDomain: null,
            autoScale: false,
            forceAspectRatio: false,     // boolean|number Force aspect ratio based on domains or given ratio
            showGrid: true,
            gridTickSize: null,         // [xStep, yStep] separación en unidades de datos
            axes: {
                xLabel: 'x',
                xType: 'auto',             // 'auto', 'number' or 'date'
                xDateFormat: '%Y-%m-%d',  // D3 time-format string when X contains timestamps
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
            showPointLabels: true
        }, options);

        // Merge axes options with defaults
        this.opts.axes = Object.assign({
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
        }, this.opts.axes || {});

        var axesOpts = this.opts.axes;
        if (Array.isArray(axesOpts.xDomain)) { this.opts.xDomain = axesOpts.xDomain.slice(); }
        if (Array.isArray(axesOpts.yDomain)) { this.opts.yDomain = axesOpts.yDomain.slice(); }
        if (typeof axesOpts.autoScale === 'boolean') { this.opts.autoScale = axesOpts.autoScale; }
        if (axesOpts.forceAspectRatio !== undefined) { this.opts.forceAspectRatio = axesOpts.forceAspectRatio; }
        if (Array.isArray(axesOpts.gridTickSize)) { this.opts.gridTickSize = axesOpts.gridTickSize.slice(); }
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
                            try { self.render(); } catch (e) { /* swallow errors during resize */ }
                        });
                    }
                }
            });
            var node = this.container.node();
            if (node) { this._resizeObserver.observe(node); }
        }
        this.render();
    }

    MathPlotWidget.prototype._initSvg = function () {
        this.svg = this.container.append('svg')
            .style('display', 'block');

        this.defs = this.svg.append('defs');
        this.clipId = 'mpw-clip-' + Math.random().toString(36).slice(2);
        this.clipRect = this.defs.append('clipPath')
            .attr('id', this.clipId)
            .append('rect')
            .attr('x', -1)              // allow strokes on borders
            .attr('y', -1)
            .attr('width', 0)
            .attr('height', 0);

        this.gPlot = this.svg.append('g');

        this.gGrid = this.gPlot.append('g')
            .attr('class', 'grid')
            .attr('clip-path', 'url(#' + this.clipId + ')');

        this.gAxes = this.gPlot.append('g').attr('class', 'axes');
        this.gAxesClipped = this.gAxes.append('g')
            .attr('class', 'axes-clipped')
            .attr('clip-path', 'url(#' + this.clipId + ')');
        this.gAxesLabels = this.gAxes.append('g')
            .attr('class', 'axes-labels');

        this.gFunctions = this.gPlot.append('g')
            .attr('class', 'functions')
            .attr('clip-path', 'url(#' + this.clipId + ')');

        this.gSamples = this.gPlot.append('g')
            .attr('class', 'samples')
            .attr('clip-path', 'url(#' + this.clipId + ')');
    };

    MathPlotWidget.prototype._updateDimensions = function () {
        var containerNode = this.container.node();
        var w = this.opts.width;
        var h = this.opts.height;

        var widthAuto = (w === 'auto');
        var heightAuto = (h === 'auto');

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
                .attr('width', this.originalInnerWidth + 2)   // extend clip area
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

        if (xRange <= 0 || yRange <= 0) { return; }

        var dataAspect = xRange / yRange;

        var screenAspect;
        if (typeof this.opts.forceAspectRatio === 'number') {
            screenAspect = this.opts.forceAspectRatio/dataAspect;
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
        this.dateXAxis = this.opts.axes.xType === 'date' ||
            (this.opts.axes.xType !== 'number' && this._hasDateCoordinates());
        if (this.opts.autoScale) {
            var domains = this._computeDomains();
            this.currentXDomain = domains.xDomain;
            this.currentYDomain = domains.yDomain;
        } else {
            var xDomain = this.opts.xDomain || [-5, 5];
            this.currentXDomain = xDomain.map(function (value) {
                if (value === null || value === undefined || value === '') { return value; }
                return this.dateXAxis ? this._xCoordinate(value) : Number(value);
            }, this);
            this.currentYDomain = this.opts.yDomain || [-5, 5];
        }

        this._updateDimensions();

        // Adjust domains to maintain aspect ratio if needed
        this._adjustScalesForAspectRatio();

        // Create scales with adjusted dimensions
        this.xScale = d3.scaleLinear()
            .domain(this.currentXDomain)
            .range([0, this.originalInnerWidth]);

        this.yScale = d3.scaleLinear()
            .domain(this.currentYDomain)
            .range([this.originalInnerHeight, 0]);

        // Store original scales for zoom
        this.xScaleOriginal = this.xScale.copy();
        this.yScaleOriginal = this.yScale.copy();

        this._drawGrid();

        this._drawAxes();
        this._drawFunctions();
        this._drawSamples();

        if (this.opts.showCursorReadout && !this.cursorGroup) {
            this._setupCursorReadout();
        }
    };

    /**
     * Return true for an ISO 8601 date or date-time string.
     * @param {string} value Value to check.
     * @returns {boolean} Whether the value is an ISO date or date-time.
     */
    MathPlotWidget.prototype._isIsoDateTime = function (value) {
        return typeof value === 'string' &&
            /^\d{4}-\d{2}-\d{2}(?:T\d{2}:\d{2}:\d{2}(?:\.\d+)?(?:Z|[+-]\d{2}:?\d{2}))?$/.test(value) &&
            Number.isFinite(Date.parse(value));
    };

    /**
     * Convert ISO dates or native Date values to Unix seconds for the linear plot scale.
     * @param {string|number|Date} value X coordinate.
     * @returns {number} X coordinate in Unix seconds or numeric units.
     */
    MathPlotWidget.prototype._xCoordinate = function (value) {
        if (this._isIsoDateTime(value)) { return Date.parse(value) / 1000; }
        if (value instanceof Date) { return value.getTime() / 1000; }
        return Number(value);
    };

    /** Detect date-valued X coordinates before domains and scales are computed. */
    MathPlotWidget.prototype._hasDateCoordinates = function () {
        var found = false;
        if (Array.isArray(this.opts.xDomain) && this.opts.xDomain.some(function (value) {
            return this._isIsoDateTime(value);
        }, this)) {
            return true;
        }
        this.opts.samples.forEach(function (sample) {
            if (found) { return; }
            if (Array.isArray(sample.points) && sample.points.some(function (point) {
                return this._isIsoDateTime(point && point.x);
            }, this)) {
                found = true;
                return;
            }
            if (Array.isArray(sample.x_data) && sample.x_data.some(function (value) {
                return this._isIsoDateTime(value);
            }, this)) {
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
            return String(value);
        }
        var format = this.opts.axes.xDateFormat || '%Y-%m-%d';
        return d3.timeFormat(format)(new Date(Number(value) * 1000));
    };

    MathPlotWidget.prototype._setupZoom = function () {
        var self = this;
        if (!this.opts.enableZoomPan) { return; }

        this.zoom = d3.zoom()
            .scaleExtent(this.opts.zoomScaleExtent)
            .on('zoom', function (event) { self._onZoom(event); });

        // Apply zoom to svg
        this.svg.call(this.zoom);
    };

    MathPlotWidget.prototype._onZoom = function (event) {
        var t = event.transform;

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
    };

    MathPlotWidget.prototype._setupCursorReadout = function () {
        var self = this;

        // Remove old if any
        this.svg.selectAll('.cursor-readout-group').remove();

        // Group that moves with cursor
        this.cursorGroup = this.svg.append('g')
            .attr('class', 'cursor-readout-group')
            .style('pointer-events', 'none');

        this.cursorBg = this.cursorGroup.append('rect')
            .attr('rx', 3)
            .attr('ry', 3)
            .attr('fill', '#fff')
            .attr('stroke', '#ccc')
            .attr('stroke-width', 1)
            .attr('opacity', 0.9);

        this.cursorText = this.cursorGroup.append('text')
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
            if (coords[0] < 0 || coords[0] > self.originalInnerWidth ||
                coords[1] < 0 || coords[1] > self.originalInnerHeight) {
                self.cursorGroup.style('display', 'none');
                return;
            }
            self.cursorGroup.style('display', null);

            var txt = self.opts.cursorFormatter
                ? self.opts.cursorFormatter(xData, yData)
                : ('x=' + self._formatXTick(xData) + '  y=' + yData.toFixed(3));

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
            if (gx > maxX) { gx = maxX; }
            if (gy > maxY) { gy = maxY; }

            self.cursorGroup.attr('transform', 'translate(' + gx + ',' + gy + ')');
        });

        this.svg.on('mouseleave', function () {
            self.cursorGroup.style('display', 'none');
        });
    };

    MathPlotWidget.prototype._computeDomains = function () {
        var self = this;
        var xMin = Infinity, xMax = -Infinity, yMin = Infinity, yMax = -Infinity;

        // From samples
        this.opts.samples.forEach(function (sample) {
            // Check points array
            if (sample.points && Array.isArray(sample.points)) {
                sample.points.forEach(function (pt) {
                    var x = self._xCoordinate(pt.x);
                    if (x < xMin) { xMin = x; }
                    if (x > xMax) { xMax = x; }
                    if (pt.y < yMin) { yMin = pt.y; }
                    if (pt.y > yMax) { yMax = pt.y; }
                });
            }

            // Check x_data and y_data arrays
            if (sample.x_data && sample.y_data &&
                Array.isArray(sample.x_data) && Array.isArray(sample.y_data)) {
                var minLen = Math.min(sample.x_data.length, sample.y_data.length);
                for (var i = 0; i < minLen; i++) {
                    var x = self._xCoordinate(sample.x_data[i]);
                    var y = sample.y_data[i];
                    if (x < xMin) { xMin = x; }
                    if (x > xMax) { xMax = x; }
                    if (y < yMin) { yMin = y; }
                    if (y > yMax) { yMax = y; }
                }
            }
        });

        // From piecewise functions
        this.opts.piecewiseFunctions.forEach(function (fn) {
            var d = fn.domain;
            if (d[0] < xMin) { xMin = d[0]; }
            if (d[1] > xMax) { xMax = d[1]; }
        });

        if (!isFinite(xMin)) { xMin = -5; xMax = 5; }
        if (!isFinite(yMin)) { yMin = -5; yMax = 5; }

        var xPad = (xMax - xMin) * 0.1 || 1;
        var yPad = (yMax - yMin) * 0.1 || 1;

        return {
            xDomain: [xMin - xPad, xMax + xPad],
            yDomain: [yMin - yPad, yMax + yPad]
        };
    };

    MathPlotWidget.prototype._drawGrid = function () {
        this.gGrid.selectAll('*').remove();
        if (!this.opts.showGrid) { return; }

        var gridTickSize = this.opts.gridTickSize;

        var xAxis = d3.axisBottom(this.xScale)
            .tickSize(-this.originalInnerHeight)
            .tickFormat('');
        var yAxis = d3.axisLeft(this.yScale)
            .tickSize(-this.originalInnerWidth)
            .tickFormat('');

        // gridTickSize tiene prioridad: separaciones exactas en unidades de datos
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
                xAxis.tickValues(xTicks.sort(function (a, b) { return a - b; }));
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
                yAxis.tickValues(yTicks.sort(function (a, b) { return a - b; }));
            }
        }

        this.gGrid.append('g')
            .attr('class', 'grid-x')
            .attr('transform', 'translate(0,' + this.originalInnerHeight + ')')
            .call(xAxis)
            .selectAll('line')
            .style('stroke', '#000000aa')
            .style('stroke-dasharray', '2,2');

        this.gGrid.append('g')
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
        if (lineStyle === 'dashed' || lineStyle === '--') { dashArray = '5,5'; }
        else if (lineStyle === 'dotted' || lineStyle === '..') { dashArray = '2,2'; }

        if (style === 'arrow') {
            this._drawArrowAxesWithSmartLabels(color, width, dashArray, font, labelColor);
        } else {
            this._drawFrameAxes(color, width, dashArray, font, labelColor);
        }

        if (this.opts.highlightAxes) {
            var y0 = this.yScale(0);
            var x0 = this.xScale(0);

            if (y0 >= 0 && y0 <= this.originalInnerHeight) {
                this.gAxesClipped.append('line')
                    .attr('x1', 0).attr('x2', this.originalInnerWidth)
                    .attr('y1', y0).attr('y2', y0)
                    .attr('stroke', this.opts.highlightAxesColor)
                    .attr('stroke-width', this.opts.highlightAxesWidth)
                    .attr('opacity', this.opts.highlightAxesOpacity);
            }

            if (x0 >= 0 && x0 <= this.originalInnerWidth) {
                this.gAxesClipped.append('line')
                    .attr('x1', x0).attr('x2', x0)
                    .attr('y1', 0).attr('y2', this.originalInnerHeight)
                    .attr('stroke', this.opts.highlightAxesColor)
                    .attr('stroke-width', this.opts.highlightAxesWidth)
                    .attr('opacity', this.opts.highlightAxesOpacity);
            }
        }
    };

    MathPlotWidget.prototype._drawArrowAxesWithSmartLabels = function (color, width, dashArray, font, labelColor) {
        var self = this;

        var arrowId = 'arrow-' + Math.random().toString(36).slice(2);
        this.defs.append('marker')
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
        var axisOnRight = (this.originalInnerWidth - x0) < 50;

        // Clamp to visible area
        y0 = Math.max(0, Math.min(this.originalInnerHeight, y0));
        x0 = Math.max(0, Math.min(this.originalInnerWidth, x0));

        var g = this.gAxesClipped;

        g.append('line')
            .attr('x1', 0).attr('y1', y0)
            .attr('x2', this.originalInnerWidth).attr('y2', y0)
            .attr('stroke', color).attr('stroke-width', width)
            .attr('stroke-dasharray', dashArray)
            .attr('marker-end', 'url(#' + arrowId + ')');

        g.append('line')
            .attr('x1', x0).attr('y1', this.originalInnerHeight)
            .attr('x2', x0).attr('y2', 0)
            .attr('stroke', color).attr('stroke-width', width)
            .attr('stroke-dasharray', dashArray)
            .attr('marker-end', 'url(#' + arrowId + ')');

        var tickSize = 5;
        this.xScale.ticks().forEach(function (tick) {
            var xPos = self.xScale(tick);
            if (Math.abs(tick) < 1e-6) { return; }
            g.append('line')
                .attr('x1', xPos).attr('y1', y0 - tickSize)
                .attr('x2', xPos).attr('y2', y0 + tickSize)
                .attr('stroke', color).attr('stroke-width', width);
            g.append('text')
                .attr('x', xPos)
                .attr('y', y0 + (axisOnTop ? tickSize + 14 : tickSize + 12))
                .attr('text-anchor', 'middle')
                .style('font', font).style('fill', labelColor)
                .text(self._formatXTick(tick));
        });

        this.yScale.ticks().forEach(function (tick) {
            var yPos = self.yScale(tick);
            if (Math.abs(tick) < 1e-6) { return; }
            g.append('line')
                .attr('x1', x0 - tickSize).attr('y1', yPos)
                .attr('x2', x0 + tickSize).attr('y2', yPos)
                .attr('stroke', color).attr('stroke-width', width);
            g.append('text')
                .attr('x', x0 + (axisOnRight ? -tickSize - 8 : -tickSize - 8))
                .attr('y', yPos + 4)
                .attr('text-anchor', 'end')
                .style('font', font).style('fill', labelColor)
                .text(tick.toFixed(tick % 1 === 0 ? 0 : 1));
        });

        if (this.opts.axes.xLabel) {
            var xLabelY = y0 - 10;
            if (axisOnTop) { xLabelY = y0 + 16; }
            g.append('text')
                .attr('x', this.originalInnerWidth - 20)
                .attr('y', xLabelY)
                .style('text-anchor', 'middle')
                .style('font', font)
                .style('fill', labelColor)
                .text(this.opts.axes.xLabel);
        }

        if (this.opts.axes.yLabel) {
            var yLabelX = x0 + 10;
            if (axisOnRight) { yLabelX = x0 - 10; }
            g.append('text')
                .attr('x', yLabelX)
                .attr('y', 15)
                .style('text-anchor', axisOnRight ? 'end' : 'start')
                .style('font', font)
                .style('fill', labelColor)
                .text(this.opts.axes.yLabel);
        }
    };

    MathPlotWidget.prototype._drawFrameAxes = function (color, width, dashArray, font, labelColor) {
        var self = this;
        this.gAxesFrame = this.gAxes.append('g').attr('class', 'axes-frame');

        var xAxis = d3.axisBottom(this.xScale);
        xAxis.tickFormat(function (value) { return self._formatXTick(value); });
        var yAxis = d3.axisLeft(this.yScale);

        var xAxisGroup = this.gAxesFrame.append('g')
            .attr('class', 'axis-x')
            .attr('transform', 'translate(0,' + this.originalInnerHeight + ')')
            .call(xAxis);

        var yAxisGroup = this.gAxesFrame.append('g')
            .attr('class', 'axis-y')
            .call(yAxis);

        xAxisGroup.selectAll('line, path')
            .attr('stroke', color)
            .attr('stroke-width', width)
            .attr('stroke-dasharray', dashArray);

        yAxisGroup.selectAll('line, path')
            .attr('stroke', color)
            .attr('stroke-width', width)
            .attr('stroke-dasharray', dashArray);

        xAxisGroup.selectAll('text')
            .style('font', font)
            .style('fill', labelColor);

        yAxisGroup.selectAll('text')
            .style('font', font)
            .style('fill', labelColor);

        if (this.opts.axes.xLabel) {
            this.gAxesLabels.append('text')
                .attr('x', this.originalInnerWidth / 2)
                .attr('y', this.originalInnerHeight + 35)
                .style('text-anchor', 'middle')
                .style('font', font)
                .style('fill', labelColor)
                .text(this.opts.axes.xLabel);
        }

        if (this.opts.axes.yLabel) {
            this.gAxesLabels.append('text')
                .attr('transform', 'rotate(-90)')
                .attr('x', -this.originalInnerHeight / 2)
                .attr('y', -35)
                .style('text-anchor', 'middle')
                .style('font', font)
                .style('fill', labelColor)
                .text(this.opts.axes.yLabel);
        }
    };

    MathPlotWidget.prototype._drawFunctions = function () {
        var self = this;
        this.gFunctions.selectAll('*').remove();

        this.opts.piecewiseFunctions.forEach(function (fn) {
            var color = fn.color || 'steelblue';
            var width = fn.width || 2;
            var label = fn.label || '';

            var data = self._evaluateFunction(fn.expr, fn.domain, fn.step, fn.samples);
            var line = d3.line()
                .x(function (d) { return self.xScale(d.x); })
                .y(function (d) { return self.yScale(d.y); });

            var path = self.gFunctions.append('path')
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

            if (label && data.length > 0) {
                var last = data[data.length - 1];
                var fnLabelPos = self._clampToViewport(self.xScale(last.x) + 50, self.yScale(last.y) - 50, 50);
                self.gFunctions.append('text')
                    .attr('x', fnLabelPos.x)
                    .attr('y', fnLabelPos.y)
                    .style('font-size', '11px')
                    .style('fill', color)
                    .text(label);
            }
        });
    };

    MathPlotWidget.prototype._evaluateFunction = function (expr, domain, step, samples) {
        var data = [];
        var start = Number(domain && domain[0]);
        var end = Number(domain && domain[1]);
        if (!isFinite(start) || !isFinite(end)) { return data; }

        var requestedSamples = Number(samples);
        var hasSampleLimit = isFinite(requestedSamples) && requestedSamples > 0;
        var sampleLimit = hasSampleLimit ? Math.max(1, Math.floor(requestedSamples)) : null;
        var interval = Number(step);
        var hasStep = isFinite(interval) && interval > 0;
        var count;
        var dx;

        if (hasStep) {
            var span = Math.abs(end - start);
            var pointsAtStep = Math.floor(span / interval + 1e-10) + 1;
            count = hasSampleLimit ? Math.min(sampleLimit, pointsAtStep) : pointsAtStep;
            dx = (end >= start ? 1 : -1) * interval;
        } else {
            count = sampleLimit || 100;
            dx = count > 1 ? (end - start) / (count - 1) : 0;
        }

        for (var i = 0; i < count; i++) {
            var x = start + i * dx;
            try {
                var y = math.evaluate(expr, { x: x });
                if (isFinite(y)) {
                    data.push({ x: x, y: y });
                }
            } catch (e) {
                // skip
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

            var labelConfig = sample.label;
            if (typeof labelConfig === 'string') {
                labelConfig = { text: labelConfig };
            }
            var labelText = labelConfig && labelConfig.text ? labelConfig.text : '';
            var labelColor = labelConfig && labelConfig.color ? labelConfig.color : color;
            var labelFont = labelConfig && labelConfig.font ? labelConfig.font : '11px sans-serif';
            var labelPosition = labelConfig ? labelConfig.position : null;
            var labelOffset = (labelConfig && labelConfig.offset) ? labelConfig.offset : null;

            var allPoints = [];
            if (sample.points && Array.isArray(sample.points)) {
                allPoints = allPoints.concat(sample.points.map(function (point) {
                    return Object.assign({}, point, {x: self._xCoordinate(point.x)});
                }));
            }
            if (sample.x_data && sample.y_data &&
                Array.isArray(sample.x_data) && Array.isArray(sample.y_data)) {
                var minLen = Math.min(sample.x_data.length, sample.y_data.length);
                for (var i = 0; i < minLen; i++) {
                    allPoints.push({ x: self._xCoordinate(sample.x_data[i]), y: sample.y_data[i] });
                }
            }
            if (!allPoints.length) { return; }

            if (shape === 'segment') {
                var line = d3.line()
                    .x(function (d) { return self.xScale(d.x); })
                    .y(function (d) { return self.yScale(d.y); });

                switch (curveType) {
                    case 'basis': line.curve(d3.curveBasis); break;
                    case 'cardinal': line.curve(d3.curveCardinal); break;
                    case 'catmull-rom':
                    case 'catmullRom': line.curve(d3.curveCatmullRom); break;
                    case 'monotone':
                    case 'monotoneX': line.curve(d3.curveMonotoneX); break;
                    case 'natural': line.curve(d3.curveNatural); break;
                    case 'step': line.curve(d3.curveStep); break;
                    case 'step-before':
                    case 'stepBefore': line.curve(d3.curveStepBefore); break;
                    case 'step-after':
                    case 'stepAfter': line.curve(d3.curveStepAfter); break;
                    default: line.curve(d3.curveLinear);
                }

                var path = self.gSamples.append('path')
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

                if (labelText && self.opts.showPointLabels) {
                    var screenPoints = allPoints.map(function (p) {
                        return { x: self.xScale(p.x), y: self.yScale(p.y) };
                    });

                    var labelScreenPos = null;
                    if (labelPosition === 'centroid') {
                        labelScreenPos = self._computeVisibleCentroid(screenPoints);
                    } else if (labelPosition && typeof labelPosition === 'object' &&
                        Number.isFinite(labelPosition.x) && Number.isFinite(labelPosition.y)) {
                        labelScreenPos = self._clampToViewport(
                            self.xScale(labelPosition.x),
                            self.yScale(labelPosition.y),
                            6
                        );
                    }

                    if (!labelScreenPos) {
                        labelScreenPos = self._computeVisibleCentroid(screenPoints);
                    }
                    if (!labelScreenPos && screenPoints.length) {
                        labelScreenPos = self._clampToViewport(screenPoints[0].x, screenPoints[0].y, 6);
                    }

                    if (labelScreenPos) {
                        var offsetX = (labelOffset && Number.isFinite(labelOffset.x)) ? labelOffset.x : 0;
                        var defaultY = labelPosition === 'centroid' ? 0 : -8;
                        var offsetY = (labelOffset && Number.isFinite(labelOffset.y)) ? labelOffset.y : defaultY;
                        var finalPos = self._clampToViewport(
                            labelScreenPos.x + offsetX,
                            labelScreenPos.y + offsetY,
                            6
                        );

                        self.gSamples.append('text')
                            .attr('x', finalPos.x)
                            .attr('y', finalPos.y)
                            .attr('text-anchor', 'middle')
                            .style('font', labelFont)
                            .style('fill', labelColor)
                            .text(labelText);
                    }
                }
            } else {
                var sampleLabelBase = labelText;

                allPoints.forEach(function (pt, idx) {
                    var g = self.gSamples.append('g')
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
                                .attr('points', '0,' + (-h) + ' ' + (-size) + ',' + h + ' ' + size + ',' + h)
                                .attr('fill', fill === 'none' ? color : fill)
                                .attr('stroke', color)
                                .attr('stroke-width', 1.5);
                            break;

                        case 'cross':
                            g.append('line')
                                .attr('x1', -size).attr('y1', 0)
                                .attr('x2', size).attr('y2', 0)
                                .attr('stroke', color)
                                .attr('stroke-width', 2);
                            g.append('line')
                                .attr('x1', 0).attr('y1', -size)
                                .attr('x2', 0).attr('y2', size)
                                .attr('stroke', color)
                                .attr('stroke-width', 2);
                            break;

                        case 'x':
                            g.append('line')
                                .attr('x1', -size).attr('y1', -size)
                                .attr('x2', size).attr('y2', size)
                                .attr('stroke', color)
                                .attr('stroke-width', 2);
                            g.append('line')
                                .attr('x1', -size).attr('y1', size)
                                .attr('x2', size).attr('y2', -size)
                                .attr('stroke', color)
                                .attr('stroke-width', 2);
                            break;

                        case 'sample':
                            var y0Pixel = self.yScale(0);
                            var sampleLine = g.append('line')
                                .attr('x1', 0).attr('y1', 0)
                                .attr('x2', 0).attr('y2', y0Pixel - self.yScale(pt.y))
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
                            if (pt.label.color) { pointLabelColor = pt.label.color; }
                            if (pt.label.font) { pointLabelFont = pt.label.font; }
                        } else if (typeof pt.label === 'string') {
                            pointLabelText = pt.label;
                        }

                        if (!pointLabelText) {
                            if (allPoints.length > 1 && sampleLabelBase) {
                                pointLabelText = sampleLabelBase + '[' + idx + ']';
                                pointLabelColor = labelColor;
                                pointLabelFont = labelFont;
                            } else if (allPoints.length === 1 && sampleLabelBase) {
                                pointLabelText = sampleLabelBase;
                                pointLabelColor = labelColor;
                                pointLabelFont = labelFont;
                            }
                        }

                        if (pointLabelText) {
                            g.append('text')
                                .attr('x', 0)
                                .attr('y', -(size + 6))
                                .attr('text-anchor', 'middle')
                                .style('font', pointLabelFont)
                                .style('fill', pointLabelColor)
                                .text(pointLabelText);
                        }
                    }
                });
            }
        });
    };

    MathPlotWidget.prototype.update = function (newOpts) {
        var hadZoom = !!this.opts.enableZoomPan;
        Object.assign(this.opts, newOpts);
        if (this.opts.enableZoomPan && !hadZoom) {
            this._setupZoom();
        } else if (!this.opts.enableZoomPan && hadZoom) {
            this.svg.on('.zoom', null);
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
        if (!points || points.length === 0) {return null; }

        var width = this.originalInnerWidth;
        var height = this.originalInnerHeight;

        var clipped = this._clipPolygon(points, width, height);
        if (!clipped.length) {return null; }

        var area = 0, cx = 0, cy = 0;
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

        var minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
        clipped.forEach(function (p) {
            if (p.x < minX) { minX = p.x; }
            if (p.x > maxX) { maxX = p.x; }
            if (p.y < minY) { minY = p.y; }
            if (p.y > maxY) { maxY = p.y; }
        });

        return this._clampToViewport((minX + maxX) / 2, (minY + maxY) / 2, 6);
    };

    MathPlotWidget.prototype._clipPolygon = function (points, width, height) {
        // var self = this;

        /**
         * Clip a polygon with a given edge.
         * @param {Array} points - The polygon points.
         * @param {Function} insideFn - Function to check if a point is inside the edge.
         * @param {Function} intersectFn - Function to find intersection with the edge.
         * @returns {Array} - The clipped polygon points.
         */
        function clipWithEdge(points, insideFn, intersectFn) {
            var output = [];
            if (!points.length) { return output; }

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

        clipped = clipWithEdge(clipped,
            function (p) { return p.x >= 0; },
            function (p1, p2) {
                var t = (0 - p1.x) / (p2.x - p1.x);
                return { x: 0, y: p1.y + t * (p2.y - p1.y) };
            });

        clipped = clipWithEdge(clipped,
            function (p) { return p.x <= width; },
            function (p1, p2) {
                var t = (width - p1.x) / (p2.x - p1.x);
                return { x: width, y: p1.y + t * (p2.y - p1.y) };
            });

        clipped = clipWithEdge(clipped,
            function (p) { return p.y >= 0; },
            function (p1, p2) {
                var t = (0 - p1.y) / (p2.y - p1.y);
                return { x: p1.x + t * (p2.x - p1.x), y: 0 };
            });

        clipped = clipWithEdge(clipped,
            function (p) { return p.y <= height; },
            function (p1, p2) {
                var t = (height - p1.y) / (p2.y - p1.y);
                return { x: p1.x + t * (p2.x - p1.x), y: height };
            });

        return clipped;
    };

    return MathPlotWidget;
});
