<?php
// This file is part of Moodle - http://moodle.org/.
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
 * Describes the execution limit setting.
 *
 * Numeric execution limit setting that requires its paired limit when disabled.
 */
final class execution_limit_setting extends \admin_setting_configtext {
    /** @var string Full setting name of the other execution limit. */
    private string $pairedsetting;

    /**
     * Handles construct.
     */
    public function __construct(
        string $name,
        string $visiblename,
        string $description,
        string $defaultsetting,
        string $pairedsetting
    ) {
        parent::__construct($name, $visiblename, $description, $defaultsetting, '/^[0-9]+$/', 10);
        $this->pairedsetting = $pairedsetting;
    }

    #[\Override]
    /**
     * Handles validate.
     */
    public function validate($data) {
        $valid = parent::validate($data);
        if ($valid !== true) {
            return $valid;
        }
        if ((int)$data > 0) {
            return true;
        }

        // Admin settings are submitted together. Check the paired field before either value is written.
        $pairedfield = 's_' . str_replace('/', '_', $this->pairedsetting);
        $pairedvalue = optional_param($pairedfield, null, PARAM_INT);
        if ($pairedvalue === null) {
            [$component, $settingname] = explode('/', $this->pairedsetting, 2);
            $pairedvalue = get_config($component, $settingname);
        }
        if (
            $pairedvalue !== null && preg_match('/^[0-9]+$/D', (string)$pairedvalue)
                && (int)$pairedvalue > 0
        ) {
            return true;
        }
        return get_string('executionlimitsrequired', 'qtype_numericaljps');
    }
}
