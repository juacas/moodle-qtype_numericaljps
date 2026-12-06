define('split-shim', [], function () {
    /**
     * Sometimes Split.js may load asynchronously. This utility waits until it's ready.
     * @param {*} fn
     * @param {*} cb
     * @returns
     */
    function wait(fn, cb) {
        if (typeof fn === 'function') {
            return cb(fn);
        }
        return setTimeout(() => wait(window.Split, cb), 20);
    }
    return {
        ready(cb) {
            wait(window.Split, cb);
        }
    };
});
