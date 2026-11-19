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
 * Describes the execution statistics.
 *
 * Measurements and site-wide rankings for saved JPScript contexts.
 */
final class execution_statistics {
    /**
     * Handles record.
     *
     * Save one completed interpreter invocation, including controlled failures.
     */
    public static function record(
        int $contextid,
        ?string $uuid,
        int $version,
        float $seconds,
        int $steps,
        bool $failed,
        ?string $errormessage = null
    ): void {
        global $DB;
        $enabled = get_config('qtype_numericaljps', 'executionlogenabled');
        if ($contextid <= 0 || !$uuid) {
            return; // Drafts and mismatched identifiers must not be attributed to a saved context.
        }
        $context = $DB->get_record(
            'qtype_numericaljps_context',
            ['id' => $contextid, 'uuid' => $uuid],
            'id,userid',
            IGNORE_MISSING
        );
        if (!$context) {
            return;
        }
        $durationus = max(0, (int)round($seconds * 1000000));
        $steps = max(0, $steps);
        $errormessage = $failed ? trim((string)$errormessage) : null;
        $runid = 0;
        if ($enabled === false || $enabled) {
            $runid = (int)$DB->insert_record('qtype_numericaljps_run', (object)[
                'contextid' => $contextid,
                'contextversion' => $version,
                'durationus' => $durationus,
                'steps' => $steps,
                'failed' => (int)$failed,
                'errormessage' => $errormessage,
                'timecreated' => time(),
            ]);
        }
        // The standard Moodle event is independent from the optional statistics table.
        $eventclass = $failed ? \qtype_numericaljps\event\context_error::class :
            \qtype_numericaljps\event\context_executed::class;
        $other = [
            'contextversion' => $version,
            'durationus' => $durationus,
            'steps' => $steps,
            'failed' => (int)$failed,
            'runid' => $runid,
        ];
        if ($failed) {
            $other['errormessage'] = $errormessage ?: get_string('executionerror_unknown', 'qtype_numericaljps');
        }
        $eventclass::create([
            'context' => \context_system::instance(),
            'objectid' => $contextid,
            'relateduserid' => (int)$context->userid,
            'other' => $other,
        ])->trigger();
    }

    /**
     * Delete execution measurements older than the configured retention period.
     *
     * @param int|null $now Current timestamp override used by tests.
     * @return int Number of deleted measurements.
     */
    public static function purge_expired(?int $now = null): int {
        global $DB;
        $retention = get_config('qtype_numericaljps', 'executionlogretention');
        $retention = $retention === false ? 180 * DAYSECS : (int)$retention;
        if ($retention <= 0) {
            return 0;
        }
        $cutoff = ($now ?? time()) - $retention;
        $params = ['cutoff' => $cutoff];
        $count = $DB->count_records_select('qtype_numericaljps_run', 'timecreated < :cutoff', $params);
        if ($count) {
            $DB->delete_records_select('qtype_numericaljps_run', 'timecreated < :cutoff', $params);
        }
        return $count;
    }

    /**
     * Handles slowest.
     *
     * Return the contexts with the highest mean or single-run execution time.
     */
    public static function slowest(string $order, int $limit = 20): array {
        global $DB;
        $orderfield = $order === 'max' ? 'maxdurationus' : 'avgdurationus';
        $sql = "SELECT c.id, c.uuid, c.name, c.userid, c.version,
                       COUNT(r.id) AS runs, SUM(r.failed) AS failures,
                       MIN(r.durationus) AS mindurationus,
                       MAX(r.durationus) AS maxdurationus,
                       AVG(r.durationus) AS avgdurationus,
                       MIN(r.steps) AS minsteps, MAX(r.steps) AS maxsteps,
                       AVG(r.steps) AS avgsteps
                  FROM {qtype_numericaljps_context} c
                  JOIN {qtype_numericaljps_run} r ON r.contextid = c.id
              GROUP BY c.id, c.uuid, c.name, c.userid, c.version
              ORDER BY $orderfield DESC, c.id ASC";
        return array_values($DB->get_records_sql($sql, [], 0, $limit));
    }

    /**
     * Handles overview.
     *
     * Site-wide measurement summary.
     */
    public static function overview(): ?\stdClass {
        global $DB;
        $sql = "SELECT COUNT(r.id) AS runs, COUNT(DISTINCT r.contextid) AS contexts,
                       SUM(r.failed) AS failures,
                       MIN(r.durationus) AS mindurationus,
                       MAX(r.durationus) AS maxdurationus,
                       AVG(r.durationus) AS avgdurationus,
                       MIN(r.steps) AS minsteps, MAX(r.steps) AS maxsteps,
                       AVG(r.steps) AS avgsteps
                  FROM {qtype_numericaljps_run} r
                  JOIN {qtype_numericaljps_context} c ON c.id = r.contextid";
        return $DB->get_record_sql($sql) ?: null;
    }

    /**
     * Return individual execution times for the platform and the contexts on the current table page.
     *
     * @param int[] $contextids Context IDs displayed in the table.
     * @return array{all: float[], allcontextids: int[], contexts: array<int, array<string, mixed>>}
     */
    public static function execution_points_for_contexts(array $contextids): array {
        global $DB;
        $contextids = array_values(array_unique(array_map('intval', $contextids)));
        $wanted = array_fill_keys($contextids, true);
        $result = ['all' => [], 'allcontextids' => [], 'allfailed' => [], 'contexts' => []];
        if ($contextids) {
            $names = $DB->get_records_list('qtype_numericaljps_context', 'id', $contextids, '', 'id,name');
            foreach ($contextids as $contextid) {
                if (isset($names[$contextid])) {
                    $result['contexts'][$contextid] = [
                        'id' => $contextid,
                        'name' => $names[$contextid]->name,
                        'values' => [],
                        'failed' => [],
                    ];
                }
            }
        }
        $sql = "SELECT r.id, r.contextid, r.durationus, r.failed
                  FROM {qtype_numericaljps_run} r
                  JOIN {qtype_numericaljps_context} c ON c.id = r.contextid
              ORDER BY r.id";
        $records = $DB->get_recordset_sql($sql);
        foreach ($records as $record) {
            $contextid = (int)$record->contextid;
            $milliseconds = (float)$record->durationus / 1000;
            $result['all'][] = $milliseconds;
            $result['allcontextids'][] = $contextid;
            $result['allfailed'][] = (bool)$record->failed;
            if (!isset($wanted[$contextid])) {
                continue;
            }
            $result['contexts'][$contextid]['values'][] = $milliseconds;
            $result['contexts'][$contextid]['failed'][] = (bool)$record->failed;
        }
        $records->close();
        $result['contexts'] = array_values($result['contexts']);
        return $result;
    }

    /**
     * Courses containing linked question definitions or non-preview activity uses.
     * The context's creation course is deliberately excluded unless a question uses it there.
     *
     * @param int[] $contextids Saved context IDs shown on the current table page.
     * @return array<int, array<int, string>> Context ID => course ID => course full name.
     */
    public static function courses_for_contexts(array $contextids): array {
        global $DB;
        $contextids = array_values(array_unique(array_map('intval', $contextids)));
        if (!$contextids) {
            return [];
        }
        $references = 'SELECT questionid, jpscontextid AS contextid FROM {question_numericaljps_options}
                       UNION SELECT questionid, contextid FROM {qtype_numericaljps_context_map}';
        [$insql, $inparams] = $DB->get_in_or_equal($contextids, SQL_PARAMS_NAMED, 'ctxid');
        $params = $inparams + ['modulelevel' => CONTEXT_MODULE, 'courselevel' => CONTEXT_COURSE];
        $bankquery = "SELECT DISTINCT refs.contextid, cr.id AS courseid, cr.fullname
                        FROM ($references) refs
                        JOIN {question_versions} qv ON qv.questionid = refs.questionid
                        JOIN {question_bank_entries} qbe ON qbe.id = qv.questionbankentryid
                        JOIN {question_categories} qc ON qc.id = qbe.questioncategoryid
                        JOIN {context} bankctx ON bankctx.id = qc.contextid
                   LEFT JOIN {course_modules} cm ON bankctx.contextlevel = :modulelevel
                                                  AND cm.id = bankctx.instanceid
                        JOIN {course} cr ON cr.id = CASE WHEN bankctx.contextlevel = :courselevel
                                                        THEN bankctx.instanceid ELSE cm.course END
                       WHERE refs.contextid $insql";
        $result = [];
        $bankrows = $DB->get_recordset_sql($bankquery, $params);
        foreach ($bankrows as $row) {
            $result[(int)$row->contextid][(int)$row->courseid] = $row->fullname;
        }
        $bankrows->close();

        $usagequery = "SELECT DISTINCT refs.contextid, cr.id AS courseid, cr.fullname
                         FROM ($references) refs
                         JOIN {question_attempts} qa ON qa.questionid = refs.questionid
                         JOIN {question_usages} qu ON qu.id = qa.questionusageid
                         JOIN {context} usectx ON usectx.id = qu.contextid
                    LEFT JOIN {course_modules} cm ON usectx.contextlevel = :modulelevel
                                                   AND cm.id = usectx.instanceid
                         JOIN {course} cr ON cr.id = CASE WHEN usectx.contextlevel = :courselevel
                                                         THEN usectx.instanceid ELSE cm.course END
                        WHERE refs.contextid $insql
                          AND qu.component <> :previewcomponent";
        $usagerows = $DB->get_recordset_sql(
            $usagequery,
            $params + ['previewcomponent' => 'core_question_preview']
        );
        foreach ($usagerows as $row) {
            $result[(int)$row->contextid][(int)$row->courseid] = $row->fullname;
        }
        $usagerows->close();
        foreach ($result as &$courses) {
            natcasesort($courses);
        }
        unset($courses);
        return $result;
    }
}
