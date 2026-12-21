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

defined('MOODLE_INTERNAL') || die();
global $CFG;
// Carga la clase como librería.
require_once($CFG->dirroot . '/question/type/numericaljps/JPScript/JPScripterAPI.php');

/**
 * Class jpscripter. Runner for JPScript scripts.
 *
 * @package    qtype_numericaljps
 * @copyright  2025 Juan Pablo de Castro <juan.pablo.de.castro@gmail.com>
 * @license    http://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later
 */
class jpscripter {
    /**
     * jpscontext to execute.
     * @var jpscontext
     */
    private jpscontext $context;
    /**
     * Timestamp startTime
     * @var int
     */
    private int $starttime;
    /**
     * Timestamp endTime
     * @var int
     */
    private int $endtime;
    /**
     * Execution time in microseconds
     * @var float
     */
    private float $executiontimems;
    /**
     * Parse time in microseconds
     * @var float
     */
    private float $parsetime;

    /**
     * Constructor.
     */
    public function __construct(jpscontext $context) {
        $this->context = $context;
    }
    /**
     * Runs a JPScript script with the given context.
     * Modify the context to include output variables and console output.
     * @param bool $issystemrun Whether this is automatic question-attempt generation or interactive use.
     * @return object The result of the script execution. Not a jpscontext, but an object with 'vars' and 'output' properties.
     */
    public function run_script(bool $issystemrun = false): object {
        global $CFG;
        require_once($CFG->dirroot . '/question/type/numericaljps/JPScript/DataFiles.php');
        // Timer start in microseconds.
        $starttime = microtime(true);
        // Store start time in seconds as timestamp.
        $this->starttime = $starttime * 1000000;
        \qtype_numericaljps\jpscript\JPScriptDataFiles::validate($this->context->files);

        $script = $this->context->script;
        $env = (object)[
            'vars' => $this->context->inputvars,
            'files' => $this->context->files,
        ];
        // Create a new interpreter instance and load the script.
        $interp = new \qtype_numericaljps\jpscript\JPScripterInterpreter($script);
        // Parse time in milliseconds.
        $this->parsetime = (int) ((microtime(true) - $starttime) * 1000);
        $result = $interp->runscript($env, $issystemrun ? 2.0 : 1.0);
        // Timer end.
        $endtime = microtime(true);
        $this->endtime = (int) (microtime(true) * 1000000); // Store end time in seconds as timestamp.
        $this->executiontimems = (int) ((microtime(true) - $starttime) * 1000); // Execution time in milliseconds.
        // Build a new jpscontext with updated vars.
        $ctx = $this->context;
        $outputvars = [];
        // Transform vars structure into array. Some values may be object properties.
        foreach ($result->vars as $varname => $value) {
            $outputvars[$varname] = $value;
        }
        $ctx->outputvars = plotbindings::compact($outputvars, $interp->ast);
        if (!empty($ctx->plots)) {
            // Definitions are persisted independently once a context has been migrated.
            unset($ctx->outputvars['plotdefs']);
        }

        $lastvalue = $result->lastValue ?? null;
        if (isset($outputvars['plotdefs']) && $lastvalue === $outputvars['plotdefs']) {
            $lastvalue = $ctx->outputvars['plotdefs'] ?? null;
        }

        $ctx->outputconsole = $result->output;
        $ctx->lastrun = $this->endtime;
        $ctx->runtimeinfo = (object)[
            'terminated' => $result->terminated,
            'steps' => $result->steps,
            'lastValue' => $lastvalue,
            'line' => $result->line,
            'col' => $result->col,
            'executionTimeMs' => $this->executiontimems,
            'parseTime' => $this->parsetime,
            'lastrun' => $this->endtime,
            'error' => $result->error ?? null,
            'reason' => $result->reason ?? null,
        ];
        if (!empty($ctx->id)) {
            // Record only executions tied to a persisted context. The row contains no variables or script text.
            execution_statistics::record(
                (int)$ctx->id,
                $ctx->uuid,
                (int)$ctx->version,
                $endtime - $starttime,
                (int)$result->steps,
                !empty($result->error),
                $result->error ?? null
            );
        }
        return $ctx;
    }
    /**
     * Get context.
     */
    public function get_context(): jpscontext|null {
        return $this->context;
    }
    /**
     * Configure visualization resources to the page.
     * - Javascript modules for plots.
     * @param mixed $page
     * @return void
     */
    public static function include_jpscripter_resources($page) {
        $page->requires->js_call_amd(
            'qtype_numericaljps/init_mathplotwidgets_local',
            'init'
        );
    }
}
