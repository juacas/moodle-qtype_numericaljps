/** Canonical attachment maps for context comparisons. */
define([], function () {
    'use strict';

    /**
     * Accept empty arrays from older context responses as named maps.
     * @param {*} value Attachment collection.
     * @returns {Object} Named attachment map.
     */
    function normalize(value) {
        if (!value || typeof value !== 'object') {
            return {};
        }
        return Array.isArray(value) ? Object.assign({}, value) : value;
    }

    return {normalize};
});
