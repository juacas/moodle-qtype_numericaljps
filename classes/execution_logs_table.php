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

namespace qtype_numericaljps;


/**
 * Describes the execution logs table.
 *
 * Sortable, paginated list of execution records for one context.
 */
final class execution_logs_table extends \core_table\sql_table {
    /**
     * Handles construct.
     */
    public function __construct(\moodle_url $url, int $contextid, bool $onlyerrors = false) {
        parent::__construct('qtype_numericaljps_executionlogs');
        $columns = ['id', 'timecreated', 'contextversion', 'durationus', 'steps', 'status', 'reason'];
        $this->define_columns($columns);
        $this->define_headers([
            get_string('executionerrors_id', 'qtype_numericaljps'),
            get_string('executionerrors_time', 'qtype_numericaljps'),
            get_string('executionerrors_version', 'qtype_numericaljps'),
            get_string('executionerrors_duration', 'qtype_numericaljps'),
            get_string('executionerrors_steps', 'qtype_numericaljps'),
            get_string('executionlogs_status', 'qtype_numericaljps'),
            get_string('executionerrors_reason', 'qtype_numericaljps'),
        ]);
        $this->define_baseurl($url);
        $this->sortable(true, 'timecreated', SORT_DESC);
        $this->no_sorting('reason');
        $this->collapsible(false);
        $this->pageable(true);
        $this->set_attribute('class', 'generaltable table table-striped');

        $where = 'r.contextid = :contextid';
        $params = ['contextid' => $contextid];
        if ($onlyerrors) {
            $where .= ' AND r.failed = :failed';
            $params['failed'] = 1;
        }
        $this->set_sql(
            'r.id, r.timecreated, r.contextversion, r.durationus, r.steps,
                r.failed AS status, r.errormessage',
            '{qtype_numericaljps_run} r',
            $where,
            $params
        );
    }

    /**
     * Handles col timecreated.
     */
    public function col_timecreated(\stdClass $row): string {
        return userdate((int)$row->timecreated);
    }

    /**
     * Handles col contextversion.
     */
    public function col_contextversion(\stdClass $row): string {
        return (string)(int)$row->contextversion;
    }

    /**
     * Handles col durationus.
     */
    public function col_durationus(\stdClass $row): string {
        return format_float((float)$row->durationus / 1000, 3) . ' ms';
    }

    /**
     * Handles col steps.
     */
    public function col_steps(\stdClass $row): string {
        return (string)(int)$row->steps;
    }

    /**
     * Handles col status.
     */
    public function col_status(\stdClass $row): string {
        $key = !empty($row->status) ? 'executionlogs_failed' : 'executionlogs_success';
        $class = !empty($row->status) ? 'text-danger font-weight-bold' : 'text-success';
        return \html_writer::tag('span', get_string($key, 'qtype_numericaljps'), ['class' => $class]);
    }

    /**
     * Handles col reason.
     */
    public function col_reason(\stdClass $row): string {
        if (empty($row->status)) {
            return '—';
        }
        $message = trim((string)$row->errormessage);
        if ($message === '') {
            $message = get_string('executionerror_unknown', 'qtype_numericaljps');
        }
        return \html_writer::tag('div', nl2br(s($message)), ['class' => 'text-danger']);
    }
}
