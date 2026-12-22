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
 * @module     qtype_numericaljps/jps/contextObjectIdentity
 * @copyright  2026 Juan Pablo de Castro <juan.pablo.de.castro@gmail.com>
 * @license    http://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later
 */
/** Track identities of named context objects between saves. */
define([], function () {
    'use strict';

    /**
     * Create a tracker for any number of named object collections.
     * @returns {Object} Snapshot and rename lookup functions.
     */
    function create() {
        let collections = new Map();
        return {
            /**
             * Set the saved baseline for each collection.
             * @param {Object} groups Maps keyed by collection name.
             * @returns {void}
             */
            reset(groups) {
                collections = new Map();
                Object.entries(groups || {}).forEach(([group, items]) => {
                    const identities = new WeakMap();
                    Object.entries(items || {}).forEach(([name, item]) => {
                        if (item && typeof item === 'object') {
                            identities.set(item, name);
                        }
                    });
                    collections.set(group, identities);
                });
            },
            /**
             * Find current objects that have a different name from the baseline.
             * @param {string} group Collection name.
             * @param {Object} items Current collection.
             * @returns {Array} Previous and current names.
             */
            getRenames(group, items) {
                const identities = collections.get(group);
                if (!identities) {
                    return [];
                }
                return Object.entries(items || {}).flatMap(([name, item]) => {
                    const previousName = item && typeof item === 'object' ? identities.get(item) : undefined;
                    return previousName !== undefined && previousName !== name ? [{previousName, name}] : [];
                });
            }
        };
    }
    return {create};
});
