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
 * @module     qtype_numericaljps/jps/split-shim
 * @copyright  2026 Juan Pablo de Castro <juan.pablo.de.castro@gmail.com>
 * @license    http://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later
 */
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
