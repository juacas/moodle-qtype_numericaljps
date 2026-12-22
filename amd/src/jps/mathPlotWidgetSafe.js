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
 * @module     qtype_numericaljps/jps/mathPlotWidgetSafe
 * @copyright  2026 Juan Pablo de Castro <juan.pablo.de.castro@gmail.com>
 * @license    http://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later
 */
define(['qtype_numericaljps/jps/mathPlotWidgetLegacy'], function (MathPlotWidgetLegacy) {
    'use strict';

    if (!MathPlotWidgetLegacy.__jpsDimensionGuardApplied) {
        const originalUpdateDimensions = MathPlotWidgetLegacy.prototype._updateDimensions;
        const originalUpdate = MathPlotWidgetLegacy.prototype.update;

        MathPlotWidgetLegacy.prototype.update = function (newOpts) {
            const next = Object.assign({}, newOpts);
            if (Object.prototype.hasOwnProperty.call(next, 'margin')) {
                next.margin = Object.assign({}, this.opts.margin || {}, next.margin || {});
            }
            return originalUpdate.call(this, next);
        };

        MathPlotWidgetLegacy.prototype._updateDimensions = function () {
            const defaults = {top: 20, right: 30, bottom: 40, left: 50};
            const requested = this.opts.margin || {};
            const margin = {};
            Object.keys(defaults).forEach((side) => {
                const value = requested[side];
                margin[side] =
                    value === undefined || value === null || !Number.isFinite(Number(value))
                        ? defaults[side]
                        : Math.max(0, Number(value));
            });
            this.opts.margin = margin;
            const minWidth = (Number(margin.left) || 0) + (Number(margin.right) || 0) + 2;
            const minHeight = (Number(margin.top) || 0) + (Number(margin.bottom) || 0) + 2;
            const node = this.container && typeof this.container.node === 'function' ? this.container.node() : null;
            const rect =
                node && typeof node.getBoundingClientRect === 'function'
                    ? node.getBoundingClientRect()
                    : {width: 0, height: 0};

            const originalWidth = this.opts.width;
            const originalHeight = this.opts.height;
            let temporaryWidth = false;
            let temporaryHeight = false;

            if (originalWidth === 'auto' && (!Number.isFinite(rect.width) || rect.width < minWidth)) {
                this.opts.width = Math.max(600, minWidth);
                temporaryWidth = true;
            }
            if (originalHeight === 'auto' && (!Number.isFinite(rect.height) || rect.height < minHeight)) {
                this.opts.height = Math.max(400, minHeight);
                temporaryHeight = true;
            }

            try {
                return originalUpdateDimensions.call(this);
            } finally {
                if (temporaryWidth) {
                    this.opts.width = originalWidth;
                }
                if (temporaryHeight) {
                    this.opts.height = originalHeight;
                }
            }
        };

        MathPlotWidgetLegacy.__jpsDimensionGuardApplied = true;
    }

    return MathPlotWidgetLegacy;
});
