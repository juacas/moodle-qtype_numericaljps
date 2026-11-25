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
// along with Moodle.  If not, see <https://www.gnu.org/licenses/>.

namespace qtype_numericaljps\local;

use qtype_numericaljps\jpscontext;
use qtype_numericaljps\jpscontextmanager;

/**
 * Stable public service for using JPScript contexts outside numericaljps internals.
 *
 * Other question types and Moodle components should call this service instead of
 * accessing the context tables, manager implementation, or numericaljps question
 * helper methods directly. The manager and renderer can change behind this API.
 *
 * @package qtype_numericaljps
 * @copyright  2025 Juan Pablo de Castro <juan.pablo.de.castro@gmail.com>
 * @license    http://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later
 */
class jps_context_service {
    /**
     * Handles attempt state fields.
     *
     * Public attempt fields, kept here so consumers never duplicate the storage protocol.
     */
    public static function attempt_state_fields(): array {
        return attempt_render_snapshot::state_fields();
    }

    /**
     * Handles is attempt state field.
     *
     * Whether a question attempt variable belongs to the shared JPScript snapshot.
     */
    public static function is_attempt_state_field(string $name): bool {
        return in_array($name, self::attempt_state_fields(), true);
    }

    /**
     * Handles ensure question api.
     *
     * Load the legacy question helpers behind this service boundary.
     */
    private static function ensure_question_api(): void {
        global $CFG;
        require_once($CFG->dirroot . '/question/type/numericaljps/question.php');
    }

    /**
     * Handles from json.
     *
     * Decode an exported context using the canonical context model.
     */
    public static function from_json(string $json): jpscontext {
        return jpscontext::from_json($json);
    }

    /**
     * Handles load.
     *
     * Load a context, optionally restricting it to its owner.
     */
    public static function load(int $contextid, bool $countreferences = false, int $userid = 0): ?jpscontext {
        return jpscontextmanager::get_context_by_id($contextid, $countreferences, $userid);
    }

    /**
     * Handles load for question.
     *
     * Load the context attached to a question.
     */
    public static function load_for_question(int $questionid): ?jpscontext {
        $contextid = self::get_mapped_contextid($questionid);
        return $contextid ? self::load($contextid) : null;
    }

    /**
     * Handles store.
     *
     * Store a context as a new version.
     */
    public static function store(jpscontext $context, $user, ?int $courseid): jpscontext {
        return jpscontextmanager::store_as_new_version($context, $user, $courseid);
    }

    /**
     * Handles get or store.
     *
     * Store an imported context, preserving its UUID/version semantics.
     */
    public static function get_or_store(jpscontext $context, $user, ?int $courseid): jpscontext {
        return jpscontextmanager::get_or_store_context($context, $user, $courseid);
    }

    /**
     * Handles import.
     *
     * Import a JSON context, optionally replacing an owned context or creating a new UUID.
     */
    public static function import(
        string $json,
        $user,
        ?int $courseid,
        int $targetid = 0,
        bool $newuuid = false
    ): jpscontext {
        return jpscontextmanager::import_context($json, $user, $courseid, $targetid, $newuuid);
    }

    /**
     * Handles delete.
     *
     * Delete a context only when no question definitions or activities reference it.
     */
    public static function delete(int $contextid): bool {
        return jpscontextmanager::delete_context_by_id($contextid);
    }

    /**
     * Handles collection.
     *
     * Return collection metadata for a user.
     */
    public static function collection(int $userid): array {
        return jpscontextmanager::get_user_collection($userid);
    }

    /**
     * Handles available contexts.
     *
     * List contexts available to a user in a course.
     */
    public static function available_contexts(
        int $userid,
        ?int $courseid,
        bool $withcounts = false,
        $selectedid = null
    ): array {
        return jpscontextmanager::get_contexts_by_user_course($userid, $courseid, $withcounts, $selectedid);
    }

    /**
     * Handles definitions.
     *
     * Return question definitions referencing a context.
     */
    public static function definitions(int $contextid): array {
        return jpscontextmanager::get_context_definitions($contextid);
    }

    /**
     * Handles usages.
     *
     * Return activity usages of questions referencing a context.
     */
    public static function usages(int $contextid): array {
        return jpscontextmanager::get_context_usages($contextid);
    }

    /**
     * Handles metadata.
     *
     * Build display metadata for a context card.
     */
    public static function metadata(jpscontext $context): array {
        return jpscontextmanager::context_metadata($context);
    }

    /**
     * Handles shared usage warning.
     *
     * Warning shown when edits affect multiple questions or activity usages.
     */
    public static function shared_usage_warning(jpscontext $context): string {
        return jpscontextmanager::shared_usage_warning($context);
    }

    /**
     * Handles add question context selector.
     *
     * Add the standard context picker to another question type's editing form.
     */
    public static function add_question_context_selector($question, $mform, $context): void {
        global $CFG;
        require_once($CFG->dirroot . '/question/type/numericaljps/edit_numericaljps_form.php');
        \qtype_numericaljps_edit_form::add_jpscontext_selector_form($question, $mform, $context);
    }

    /**
     * Handles require runtime resources.
     *
     * Load the JPScript browser and plot runtime resources on a page.
     */
    public static function require_runtime_resources($page): void {
        \qtype_numericaljps\jpscripter::include_jpscripter_resources($page);
    }

    /**
     * Handles add attempt defaults.
     *
     * Add Moodle attempt variables before running a context.
     */
    public static function add_attempt_defaults(
        jpscontext $context,
        ?\question_attempt_step $step,
        $question = null,
        $user = null,
        ?int $questionusageid = null
    ): jpscontext {
        return jpscontextmanager::add_default_initial_vars($context, $step, $question, $user, $questionusageid);
    }

    /**
     * Handles map question.
     *
     * Associate a question with a shared context.
     */
    public static function map_question(int $questionid, ?int $contextid): void {
        jpscontextmanager::map_question_to_jpscontext($questionid, $contextid);
    }

    /**
     * Handles unmap question.
     *
     * Remove a question's association with its context.
     */
    public static function unmap_question(int $questionid): void {
        jpscontextmanager::unmap_question_from_jpscontext($questionid);
    }

    /**
     * Handles run for attempt.
     *
     * Execute the question's context for a new attempt.
     */
    public static function run_for_attempt(
        $question,
        \question_attempt_step $step,
        $variant,
        int $minimumversion = 0,
        ?int $questionusageid = null
    ): ?jpscontext {
        self::ensure_question_api();
        return \qtype_numericaljps_question::compute_attempt_variables(
            $question,
            $step,
            $variant,
            $minimumversion,
            $questionusageid
        );
    }

    /**
     * Handles attempt state.
     *
     * Build the saved attempt data for stable rendering and review.
     */
    public static function attempt_state(jpscontext $context): array {
        return self::snapshot_from_context($context)->to_state();
    }

    /**
     * Handles refresh attempt state for regrade.
     *
     * Recompute the snapshot only when the context used by the attempt has changed.
     */
    public static function refresh_attempt_state_for_regrade(
        $question,
        \question_attempt_step $oldstep,
        array $data
    ): array {
        $contextid = (int)($question->jpscontextid ?? 0);
        if (!$contextid) {
            return $data;
        }
        $context = self::load($contextid);
        if (!$context) {
            return $data;
        }
        $savedcontextid = (int)($data[attempt_render_snapshot::FIELD_CONTEXT_ID] ??
            $oldstep->get_qt_var(attempt_render_snapshot::FIELD_CONTEXT_ID));
        $savedversion = (int)($data[attempt_render_snapshot::FIELD_VERSION] ??
            $oldstep->get_qt_var(attempt_render_snapshot::FIELD_VERSION));
        if ($savedcontextid === $contextid && $savedversion >= (int)$context->version) {
            return $data;
        }
        $executed = self::run_for_attempt($question, $oldstep, null);
        return $executed ? array_replace($data, self::attempt_state($executed)) : $data;
    }

    /**
     * Handles snapshot from context.
     *
     * Create an opaque render snapshot from an executed context.
     */
    public static function snapshot_from_context(jpscontext $context): attempt_render_snapshot {
        return attempt_render_snapshot::from_context($context);
    }

    /**
     * Handles empty attempt snapshot.
     *
     * Create an empty render snapshot.
     */
    public static function empty_attempt_snapshot(
        array $outputvars = [],
        int $version = 0,
        int $contextid = 0
    ): attempt_render_snapshot {
        return attempt_render_snapshot::empty($outputvars, $version, $contextid);
    }

    /**
     * Handles write attempt snapshot.
     *
     * Persist every part of a render snapshot in a question attempt step.
     */
    public static function write_attempt_snapshot(
        \question_attempt_step $step,
        attempt_render_snapshot $snapshot
    ): void {
        foreach ($snapshot->to_state() as $name => $value) {
            $step->set_qt_var($name, $value);
        }
    }

    /**
     * Handles has attempt snapshot.
     *
     * Whether the step already exposes a saved parent JPScript snapshot.
     */
    public static function has_attempt_snapshot(\question_attempt_step $step): bool {
        return $step->get_qt_var(attempt_render_snapshot::FIELD_VARS) !== null;
    }

    /**
     * Handles attempt plots.
     *
     * Get plot records saved in an attempt.
     */
    public static function attempt_plots(?\question_attempt_step $step): array {
        self::ensure_question_api();
        return \qtype_numericaljps_question::get_step_plots($step);
    }

    /**
     * Resolve plot definitions and their scalar scopes for an attempt.
     *
     * @param \question_attempt_step|null $step Saved attempt data.
     * @param int $contextid Context to use to recover derived data from older attempts.
     * @param array $outputvars Values saved for this attempt.
     * @return array{plots: array, functiondefinitions: array, functionvars: array}
     */
    public static function attempt_plot_render_data(
        ?\question_attempt_step $step,
        int $contextid,
        array $outputvars
    ): array {
        self::ensure_question_api();
        return \qtype_numericaljps_question::get_step_plot_render_data_for_context(
            $step,
            $contextid,
            $outputvars
        );
    }

    /**
     * Handles snapshot from attempt.
     *
     * Restore the complete snapshot, including compatibility recovery for older attempts.
     */
    public static function snapshot_from_attempt(
        ?\question_attempt_step $step,
        int $contextid = 0,
        ?array $outputvars = null
    ): attempt_render_snapshot {
        self::ensure_question_api();
        if ($outputvars === null) {
            $decoded = json_decode((string)($step ? $step->get_qt_var(
                attempt_render_snapshot::FIELD_VARS
            ) : ''), true);
            $outputvars = is_array($decoded) ? $decoded : [];
        }
        $renderdata = \qtype_numericaljps_question::get_step_plot_render_data_for_context(
            $step,
            $contextid,
            $outputvars
        );
        $version = (int)($step ? $step->get_qt_var(attempt_render_snapshot::FIELD_VERSION) : 0);
        $savedcontextid = (int)($step ? $step->get_qt_var(attempt_render_snapshot::FIELD_CONTEXT_ID) : 0);
        return new attempt_render_snapshot(
            $outputvars,
            $renderdata['plots'],
            $version,
            $savedcontextid ?: $contextid,
            $renderdata['functiondefinitions'],
            $renderdata['functionvars']
        );
    }

    /**
     * Handles render snapshot question.
     *
     * Apply a complete snapshot to a question without exposing its render components.
     */
    public static function render_snapshot_question($question, attempt_render_snapshot $snapshot): void {
        self::render_question(
            $question,
            $snapshot->outputvars(),
            $snapshot->plots(),
            $snapshot->functiondefinitions(),
            $snapshot->functionvars()
        );
    }

    /**
     * Handles render snapshot text.
     *
     * Apply a complete snapshot to an arbitrary question text fragment.
     */
    public static function render_snapshot_text($text, attempt_render_snapshot $snapshot): string {
        return self::render_text(
            $text,
            $snapshot->outputvars(),
            $snapshot->plots(),
            $snapshot->functiondefinitions(),
            $snapshot->functionvars()
        );
    }

    /**
     * Handles merge attempt state.
     *
     * Fill missing root attempt-state values from a snapshot.
     */
    public static function merge_attempt_state(array $data, attempt_render_snapshot $snapshot): array {
        foreach ($snapshot->to_state() as $name => $value) {
            $data[$name] ??= $value;
        }
        return $data;
    }

    /**
     * Merge state returned by an embedded question into its parent step.
     *
     * Snapshot fields remain at the root because they are shared by every
     * embedded answer. Only state owned by the child receives Moodle's prefix.
     */
    public static function merge_subquestion_attempt_state(
        array $data,
        array $subquestiondata,
        \question_attempt_step_subquestion_adapter $substep
    ): array {
        foreach ($subquestiondata as $name => $value) {
            if (self::is_attempt_state_field($name)) {
                $data[$name] ??= $value;
            } else {
                $data[$substep->add_prefix($name)] = $value;
            }
        }
        return $data;
    }

    /**
     * Remove legacy prefixed snapshot copies produced by older consumers.
     *
     * @deprecated since 2026-10-28. Use merge_subquestion_attempt_state().
     */
    public static function copy_attempt_state_to_subquestion(
        array $data,
        \question_attempt_step_subquestion_adapter $substep
    ): array {
        foreach (self::attempt_state_fields() as $name) {
            unset($data[$substep->add_prefix($name)]);
        }
        return $data;
    }

    /**
     * Handles render question.
     *
     * Apply context variables and plots to a question definition.
     */
    public static function render_question(
        $question,
        array $outputvars,
        ?array $plots = null,
        array $functiondefinitions = [],
        array $functionvars = []
    ): void {
        self::ensure_question_api();
        \qtype_numericaljps_question::apply_placeholders_to_question(
            $question,
            $outputvars,
            $plots,
            $functiondefinitions,
            $functionvars
        );
    }

    /**
     * Handles render text.
     *
     * Apply context variables and plots to a text fragment.
     */
    public static function render_text(
        $text,
        array $outputvars,
        array $plots = [],
        array $functiondefinitions = [],
        array $functionvars = []
    ): string {
        self::ensure_question_api();
        return \qtype_numericaljps_question::apply_placeholders_to_text(
            $text,
            $outputvars,
            $plots,
            $functiondefinitions,
            $functionvars
        );
    }

    /**
     * Return contexts available to a user as domain objects.
     *
     * @return jpscontext[]
     */
    public static function get_user_contexts(int $userid): array {
        return jpscontextmanager::get_contexts_by_user_course($userid, null, false);
    }

    /**
     * Handles get context.
     *
     * Legacy service name retained for components already using the original API.
     */
    public static function get_context(int $contextid): ?jpscontext {
        return self::load($contextid);
    }

    /**
     * Handles map context to question.
     *
     * Legacy service name retained for existing context mappings.
     */
    public static function map_context_to_question(int $contextid, int $questionid): void {
        self::map_question($questionid, $contextid);
    }

    /**
     * Handles get mapped contextid.
     *
     * Return a mapped local context id for a question, if any.
     */
    public static function get_mapped_contextid(int $questionid): ?int {
        global $DB;
        $id = $DB->get_field('qtype_numericaljps_context_map', 'contextid', ['questionid' => $questionid]);
        return $id === false ? null : (int)$id;
    }
}
