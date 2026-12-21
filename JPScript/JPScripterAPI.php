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

/**
 * Numerical JPScript component implementation.
 *
 * @package    qtype_numericaljps
 * @copyright  2025 Juan Pablo de Castro <juan.pablo.de.castro@gmail.com>
 * @license    http://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later
 */

namespace qtype_numericaljps\jpscript;

use Throwable;

// Standalone JPScript entry point; it is also loaded by CLI tools before Moodle bootstrap.
// phpcs:disable moodle.Files.MoodleInternal

require_once(__DIR__ . '/JPScripter.php');

/**
 * Provides the handles jpscripter interpreter implementation.
 */
class JPScripterInterpreter {
    /**
     * @var string The script to interpret
     */
    public $script;
    /**
     * @var array The abstract syntax tree (AST) of the script
     */
    public $ast;
    /**
     * @var Lexer The lexer instance
     */
    public $lexer;
    /**
     * @var Parser The parser instance
     */
    public $parser;
    /**
     * @var JPScripter The interpreter instance
     */
    public $interp;
    /**
     * @var object The context for the script
     */
    public $context;
    /** @var string|null Optional limit override; otherwise use the Moodle setting or 10000 steps. */
    public ?string $executionlimit = null;
    /** @var int|null Optional maximum step override. Zero disables the step limit. */
    public ?int $executionmaxsteps = null;
    /** @var float|null Optional maximum time override in seconds. Zero disables the time limit. */
    public ?float $executionmaxseconds = null;
    /** @var string|null Optional language for package help (for example en or es). */
    public ?string $helplanguage = null;
    /** @var JPScriptFunctionRegistry|null Optional function package installation. */
    public ?JPScriptFunctionRegistry $functionregistry = null;

    /**
     * Handles construct.
     */
    public function __construct($script) {
        $this->load_script($script);
    }

    /**
     * Loads and parses the script.
     */
    public function load_script(string $script): void {
        $this->script = $script;
        $this->lexer  = new Lexer($script);
        $this->parser = new Parser($this->lexer);
        $this->ast = $this->parser->parseprogram();
    }
    /**
     * Adapter to allow JpscriptIDE to run scripts on the server.
     * @param object $context
     * @param float $timeLimitMultiplier Multiplier used only when the configured limit is time based.
     * @return object
     */
    public function runscript(object $context, float $timelimitmultiplier = 1.0): object {
        $this->interp = null;
        $globals = $context->vars ?? [];
        $files = $context->files ?? [];
        $output = [];

        try {
            $env    = new Environment($globals);
            if ($this->executionlimit !== null) {
                // Backwards-compatible override used by the CLI and integrations.
                $control = JPScriptExecutionControl::fromsetting($this->executionlimit, $timelimitmultiplier);
            } else {
                $maxsteps = $this->executionmaxsteps;
                $maxseconds = $this->executionmaxseconds;
                if (
                    $maxsteps === null && $maxseconds === null && defined('MOODLE_INTERNAL')
                        && function_exists('get_config')
                ) {
                    $configuredsteps = get_config('qtype_numericaljps', 'executionmaxsteps');
                    $configuredtimems = get_config('qtype_numericaljps', 'executionmaxtimems');
                    $maxsteps = $configuredsteps === false ? 10000 : (int)$configuredsteps;
                    $maxseconds = $configuredtimems === false ? 0.0 : (float)$configuredtimems / 1000;
                }
                $control = JPScriptExecutionControl::fromlimits(
                    $maxsteps ?? 10000,
                    $maxseconds ?? 0.0,
                    $timelimitmultiplier,
                    defined('MOODLE_INTERNAL') && function_exists('get_config')
                        ? max(1, (int)(get_config('qtype_numericaljps', 'executionmaxgeneratedsize') ?: 20000))
                        : 20000
                );
            }
            $language = $this->helplanguage ?? ($context->language ?? null);
            $this->interp = new JPScripter($env, $output, $control, $files, $this->functionregistry, $language);
            $this->interp->execprogram($this->ast);

            $result = [
                'terminated' => false,
                'vars'       => $env->allglobals(),
                'output'     => $output,
                'steps'      => $this->interp->getstepcount(),
                'lastValue'   => $this->interp->getlastevalresult(),
                'line'       => $this->getcurrentline(),
                'col'        => $this->getcurrentcol(),
            ];

            return (object)$result;
        } catch (HaltExecution $e) {
            // Terminación explícita por halt().
            $result = [
                'terminated' => true,
                'reason'     => $e->getMessage(),
                'vars'       => isset($env) ? $env->allglobals() : [],
                'output'     => $output ?? [],
                'steps'      => isset($this->interp) ? $this->interp->getstepcount() : 0,
                'line'       => $this->getcurrentline(),
                'col'        => $this->getcurrentcol(),
            ];
            return (object) $result;
        } catch (Throwable $e) {
            $result = [
                'reason' => $e->getMessage(),
                'vars' => $env->allglobals() ?? [],
                'steps' => isset($this->interp) ? $this->interp->getstepcount() : 0,
                'output' => $output ?? [],
                'terminated' => true,
                'error' => $e->getMessage(),
                'line'       => $this->getcurrentline(),
                'col'        => $this->getcurrentcol(),
            ];
            return (object) $result;
        }
    }
    /**
     * Get the linenumber of the current execution point.
     */
    public function getcurrentline(): int {
        // If interp is not set, we are likely in the constructor before execution starts, so return -1 to indicate no line.
        return $this->interp ? $this->interp->getlastline() : -1;
    }
    /**
     * Get the column number of the current execution point.
     */
    public function getcurrentcol(): int {
        // If interp is not set, we are likely in the constructor before execution starts, so return -1 to indicate no column.
        return $this->interp ? $this->interp->getlastcol() : -1;
    }
}
