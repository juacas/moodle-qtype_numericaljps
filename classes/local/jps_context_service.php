<?php
// This file is part of Moodle - http://moodle.org/
//
// Moodle is free software: you can redistribute it and/or modify
// it under the terms of the GNU General Public License as published by
// the Free Software Foundation, either version 3 of the License, or
// (at your option) any later version.

namespace qtype_numericaljps\local;

use qtype_numericaljps\jpscontext;
use qtype_numericaljps\jpscontextmanager;

defined('MOODLE_INTERNAL') || die();

/**
 * Stable public service for using JPScript contexts outside numericaljps internals.
 *
 * Other question types and Moodle components should call this service instead of
 * accessing the context tables, manager implementation, or numericaljps question
 * helper methods directly. The manager and renderer can change behind this API.
 *
 * @package qtype_numericaljps
 */
class jps_context_service {

    /** Load the legacy question helpers behind this service boundary. */
    private static function ensure_question_api(): void {
        global $CFG;
        require_once($CFG->dirroot . '/question/type/numericaljps/question.php');
    }

    /** Decode an exported context using the canonical context model. */
    public static function from_json(string $json): jpscontext {
        return jpscontext::from_json($json);
    }

    /** Load a context, optionally restricting it to its owner. */
    public static function load(int $contextid, bool $countreferences = false, int $userid = 0): ?jpscontext {
        return jpscontextmanager::get_context_by_id($contextid, $countreferences, $userid);
    }

    /** Load the context attached to a question. */
    public static function load_for_question(int $questionid): ?jpscontext {
        $contextid = self::get_mapped_contextid($questionid);
        return $contextid ? self::load($contextid) : null;
    }

    /** Store a context as a new version. */
    public static function store(jpscontext $context, $user, ?int $courseid): jpscontext {
        return jpscontextmanager::store_as_new_version($context, $user, $courseid);
    }

    /** Store an imported context, preserving its UUID/version semantics. */
    public static function get_or_store(jpscontext $context, $user, ?int $courseid): jpscontext {
        return jpscontextmanager::get_or_store_context($context, $user, $courseid);
    }

    /** Import a JSON context, optionally replacing an owned context or creating a new UUID. */
    public static function import(string $json, $user, ?int $courseid, int $targetid = 0,
            bool $newuuid = false): jpscontext {
        return jpscontextmanager::import_context($json, $user, $courseid, $targetid, $newuuid);
    }

    /** Delete a context only when no question definitions or activities reference it. */
    public static function delete(int $contextid): bool {
        return jpscontextmanager::delete_context_by_id($contextid);
    }

    /** Return collection metadata for a user. */
    public static function collection(int $userid): array {
        return jpscontextmanager::get_user_collection($userid);
    }

    /** List contexts available to a user in a course. */
    public static function available_contexts(int $userid, ?int $courseid, bool $withcounts = false,
            $selectedid = null): array {
        return jpscontextmanager::get_contexts_by_user_course($userid, $courseid, $withcounts, $selectedid);
    }

    /** Return question definitions referencing a context. */
    public static function definitions(int $contextid): array {
        return jpscontextmanager::get_context_definitions($contextid);
    }

    /** Return activity usages of questions referencing a context. */
    public static function usages(int $contextid): array {
        return jpscontextmanager::get_context_usages($contextid);
    }

    /** Build display metadata for a context card. */
    public static function metadata(jpscontext $context): array {
        return jpscontextmanager::context_metadata($context);
    }

    /** Warning shown when edits affect multiple questions or activity usages. */
    public static function shared_usage_warning(jpscontext $context): string {
        return jpscontextmanager::shared_usage_warning($context);
    }

    /** Add the standard context picker to another question type's editing form. */
    public static function add_question_context_selector($question, $mform, $context): void {
        global $CFG;
        require_once($CFG->dirroot . '/question/type/numericaljps/edit_numericaljps_form.php');
        \qtype_numericaljps_edit_form::add_jpscontext_selector_form($question, $mform, $context);
    }

    /** Load the JPScript browser and plot runtime resources on a page. */
    public static function require_runtime_resources($page): void {
        \qtype_numericaljps\jpscripter::include_jpscripter_resources($page);
    }

    /** Add Moodle attempt variables before running a context. */
    public static function add_attempt_defaults(jpscontext $context, ?\question_attempt_step $step,
            $question = null, $user = null, ?int $questionusageid = null): jpscontext {
        return jpscontextmanager::add_default_initial_vars($context, $step, $question, $user, $questionusageid);
    }

    /** Associate a question with a shared context. */
    public static function map_question(int $questionid, ?int $contextid): void {
        jpscontextmanager::map_question_to_jpscontext($questionid, $contextid);
    }

    /** Remove a question's association with its context. */
    public static function unmap_question(int $questionid): void {
        jpscontextmanager::unmap_question_from_jpscontext($questionid);
    }

    /** Execute the question's context for a new attempt. */
    public static function run_for_attempt($question, \question_attempt_step $step, $variant,
            int $minimumversion = 0, ?int $questionusageid = null): ?jpscontext {
        self::ensure_question_api();
        return \qtype_numericaljps_question::compute_attempt_variables(
            $question, $step, $variant, $minimumversion, $questionusageid);
    }

    /** Build the saved attempt data for stable rendering and review. */
    public static function attempt_state(jpscontext $context): array {
        self::ensure_question_api();
        return \qtype_numericaljps_question::context_attempt_state($context);
    }

    /** Get plot records saved in an attempt. */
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
    public static function attempt_plot_render_data(?\question_attempt_step $step, int $contextid,
            array $outputvars): array {
        self::ensure_question_api();
        return \qtype_numericaljps_question::get_step_plot_render_data_for_context(
            $step, $contextid, $outputvars);
    }

    /** Apply context variables and plots to a question definition. */
    public static function render_question($question, array $outputvars, ?array $plots = null,
            array $functiondefinitions = [], array $functionvars = []): void {
        self::ensure_question_api();
        \qtype_numericaljps_question::apply_placeholders_to_question(
            $question, $outputvars, $plots, $functiondefinitions, $functionvars);
    }

    /** Apply context variables and plots to a text fragment. */
    public static function render_text($text, array $outputvars, array $plots = [],
            array $functiondefinitions = [], array $functionvars = []): string {
        self::ensure_question_api();
        return \qtype_numericaljps_question::apply_placeholders_to_text(
            $text, $outputvars, $plots, $functiondefinitions, $functionvars);
    }

    /**
     * Return contexts available to a user as domain objects.
     *
     * @return jpscontext[]
     */
    public static function get_user_contexts(int $userid): array {
        return jpscontextmanager::get_contexts_by_user_course($userid, null, false);
    }

    /** Legacy service name retained for components already using the original API. */
    public static function get_context(int $contextid): ?jpscontext {
        return self::load($contextid);
    }

    /** Legacy service name retained for existing context mappings. */
    public static function map_context_to_question(int $contextid, int $questionid): void {
        self::map_question($questionid, $contextid);
    }

    /** Return a mapped local context id for a question, if any. */
    public static function get_mapped_contextid(int $questionid): ?int {
        global $DB;
        $id = $DB->get_field('qtype_numericaljps_context_map', 'contextid', ['questionid' => $questionid]);
        return $id === false ? null : (int)$id;
    }
}
