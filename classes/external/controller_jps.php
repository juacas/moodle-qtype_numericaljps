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
use core_external\external_single_structure;
use core_external\external_multiple_structure;
use core_external\external_description;
use core_external\external_value;
use qtype_numericaljps\jpscontext;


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
        // return new external_single_structure([
        // 'ctx_id'            => new external_value(PARAM_RAW, 'Context id', VALUE_OPTIONAL),
        // 'name'              => new external_value(PARAM_TEXT, 'Human friendly name', VALUE_OPTIONAL),
        // 'context_version'   => new external_value(PARAM_INT, 'Incremental version', VALUE_OPTIONAL),
        // 'last_run'          => new external_value(PARAM_INT, 'Last run timestamp', VALUE_OPTIONAL),
        // 'script'            => new external_value(PARAM_RAW, 'Program source code'),

        // Permitir objetos JSON arbitrarios (no listas de valores) para entrada/salida/plots.
        // Se envían como strings JSON y se decodifican en la lógica de jpscontext.
        // 'input_vars'        => new external_single_structure(PARAM_RAW, 'Arbitrary JSON object with input variables', VALUE_DEFAULT, '{}'),
        // 'output_vars'       => new external_value(PARAM_RAW, 'Arbitrary JSON object with output variables', VALUE_DEFAULT, '{}'),
        // 'output_console'    => new external_multiple_structure(
        // new external_value(PARAM_TEXT, 'Output lines'),
        // 'Text output',
        // VALUE_OPTIONAL,
        // []
        // ),
        // 'output_plots'      => new external_value(PARAM_RAW, 'Arbitrary JSON object with plot definitions', VALUE_DEFAULT, '{}'),
        // ]);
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
            ]
        );
    }
    /**
     * Save jpscontext into database.
     * @param int $courseid
     * @param array $jpscontext
     * @return string jpscontext as JSON string
     */
    public static function save_jpscontext(int $courseid, string $jpscontext): string {
        self::validate_parameters(self::save_jpscontext_parameters(), ['courseid' => $courseid, 'context' => $jpscontext]);
        require_capability('qtype/numericaljps:managecontexts', \core\context\system::instance());

        global $DB, $USER;

        $ctx = jpscontext::from_json($jpscontext);
        // Increment version on each save.
        $ctx->version = (int)($ctx->version ?? 0) + 1;
        $record = (object)[
            'userid' => $USER->id,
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
                $DB->update_record('qtype_jps_context', $record);
            } else {
                $ctx->id = (string)$DB->insert_record('qtype_jps_context', $record);
            }
            return $ctx->to_json();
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
     * Return structure of save_jpscontext service.
     * @return \core_external\external_description
     */
    public static function save_jpscontext_returns(): external_description {
        return new external_value(PARAM_RAW, 'jpscontext as JSON string');
    }
    /**
     * Parameters for loading jpscontext from database.
     * @return \core_external\external_function_parameters
     */
    public static function load_jpscontext_parameters(): external_function_parameters {
        return new external_function_parameters([
            'id' => new external_value(PARAM_RAW, 'Context id'),
        ]);
    }
    /**
     * Summary of load_jpscontext
     * @param string $id
     * @return array jpscontext as array
     */
    public static function load_jpscontext(string $id): array {
        self::validate_parameters(self::load_jpscontext_parameters(), ['id' => $id]);
        require_capability('qtype/numericaljps:managecontexts', \core\context\system::instance());

        global $DB;

        $rec = $DB->get_record('qtype_jps_context', ['id' => $id], '*', MUST_EXIST);
        $ctx = jpscontext::from_json($rec->contextjson ?? '{}');

        return (array)json_decode($ctx->to_json(), true);
    }
    /**
     * Return definition for load_jpscontext.
     * @return \core_external\external_single_structure
     */
    public static function load_jpscontext_returns(): external_single_structure {
        return self::context_structure();
    }
    /**
     * Parameter specification for run_jpscontext.
     * @return \core_external\external_function_parameters
     */
    public static function run_jpscontext_parameters(): external_function_parameters {
        return new external_function_parameters(['context' => self::context_structure()]);
    }
    /**
     * Runs a context using local JPScript engine.
     *
     * @param array $context
     * @return array
     */
    public static function run_jpscontext(array $context): array {
        self::validate_parameters(self::run_jpscontext_parameters(), ['context' => $context]);
        require_capability('qtype/numericaljps:execjpscripts', \core\context\system::instance());

        $ctx = jpscontext::from_array($context);
        $ctx->lastrun = time();
        $ctx->version = (int)($ctx->version ?? 0);

        [$outvars, $outlines] = self::run_engine($ctx->script, (array)$ctx->inputvars);
        $ctx->outputvars = $outvars;
        $ctx->output = $outlines;

        return (array)json_decode($ctx->to_json(), true);
    }
    /**
     * jpscontext_returns
     * @return \core_external\external_single_structure
     */
    public static function run_jpscontext_returns(): external_single_structure {
        return self::context_structure();
    }

    /**
     *  Replace with real JS engine or API invocation.
     * @param string $script
     * @param array $inputvars
     * @return array{array, array}
     */
    protected static function run_engine(string $script, array $inputvars): array {
        $outvars = $inputvars;
        $outvars['_executed'] = true;
        $outlines = [
            'JPScript executed',
            'Length: ' . strlen($script),
            'Inputs: ' . count($inputvars),
        ];
        return [$outvars, $outlines];
    }
}
