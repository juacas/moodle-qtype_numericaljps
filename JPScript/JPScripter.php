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

use InvalidArgumentException;
use OutOfRangeException;
use ReflectionFunctionAbstract;
use RuntimeException;
use TypeError;

// Standalone JPScript entry point; it is also loaded by CLI tools before Moodle bootstrap.
// phpcs:disable moodle.Files.MoodleInternal

require_once('Environment.php');
require_once('ReturnException.php');
require_once('HaltException.php');
require_once('Lexer.php');
require_once('Parser.php');
require_once('Complex.php');
require_once('BuiltinFunctions.php');
require_once('DataFiles.php');
require_once('ExecutionControl.php');
require_once('DefaultFunctionPackages.php');

/**
 * Defines the jpscripter_version value.
 */
const JPSCRIPTER_VERSION = '1.0.0';
/**
 * Defines the jpscripter_build_date value.
 */
const JPSCRIPTER_BUILD_DATE = '2025-12-10';
/* =======================
*  JPScripter
* ======================= */
/**
 * Provides the handles jpscripter implementation.
 */
class JPScripter implements JPScriptFunctionContext {
    /** @var Environment Execution environment. */
    private Environment $env;
    /** @var array printed lines */
    private array $output;
    /** @var JPScriptExecutionControl Execution limit and step counter. */
    private JPScriptExecutionControl $executioncontrol;
    /** @var int Current token line number. */
    private int $currentline = 0;
    /** @var int Current token column number. */
    private int $currentcol = 0;
    /** @var mixed Last evaluated result to use in console CLI. */
    private $lastevalresult = null;
    /** @var array<string,array{format:string,content:string}> */
    private array $datafiles;

    /** @var array<string,array> */
    private array $functions = [];

    /**
     * Function context stack:
     * cada elemento: ['locals' => [name=>true], 'globals' => [name=>true]]
     *
     * @var array<int, array{locals: array<string, bool>, globals: array<string, bool>}>
     */
    private array $funccontextstack = [];
    /** @var array<string,bool> Global variables declared with var, removed after execution. */
    private array $temporaryglobals = [];

    /** @var JPScriptFunctionRegistry Registry of installed packages and their explicitly declared names. */
    private JPScriptFunctionRegistry $functionregistry;
    /** @var string Language used for built-in function help. */
    private string $functionlanguage;

    /**
     * Initialize the runtime and normalize PHP numbers supplied as input variables.
     *
     * Numeric inputs enter the runtime once, before expressions or vector functions
     * consume them. Function results use the same normalization at the call boundary.
     *
     * @param Environment $env Variable scopes, updated with normalized global values.
     * @param array $output Console lines collected during execution.
     * @param JPScriptExecutionControl|null $executionControl Execution limit and counter.
     * @param array $dataFiles Attached CSV and JSON files.
     * @param JPScriptFunctionRegistry|null $functionRegistry Optional package installation.
     * @param string|null $language Help language; defaults to Moodle language or English.
     */
    public function __construct(
        Environment $env,
        array &$output,
        ?JPScriptExecutionControl $executioncontrol = null,
        array $datafiles = [],
        ?JPScriptFunctionRegistry $functionregistry = null,
        ?string $language = null
    ) {
        $this->env      = $env;
        foreach ($env->allglobals() as $name => $value) {
            $env->setglobal($name, self::normalizenumbers($value));
        }
        $this->output   =& $output;
        JPScriptDataFiles::validate($datafiles);
        $this->datafiles = $datafiles;
        $this->executioncontrol = $executioncontrol ?? JPScriptExecutionControl::fromsetting('10000');
        $this->functionregistry = $functionregistry ?? JPScriptDefaultFunctionPackages::registry();
        $this->functionlanguage = $language ?? (function_exists('current_language') ? current_language() : 'en');
    }
    /**
     * Gets last eval result.
     */
    public function getlastevalresult() {
        return $this->lastevalresult;
    }
    /**
     * Gets step count.
     */
    public function getstepcount(): int {
        return $this->executioncontrol->getstepcount();
    }
    /**
     * Gets last line.
     */
    public function getlastline(): int {
        return $this->currentline;
    }
    /**
     * Gets last col.
     */
    public function getlastcol(): int {
        return $this->currentcol;
    }

    /**
     * Handles step.
     */
    private function step(): void {
        $this->executioncontrol->step();
    }

    /**
     * Handles in function.
     */
    private function infunction(): bool {
        return !empty($this->funccontextstack);
    }

    /**
     * Handles current func context.
     */
    private function &currentfunccontext(): array {
        $i = count($this->funccontextstack) - 1;
        return $this->funccontextstack[$i];
    }

    /**
     * Handles exec program.
     */
    public function execprogram(array $stmts): void {
        try {
            foreach ($stmts as $stmt) {
                $this->execstmt($stmt);
            }
        } finally {
            foreach (array_keys($this->temporaryglobals) as $name) {
                $this->env->unsetglobal($name);
            }
            $this->temporaryglobals = [];
        }
    }

    /**
     * Handles exec stmt.
     */
    private function execstmt(array $node) {
        $this->step();
        if (isset($node['line'])) {
            $this->currentline = $node['line'];
        }
        if (isset($node['col'])) {
            $this->currentcol = $node['col'];
        }

        switch ($node['type']) {
            case 'varDecl':
                $name = $node['name'];
                if ($this->infunction()) {
                    $ctx =& $this->currentfunccontext();
                    if (isset($ctx['globals'][$name])) {
                        throw new RuntimeException("'var {$name}' entra en conflicto con 'global {$name}'");
                    }
                } else {
                    $this->temporaryglobals[$name] = true;
                }
                $value = $node['expr'] === null ? null : $this->evalexpr($node['expr']);
                $this->assigntarget(['type' => 'var', 'name' => $name], $value);
                break;

            case 'assign':
                $value = $this->evalexpr($node['expr']);
                $this->assigntarget($node['target'], $value);
                break;

            // Compound assignments.
            case 'plusAssign':
                $current = $this->evalexpr($node['target']);
                $addvalue = $this->evalexpr($node['expr']);
                $newvalue = $this->evalbinary('+', $current, $addvalue);
                $this->assigntarget($node['target'], $newvalue);
                break;

            case 'minusAssign':
                $current = $this->evalexpr($node['target']);
                $subvalue = $this->evalexpr($node['expr']);
                $newvalue = $this->evalbinary('-', $current, $subvalue);
                $this->assigntarget($node['target'], $newvalue);
                break;

            // Increment/Decrement as statements.
            case 'increment':
                $current = $this->evalexpr($node['target']);
                $newvalue = Complex::create(self::tonumber($current) + 1, 0);
                $this->assigntarget($node['target'], $newvalue);
                break;

            case 'decrement':
                $current = $this->evalexpr($node['target']);
                $newvalue = Complex::create(self::tonumber($current) - 1, 0);
                $this->assigntarget($node['target'], $newvalue);
                break;

            case 'exprStmt':
                $this->lastevalresult = $this->evalexpr($node['expr']);
                break;

            case 'block':
                foreach ($node['body'] as $stmt) {
                    $this->execstmt($stmt);
                }
                break;

            case 'if':
                $cond = $this->evalexpr($node['cond']);
                if (self::istruthy($cond)) {
                    $this->execstmt($node['then']);
                } else if ($node['else'] !== null) {
                    $this->execstmt($node['else']);
                }
                break;

            case 'while':
                while (self::istruthy($this->evalexpr($node['cond']))) {
                    $this->step();
                    $this->execstmt($node['body']);
                }
                break;

            case 'for':
                // Existing for.
                if ($node['init'] !== null) {
                    if ($node['init']['type'] === 'varDecl') {
                        $this->execstmt($node['init']);
                    } else {
                        $this->evalexpr($node['init']);
                    }
                }
                while (true) {
                    if ($node['cond'] !== null) {
                        $cond = $this->evalexpr($node['cond']);
                        if (!self::istruthy($cond)) {
                            break;
                        }
                    }
                    $this->step();
                    $this->execstmt($node['body']);
                    if ($node['post'] !== null) {
                        $this->evalexpr($node['post']);
                    }
                }
                return;

            case 'foreach': // NEW.
                $iterable = $this->evalexpr($node['list']);
                // Normalizar iterable.
                if (is_string($iterable)) {
                    $sequence = str_split($iterable);
                } else if (is_array($iterable)) {
                    $sequence = $iterable;
                } else if (is_null($iterable)) {
                    $sequence = [];
                } else {
                    // Cualquier otro tipo: iterar como array de un elemento.
                    $sequence = [$iterable];
                }
                foreach ($sequence as $v) {
                    $this->step();
                    // Assign the iteration variable in its current scope.
                    $this->assigntarget(['type' => 'var', 'name' => $node['var']], $v);
                    $this->execstmt($node['body']);
                }
                return;

            case 'funcDef':
                $this->functions[$node['name']] = $node;
                break;

            case 'return':
                $val = $this->evalexpr($node['expr']);
                throw new ReturnException($val);

            case 'globalDecl':
                $this->handleglobaldecl($node);
                break;

            case 'unset':
                $this->env->unsetglobal($node['name']);
                break;

            default:
                throw new RuntimeException("Tipo de sentencia no soportado: {$node['type']}");
        }
    }

    /**
     * Handles handle global decl.
     */
    private function handleglobaldecl(array $node): void {
        $name = $node['name'];
        $line = $node['line'];
        $col  = $node['col'];

        if (!$this->infunction()) {
            throw new RuntimeException("global '{$name}' no permitido fuera de funciones (línea {$line}, columna {$col})");
        }

        // Check that the global variable exists.
        $globals = $this->env->allglobals();
        if (!array_key_exists($name, $globals)) {
            throw new RuntimeException("Variable global '{$name}' no existe (línea {$line}, columna {$col})");
        }

        $ctx =& $this->currentfunccontext();

        // Conflicto con local.
        if (isset($ctx['locals'][$name])) {
            throw new RuntimeException(
                "Conflicto: '{$name}' ya es local; no puede declararse global (línea {$line}, columna {$col})"
            );
        }

        // Add to the global set; duplicates are harmless.
        $ctx['globals'][$name] = true;
    }

    /**
     * Handles assign target.
     */
    private function assigntarget(array $target, $value, bool $preservematrix = false): void {
        if ($target['type'] === 'var') {
            $name = $target['name'];

            if ($this->infunction()) {
                $ctx =& $this->currentfunccontext();
                if (isset($ctx['globals'][$name])) {
                    // Assign to the global variable.
                    $this->env->setglobal($name, $value);
                    return;
                }
                // Assign locally and register the local variable.
                $this->env->setlocal($name, $value);
                $ctx['locals'][$name] = true;
                return;
            }

            // Outside a function, only global scope exists.
            $this->env->setlocal($name, $value);
            return;
        }

        if ($target['type'] === 'index') {
            $arrval = $target['array']['type'] === 'index'
                ? $this->evalindex($target['array'], true) : $this->evalexpr($target['array']);
            $idx = self::arrayindex($this->evalexpr($target['index']));
            if (!is_array($arrval)) {
                $arrval = [];
            }
            if (!$preservematrix && self::issinglerowmatrix($arrval)) {
                $arrval[0][$idx] = $value;
            } else if (!$preservematrix && self::issinglecolumnmatrix($arrval)) {
                $arrval[$idx] = [$value];
            } else {
                $arrval[$idx] = $value;
            }
            // Reasignar array completo al target base.
            $this->assigntarget($target['array'], $arrval, true);
            return;
        }

        // Assign to a property in a nested chain.
        if ($target['type'] === 'prop') {
            $baseval = $this->evalexpr($target['object']);
            if (!is_array($baseval)) {
                $baseval = [];
            }
            $baseval[$target['name']] = $value;
            // Recursively reassign the base when it is not a simple variable.
            if ($target['object']['type'] === 'var') {
                $this->assigntarget($target['object'], $baseval);
            } else {
                // Para casos nested prop/index.
                $this->assigntarget($target['object'], $baseval);
            }
            return;
        }
        throw new RuntimeException("Lado izquierdo de asignación no soportado");
    }

    /**
     * Handles array index.
     *
     * Convert an array index to a nonnegative integer without truncating fractions.
     */
    private static function arrayindex($value): int {
        if (
            !($value instanceof Complex) && !is_int($value) && !is_float($value) &&
                !(is_string($value) && is_numeric($value))
        ) {
            throw new InvalidArgumentException('El índice del array debe ser un entero.');
        }
        try {
            $number = self::tonumber($value);
        } catch (Complex_Exception $e) {
            throw new InvalidArgumentException('El índice del array debe ser real.', 0, $e);
        }
        if (
            !is_finite((float)$number) || $number < 0 || $number > PHP_INT_MAX ||
                (float)$number !== (float)(int)$number
        ) {
            throw new OutOfRangeException('Índice del array fuera de rango.');
        }
        return (int)$number;
    }

    /**
     * Handles is single row matrix.
     *
     * A matrix with exactly one row can be indexed as a flat vector.
     */
    private static function issinglerowmatrix(array $array): bool {
        return array_is_list($array) && count($array) === 1 && is_array($array[0]) && array_is_list($array[0]);
    }

    /**
     * Handles is single column matrix.
     *
     * A matrix with exactly one cell in each row can be indexed as a flat vector.
     */
    private static function issinglecolumnmatrix(array $array): bool {
        if (!array_is_list($array) || $array === []) {
            return false;
        }
        foreach ($array as $row) {
            if (!is_array($row) || !array_is_list($row) || count($row) !== 1) {
                return false;
            }
        }
        return true;
    }

    /**
     * Handles eval index.
     *
     * Evaluate an index, retaining a matrix row for a following [index].
     */
    private function evalindex(array $node, bool $preservematrix = false) {
        $array = $node['array']['type'] === 'index'
            ? $this->evalindex($node['array'], true) : $this->evalexpr($node['array']);
        $index = self::arrayindex($this->evalexpr($node['index']));
        if (!is_array($array)) {
            throw new InvalidArgumentException('Solo se pueden indexar arrays.');
        }
        if (!$preservematrix && self::issinglerowmatrix($array)) {
            $array = $array[0];
        } else if (!$preservematrix && self::issinglecolumnmatrix($array)) {
            if (!array_key_exists($index, $array)) {
                throw new OutOfRangeException("Índice $index fuera de rango.");
            }
            return $array[$index][0];
        }
        if (!array_key_exists($index, $array)) {
            throw new OutOfRangeException("Índice $index fuera de rango.");
        }
        return $array[$index];
    }

    /**
     * Handles eval expr.
     */
    private function evalexpr(array $node) {
        $this->step();
        if (isset($node['line'])) {
            $this->currentline = $node['line'];
        }
        if (isset($node['col'])) {
            $this->currentcol = $node['col'];
        }
        switch ($node['type']) {
            case 'literal':
                $this->executioncontrol->assertvaluewithinlimits($node['value']);
                return $node['value'];

            case 'var':
                $name = $node['name'];
                if ($this->infunction()) {
                    $ctx =& $this->currentfunccontext();
                    if (isset($ctx['globals'][$name])) {
                        return $this->env->getglobal($name);
                    }
                }
                return $this->env->get($name);

            // NEW: Increment/Decrement as expressions.
            case 'increment':
                $current = $this->evalexpr($node['target']);
                $newvalue = Complex::create(self::tonumber($current) + 1, 0);
                $this->assigntarget($node['target'], $newvalue);
                // Prefix returns new value, postfix returns old.
                return $node['prefix'] ? $newvalue : $current;

            case 'decrement':
                $current = $this->evalexpr($node['target']);
                $newvalue = Complex::create(self::tonumber($current) - 1, 0);
                $this->assigntarget($node['target'], $newvalue);
                // Prefix returns new value, postfix returns old.
                return $node['prefix'] ? $newvalue : $current;

            // Compound assignments as expressions.
            case 'plusAssign':
                $current = $this->evalexpr($node['target']);
                $addvalue = $this->evalexpr($node['expr']);
                $newvalue = $this->evalbinary('+', $current, $addvalue);
                $this->assigntarget($node['target'], $newvalue);
                return $newvalue;

            case 'minusAssign':
                $current = $this->evalexpr($node['target']);
                $subvalue = $this->evalexpr($node['expr']);
                $newvalue = $this->evalbinary('-', $current, $subvalue);
                $this->assigntarget($node['target'], $newvalue);
                return $newvalue;

            case 'unary':
                $val = $this->evalexpr($node['expr']);
                if ($node['op'] === '!') {
                    return !self::istruthy($val);
                }
                if ($node['op'] === '-') {
                    if (is_array($val)) {
                        $result = [];
                        foreach ($val as $k => $elem) {
                            $result[$k] = $this->evalbinary('*', Complex::create(-1, 0), $elem);
                        }
                        return $result;
                    }
                    return Complex::negative($val);
                }
                throw new RuntimeException("Operador unario no soportado: {$node['op']}");

            case 'binary':
                $op = $node['op'];
                if ($op === '&&') {
                    $left = $this->evalexpr($node['left']);
                    if (!self::istruthy($left)) {
                        return false;
                    }
                    $right = $this->evalexpr($node['right']);
                    return self::istruthy($right);
                }
                if ($op === '||') {
                    $left = $this->evalexpr($node['left']);
                    if (self::istruthy($left)) {
                        return true;
                    }
                    $right = $this->evalexpr($node['right']);
                    return self::istruthy($right);
                }
                $left  = $this->evalexpr($node['left']);
                $right = $this->evalexpr($node['right']);
                return $this->evalbinary($op, $left, $right);

            case 'arrayLiteral':
                $array = $this->buildarrayliteral($node['elements']); // CHANGED.
                $this->executioncontrol->assertvaluewithinlimits($array);
                return $array;
            case 'objectLiteral': // NEW: soporte de { key: expr, ... }.
                $obj = [];
                foreach ($node['members'] as $m) {
                    $obj[$m['key']] = $this->evalexpr($m['value']);
                    $this->executioncontrol->assertvaluewithinlimits($obj);
                }
                return $obj;
            case 'prop':
                $obj = $this->evalexpr($node['object']);
                $name = $node['name'];
                if (is_array($obj) && array_key_exists($name, $obj)) {
                    return $obj[$name];
                }
                return null;
            case 'index':
                return $this->evalindex($node);

            case 'call':
                $args = [];
                foreach ($node['args'] as $a) {
                    $args[] = $this->evalexpr($a);
                }
                $name = $node['name'];
                if (array_key_exists($name, $this->functions)) {
                    return $this->calluserfunction($name, $args);
                }
                return self::normalizenumbers($this->callbuiltin($name, $args));

            case 'assignExpr':
                $value = $this->evalexpr($node['expr']);
                $this->assigntarget($node['target'], $value);
                return $value;

            default:
                throw new RuntimeException("Tipo de expresión no soportado: {$node['type']}");
        }
    }

    /**
     * Builds array literal.
     */
    private function buildarrayliteral(array $elements) {
        $result = [];
        foreach ($elements as $e) {
            if (is_array($e) && array_key_exists('__key', $e)) {
                $k = $this->evalexpr($e['__key']);
                $v = $this->evalexpr($e['__value']);
                $result[(string)$k] = $v;
            } else {
                $result[] = $this->evalexpr($e);
            }
        }
        return $result;
    }

    /**
     * Handles eval binary.
     */
    private function evalbinary(string $op, $left, $right) {
        switch ($op) {
            case '+':
                if (is_string($left) || is_string($right)) {
                    $lefttext = self::tostring($left);
                    $righttext = self::tostring($right);
                    $strlen = static fn(string $value): int => function_exists('mb_strlen')
                        ? mb_strlen($value, 'UTF-8') : strlen($value);
                    $this->executioncontrol->assertgeneratedsize($strlen($lefttext) + $strlen($righttext));
                    return $lefttext . $righttext;
                }
                if (is_array($left) && is_array($right) && count($left) === count($right)) {
                    $result = [];
                    $keys = array_keys($left);
                    foreach ($keys as $k) {
                        $result[$k] = $this->evalbinary('+', $left[$k], $right[$k]);
                    }
                    return $result;
                }
                return Complex::add($left, $right);
            case '-':
                if (is_array($left) && is_array($right) && count($left) === count($right)) {
                    $result = [];
                    $keys = array_keys($left);
                    foreach ($keys as $k) {
                        $result[$k] = $this->evalbinary('-', $left[$k], $right[$k]);
                    }
                    return $result;
                }
                return Complex::sub($left, $right);
            case '*':
                return Complex::mult($left, $right);
            case '/':
                return Complex::div($left, $right);
            case '^':
                return Complex::pow($left, $right);
            case '==':
                return Complex::areequal($left, $right);
            case '!=':
                return !Complex::areequal($left, $right);
            case '<':
                return self::tonumber($left) < self::tonumber($right);
            case '<=':
                return self::tonumber($left) <= self::tonumber($right);
            case '>':
                return self::tonumber($left) > self::tonumber($right);
            case '>=':
                return self::tonumber($left) >= self::tonumber($right);
        }
        throw new RuntimeException("Operador binario no soportado: $op");
    }

    /**
     * Convert PHP numbers to the runtime's Complex representation, including nested arrays.
     *
     * Array keys and shapes are preserved. Existing Complex instances are reused;
     * strings (including numeric strings), booleans, null and other objects are left
     * unchanged. Call this at PHP-to-JPScript boundaries, rather than on every read
     * or arithmetic operation, to avoid repeatedly walking vectors and matrices.
     *
     * @param mixed $value A PHP input or the result of a built-in function.
     * @return mixed The value with every int/float leaf converted to Complex.
     */
    public static function normalizenumbers(mixed $value): mixed {
        if (is_int($value) || is_float($value)) {
            return Complex::create($value, 0);
        }
        if (is_array($value)) {
            foreach ($value as $key => $element) {
                $value[$key] = self::normalizenumbers($element);
            }
        }
        return $value;
    }

    /**
     * Evaluate script truthiness; Complex zero is false, including normalized PHP zero.
     *
     * @param mixed $v Script value used in a condition or a logical expression.
     * @return bool Whether the value is truthy.
     */
    public static function istruthy($v): bool {
        // Ensure consistent boolean evaluation.
        if ($v === null) {
            return false;
        }
        if (is_bool($v)) {
            return $v;
        }
        if ($v instanceof Complex) {
            return $v->getreal() != 0 || $v->getim() != 0;
        }
        if (is_numeric($v)) {
            return $v != 0;
        }
        if (is_string($v)) {
            return $v !== '';
        }
        if (is_array($v)) {
            return count($v) > 0;
        }
        return (bool)$v;
    }

    /**
     * Convert script values to native real numbers for PHP functions and index checks.
     *
     * Arrays are converted recursively with their keys preserved. A Complex value
     * must have a zero imaginary component; its toNumber() method rejects lossy
     * conversion. Numeric strings and booleans retain the existing scalar coercion.
     *
     * @param mixed $v A scalar or an array of values to convert.
     * @return float|array A native real number or an array of native numbers.
     * @throws Complex_Exception If a Complex value has a nonzero imaginary component.
     */
    public static function tonumber($v): float|array {
        if (is_array($v)) {
            $result = [];
            foreach ($v as $key => $elem) {
                $result[$key] = self::tonumber($elem);
            }
            return $result;
        }
        if ($v instanceof Complex) {
            return $v->tonumber();
        }
        if (is_int($v) || is_float($v)) {
            return $v;
        }
        if (is_bool($v)) {
            return $v ? 1 : 0;
        }
        if (is_string($v) && is_numeric($v)) {
            return 0 + $v;
        }
        return 0.0;
    }

    /**
     * Handles to integer.
     *
     * Convert a real integral argument to a PHP integer without truncation.
     */
    public static function tointeger($value, string $argument): int {
        if ($value instanceof Complex) {
            if ($value->getim() != 0.0) {
                throw new InvalidArgumentException("{$argument} debe ser un entero real.");
            }
            $value = $value->getreal();
        } else if (is_string($value) && is_numeric($value)) {
            $value = 0 + $value;
        }
        if (is_int($value)) {
            return $value;
        }
        if (
            !is_float($value) || !is_finite($value) || floor($value) != $value ||
                $value < (float)PHP_INT_MIN || $value >= (float)PHP_INT_MAX
        ) {
            throw new InvalidArgumentException("{$argument} debe ser un entero real finito dentro del rango admitido.");
        }
        return (int)$value;
    }
    /**
     * Cast to string. Mainly for printing messages.
     * @param mixed $v
     * @return bool|string
     */
    public static function tostring($v): string {
        if (is_bool($v)) {
            return $v ? 'true' : 'false';
        }
        if ($v === null) {
            return 'null';
        }
        if (is_array($v)) {
            return json_encode($v);
        }
        return (string)$v;
    }
    /**
     * Call user-defined function.
     * @param string $name
     * @param array $args
     */
    private function calluserfunction(string $name, array $args) {
        $fn      = $this->functions[$name];
        $params  = $fn['params'];

        // Nuevo scope local.
        $this->env->pushscope();
        $locals = [];
        foreach ($params as $i => $pname) {
            $this->env->setincurrent($pname, $args[$i] ?? null);
            $locals[$pname] = true;
        }

        // Function context.
        $this->funccontextstack[] = [
            'locals'  => $locals,
            'globals' => [],
        ];

        $result = null;
        try {
            try {
                $this->execstmt($fn['body']); // Bloque.
                $result = null;
            } catch (ReturnException $e) {
                $this->lastevalresult = $e->value;
                $result = $e->value;
            }
        } finally {
            array_pop($this->funccontextstack);
            $this->env->popscope();
        }

        return $result;
    }
    /**
     * Handles through.
     *
     * Call a function through the installed package registry.
     */
    private function callbuiltin(string $name, array $args) {
        if (array_key_exists($name, $this->functions)) {
            return $this->calluserfunction($name, $args);
        }
        $definition = $this->functionregistry->get($name);
        if ($definition === null) {
            throw new RuntimeException("Función '{$name}' no disponible.");
        }
        $this->validateexpandingfunction($name, $args);
        if ($definition['special']) {
            $result = $definition['package']->invokespecial($name, $args, $this);
        } else {
            $result = $this->invokeinstalledfunction($definition['reflection'], $args, $name);
        }
        $this->executioncontrol->assertvaluewithinlimits($result);
        return $result;
    }

    /**
     * Handles validate expanding function.
     *
     * Preflight functions whose output allocation is controlled by arguments.
     */
    private function validateexpandingfunction(string $name, array $args): void {
        if ($name === 'str.repeat') {
            $text = self::tostring($args[0] ?? '');
            $times = self::tointeger($args[1] ?? 0, 'str.repeat: número de repeticiones');
            if ($times < 0) {
                throw new InvalidArgumentException('str.repeat espera un número de repeticiones no negativo.');
            }
            $length = function_exists('mb_strlen') ? mb_strlen($text, 'UTF-8') : strlen($text);
            if ($length > 0 && $times > intdiv($this->executioncontrol->getmaxgeneratedsize(), $length)) {
                $this->executioncontrol->assertgeneratedsize($this->executioncontrol->getmaxgeneratedsize() + 1);
            }
            $this->executioncontrol->assertgeneratedsize($length * $times);
        } else if ($name === 'range') {
            $arguments = [
                'inicio' => $args[0] ?? 0,
                'fin' => $args[1] ?? null,
                'paso' => $args[2] ?? null,
            ];
            foreach ($arguments as $argumentname => $argument) {
                if ($argument !== null && (is_array($argument) || is_object($argument) && !$argument instanceof Complex)) {
                    throw new TypeError("range() espera un número escalar para {$argumentname}; se recibió " .
                        get_debug_type($argument) . '.');
                }
            }
            $start = self::tonumber($args[0] ?? 0);
            $end = array_key_exists(1, $args) ? self::tonumber($args[1]) : $start;
            $step = array_key_exists(2, $args) ? self::tonumber($args[2]) : 0;
            if ($step == 0) {
                $step = $start > $end ? -1 : 1;
            }
            $reachable = ($step > 0 && $start <= $end) || ($step < 0 && $start >= $end);
            $size = $reachable ? (int)floor(abs(($end - $start) / $step)) + 1 : 0;
            $this->executioncontrol->assertgeneratedsize($size);
        } else if ($name === 'math.toBaseString') {
            $width = isset($args[2]) ? self::tointeger($args[2], 'math.toBaseString: ancho') : 0;
            $value = self::tointeger($args[0] ?? 0, 'math.toBaseString: valor');
            $base = self::tointeger($args[1] ?? 10, 'math.toBaseString: base');
            if ($base < 2 || $base > 36 || $width < 0) {
                throw new InvalidArgumentException('math.toBaseString espera base 2..36 y ancho no negativo.');
            }
            $digits = $value === 0 ? 1 : (int)floor(log(abs((float)$value), $base)) + 1;
            $this->executioncontrol->assertgeneratedsize(max($digits, $width) + ($value < 0 ? 1 : 0));
        } else if ($name === 'str.number_format') {
            $decimals = isset($args[1]) ? self::tointeger($args[1], 'str.number_format: decimales') : 0;
            if ($decimals < 0) {
                throw new InvalidArgumentException('str.number_format espera un número de decimales no negativo.');
            }
            $this->executioncontrol->assertgeneratedsize($decimals + 32);
        } else if ($name === 'str.chunk_split') {
            $text = self::tostring($args[0] ?? '');
            $chunk = isset($args[1]) ? self::tointeger($args[1], 'str.chunk_split: tamaño') : 76;
            $ending = self::tostring($args[2] ?? "\r\n");
            if ($chunk < 1) {
                throw new InvalidArgumentException('str.chunk_split espera un tamaño de fragmento positivo.');
            }
            $length = strlen($text);
            $size = $length + (int)ceil($length / $chunk) * strlen($ending);
            $this->executioncontrol->assertgeneratedsize($size);
        } else if (
            $name === 'str.replace' && isset($args[0], $args[1], $args[2]) &&
                is_string($args[0]) && is_string($args[1]) && is_string($args[2])
        ) {
            $occurrences = $args[0] === '' ? 0 : substr_count($args[2], $args[0]);
            $size = strlen($args[2]) + $occurrences * (strlen($args[1]) - strlen($args[0]));
            $this->executioncontrol->assertgeneratedsize(max(0, $size));
        }
    }

    /**
     * Handles without.
     *
     * Let a package call another named function without exposing interpreter internals.
     */
    public function callfunction(string $name, array $args) {
        return $this->callbuiltin($name, $args);
    }

    /**
     * Gets function data files.
     *
     * @return array<string, array{format:string,content:string}>
     */
    public function getfunctiondatafiles(): array {
        return $this->datafiles;
    }

    /**
     * Handles append function output.
     */
    public function appendfunctionoutput(string $value): void {
        $this->output[] = $value;
    }

    /**
     * Handles get metadata.
     *
     * Return metadata from the same registry used to dispatch calls.
     */
    public function getmetadata(string $section = ''): array|string|null {
        switch ($section) {
            case 'functions':
                return $this->functionregistry->names();
            case 'functionHelp':
                return $this->functionregistry->help($this->functionlanguage);
            case 'extensions':
                return $this->functionregistry->packages();
            case '':
                return [
                    'version' => JPSCRIPTER_VERSION,
                    'built_at' => JPSCRIPTER_BUILD_DATE,
                    'extensions' => count($this->functionregistry->packages()),
                    'functions' => count($this->functionregistry->names()),
                ];
            default:
                return null;
        }
    }

    /**
     * Gets available function names.
     *
     * @return string[]
     */
    public function getavailablefunctionnames(): array {
        return $this->functionregistry->names();
    }

    /**
     * Adapt runtime arguments to a registered PHP function's declared parameter types.
     *
     * Complex parameters retain their value; real Complex arguments become native
     * int/float values for PHP numeric parameters. Integer parameters are validated
     * without truncation. Non-real
     * complex numbers cannot be passed to real numeric parameters.
     * Internal PHP functions with mixed parameters also receive real Complex values
     * as native numbers (for example intval and is_numeric).
     *
     * @param ReflectionFunctionAbstract $method Registered PHP callable.
     * @param array $args Arguments evaluated by the interpreter.
     * @param string $name Public JPScript function name for diagnostics.
     * @return mixed Raw PHP result; the expression call boundary normalizes it.
     * @throws Complex_Exception If a non-real number is required to be real.
     */
    private function invokeinstalledfunction(ReflectionFunctionAbstract $method, array $args, string $name) {
        $params = $method->getParameters();
        // Convert Complex arguments to php types if needed.
        foreach ($params as $i => $param) {
            if (!array_key_exists($i, $args)) {
                continue;
            }
            $type = $param->getType();
            if ($args[$i] === null && $type && $type->allowsNull()) {
                continue;
            }
            $numericdetected = false;
            $integerrequired = false;
            // If type is reflectionUnionType, find named type inside and detect numerics.
            if ($type instanceof \ReflectionUnionType) {
                foreach ($type->getTypes() as $t) {
                    if ($t instanceof \ReflectionNamedType) {
                        $typename = $t->getName();
                        if ($typename === 'float' || $typename === 'int') {
                            $numericdetected = true;
                            break;
                        }
                    }
                }
            }

            if ($type instanceof \ReflectionNamedType) {
                $typename = $type->getName();
                // If the parameter type is Complex, convert the argument to Complex.
                if ($typename === 'Complex') {
                    $args[$i] = $this->tocomplexvalue($args[$i]);
                }
                // If the parameter type is number and the argument is Complex, convert to number.
                if ($typename === 'float' || $typename === 'int') {
                    $numericdetected = true;
                    $integerrequired = $typename === 'int';
                }
                if (
                    $typename === 'mixed' && $method->isInternal() && $args[$i] instanceof Complex &&
                        $args[$i]->getim() == 0
                ) {
                    $numericdetected = true;
                }
            }
            // Convert Complex to number.
            if ($integerrequired) {
                $args[$i] = self::tointeger($args[$i], "{$name}: argumento " . ($i + 1) . " ({$param->getName()})");
            } else if ($numericdetected) {
                if ($args[$i] instanceof Complex) {
                    $args[$i] = self::tonumber($args[$i]);
                }
            }
        }
        $callable = $method->getClosure();
        return $callable(...$args);
    }
    /**
     * Ensures complex library.
     */
    private function ensurecomplexlibrary(): void {
        if (!class_exists(Complex::class)) {
            throw new RuntimeException('Math-Complex no está disponible en este entorno PHP.');
        }
    }

    /**
     * Adapt an argument to a PHP method explicitly accepting Complex.
     *
     * Existing Complex values are reused. Legacy inputs also accept numeric or
     * complex strings and arrays containing real/imaginary components. Runtime
     * normalization itself only converts native int/float leaves.
     *
     * @param mixed $value Argument for a Complex parameter.
     * @return Complex The argument in the method's required representation.
     */
    private function tocomplexvalue($value): Complex {
        $this->ensurecomplexlibrary();

        if ($value instanceof Complex) {
            return $value;
        }

        if (is_array($value)) {
            $real = self::tonumber($value['real'] ?? $value[0] ?? 0);
            $imag = self::tonumber($value['imag'] ?? $value[1] ?? 0);
            return new Complex($real, $imag);
        }

        if (is_string($value)) {
            $parsed = Complex::parse($value);
            if ($parsed instanceof Complex) {
                return $parsed;
            }
        }
        return new Complex(self::tonumber($value), 0.0);
    }
}
