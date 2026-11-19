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
 * Describes the execution statistics table.
 *
 * One sortable, paginated Moodle table for saved JPScript execution metrics.
 */
final class execution_statistics_table extends \core_table\sql_table {
    /** @var array<int, array<int, string>> Courses for rows on the current page. */
    private array $courses = [];
    /** @var string Page from which execution statistics were opened. */
    private string $origin;

    /**
     * Handles construct.
     */
    public function __construct(\moodle_url $url, string $origin = 'reports') {
        global $DB;
        $this->origin = $origin === 'settings' ? 'settings' : 'reports';
        parent::__construct('qtype_numericaljps_executionstats');
        $columns = ['context', 'owner', 'courses', 'runs', 'failures', 'mintime', 'avgtime', 'maxtime',
            'minsteps', 'avgsteps', 'maxsteps'];
        $this->define_columns($columns);
        $this->define_headers(array_map(static fn(string $column): string =>
            get_string('executionstats_' . $column, 'qtype_numericaljps'), $columns));
        $this->define_baseurl($url);
        $this->sortable(true, 'avgtime', SORT_DESC);
        $this->no_sorting('courses');
        $this->collapsible(false);
        $this->pageable(true);
        $this->set_attribute('class', 'generaltable table table-striped');

        $ownername = $DB->sql_concat('u.lastname', "' '", 'u.firstname');
        $metrics = 'SELECT contextid, COUNT(id) AS runs, SUM(failed) AS failures,
                          MIN(durationus) AS mintime, AVG(durationus) AS avgtime,
                          MAX(durationus) AS maxtime, MIN(steps) AS minsteps,
                          AVG(steps) AS avgsteps, MAX(steps) AS maxsteps
                     FROM {qtype_numericaljps_run}
                 GROUP BY contextid';
        $this->set_sql(
            "c.id, c.uuid, c.name AS context, c.userid, c.version,
                        u.firstname, u.lastname, u.firstnamephonetic, u.lastnamephonetic,
                        u.middlename, u.alternatename, $ownername AS owner,
                        r.runs, r.failures, r.mintime, r.avgtime, r.maxtime,
                        r.minsteps, r.avgsteps, r.maxsteps",
            "{qtype_numericaljps_context} c
             JOIN ($metrics) r ON r.contextid = c.id
             JOIN {user} u ON u.id = c.userid",
            '1 = 1'
        );
    }

    #[\Override]
    /**
     * Handles query db.
     */
    public function query_db($pagesize, $useinitialsbar = true) {
        parent::query_db($pagesize, false);
        $this->courses = execution_statistics::courses_for_contexts(array_keys($this->rawdata ?? []));
    }

    /**
     * Handles context ids.
     *
     * IDs available for the standard context-card dialog.
     */
    public function context_ids(): array {
        return array_map('intval', array_keys($this->rawdata ?? []));
    }

    /**
     * Handles col context.
     */
    public function col_context(\stdClass $row): string {
        $button = \html_writer::tag('button', s($row->context), [
            'type' => 'button', 'class' => 'btn btn-link p-0',
            'data-jps-context-id' => (int)$row->id,
            'title' => get_string('executionstats_viewcontext', 'qtype_numericaljps'),
        ]);
        return $button . \html_writer::empty_tag('br') .
            \html_writer::tag(
                'small',
                s($row->uuid) . ' · v' . (int)$row->version,
                ['class' => 'text-muted']
            );
    }

    /**
     * Handles col owner.
     */
    public function col_owner(\stdClass $row): string {
        return \html_writer::link(
            new \moodle_url('/user/profile.php', ['id' => (int)$row->userid]),
            s(fullname($row))
        );
    }

    /**
     * Handles col courses.
     */
    public function col_courses(\stdClass $row): string {
        $links = [];
        foreach ($this->courses[(int)$row->id] ?? [] as $courseid => $name) {
            $links[] = \html_writer::link(new \moodle_url('/course/view.php', ['id' => $courseid]), s($name));
        }
        return $links ? implode(\html_writer::empty_tag('br'), $links) : '—';
    }

    /**
     * Handles col runs.
     */
    public function col_runs(\stdClass $row): string {
        $params = [
            'contextid' => (int)$row->id,
        ];
        if ($this->origin === 'settings') {
            $params['origin'] = 'settings';
        }
        return \html_writer::link(
            new \moodle_url('/question/type/numericaljps/executionlogs.php', $params),
            (string)(int)$row->runs,
            [
            'title' => get_string('executionstats_viewruns', 'qtype_numericaljps'),
            ]
        );
    }

    /**
     * Handles col failures.
     */
    public function col_failures(\stdClass $row): string {
        $failures = (int)$row->failures;
        if ($failures === 0) {
            return '0';
        }
        $params = [
            'contextid' => (int)$row->id,
            'error' => 1,
        ];
        if ($this->origin === 'settings') {
            $params['origin'] = 'settings';
        }
        return \html_writer::link(
            new \moodle_url('/question/type/numericaljps/executionlogs.php', $params),
            (string)$failures,
            [
            'class' => 'text-danger font-weight-bold',
            'title' => get_string('executionstats_viewerrors', 'qtype_numericaljps'),
            ]
        );
    }

    /**
     * Handles milliseconds.
     */
    private static function milliseconds($value): string {
        return format_float((float)$value / 1000, 3) . ' ms';
    }

    /**
     * Handles col mintime.
     */
    public function col_mintime(\stdClass $row): string {
        return self::milliseconds($row->mintime);
    }

    /**
     * Handles col avgtime.
     */
    public function col_avgtime(\stdClass $row): string {
        return self::milliseconds($row->avgtime);
    }

    /**
     * Handles col maxtime.
     */
    public function col_maxtime(\stdClass $row): string {
        return self::milliseconds($row->maxtime);
    }

    /**
     * Handles col avgsteps.
     */
    public function col_avgsteps(\stdClass $row): string {
        return format_float((float)$row->avgsteps, 1);
    }
}
