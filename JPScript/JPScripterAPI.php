<?php
require_once 'JPScripter.php';

class JPScripterInterpreter {
    /**
     * @var string The script to interpret
     */
    var $script;
    /**
     * @var array The abstract syntax tree (AST) of the script
     */
    var $ast;
    /**
     * @var Lexer The lexer instance
     */
    var $lexer;
    /**
     * @var Parser The parser instance
     */
    var $parser;
    /**
     * @var JPScripter The interpreter instance
     */
    var $interp;
    /**
     * @var object The context for the script
     */
    var $context;
    /** @var string|null Optional limit override; otherwise use the Moodle setting or 10000 steps. */
    public ?string $executionLimit = null;
    /** @var int|null Optional maximum step override. Zero disables the step limit. */
    public ?int $executionMaxSteps = null;
    /** @var float|null Optional maximum time override in seconds. Zero disables the time limit. */
    public ?float $executionMaxSeconds = null;
    /** @var string|null Optional language for package help (for example en or es). */
    public ?string $helpLanguage = null;
    /** @var JPScriptFunctionRegistry|null Optional function package installation. */
    public ?JPScriptFunctionRegistry $functionRegistry = null;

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
        $this->ast = $this->parser->parseProgram();
    }
    /**
     * Adapter to allow JpscriptIDE to run scripts on the server.
     * @param object $context
     * @param float $timeLimitMultiplier Multiplier used only when the configured limit is time based.
     * @return object
     */
    public function runScript(object $context, float $timeLimitMultiplier = 1.0): object {
        $this->interp = null;
        $globals = $context->vars ?? [];
        $files = $context->files ?? [];
        $output = [];

        try {
            $env    = new Environment($globals);
            if ($this->executionLimit !== null) {
                // Backwards-compatible override used by the CLI and integrations.
                $control = JPScriptExecutionControl::fromSetting($this->executionLimit, $timeLimitMultiplier);
            } else {
                $maxsteps = $this->executionMaxSteps;
                $maxseconds = $this->executionMaxSeconds;
                if ($maxsteps === null && $maxseconds === null && defined('MOODLE_INTERNAL')
                        && function_exists('get_config')) {
                    $configuredsteps = get_config('qtype_numericaljps', 'executionmaxsteps');
                    $configuredtimems = get_config('qtype_numericaljps', 'executionmaxtimems');
                    $maxsteps = $configuredsteps === false ? 10000 : (int)$configuredsteps;
                    $maxseconds = $configuredtimems === false ? 0.0 : (float)$configuredtimems / 1000;
                }
                $control = JPScriptExecutionControl::fromLimits(
                    $maxsteps ?? 10000,
                    $maxseconds ?? 0.0,
                    $timeLimitMultiplier,
                    defined('MOODLE_INTERNAL') && function_exists('get_config')
                        ? max(1, (int)(get_config('qtype_numericaljps', 'executionmaxgeneratedsize') ?: 20000))
                        : 20000
                );
            }
            $language = $this->helpLanguage ?? ($context->language ?? null);
            $this->interp = new JPScripter($env, $output, $control, $files, $this->functionRegistry, $language);
            $this->interp->execProgram($this->ast);

            $result = [
                'terminated' => false,
                'vars'       => $env->allGlobals(),
                'output'     => $output,
                'steps'      => $this->interp->getStepCount(),
                'lastValue'   => $this->interp->getLastEvalResult(),
                'line'       => $this->getCurrentLine(),
                'col'        => $this->getCurrentCol(),
            ];

            return (object)$result;

        } catch (HaltExecution $e) {
            // terminación explícita por halt()
            $result = [
                'terminated' => true,
                'reason'     => $e->getMessage(),
                'vars'       => isset($env) ? $env->allGlobals() : [],
                'output'     => $output ?? [],
                'steps'      => isset($this->interp) ? $this->interp->getStepCount() : 0,
                'line'       => $this->getCurrentLine(),
                'col'        => $this->getCurrentCol(),
            ];
            return (object) $result;

        } catch (Throwable $e) {
            $result = [
                'reason' => $e->getMessage(),
                'vars' => $env->allGlobals() ?? [],
                'steps' => isset($this->interp) ? $this->interp->getStepCount() : 0,
                'output' => $output ?? [],
                'terminated' => true,
                'error' => $e->getMessage(),
                'line'       => $this->getCurrentLine(),
                'col'        => $this->getCurrentCol(),
            ];
            return (object) $result;
        }
    }
    /**
     * Get the linenumber of the current execution point.
     */
    public function getCurrentLine(): int {
        // If interp is not set, we are likely in the constructor before execution starts, so return -1 to indicate no line.
        return $this->interp ? $this->interp->getLastLine() : -1;
    }
    /**
     * Get the column number of the current execution point.
     */
    public function getCurrentCol(): int {
        // If interp is not set, we are likely in the constructor before execution starts, so return -1 to indicate no column.
        return $this->interp ? $this->interp->getLastCol() : -1;
    }
}
