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

namespace qtype_numericaljps\task;


/**
 * Describes the purge execution logs.
 *
 * Daily removal of JPScript execution measurements beyond their retention period.
 */
final class purge_execution_logs extends \core\task\scheduled_task {
    /**
     * Gets name.
     */
    public function get_name(): string {
        return get_string('taskpurgeexecutionlogs', 'qtype_numericaljps');
    }

    /**
     * Handles execute.
     */
    public function execute(): void {
        $deleted = \qtype_numericaljps\execution_statistics::purge_expired();
        mtrace(get_string('taskpurgeexecutionlogs_result', 'qtype_numericaljps', $deleted));
    }
}
