<?php
// This file is part of Moodle - https://moodle.org/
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
 * Numerical JPScript component implementation.
 *
 * @package    qtype_numericaljps
 * @copyright  2025 Juan Pablo de Castro <juan.pablo.de.castro@gmail.com>
 * @license    http://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later
 */

namespace qtype_numericaljps\jpscript;

/**
 * Expose package-owned help through Moodle's language string manager.
 *
 * The catalogs remain the source of truth. Moodle language packs can override
 * individual `jpshelp_*` keys while CLI execution reads the catalogs directly.
 *
 * @param array<string, string> $strings Language strings being loaded by Moodle.
 * @param string $language Language code for the package catalogs.
 */
function qtype_numericaljps_add_function_help_strings(array &$strings, string $language): void {
    $root = __DIR__;
    $manifest = json_decode(file_get_contents($root . '/manifest.json'), true, 512, JSON_THROW_ON_ERROR);
    foreach ($manifest as $package) {
        $catalog = json_decode(
            file_get_contents($root . '/' . $package['id'] . '/help.' . $language . '.json'),
            true,
            512,
            JSON_THROW_ON_ERROR
        );
        foreach ($catalog as $name => $entry) {
            $prefix = 'jpshelp_' . str_replace('.', '_', $name) . '_';
            foreach (['signature', 'description', 'example', 'output'] as $field) {
                $strings[$prefix . $field] = $entry[$field];
            }
        }
    }
}
