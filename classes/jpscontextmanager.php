<?php
// This file is part of Moodle - http://moodle.org/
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
// along with Moodle.  If not, see <http://www.gnu.org/licenses/>.

namespace qtype_numericaljps;

use core\exception\moodle_exception;
use qtype_numericaljps\jpscontext;

/**
 * Class jpscontaxtmanager.
 * Store, check and retrieve jpscontext objects.
 *
 * @package    qtype_numericaljps
 * @copyright  2025 Juan Pablo de Castro <juan.pablo.de.castro@gmail.com>
 * @license    http://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later
 */
class jpscontextmanager {
    /**
     * Import a complete context, optionally replacing an owned context or assigning a new UUID.
     * Local identifiers, versions and timestamps are managed by store_as_new_version().
     * @param string $json Exported context JSON.
     * @param mixed $user Owner of the imported context.
     * @param int|null $courseid Course associated with the context.
     * @param int $targetid Owned context to replace while retaining its UUID, or zero for a general import.
     * @param bool $newuuid Import a separate context with a freshly generated UUID.
     * @return jpscontext Saved context.
     */
    public static function import_context(
        string $json,
        $user,
        ?int $courseid,
        int $targetid = 0,
        bool $newuuid = false
    ): jpscontext {
        global $USER;
        if ($targetid < 0 || ($targetid && $newuuid)) {
            throw new \invalid_parameter_exception('Choose either a target context or a new UUID.');
        }
        $ctx = jpscontext::from_import_json($json);
        $userid = (int)($user->id ?? $USER->id);
        if ($targetid) {
            $target = self::get_context_by_id($targetid, false, $userid);
            if (!$target) {
                throw new moodle_exception('invalidrecord', 'error');
            }
            $ctx->uuid = $target->uuid;
        } else if ($newuuid) {
            $ctx->uuid = jpscontext::uuidv4();
        } else {
            $existing = self::get_context_by_uuid($ctx->uuid);
            if ($existing && !self::get_context_by_id((int)$existing->id, false, $userid)) {
                throw new moodle_exception('contextui_foreignuuid', 'qtype_numericaljps');
            }
        }
        return self::store_as_new_version($ctx, $user, $courseid);
    }

    /**
     * Store a jpscontext object.
     * Ignores $ctx->version and timestamps, always store as new version.
     * If context with same UUID exists, increment version.
     * If not, store with new uuid as version 1.
     *
     * @param jpscontext $ctx The context to store.
     * @param mixed $user The user object.
     * @param int|null $courseid The course id the context is associated with. Used for listing contexts.
     * @return jpscontext The stored context with updated id and version..
     */
    public static function store_as_new_version(jpscontext $ctx, $user, ?int $courseid): jpscontext {
        global $DB, $USER;
        require_once(__DIR__ . '/../JPScript/DataFiles.php');
        \qtype_numericaljps\jpscript\JPScriptDataFiles::validate($ctx->files);
        // Ensure has uuid.
        if (empty($ctx->uuid)) {
            $ctx->uuid = jpscontext::uuidv4();
        }
        $existingctx = self::get_context_by_uuid($ctx->uuid);
        if ($existingctx) {
            $owner = $DB->get_field('qtype_numericaljps_context', 'userid', ['id' => $existingctx->id]);
            if ((int)$owner !== (int)($user->id ?? $USER->id)) {
                throw new moodle_exception('nopermissions', 'error', '', 'edit JPScript context');
            }
            $ctx->id = $existingctx->id;
            $ctx->timecreated = $existingctx->timecreated;
            // Increment version.
            $ctx->version = $existingctx->version + 1;
        } else {
            $ctx->id = null;
            $ctx->version = 1;
            $ctx->timecreated = time();
        }

        $record = (object)[
            'uuid' => $ctx->uuid ?? '',
            'userid' => $user->id ?? $USER->id,
            'name' => $ctx->name ?? '',
            'courseid' => $courseid,
            'version' => (int)($ctx->version ?? 1),
            'contextjson' => $ctx->to_json(),
            'timecreated' => $ctx->timecreated ?? time(),
            'timemodified' => time(),
        ];

        try {
            if (!empty($ctx->id)) {
                $record->id = (int)$ctx->id;
                $DB->update_record('qtype_numericaljps_context', $record);
            } else {
                $ctx->id = (string)$DB->insert_record('qtype_numericaljps_context', $record);
            }

            return $ctx;
        } catch (\dml_exception $e) {
            // Handle DB errors.
            // Duplicated name error.
            if (strpos($e->getMessage(), 'Duplicate entry') !== false) {
                throw new \moodle_exception(
                    'duplicated_name',
                    'qtype_numericaljps',
                    "",
                    $ctx->name ?? ''
                );
            } else {
                throw $e;
            }
        }
    }
    /**
     * If context with same UUID exists, and its version is equal or higher,
     * return it. Otherwise, store the new context as a new version.
     * @param jpscontext $ctx
     * @param mixed $user
     * @param mixed $courseid
     * @return jpscontext
     */
    public static function get_or_store_context(
        jpscontext $ctx,
        $user,
        ?int $courseid
    ): jpscontext {

        $existingctx = self::get_context_by_uuid($ctx->uuid);
        if ($existingctx && $existingctx->version >= $ctx->version) {
            return $existingctx;
        }
        // Store as new version.
        return self::store_as_new_version($ctx, $user, $courseid);
    }
    /**
     * Retrieve a jpscontext object by id.
     *
     * @param int $id The id of the context to retrieve.
     * @param bool $countuse If true, count uses of the context.
     * @param int $userid The user id to restrict context retrieval.
     * @return jpscontext|null The retrieved context or null if not found.
     */
    public static function get_context_by_id(int $id, bool $countuse = false, $userid = 0): ?jpscontext {
        global $DB;

        $conditions = ['id' => $id];
        if ($userid > 0) {
            $conditions['userid'] = $userid;
        }
        $record = $DB->get_record('qtype_numericaljps_context', $conditions, '*', IGNORE_MISSING);
        if (!$record) {
            return null;
        }
        $context = jpscontext::from_json($record->contextjson);
        $context->id = $record->id;
        $context->uuid = $record->uuid;
        $context->name = $record->name;
        $context->version = (int)$record->version;
        $context->timecreated = (int)$record->timecreated;
        $context->timemodified = (int)$record->timemodified;
        if ($countuse) {
            $counts = self::get_context_reference_counts((int)$record->id);
            $context->definitioncount = $counts['definitions'];
            $context->activitycount = $counts['activities'];
            $context->usecount = $counts['definitions'];
        }
        return $context;
    }
    /**
     * Retrieve a jpscontext object by uuid.
     *
     * @param int $id The id of the context to retrieve.
     * @param bool $countuse If true, count uses of the context.
     * @return jpscontext|null The retrieved context or null if not found.
     */
    public static function get_context_by_uuid(?string $uuid, bool $countuse = false): ?jpscontext {
        global $DB;
        if (!$uuid) {
            return null;
        }
        $record = $DB->get_record('qtype_numericaljps_context', ['uuid' => $uuid], '*', IGNORE_MISSING);
        if (!$record) {
            return null;
        }
        $context = jpscontext::from_json($record->contextjson);
        // Update serialized fields from db record.
        $context->id = $record->id;
        $context->uuid = $record->uuid;
        $context->name = $record->name;
        $context->version = (int)$record->version;
        $context->timecreated = (int)$record->timecreated;
        $context->timemodified = (int)$record->timemodified;
        if ($countuse) {
            $counts = self::get_context_reference_counts((int)$record->id);
            $context->definitioncount = $counts['definitions'];
            $context->activitycount = $counts['activities'];
            $context->usecount = $counts['definitions'];
        }
        return $context;
    }

    /**
     * Metadata for the current user's collection. Context JSON is never sent in the listing.
     * @param int $userid Owner.
     * @return array
     */
    public static function get_user_collection(int $userid): array {
        global $DB;
        $records = $DB->get_records('qtype_numericaljps_context', ['userid' => $userid], 'name ASC');
        $result = [];
        foreach ($records as $record) {
            $ctx = jpscontext::from_json($record->contextjson);
            $ctx->id = $record->id;
            $ctx->name = $record->name;
            $ctx->version = (int)$record->version;
            $ctx->timecreated = (int)$record->timecreated;
            $ctx->timemodified = (int)$record->timemodified;
            $counts = self::get_context_reference_counts((int)$record->id);
            $ctx->definitioncount = $counts['definitions'];
            $ctx->activitycount = $counts['activities'];
            $ctx->usecount = $counts['definitions'];
            $result[] = self::context_metadata($ctx);
        }
        return $result;
    }

    /**
     * Handles context metadata.
     *
     * Metadata shared by the collection card and the question form card.
     */
    public static function context_metadata(jpscontext $ctx): array {
        return [
            'id' => (int)$ctx->id,
            'uuid' => $ctx->uuid,
            'name' => $ctx->name,
            'description' => $ctx->description ?? '',
            'version' => (int)$ctx->version,
            'timecreated' => (int)$ctx->timecreated,
            'timemodified' => (int)$ctx->timemodified,
            'usecount' => (int)($ctx->usecount ?? 0),
            'definitioncount' => (int)($ctx->definitioncount ?? $ctx->usecount ?? 0),
            'activitycount' => (int)($ctx->activitycount ?? 0),
            'sharedwarning' => self::shared_usage_warning($ctx),
            'scriptsize' => strlen($ctx->script),
            'outputvars' => count($ctx->outputvars ?? []),
            'outputplots' => count($ctx->plots ?: jpscontext::extract_plots($ctx->outputvars ?? [])),
        ];
    }

    /**
     * Handles shared usage warning.
     *
     * Advisory for a shared context; references only prevent deletion.
     */
    public static function shared_usage_warning(jpscontext $ctx): string {
        $counts = (object)[
            'definitions' => (int)($ctx->definitioncount ?? $ctx->usecount ?? 0),
            'activities' => (int)($ctx->activitycount ?? 0),
        ];
        if ($counts->definitions <= 1 && $counts->activities <= 1) {
            return '';
        }
        return get_string('contextui_sharedwarning', 'qtype_numericaljps', $counts);
    }

    /**
     * Handles get context reference counts.
     *
     * Count question definitions and non-preview activity usages referencing a context.
     */
    private static function get_context_reference_counts(int $contextid): array {
        global $DB;
        $references = self::question_references_sql();
        $definitions = (int)$DB->count_records_sql(
            "SELECT COUNT(DISTINCT op.questionid)
               FROM ($references) op
               JOIN {question} q ON q.id = op.questionid
              WHERE op.contextid = :contextid",
            ['contextid' => $contextid]
        );
        $activities = (int)$DB->count_records_sql(
            "SELECT COUNT(DISTINCT qu.id)
               FROM ($references) op
               JOIN {question_attempts} qa ON qa.questionid = op.questionid
               JOIN {question_usages} qu ON qu.id = qa.questionusageid
              WHERE op.contextid = :contextid
                AND qu.component <> :previewcomponent",
            ['contextid' => $contextid, 'previewcomponent' => 'core_question_preview']
        );
        return ['definitions' => $definitions, 'activities' => $activities];
    }

    /**
     * Handles question references sql.
     *
     * Include embedded majpscript parents and older numericaljps definitions without a map.
     */
    private static function question_references_sql(): string {
        return 'SELECT questionid, jpscontextid AS contextid FROM {qtype_numericaljps_options}
                UNION
                SELECT questionid, contextid FROM {qtype_numericaljps_context_map}';
    }

    /**
     * Handles get context definitions.
     *
     * List question definitions directly referencing a context.
     */
    public static function get_context_definitions(int $contextid): array {
        global $DB;
        $references = self::question_references_sql();
        $records = $DB->get_records_sql(
            "SELECT DISTINCT q.id AS questionid, q.name AS questionname,
                             COALESCE(qbe.id, q.id) AS questionbankentryid, qv.version,
                             qc.id AS categoryid, qc.name AS categoryname,
                             qc.contextid AS bankcontextid
               FROM ($references) op
               JOIN {question} q ON q.id = op.questionid
          LEFT JOIN {question_versions} qv ON qv.questionid = q.id
          LEFT JOIN {question_bank_entries} qbe ON qbe.id = qv.questionbankentryid
          LEFT JOIN {question_categories} qc ON qc.id = qbe.questioncategoryid
              WHERE op.contextid = :contextid
           ORDER BY questionbankentryid, qv.version, q.id",
            ['contextid' => $contextid]
        );
        $result = [];
        $banknames = [];
        $bankurls = [];
        $categoryurls = [];
        foreach ($records as $record) {
            $bankcontextid = (int)($record->bankcontextid ?? 0);
            if ($bankcontextid && !array_key_exists($bankcontextid, $banknames)) {
                $bankcontext = \context::instance_by_id($bankcontextid, IGNORE_MISSING);
                $banknames[$bankcontextid] = $bankcontext ? $bankcontext->get_context_name(false) : '';
                $cmid = 0;
                if ($bankcontext && $bankcontext->contextlevel === CONTEXT_MODULE) {
                    $cmid = (int)$bankcontext->instanceid;
                } else if ($bankcontext && $bankcontext->contextlevel === CONTEXT_COURSE) {
                    $defaultbank = \core_question\local\bank\question_bank_helper::get_default_question_bank_activity_name();
                    $module = $DB->get_record('modules', ['name' => $defaultbank], 'id');
                    if ($module) {
                        $cm = $DB->get_record('course_modules', [
                            'course' => (int)$bankcontext->instanceid,
                            'module' => (int)$module->id,
                            'deletioninprogress' => 0,
                        ], 'id');
                        $cmid = $cm ? (int)$cm->id : 0;
                    }
                }
                if ($cmid) {
                    $bankurls[$bankcontextid] = (new \moodle_url('/question/edit.php', ['cmid' => $cmid]))->out(false);
                } else if ($bankcontext && $bankcontext->contextlevel === CONTEXT_COURSE) {
                    $bankurls[$bankcontextid] = (new \moodle_url('/question/banks.php', [
                        'courseid' => (int)$bankcontext->instanceid,
                    ]))->out(false);
                } else {
                    global $SITE;
                    $bankurls[$bankcontextid] = (new \moodle_url('/question/banks.php', [
                        'courseid' => (int)$SITE->id,
                    ]))->out(false);
                }
                if ($cmid) {
                    $categoryurls[$bankcontextid] = (new \moodle_url('/question/edit.php', [
                        'cmid' => $cmid,
                        'cat' => (int)$record->categoryid . ',' . $bankcontextid,
                    ]))->out(false);
                } else {
                    $categoryurls[$bankcontextid] = $bankurls[$bankcontextid];
                }
            }
            $result[] = [
                'questionid' => (int)$record->questionid,
                'questionname' => $record->questionname,
                'questionbankentryid' => (int)$record->questionbankentryid,
                'version' => isset($record->version) ? (int)$record->version : null,
                'categoryname' => $record->categoryname ?? '',
                'categoryurl' => $categoryurls[$bankcontextid] ?? '',
                'bankname' => $banknames[$bankcontextid] ?? '',
                'bankurl' => $bankurls[$bankcontextid] ?? '',
            ];
        }
        return $result;
    }

    /**
     * Handles get context usages.
     *
     * Activity usages for linked question definitions; question previews are excluded.
     */
    public static function get_context_usages(int $contextid): array {
        global $DB;
        $references = self::question_references_sql();
        $sql = "SELECT DISTINCT q.id AS questionid, q.name AS questionname, qu.id AS usageid,
                       qu.component, qu.contextid AS usagecontextid, m.name AS activity,
                       cm.id AS cmid
                  FROM ($references) op
                  JOIN {question} q ON q.id = op.questionid
                  JOIN {question_attempts} qa ON qa.questionid = q.id
                  JOIN {question_usages} qu ON qu.id = qa.questionusageid
             LEFT JOIN {context} c ON c.id = qu.contextid
             LEFT JOIN {course_modules} cm ON c.contextlevel = 70 AND cm.id = c.instanceid
             LEFT JOIN {modules} m ON m.id = cm.module
                 WHERE op.contextid = :contextid
                   AND qu.component <> :previewcomponent
              ORDER BY q.name, qu.id";
        $rows = $DB->get_recordset_sql($sql, [
            'contextid' => $contextid,
            'previewcomponent' => 'core_question_preview',
        ]);
        $result = [];
        $activitytitles = [];
        foreach ($rows as $row) {
            $key = $row->questionid . ':' . ($row->usageid ?? '');
            $cmid = (int)($row->cmid ?? 0);
            if ($cmid && !array_key_exists($cmid, $activitytitles)) {
                $cm = get_coursemodule_from_id($row->activity, $cmid);
                $activitytitles[$cmid] = $cm ? $cm->name : '';
            }
            $result[$key] = [
                'questionid' => (int)$row->questionid,
                'questionname' => $row->questionname,
                'usageid' => (int)($row->usageid ?? 0),
                'component' => $row->component ?? '',
                'activity' => $row->activity ?? '',
                'activitytitle' => $activitytitles[$cmid] ?? '',
                'cmid' => $cmid,
            ];
        }
        $rows->close();
        return array_values($result);
    }

    /**
     * Get jpscontext list by userid and courseid.
     * courseid can be null to get contexts not associated with any course.
     * @param int $userid The user id.
     * @param int|null $courseid The course id.
     * @param bool $countuse If true, count uses of each context.
     * @param int $selected ctxid currently selected in the form. May not be of $userid nor $courseid.
     * @return array List of contexts with optional use count.
     */
    public static function get_contexts_by_user_course(
        int $userid,
        ?int $courseid,
        bool $countuse = false,
        $selected = null
    ): array {
        global $DB;
        $contexts = [];
        $recordscourse = $DB->get_records('qtype_numericaljps_context', conditions: ['courseid' => $courseid]);
        $recordsuser = $DB->get_records('qtype_numericaljps_context', conditions: ['userid' => $userid]);
        $records = array_merge($recordscourse, $recordsuser);
        // If selected context is not in the list, add it.
        if ($selected !== null && !isset($records[$selected])) {
            $selectedctx = self::get_context_by_id($selected);
            if ($selectedctx) {
                $records[$selectedctx->id] = (object)[
                    'id' => $selectedctx->id,
                    'uuid' => $selectedctx->uuid,
                    'name' => $selectedctx->name,
                    'version' => $selectedctx->version,
                    'contextjson' => $selectedctx->to_json(),
                ];
            }
        }
        foreach ($records as $record) {
            $context = jpscontext::from_json($record->contextjson);
            $context->id = $record->id;
            $context->uuid = $record->uuid;
            $context->name = $record->name;
            $context->version = $record->version;

            if ($countuse) {
                $counts = self::get_context_reference_counts((int)$record->id);
                $context->definitioncount = $counts['definitions'];
                $context->activitycount = $counts['activities'];
                $context->usecount = $counts['definitions'];
            }
            $contexts[] = $context;
        }
        return $contexts;
    }
    /**
     * Delete a context only when no question references it.
     * @param int $id The id of the context to delete.
     * @return bool True if deleted, false if not found.
     */
    public static function delete_context_by_id(int $id): bool {
        global $DB;
        $ctx = self::get_context_by_id($id, true);
        if (!$ctx) {
            return false;
        }

        $counts = self::get_context_reference_counts($id);
        if ($counts['definitions'] > 0 || $counts['activities'] > 0) {
            throw new moodle_exception('errorcontextinuse', 'qtype_numericaljps', '', (object)[
                'definitions' => $counts['definitions'],
                'activities' => $counts['activities'],
            ]);
        }
        $transaction = $DB->start_delegated_transaction();
        $DB->delete_records('qtype_numericaljps_run', ['contextid' => $id]);
        $DB->delete_records('qtype_numericaljps_context', ['id' => $id]);
        $transaction->allow_commit();
        return true;
    }
    /**
     * Map a question to a jpscontext.
     * @param int $questionid The question id.
     * @param int|null $jpscontextid The jpscontext id.
     * @return void
     */
    public static function map_question_to_jpscontext(int $questionid, ?int $jpscontextid): void {
        global $DB;
        if (empty($jpscontextid)) {
            // Unmap if null.
            self::unmap_question_from_jpscontext($questionid);
            return;
        }
        // Check if mapping exists.
        $existing = $DB->get_record('qtype_numericaljps_context_map', ['questionid' => $questionid], '*', IGNORE_MISSING);
        if ($existing) {
            // Update existing mapping.
            $existing->contextid = $jpscontextid;
            $DB->update_record('qtype_numericaljps_context_map', $existing);
        } else {
            // Create new mapping.
            $record = (object)[
                'questionid' => $questionid,
                'contextid' => $jpscontextid,
            ];
            $DB->insert_record('qtype_numericaljps_context_map', $record);
        }
    }
    /**
     * Unmap a question from its jpscontext.
     * @param int $questionid The question id.
     * @return void
     */
    public static function unmap_question_from_jpscontext(int $questionid): void {
        global $DB;
        $DB->delete_records('qtype_numericaljps_context_map', ['questionid' => $questionid]);
    }
    /**
     * Add default initial vars to jpscontext.
     * @param jpscontext $jpscontext The jpscontext to add vars to.
     * @param \question_attempt_step|null $step The question attempt step.
     * @param mixed $question The question definition.
     * @param mixed $user The user object.
     * @param int|null $questionusageid Persisted question usage ID, when it is already known.
     * @return jpscontext The updated jpscontext.
     */
    public static function add_default_initial_vars(
        jpscontext $jpscontext,
        ?\question_attempt_step $step,
        $question = null,
        $user = null,
        ?int $questionusageid = null
    ): jpscontext {
        $vars = [];
        if ($step && $question) {
            global $DB;
            $vars['attemptstepid'] = $step->get_id() !== null ? (int)$step->get_id() : 0;
            $vars['questionid'] = (int)$question->id;
            // The first step has no database ID while start_attempt() runs. A quiz
            // usage gets its final ID only after all its questions have started.
            $usageid = $questionusageid ?? 0;
            if (!$usageid && $step->get_id()) {
                $usageid = (int)$DB->get_field_sql(
                    'SELECT qa.questionusageid
                       FROM {question_attempt_steps} qas
                       JOIN {question_attempts} qa ON qa.id = qas.questionattemptid
                      WHERE qas.id = ?',
                    [$step->get_id()]
                );
            }
            $vars['attemptid'] = (int)$usageid;
        } else {
            $vars['attemptstepid'] = 0;
            $vars['questionid'] = 0;
            $vars['attemptid'] = 0;
        }
        // User data.
        if ($user) {
            $vars['userid'] = (int)$user->id;
            $vars['firstname'] = $user->firstname;
            $vars['lastname'] = $user->lastname;
        }

        // Inject vars into context input_vars.
        foreach ($vars as $varname => $value) {
            $jpscontext->inputvars[$varname] = $value;
        }
        return $jpscontext;
    }
}
