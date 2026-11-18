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

namespace qtype_numericaljps\event;


/**
 * Describes the context executed.
 *
 * A saved JPScript context completed one interpreter invocation.
 */
final class context_executed extends \core\event\base {
    /**
     * Handles init.
     */
    protected function init(): void {
        $this->data['objecttable'] = 'qtype_numericaljps_context';
        $this->data['crud'] = 'r';
        $this->data['edulevel'] = self::LEVEL_OTHER;
    }

    /**
     * Gets name.
     */
    public static function get_name(): string {
        return get_string('event_context_executed', 'qtype_numericaljps');
    }

    /**
     * Gets description.
     */
    public function get_description(): string {
        $details = (object)[
            'contextid' => $this->objectid,
            'version' => $this->other['contextversion'],
            'milliseconds' => format_float($this->other['durationus'] / 1000, 3),
            'steps' => $this->other['steps'],
            'status' => get_string($this->other['failed'] ? 'event_context_failed' :
                'event_context_completed', 'qtype_numericaljps'),
        ];
        return get_string('event_context_executed_description', 'qtype_numericaljps', $details);
    }

    /**
     * Gets url.
     */
    public function get_url(): \moodle_url {
        return new \moodle_url('/question/type/numericaljps/executionstats.php');
    }

    /**
     * Gets objectid mapping.
     */
    public static function get_objectid_mapping() {
        return self::NOT_MAPPED;
    }

    /**
     * Gets other mapping.
     */
    public static function get_other_mapping(): array {
        return [];
    }
}
