<?php
// This file is part of Moodle - https://moodle.org/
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

declare(strict_types=1);

namespace qtype_numericaljps\external;

use core_external\external_api;
use core_external\external_function_parameters;
use core_external\external_multiple_structure;
use core_external\external_single_structure;
use core_external\external_description;
use core_external\external_value;
use qtype_numericaljps\jpscontext;
use qtype_numericaljps\local\jps_context_service;
use qtype_numericaljps\jpscripter;
use qtype_numericaljps\jpscript\Complex;
use core\context\system;
use context_course;

/**
 * Services to manage storage of jpscontext and runs.
 * @copyright 2025 Juan Pablo de Castro <juan.pablo.de.castro@gmail.com>
 * @license    http://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later
 * @package    qtype_numericaljps
 */
class controller_jps extends external_api {
    /**
     * Summary of context_structure
     * Example:
     * {
     *   "id": "1",
     *   "name": "My first context",
     *   "version": 2,
     *   "last_run": 1700000000,
     *   "script": "output('Hello, world!');",
     *   "inputvars": {
     *          "var1": 42,
     *          "var2": "test",
     *          "var3": [1,2,3],
     *          "var4": {"a": 1, "b": "two"},
     *          "var5": true,
     *          "var6": null,
     *          "var7": 3.14,
     *          "var8": {
     *              "nested": "object",
     *               "list": [1,2,3]
     *          }
     *   },
     *   "outputvars": {
     *          "var1": 42,
     *          "var2": "test",
     *          "var3": [1,2,3],
     *          "var4": {"a": 1, "b": "two"},
     *          "var5": true,
     *          "var6": null,
     *          "var7": 3.14,
     *          "var8": {
     *              "nested": "object",
     *               "list": [1,2,3]
     *          }
     *  },
     *   "output": ["Hello, world!"]
     * }
     * @return \core_external\external_description
     */
    public static function context_structure(): external_description {
        return new external_value(PARAM_RAW, 'jpscontext as JSON string');
    }

    /**
     * Parameters for loading jpscontext from database.
     * @return \core_external\external_function_parameters
     */
    public static function load_jpscontext_parameters(): external_function_parameters {
        return new external_function_parameters([
            'id' => new external_value(PARAM_RAW, 'Context id'),
            'courseid' => new external_value(PARAM_INT, 'Course id'),
        ]);
    }
    /**
     * Summary of load_jpscontext
     * @param string $id
     * @param int $courseid Course in which the management capability is checked.
     * @return string Complete context JSON, matching the external service schema.
     */
    public static function load_jpscontext(string $id, int $courseid): string {
        self::validate_parameters(self::load_jpscontext_parameters(), ['id' => $id, 'courseid' => $courseid]);
        return self::owned_context((int)$id, $courseid)->to_json();
    }
    /**
     * Return definition for load_jpscontext.
     * @return \core_external\external_description
     */
    public static function load_jpscontext_returns(): external_description {
        return new external_value(PARAM_RAW, 'jpscontext as JSON string');
    }

    /**
     * Parameters for listing available jpscontexts for user/course.
     * @return \core_external\external_function_parameters
     */
    public static function get_jpscontexts_parameters(): external_function_parameters {
        return new external_function_parameters([
            'courseid' => new external_value(PARAM_INT, 'Course id'),
            'selected' => new external_value(
                PARAM_ALPHANUM,
                'Selected context id to include in list',
                VALUE_OPTIONAL,
                null,
                NULL_ALLOWED
            ),
        ]);
    }

    /**
     * Return list of contexts available to the current user for the given course.
     * Each item contains id and a human readable label already formatted.
     * @param int|null $courseid
     * @param int|null $selected
     * @return array
     */
    public static function get_jpscontexts($courseid = null, $selected = null): array {
        global $USER;
        self::validate_parameters(self::get_jpscontexts_parameters(), ['courseid' => $courseid, 'selected' => $selected]);
        $courseid = $courseid === null ? null : (int)$courseid;
        $context = $courseid ? context_course::instance($courseid) : context_course::instance(SITEID);
        self::validate_context($context);
        require_capability('qtype/numericaljps:managecontexts', $context);

        $selectedid = $selected === null ? null : (int)$selected;
        $jpscontexts = jps_context_service::available_contexts((int)$USER->id, (int)$courseid, true, $selectedid);

        $result = [];
        foreach ($jpscontexts as $jpsctx) {
            $label = format_string($jpsctx->name) . ' ( UUID: ' . $jpsctx->uuid . ' v' . $jpsctx->version .
                '; ' . ($jpsctx->definitioncount ?? 0) . ' question definitions; ' .
                ($jpsctx->activitycount ?? 0) . ' activity uses.)';
            $result[] = ['id' => (string)$jpsctx->id, 'label' => $label];
        }

        return $result;
    }

    /**
     * Return description for get_jpscontexts.
     * @return \core_external\external_description
     */
    public static function get_jpscontexts_returns(): external_description {
        return new external_multiple_structure(
            new external_single_structure([
                'id' => new external_value(PARAM_RAW, 'Context id'),
                'label' => new external_value(PARAM_RAW, 'Formatted label'),
            ]),
            'List of contexts'
        );
    }
    /**
     * Parameter for saving context into database.
     * @return \core_external\external_function_parameters
     */
    public static function save_jpscontext_parameters(): external_function_parameters {
        return new external_function_parameters(
            [
            'courseid' => new external_value(PARAM_INT, 'Course id'),
            'context' => new external_value(PARAM_RAW, 'jpscontext as string'),
            'import' => new external_value(PARAM_BOOL, 'Validate as an imported context file', VALUE_DEFAULT, false),
            'targetid' => new external_value(PARAM_INT, 'Owned context to replace while retaining its UUID', VALUE_DEFAULT, 0),
            'newuuid' => new external_value(PARAM_BOOL, 'Import with a freshly generated UUID', VALUE_DEFAULT, false),
            ]
        );
    }
    /**
     * Save jpscontext into database.
     * Store context incrementing version, matching by UUID.
     * If no existing context with same UUID, store as version 1.
     * @param int $courseid
     * @param string $jpscontextjson
     * @param bool $import Whether the JSON comes from an uploaded context file.
     * @param int $targetid Owned context to replace while retaining its UUID.
     * @param bool $newuuid Import with a new UUID instead of the one in the file.
     * @return string jpscontext as JSON string
     */
    public static function save_jpscontext(
        int $courseid,
        string $jpscontextjson,
        bool $import = false,
        int $targetid = 0,
        bool $newuuid = false
    ): string {
        global $USER;
        self::validate_parameters(
            self::save_jpscontext_parameters(),
            ['courseid' => $courseid, 'context' => $jpscontextjson, 'import' => $import,
            'targetid' => $targetid,
            'newuuid' => $newuuid]
        );
        $context = $courseid ? context_course::instance($courseid) : system::instance();
        self::validate_context($context);
        require_capability('qtype/numericaljps:managecontexts', $context);
        if ($import) {
            $jpscontext = jps_context_service::import($jpscontextjson, $USER, $courseid, $targetid, $newuuid);
        } else {
            if ($targetid || $newuuid) {
                throw new \invalid_parameter_exception('Context import options require an imported context file.');
            }
            $jpscontext = jps_context_service::store(
                context: jps_context_service::from_json($jpscontextjson),
                user: $USER,
                courseid: $courseid
            );
        }
        return self::saved_context_json($jpscontext);
    }
    /**
     * Handles saved context json.
     *
     * Include current usage metadata and a non-blocking advisory after saving.
     */
    private static function saved_context_json(jpscontext $ctx): string {
        $current = jps_context_service::load((int)$ctx->id, true);
        $data = json_decode($ctx->to_json(), false, 512, JSON_THROW_ON_ERROR);
        foreach (jps_context_service::metadata($current) as $key => $value) {
            $data->$key = $value;
        }
        return json_encode($data, JSON_THROW_ON_ERROR);
    }
    /**
     * Return structure of save_jpscontext service.
     * @return \core_external\external_description
     */
    public static function save_jpscontext_returns(): external_description {
        return new external_value(PARAM_RAW, 'jpscontext as JSON string');
    }

    /**
     * Delete jpscontext by id checking usage count.
     * @param int $id
     * @return bool True if deleted, false if not found or in use.
     */
    public static function delete_jpscontext(int $id, int $courseid): bool {
        global $USER;
        self::validate_parameters(self::delete_jpscontext_parameters(), ['id' => $id, 'courseid' => $courseid]);
        $context = context_course::instance($courseid);
        self::validate_context($context);
        require_capability('qtype/numericaljps:managecontexts', $context);

        if (!jps_context_service::load($id, false, (int)$USER->id)) {
            throw new \moodle_exception('invalidrecord', 'error');
        }

        return jps_context_service::delete($id);
    }
    /**
     * Return definition for delete_jpscontext.
     * @return \core_external\external_value
     */
    public static function delete_jpscontext_returns(): external_value {
        return new external_value(PARAM_BOOL, 'True if deleted, false if not found or in use.');
    }
    /**
     * Parameters description for delete_jpscontext.
     */
    public static function delete_jpscontext_parameters(): external_function_parameters {
        return new external_function_parameters([
            'id' => new external_value(PARAM_INT, 'Context id to delete'),
            'courseid' => new external_value(PARAM_INT, 'Course id'),
        ]);
    }

    /**
     * Handles collection item parameters.
     *
     * Parameters shared by collection detail calls.
     */
    public static function collection_item_parameters(): external_function_parameters {
        return new external_function_parameters([
            'id' => new external_value(PARAM_INT, 'Context id'),
            'courseid' => new external_value(PARAM_INT, 'Course id'),
        ]);
    }

    /**
     * Handles owned context.
     *
     * Validate capability and ownership before returning collection details.
     */
    private static function owned_context(int $id, int $courseid): jpscontext {
        global $USER;
        $coursecontext = $courseid ? context_course::instance($courseid) : system::instance();
        self::validate_context($coursecontext);
        require_capability('qtype/numericaljps:managecontexts', $coursecontext);
        $ctx = jps_context_service::load($id, false, (int)$USER->id);
        if (!$ctx) {
            throw new \moodle_exception('invalidrecord', 'error');
        }
        return $ctx;
    }

    /**
     * Handles get jpscontext collection parameters.
     *
     * List the current user's contexts with sortable metadata.
     */
    public static function get_jpscontext_collection_parameters(): external_function_parameters {
        return new external_function_parameters([
            'courseid' => new external_value(PARAM_INT, 'Course id'),
        ]);
    }

    /**
     * Gets jpscontext collection.
     */
    public static function get_jpscontext_collection(int $courseid): string {
        global $USER;
        self::validate_parameters(self::get_jpscontext_collection_parameters(), ['courseid' => $courseid]);
        $coursecontext = $courseid ? context_course::instance($courseid) : system::instance();
        self::validate_context($coursecontext);
        require_capability('qtype/numericaljps:managecontexts', $coursecontext);
        return json_encode(jps_context_service::collection((int)$USER->id), JSON_THROW_ON_ERROR);
    }

    /**
     * Gets jpscontext collection returns.
     */
    public static function get_jpscontext_collection_returns(): external_description {
        return new external_value(PARAM_RAW, 'Collection metadata as JSON');
    }

    /**
     * Gets jpscontext usages parameters.
     */
    public static function get_jpscontext_usages_parameters(): external_function_parameters {
        return self::collection_item_parameters();
    }

    /**
     * Gets jpscontext usages.
     */
    public static function get_jpscontext_usages(int $id, int $courseid): string {
        self::validate_parameters(self::collection_item_parameters(), ['id' => $id, 'courseid' => $courseid]);
        self::owned_context($id, $courseid);
        return json_encode(jps_context_service::usages($id), JSON_THROW_ON_ERROR);
    }

    /**
     * Gets jpscontext usages returns.
     */
    public static function get_jpscontext_usages_returns(): external_description {
        return new external_value(PARAM_RAW, 'Question usages as JSON');
    }

    /**
     * Gets jpscontext definitions parameters.
     */
    public static function get_jpscontext_definitions_parameters(): external_function_parameters {
        return self::collection_item_parameters();
    }

    /**
     * Gets jpscontext definitions.
     */
    public static function get_jpscontext_definitions(int $id, int $courseid): string {
        self::validate_parameters(self::collection_item_parameters(), ['id' => $id, 'courseid' => $courseid]);
        self::owned_context($id, $courseid);
        return json_encode(jps_context_service::definitions($id), JSON_THROW_ON_ERROR);
    }

    /**
     * Gets jpscontext definitions returns.
     */
    public static function get_jpscontext_definitions_returns(): external_description {
        return new external_value(PARAM_RAW, 'Question definitions referencing a JPScript context as JSON');
    }

    /**
     * Gets jpscontext plots parameters.
     */
    public static function get_jpscontext_plots_parameters(): external_function_parameters {
        return self::collection_item_parameters();
    }

    /**
     * Gets jpscontext plots.
     */
    public static function get_jpscontext_plots(int $id, int $courseid): string {
        global $USER;
        self::validate_parameters(self::collection_item_parameters(), ['id' => $id, 'courseid' => $courseid]);
        $context = self::owned_context($id, $courseid);
        if (empty($context->lastrun) && trim($context->script ?? '') !== '') {
            // Initialize a transient preview, using the same inputs and limits as the IDE runner.
            $coursecontext = $courseid ? context_course::instance($courseid) : system::instance();
            require_capability('qtype/numericaljps:execjpscripts', $coursecontext);
            jps_context_service::add_attempt_defaults($context, null, null, $USER);
            $context = self::run_engine($context);
            if (!empty($context->runtimeinfo->error)) {
                throw new \moodle_exception(
                    'contextui_scriptneedsreview',
                    'qtype_numericaljps',
                    '',
                    $context->runtimeinfo->error
                );
            }
        }
        $plotdata = $context->get_plot_render_data();
        return json_encode([
            'plots' => $plotdata['plots'],
            'functionvars' => $plotdata['functionvars'],
            'functiondefinitions' => $plotdata['functiondefinitions'],
            'availablefunctions' => (new \qtype_numericaljps\jpscript_mathjs_compiler($context->script ?? ''))->compile_all(),
        ], JSON_THROW_ON_ERROR);
    }

    /**
     * Gets jpscontext plots returns.
     */
    public static function get_jpscontext_plots_returns(): external_description {
        return new external_value(PARAM_RAW, 'Resolved plots and real scalar function variables as JSON');
    }

    /**
     * Updates jpscontext description parameters.
     */
    public static function update_jpscontext_description_parameters(): external_function_parameters {
        return new external_function_parameters([
            'id' => new external_value(PARAM_INT, 'Context id'),
            'courseid' => new external_value(PARAM_INT, 'Course id'),
            'description' => new external_value(PARAM_TEXT, 'Optional description'),
            'name' => new external_value(PARAM_TEXT, 'Optional new context name', VALUE_DEFAULT, null, NULL_ALLOWED),
        ]);
    }

    /**
     * Updates jpscontext description.
     */
    public static function update_jpscontext_description(
        int $id,
        int $courseid,
        string $description,
        ?string $name = null
    ): string {
        global $USER;
        self::validate_parameters(
            self::update_jpscontext_description_parameters(),
            ['id' => $id, 'courseid' => $courseid, 'description' => $description, 'name' => $name]
        );
        $ctx = self::owned_context($id, $courseid);
        if ($name !== null) {
            $name = trim($name);
            if ($name === '' || \core_text::strlen($name) > 255) {
                throw new \invalid_parameter_exception('Context name must be between 1 and 255 characters.');
            }
            $ctx->name = $name;
        }
        $ctx->description = $description;
        return self::saved_context_json(jps_context_service::store($ctx, $USER, $courseid));
    }

    /**
     * Updates jpscontext description returns.
     */
    public static function update_jpscontext_description_returns(): external_description {
        return new external_value(PARAM_RAW, 'Updated context as JSON');
    }
    /**
     * Parameter specification for run_jpscontext.
     * @return \core_external\external_function_parameters
     */
    public static function run_jpscontext_parameters(): external_function_parameters {
        return new external_function_parameters(
            [
            'context' => new external_value(PARAM_RAW, 'jpscontext as string'),
            'courseid' => new external_value(PARAM_INT, 'Course id'),
            ]
        );
    }
    /**
     * Runs a context using local JPScript engine.
     *
     * @param string $jpscontext jpscontext as JSON string
     * @param int $courseid
     * @return string jpscontext as JSON string
     */
    public static function run_jpscontext(string $jpscontext, int $courseid): string {
        self::validate_parameters(self::run_jpscontext_parameters(), ['context' => $jpscontext, 'courseid' => $courseid]);
        $context = context_course::instance($courseid);
        self::validate_context($context);
        require_capability('qtype/numericaljps:execjpscripts', $context);

        $ctx = jps_context_service::from_json($jpscontext);
        // The editor runs unsaved contexts directly, so initialize the same built-in
        // inputs as the context-ID runner and the question-attempt execution path.
        global $USER;
        jps_context_service::add_attempt_defaults(
            context: $ctx,
            step: null,
            question: null,
            user: $USER
        );
        $ctx = self::run_engine($ctx);
        return self::context_run_json($ctx);
    }
    /**
     * jpscontext_returns
     * @return \core_external\external_description
     */
    public static function run_jpscontext_returns(): external_description {
        return new external_value(PARAM_RAW, 'jpscontext as JSON string');
    }
    /**
     * Service for running JPScript code by context id.
     */
    public static function run_jpscontextid_parameters(): external_function_parameters {
        return new external_function_parameters([
            'id' => new external_value(PARAM_RAW, 'Context id'),
            'courseid' => new external_value(PARAM_INT, 'Course id'),
            'doinputvars' => new external_value(PARAM_BOOL, 'If true, also run input variable assignments', VALUE_OPTIONAL, false),
        ]);
    }
    /**
     * Execute a jpscontext by its id.
     * Requires permission and only ctx owned by user.
     * @param string $id
     * @param int $courseid
     * @param bool $doinputvars If true, also run input variable assignments.
     * @return string
     */
    public static function run_jpscontextid(string $id, int $courseid, bool $doinputvars = false): string {
        self::validate_parameters(self::run_jpscontextid_parameters(), ['id' => $id, 'courseid' => $courseid]);
        $context = context_course::instance($courseid);
        self::validate_context($context);
        require_capability('qtype/numericaljps:execjpscripts', $context);
        // Restrict to current user.
        global $USER;
        $ctx = jps_context_service::load((int)$id, false, (int)$USER->id);
        if (!$ctx) {
            throw new \moodle_exception('invalidrecord', 'error');
        }
        if ($doinputvars) {
            jps_context_service::add_attempt_defaults(
                context: $ctx,
                step: null,
                question: null,
                user: $USER
            );
        }
        $ctx->lastrun = time();
        $ctx->version = (int)($ctx->version ?? 0);

        $ctx = self::run_engine($ctx);

        return self::context_run_json($ctx);
    }

    /**
     * Handles definitions.
     *
     * Add derived Math.js function definitions to a run response without persisting them.
     */
    private static function context_run_json(jpscontext $context): string {
        $data = json_decode($context->to_json(), false, 512, JSON_THROW_ON_ERROR);
        $plotdata = $context->get_plot_render_data();
        $data->plot_function_definitions = (object)$plotdata['functiondefinitions'];
        $data->available_plot_functions = (new \qtype_numericaljps\jpscript_mathjs_compiler(
            $context->script ?? ''
        ))->compile_all();
        return json_encode($data, JSON_THROW_ON_ERROR);
    }
    /**
     * Return description.
     * @return external_description
     */
    public static function run_jpscontextid_returns(): external_description {
        return new external_value(PARAM_RAW, 'jpscontext as JSON string');
    }

    /**
     * Input parameters description.
     */
    public static function get_output_varnames_parameters(): external_function_parameters {
        return new external_function_parameters(
            [
                'context' => new external_value(PARAM_RAW, 'jpscontext as JSON string or context id'),
                'courseid' => new external_value(PARAM_INT, 'Course id'),
            ]
        );
    }

    /**
     * Get a list of output variable names for a given context.
     * @param string $jpscontextjson
     * @return array of output variable names
     */
    public static function get_output_varnames(string $jpscontext, int $courseid): array {
        global $USER;
        self::validate_parameters(
            self::get_output_varnames_parameters(),
            ['context' => $jpscontext, 'courseid' => $courseid]
        );
        $context = context_course::instance($courseid);
        self::validate_context($context);
        require_capability('qtype/numericaljps:execjpscripts', $context);

        if (is_numeric($jpscontext)) {
            $ctx = jps_context_service::load((int)$jpscontext, false, (int)$USER->id);
        } else {
            $ctx = jps_context_service::from_json($jpscontext);
        }
        if (!$ctx) {
            throw new \moodle_exception('invalidrecord', 'error');
        }
        // Inspect the current script, not a partial result or stale saved outputs.
        jps_context_service::add_attempt_defaults(
            context: $ctx,
            step: null,
            question: null,
            user: $USER
        );
        $ctx = self::run_engine($ctx);
        if (!empty($ctx->runtimeinfo->error)) {
            throw new \moodle_exception(
                'contextui_scriptneedsreview',
                'qtype_numericaljps',
                '',
                $ctx->runtimeinfo->error
            );
        }
        $vars = jpscontext::plain_vars('', $ctx->get_outputvars());
        if (array_key_exists('plotdefs', $ctx->get_outputvars())) {
            // Legacy inline plots are also a stored output variable. Keep its count visible.
            $vars['plotdefs'] = $ctx->get_outputvars()['plotdefs'];
        }
        $plots = $ctx->get_plots();
        // Extract names only.
        $plotnames = array_keys($plots);
        // Return variable names and types.
        $vartypes = [];
        foreach ($vars as $varname => $varvalue) {
            // Determine type.
            if (is_array($varvalue)) {
                // If any key is string, it's an object.
                foreach ($varvalue as $key => $value) {
                    if (!is_int($key)) {
                        $vartypes[] = ['name' => $varname, 'type' => 'object'];
                        continue 2;
                    }
                }
                $vartypes[] = ['name' => $varname, 'type' => 'array'];
                continue;
            }
            if ($varvalue instanceof Complex) {
                $vartypes[] = ['name' => $varname, 'type' => 'complex'];
                continue;
            }
            if (is_numeric($varvalue)) {
                $vartypes[] = ['name' => $varname, 'type' => 'real'];
                continue;
            }
            $vartypes[] = ['name' => $varname, 'type' => gettype($varvalue)];
        }
        return ['vars' => $vartypes, 'plotdefs' => $plotnames];
    }
    /**
     * Return one associative array name=>type and one array of strings.
     * @return external_description
     */
    public static function get_output_varnames_returns(): external_description {
        // Name=>type array of variable names with types.
        $arrayvars = new external_multiple_structure(
            new external_single_structure(
                [
                    'name' => new external_value(PARAM_RAW, 'Variable name', VALUE_REQUIRED, null, NULL_NOT_ALLOWED),
                    'type' => new external_value(PARAM_RAW, 'Variable type', VALUE_REQUIRED, null, NULL_NOT_ALLOWED),
                ],
                'Variable name and type'
            ),
            'List of output variable names with types',
            VALUE_DEFAULT,
            []
        );
        // Array of plot function names.
        $arrayfunctions = new external_multiple_structure(
            new external_value(PARAM_RAW, 'Function names', VALUE_REQUIRED, null, NULL_NOT_ALLOWED),
            'List of output variable names',
            VALUE_DEFAULT,
            []
        );
        return new external_single_structure(
            [
                'vars' => $arrayvars,
                'plotdefs' => $arrayfunctions,
            ],
            'Output variable names and plot function names'
        );
    }

    /**
     * Execute a context and fill output and runtime information.
     * @param jpscontext $ctx
     * @return jpscontext
     */
    protected static function run_engine(jpscontext $ctx): jpscontext {
            $ctx->version = (int)($ctx->version ?? 0);
            // Create a scripter and run.
            $interp = new jpscripter($ctx);
            $ctx = $interp->run_script();
            return $ctx;
    }
}
