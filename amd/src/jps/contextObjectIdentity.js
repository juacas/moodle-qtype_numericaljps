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
