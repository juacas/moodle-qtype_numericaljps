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
 * @module     qtype_numericaljps/jps/split-amd
 * @copyright  2026 Juan Pablo de Castro <juan.pablo.de.castro@gmail.com>
 * @license    http://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later
 */
// Minimal Split.js-like AMD module (horizontal/vertical gutters)
(function (root, factory) {
    if (typeof define === 'function' && define.amd) {
        define([], factory);
    } else {
        root.Split = factory();
    }
})(typeof self !== 'undefined' ? self : this, function () {
    /**
     * Adjust element sizes based on stored percentages.
     * @param {*} elements
     * @param {*} sizes
     * @param {*} isVertical
     */
    function setSizes(elements, sizes, isVertical) {
        // Const total = elements.reduce((a,e)=>a + e.__split_size,0);
        elements.forEach((el, i) => {
            const fr = sizes[i] / 100;
            const sizePx = el.parentNode[isVertical ? 'clientHeight' : 'clientWidth'] * fr;
            el.style[isVertical ? 'height' : 'width'] = sizePx + 'px';
        });
    }
    /**
     * Create a Split instance on the given element IDs.
     * @param {*} ids
     * @param {*} opts
     */
    function Split(ids, opts) {
        opts = opts || {};
        const direction = opts.direction === 'vertical' ? 'vertical' : 'horizontal';
        const isVertical = direction === 'vertical';
        const gutterSize = opts.gutterSize || 6;
        const minSize = opts.minSize || [100, 100];
        const sizes = opts.sizes || ids.map(() => 100 / ids.length);
        const elements = ids.map((sel, i) => {
            const el = document.querySelector(sel);
            el.style.flex = 'none';
            el.style.position = 'relative';
            el.__split_size = sizes[i];
            return el;
        });
        // Insert gutters
        for (let i = 0; i < elements.length - 1; i++) {
            const gut = document.createElement('div');
            gut.className = 'gutter gutter-' + (isVertical ? 'vertical' : 'horizontal');
            gut.style[isVertical ? 'height' : 'width'] = gutterSize + 'px';
            gut.style[isVertical ? 'cursor' : 'cursor'] = isVertical ? 'row-resize' : 'col-resize';
            elements[i].after(gut);
            attachDrag(gut, i);
        }
        /**
         * Apply the current sizes to the elements.
         */
        function apply() {
            setSizes(
                elements,
                elements.map((e) => e.__split_size),
                isVertical
            );
        }
        /**
         * Attach drag event listeners to a gutter.
         * @param {*} gutter
         * @param {*} index
         */
        function attachDrag(gutter, index) {
            let startPos, startSizes;
            gutter.addEventListener('mousedown', (e) => {
                startPos = isVertical ? e.clientY : e.clientX;
                startSizes = [elements[index].__split_size, elements[index + 1].__split_size];
                document.addEventListener('mousemove', move);
                document.addEventListener('mouseup', up);
                e.preventDefault();
            });
            /**
             * Handle mouse move event during dragging.
             * @param {*} e
             */
            function move(e) {
                const currentPos = isVertical ? e.clientY : e.clientX;
                const delta = currentPos - startPos;
                const parentSize = isVertical ? gutter.parentNode.clientHeight : gutter.parentNode.clientWidth;
                const deltaPercent = (delta / parentSize) * 100;
                let a = startSizes[0] + deltaPercent;
                let b = startSizes[1] - deltaPercent;
                if (a < (minSize[0] * 100) / parentSize || b < (minSize[1] * 100) / parentSize) {
                    return;
                }
                elements[index].__split_size = a;
                elements[index + 1].__split_size = b;
                apply();
            }
            /**
             * Handle mouse up event to stop dragging.
             */
            function up() {
                document.removeEventListener('mousemove', move);
                document.removeEventListener('mouseup', up);
            }
        }
        apply();
        return {
            setSizes(newSizes) {
                newSizes.forEach((s, i) => {
                    elements[i].__split_size = s;
                });
                apply();
            }
        };
    }
    return Split;
});
