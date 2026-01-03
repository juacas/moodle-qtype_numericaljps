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
use Exception;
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
     * Store a jpscontext object.
     *
     * @param jpscontext $ctx The context to store.
     * @param mixed $user The user object.
     * @param int|null $courseid The course id the context is associated with. Used for listing contexts.
     * @return jpscontext The stored context with updated id and version..
     */
    public static function save_update_context(jpscontext $ctx, $user, ?int $courseid): jpscontext {
        global $DB, $USER;
        // Increment version on each save.
        $ctx->version = (int)($ctx->version ?? 0) + 1;
        // Ensure has uuid.
        if (empty($ctx->uuid)) {
            $ctx->uuid = jpscontext::uuidv4();
        }
        $record = (object)[
            'uuid' => $ctx->uuid ?? '',
            'userid' => $user->id ?? $USER->id,
            'name' => $ctx->name ?? '',
            'courseid' => $courseid,
            'version' => (int)($ctx->version ?? 1),
            'contextjson' => $ctx->to_json(),
            'timecreated' => time(),
            'timemodified' => time(),
        ];

        try {
            if (!empty($ctx->id)) {
                $record->id = (int)$ctx->id;
                $record->timemodified = time();
                $DB->update_record('qtype_numericaljps_context', $record);
            } else {
                $ctx->id = (string)$DB->insert_record('qtype_numericaljps_context', $record);
            }

            return $ctx;
        } catch (\dml_exception $e) {
            // Handle DB errors.
            if (strpos($e->getMessage(), 'Duplicate entry') !== false) { // Duplicated name error.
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
     * Store context incrementing version if needed, matching by UUID and version.
     *
     * Update incremental:
     *  - If a context with same UUID and version exists, store a new version.
     * Store new:
     *  - If a context with same UUID and greater version exists, store a new $ctx with new UUID..
     *  - If a context with same UUID but lower version exists, store a new context with new UUID.
     *
     * It is used to avoid duplication when importing/exporting questions with contexts.
     * @param jpscontext $ctx The context to store.
     * @param int|null $courseid The course id the context is associated with. Used for listing contexts.
     * @return jpscontext The stored context with ctx->id of the db.
     */
    public static function store_context(jpscontext $ctx, $user, ?int $courseid): jpscontext {
        global $DB;
        // Use UUID to avoid context duplication. Create new context. Detect name-UUID conflicts and use sufix.
        $existentctx = self::get_context_by_uuid($ctx->uuid);
        if ($existentctx && $existentctx->version != $ctx->version) {
            // If a context with same UUID but different version exists, we need to create a new one.
            // So we clone the context with new uuid.
            $ctx->uuid = null;
            $ctx->id = null; // Store new.
            // If name conflict, add sufix.
            if ($existentctx->name === $ctx->name) {
                $ctx->name .= ' (' . date('Y-m-d H:i:s') . ')';
            }
        }
        $ctx = self::save_update_context($ctx, $user, $courseid);
        return $ctx;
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
        $context->name = $record->name;
        $context->version = $record->version;
        if ($countuse) {
            global $DB;
            $context->usecount = $DB->count_records('qtype_numericaljps_context_map', ['contextid' => $record->id]);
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
        $context->name = $record->name;
        $context->version = $record->version;
        if ($countuse) {
            global $DB;
            $context->usecount = $DB->count_records('qtype_numericaljps_context_map', ['contextid' => $record->id]);
        }
        return $context;
    }

    /**
     * Get jpscontext list by userid and courseid.
     * courseid can be null to get contexts not associated with any course.
     * @param int $userid The user id.
     * @param int|null $courseid The course id.
     * @param bool $countuse If true, count uses of each context.
     * @return array List of contexts with optional use count.
     */
    public static function get_contexts_by_user_course(int $userid, ?int $courseid, bool $countuse = false): array {
        global $DB;
        $contexts = [];
        $recordscourse = $DB->get_records('qtype_numericaljps_context', conditions: ['userid' => $userid, 'courseid' => $courseid]);
        $records = $DB->get_records('qtype_numericaljps_context', conditions: ['userid' => $userid, 'courseid' => null]);
        $records = array_merge($recordscourse, $records);
        foreach ($records as $record) {
            $context = jpscontext::from_json($record->contextjson);
            $context->id = $record->id;
            $context->name = $record->name;
            $context->version = $record->version;

            if ($countuse) {
                $context->usecount = $DB->count_records('qtype_numericaljps_context_map', ['contextid' => $record->id]);
            }
            $contexts[] = $context;
        }
        return $contexts;
    }
    /**
     * Delete a jpscontext by id if not in use.
     * @param int $id The id of the context to delete.
     * @return bool True if deleted, false if not found or in use.
     * @throws Exception context in use.
     */
    public static function delete_context_by_id(int $id): bool {
        global $DB;
        $ctx = jpscontextmanager::get_context_by_id($id, true);
        if (!$ctx) {
            return false;
        }

        $usecount = $ctx->usecount ?? 0;
        if ($usecount > 0) {
            throw new moodle_exception(
                'errorcontextinuse',
                'qtype_numericaljps',
                '',
                $usecount
            );
        }
        $DB->delete_records('qtype_numericaljps_context', ['id' => $id]);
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
        if ($jpscontextid === null) {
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
     * @param mixed $user The user object.
     * @return jpscontext The updated jpscontext.
     */
    public static function add_default_initial_vars(
        jpscontext $jpscontext,
        ?\question_attempt_step $step,
        $question = null,
        $user = null
    ): jpscontext {
        $vars = [];
        if ($step && $question) {
            global $DB;
            $vars['attemptstepid'] = $step->get_id() !== null ? (int)$step->get_id() : 0;
            $vars['questionid'] = (int)$question->id;
            // A partir del step id, obtener el usage_id (attemptid).
            $stepid = $step->get_id();
            if ($stepid) {
                $record = $DB->get_record_sql(
                    'SELECT qa.questionusageid
                    FROM {question_attempt_steps} qas
                    JOIN {question_attempts} qa ON qa.id = qas.questionattemptid
                    WHERE qas.id = ?',
                    [$stepid]
                );
                $usageid = $record ? $record->questionusageid : 0;
            }
            // Get usageid for this question.
            $vars['attemptid'] = $usageid ?? 0;
        } else {
            $vars['attemptstepid'] = 0;
            $vars['questionid'] = 0;
            $vars['attemptid'] = 0;
        }
        // User data.
        if ($user) {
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