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
    private int $startTime;
    /**
     * Timestamp endTime
     * @var int
     */
    private int $endTime;
    /**
     * Execution time in milliseconds
     * @var float
     */
    private float $executionTimeMs;

    /**
     * Constructor.
     */
    public function __construct(jpscontext $context) {
        $this->context = $context;
    }
    /**
     * Runs a JPScript script with the given context.
     * Modify the context to include output variables and console output.
     * @param jpscontext $context The context for the script execution.
     * @return object The result of the script execution. Not a jpscontext, but an object with 'vars' and 'output' properties.
     */
    public function run_script(): object {
        // Timer start.
        $this->startTime = time();
        $script = $this->context->script;
        $env = (object)[
            'vars' => $this->context->inputvars,
        ];
        $interp = new \JPScripterInterpreter($script);
        $result = $interp->runScript($env);
        // Timer end.
        $this->endTime = time();
        $this->executionTimeMs = ($this->endTime - $this->startTime) * 1000;
        // Build a new jpscontext with updated vars.
        $ctx = $this->context;
        $outputvars = [];
        $plotdefs = [];
        foreach ($result->vars as $varname => $value) {
            if ($varname === 'plotdefs') {
                $plotdefs = $value;
            }
            // JPC Use separated outputplots?
            //  else {
                $outputvars[$varname] = $value;
            // }
        }
        $ctx->outputvars = $outputvars;
        $ctx->outputplots = $plotdefs;


        $ctx->outputconsole = $result->output;
        $ctx->lastrun = $this->endTime;
        $ctx->runtimeinfo = (object)[
            'terminated' => $result->terminated,
            'steps' => $result->steps,
            'lastValue' => $result->lastValue,
            'line' => $result->line,
            'col' => $result->col,
            'executionTimeMs' => $this->executionTimeMs,
            'lastrun' => $this->endTime,
            'error' => $result->error ?? null,
            'reason' => $result->reason ?? null,
        ];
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
        global $CFG;
        // Configure paths for Monaco using Moodle's RequireJS, then require the editor main.
        $page->requires->js_init_code("
            (function() {
                if (typeof requirejs !== 'function' || !requirejs.config) {
                    console.error('RequireJS not available on this page.');
                    return;
                }
                // Point 'vs' to the Monaco distribution under your plugin.
                requirejs.config({
                    paths: {
                        d3: '{$CFG->wwwroot}/question/type/numericaljps/javascript/d3.min',
                        math: '{$CFG->wwwroot}/question/type/numericaljps/javascript/math.min'
                    }
                });
            })();
        ");
        $page->requires->js_call_amd(
            'qtype_numericaljps/init_mathplotwidgets',
            'init'
        );
    }
}
