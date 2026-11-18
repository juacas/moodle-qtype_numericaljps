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

namespace qtype_numericaljps\admin;


/**
 * Describes the positive integer setting.
 *
 * Admin setting that accepts a strictly positive integer.
 */
final class positive_integer_setting extends \admin_setting_configtext {
    /**
     * Handles validate.
     */
    public function validate($data) {
        $data = trim((string)$data);
        if (!preg_match('/^[1-9][0-9]*$/D', $data)) {
            return get_string('validateerror', 'admin');
        }
        return true;
    }
}
