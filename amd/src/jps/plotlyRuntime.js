define([], function () {
    'use strict';

    const VERSION = '2.27.0';
    const CDN_URL = 'https://cdn.plot.ly/plotly-' + VERSION + '.min.js';
    let runtimePromise = null;

    /**
     * Build the URL for the locally bundled Plotly runtime.
     * @returns {string} Runtime URL.
     */
    function localUrl() {
        const wwwroot = window.M && M.cfg && M.cfg.wwwroot ? M.cfg.wwwroot : '';
        return wwwroot + '/question/type/numericaljps/javascript/plotly-' + VERSION + '.min.js';
    }

    /**
     * Check whether an object exposes the Plotly methods used by this plugin.
     * @param {*} Plotly Candidate runtime.
     * @returns {boolean} Whether the runtime is usable.
     */
    function validRuntime(Plotly) {
        return Plotly && typeof Plotly.newPlot === 'function' && typeof Plotly.react === 'function';
    }

    /**
     * Load and validate Plotly from a RequireJS URL.
     * @param {string} url Runtime URL.
     * @returns {Promise<Object>} Loaded Plotly runtime.
     */
    function requireUrl(url) {
        return new Promise(function (resolve, reject) {
            if (typeof require !== 'function') {
                reject(new Error('RequireJS is not available to load Plotly.'));
                return;
            }
            require([url], function (Plotly) {
                if (!validRuntime(Plotly)) {
                    reject(new Error('Plotly module loaded from ' + url + ' but did not expose the expected API.'));
                    return;
                }
                resolve(Plotly);
            }, reject);
        });
    }

    /**
     * Resolve the shared Plotly runtime, preferring the local bundle.
     * @returns {Promise<Object>} Loaded Plotly runtime.
     */
    async function load() {
        if (validRuntime(window.JPSPlotlyRuntime)) {
            return window.JPSPlotlyRuntime;
        }
        if (runtimePromise) {
            return runtimePromise;
        }

        runtimePromise = (async function () {
            let localError = null;
            try {
                const local = await requireUrl(localUrl());
                window.JPSPlotlyRuntime = local;
                return local;
            } catch (error) {
                localError = error;
            }

            try {
                const remote = await requireUrl(CDN_URL);
                window.JPSPlotlyRuntime = remote;
                return remote;
            } catch (remoteError) {
                const error = new Error(
                    'Unable to load Plotly ' +
                        VERSION +
                        ' locally or from CDN. ' +
                        'Local error: ' +
                        (localError && localError.message ? localError.message : String(localError)) +
                        '. ' +
                        'CDN error: ' +
                        (remoteError && remoteError.message ? remoteError.message : String(remoteError))
                );
                error.localError = localError;
                error.remoteError = remoteError;
                throw error;
            }
        })();

        try {
            return await runtimePromise;
        } catch (error) {
            runtimePromise = null;
            throw error;
        }
    }

    return {
        VERSION: VERSION,
        CDN_URL: CDN_URL,
        localUrl: localUrl,
        load: load,
        validRuntime: validRuntime
    };
});
