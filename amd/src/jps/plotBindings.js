/**
 * @file
 * @description This file contains the plot bindings for the JPS plugin.
 * @copyright Copyright (c) 2026, Juan Pablo de Castro <juan.pablo.decastro@gmail.com>
 * @license GNU General Public License v3.0 (https://www.gnu.org/licenses/gpl-3.0.html)
 */
define([], function () {
    'use strict';

    const REF = 'ref';
    const LEGACY_REF = '$jpsref';

    /**
     * Resolve references against the current output variables before drawing a plot.
     * @param {*} value A plot value.
     * @param {Object} vars Output variables.
     * @returns {*} The resolved value.
     */
    function materialize(value, vars) {
        if (Array.isArray(value)) {
            return value.map((child) => materialize(child, vars));
        }
        if (value && typeof value === 'object') {
            const keys = Object.keys(value);
            if (
                keys.length === 1 &&
                (keys[0] === REF || keys[0] === LEGACY_REF) &&
                typeof value[keys[0]] === 'string'
            ) {
                const path = value[keys[0]].split('.');
                let resolved = vars;
                for (const segment of path) {
                    if (
                        !resolved ||
                        typeof resolved !== 'object' ||
                        !Object.prototype.hasOwnProperty.call(resolved, segment)
                    ) {
                        return null;
                    }
                    resolved = resolved[segment];
                }
                return resolved;
            }
            const copy = {};
            keys.forEach((key) => {
                copy[key] = materialize(value[key], vars);
            });
            return copy;
        }
        return value;
    }

    return {materialize: materialize};
});
