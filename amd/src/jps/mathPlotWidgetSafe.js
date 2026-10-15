define(['qtype_numericaljps/jps/mathPlotWidgetLegacy'], function(MathPlotWidgetLegacy) {
    'use strict';

    if (!MathPlotWidgetLegacy.__jpsDimensionGuardApplied) {
        const originalUpdateDimensions = MathPlotWidgetLegacy.prototype._updateDimensions;

        MathPlotWidgetLegacy.prototype._updateDimensions = function() {
            const margin = this.opts.margin || {top: 0, right: 0, bottom: 0, left: 0};
            const minWidth = (Number(margin.left) || 0) + (Number(margin.right) || 0) + 2;
            const minHeight = (Number(margin.top) || 0) + (Number(margin.bottom) || 0) + 2;
            const node = this.container && typeof this.container.node === 'function' ? this.container.node() : null;
            const rect = node && typeof node.getBoundingClientRect === 'function'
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
