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
     * @return object
     */
    public function runScript(object $context): object {
        $this->interp = null;
        $globals = $context->vars ?? [];
        $files = $context->files ?? [];
        $output = [];

        try {
            $env    = new Environment($globals);
            $limit = $this->executionLimit;
            if ($limit === null && defined('MOODLE_INTERNAL') && function_exists('get_config')) {
                $limit = get_config('qtype_numericaljps', 'executionlimit') ?: null;
            }
            $control = JPScriptExecutionControl::fromSetting($limit ?? '10000');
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
