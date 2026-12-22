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
 * @module     qtype_numericaljps/init_mathplotwidgets_local
 * @copyright  2026 Juan Pablo de Castro <juan.pablo.de.castro@gmail.com>
 * @license    http://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later
 */
define([], function () {
    'use strict';

    var configured = false;

    var ensureLocalPaths = function () {
        if (configured) {
            return;
        }
        configured = true;

        if (typeof require !== 'function' || !require.config) {
            return;
        }

        var wwwroot = window.M && M.cfg && M.cfg.wwwroot ? M.cfg.wwwroot : '';
        require.config({
            paths: {
                d3: wwwroot + '/question/type/numericaljps/javascript/d3.min',
                math: wwwroot + '/question/type/numericaljps/javascript/math.min'
            }
        });
    };

    var init = function () {
        ensureLocalPaths();
        require(['qtype_numericaljps/init_mathplotwidgets'], function (module) {
            if (module && typeof module.init === 'function') {
                module.init();
            }
        });
    };

    return {init: init, ensureLocalPaths: ensureLocalPaths};
});
