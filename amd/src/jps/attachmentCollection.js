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
 * @module     qtype_numericaljps/jps/attachmentCollection
 * @copyright  2026 Juan Pablo de Castro <juan.pablo.de.castro@gmail.com>
 * @license    http://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later
 */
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
