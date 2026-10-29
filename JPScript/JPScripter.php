<?php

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

const JPSCRIPTER_VERSION = '1.0.0';
const JPSCRIPTER_BUILD_DATE = '2025-12-10';
/* =======================
*  JPScripter
* ======================= */
class JPScripter implements JPScriptFunctionContext {
    /* @var Environment Execution environment */
    private Environment $env;
    /** @var array printed lines */
    private array $output;
    /** @var JPScriptExecutionControl Execution limit and step counter. */
    private JPScriptExecutionControl $executionControl;
    /* @var int Current Token line number */
    private int $currentLine = 0;
    /* @var int Current Token column number */
    private int $currentCol = 0;
    /** @var mixed Last evaluated result to use in console CLI. */
    private $lastEvalResult = null;
    /** @var array<string,array{format:string,content:string}> */
    private array $dataFiles;

    /** @var array<string,array> */
    private array $functions = [];

    /**
     * Pila de contextos de función:
     * cada elemento: ['locals' => [name=>true], 'globals' => [name=>true]]
     */
    private array $funcContextStack = [];
    /** @var array<string,bool> Global variables declared with var, removed after execution. */
    private array $temporaryGlobals = [];

    /** Registry of installed packages and their explicitly declared names. */
    private JPScriptFunctionRegistry $functionRegistry;
    /** Language used for built-in function help. */
    private string $functionLanguage;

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
    public function __construct(Environment $env, array &$output, ?JPScriptExecutionControl $executionControl = null,
            array $dataFiles = [], ?JPScriptFunctionRegistry $functionRegistry = null, ?string $language = null) {
        $this->env      = $env;
        foreach ($env->allGlobals() as $name => $value) {
            $env->setGlobal($name, self::normalizeNumbers($value));
        }
        $this->output   =& $output;
        JPScriptDataFiles::validate($dataFiles);
        $this->dataFiles = $dataFiles;
        $this->executionControl = $executionControl ?? JPScriptExecutionControl::fromSetting('10000');
        $this->functionRegistry = $functionRegistry ?? JPScriptDefaultFunctionPackages::registry();
        $this->functionLanguage = $language ?? (function_exists('current_language') ? current_language() : 'en');
    }
    public function getLastEvalResult() {
        return $this->lastEvalResult;
    }
    public function getStepCount(): int {
        return $this->executionControl->getStepCount();
    }
    public function getLastLine(): int {
        return $this->currentLine;
    }
    public function getLastCol(): int {
        return $this->currentCol;
    }

    private function step(): void {
        $this->executionControl->step();
    }

    private function inFunction(): bool {
        return !empty($this->funcContextStack);
    }

    private function &currentFuncContext(): array {
        $i = count($this->funcContextStack) - 1;
        return $this->funcContextStack[$i];
    }

    public function execProgram(array $stmts): void {
        try {
            foreach ($stmts as $stmt) {
                $this->execStmt($stmt);
            }
        } finally {
            foreach (array_keys($this->temporaryGlobals) as $name) {
                $this->env->unsetGlobal($name);
            }
            $this->temporaryGlobals = [];
        }
    }

    private function execStmt(array $node) {
        $this->step();
        if (isset($node['line'])) {
            $this->currentLine = $node['line'];
        }
        if (isset($node['col'])) {
            $this->currentCol = $node['col'];
        }

        switch ($node['type']) {
            case 'varDecl':
                $name = $node['name'];
                if ($this->inFunction()) {
                    $ctx =& $this->currentFuncContext();
                    if (isset($ctx['globals'][$name])) {
                        throw new RuntimeException("'var {$name}' entra en conflicto con 'global {$name}'");
                    }
                } else {
                    $this->temporaryGlobals[$name] = true;
                }
                $value = $node['expr'] === null ? null : $this->evalExpr($node['expr']);
                $this->assignTarget(['type' => 'var', 'name' => $name], $value);
                break;

            case 'assign':
                $value = $this->evalExpr($node['expr']);
                $this->assignTarget($node['target'], $value);
                break;

            // Compound assignments
            case 'plusAssign':
                $current = $this->evalExpr($node['target']);
                $addValue = $this->evalExpr($node['expr']);
                $newValue = $this->evalBinary('+', $current, $addValue);
                $this->assignTarget($node['target'], $newValue);
                break;

            case 'minusAssign':
                $current = $this->evalExpr($node['target']);
                $subValue = $this->evalExpr($node['expr']);
                $newValue = $this->evalBinary('-', $current, $subValue);
                $this->assignTarget($node['target'], $newValue);
                break;

            // Increment/Decrement as statements
            case 'increment':
                $current = $this->evalExpr($node['target']);
                $newValue = Complex::create(self::toNumber($current) + 1, 0);
                $this->assignTarget($node['target'], $newValue);
                break;

            case 'decrement':
                $current = $this->evalExpr($node['target']);
                $newValue = Complex::create(self::toNumber($current) - 1, 0);
                $this->assignTarget($node['target'], $newValue);
                break;

            case 'exprStmt':
                $this->lastEvalResult = $this->evalExpr($node['expr']);
                break;

            case 'block':
                foreach ($node['body'] as $stmt) {
                    $this->execStmt($stmt);
                }
                break;

            case 'if':
                $cond = $this->evalExpr($node['cond']);
                if (self::isTruthy($cond)) {
                    $this->execStmt($node['then']);
                } elseif ($node['else'] !== null) {
                    $this->execStmt($node['else']);
                }
                break;

            case 'while':
                while (self::isTruthy($this->evalExpr($node['cond']))) {
                    $this->step();
                    $this->execStmt($node['body']);
                }
                break;

            case 'for':
                // existing for
                if ($node['init'] !== null) {
                    if ($node['init']['type'] === 'varDecl') {
                        $this->execStmt($node['init']);
                    } else {
                        $this->evalExpr($node['init']);
                    }
                }
                while (true) {
                    if ($node['cond'] !== null) {
                        $cond = $this->evalExpr($node['cond']);
                        if (!self::isTruthy($cond)) break;
                    }
                    $this->step();
                    $this->execStmt($node['body']);
                    if ($node['post'] !== null) {
                        $this->evalExpr($node['post']);
                    }
                }
                return;

            case 'foreach': // NEW
                $iterable = $this->evalExpr($node['list']);
                // Normalizar iterable
                if (is_string($iterable)) {
                    $sequence = str_split($iterable);
                } elseif (is_array($iterable)) {
                    $sequence = $iterable;
                } elseif (is_null($iterable)) {
                    $sequence = [];
                } else {
                    // cualquier otro tipo: iterar como array de un elemento
                    $sequence = [$iterable];
                }
                foreach ($sequence as $v) {
                    $this->step();
                    // asignar variable de iteración (respeta scoping)
                    $this->assignTarget(['type'=>'var','name'=>$node['var']], $v);
                    $this->execStmt($node['body']);
                }
                return;

            case 'funcDef':
                $this->functions[$node['name']] = $node;
                break;

            case 'return':
                $val = $this->evalExpr($node['expr']);
                throw new ReturnException($val);

            case 'globalDecl':
                $this->handleGlobalDecl($node);
                break;

            case 'unset':
                $this->env->unsetGlobal($node['name']);
                break;

            default:
                throw new RuntimeException("Tipo de sentencia no soportado: {$node['type']}");
        }
    }

    private function handleGlobalDecl(array $node): void {
        $name = $node['name'];
        $line = $node['line'];
        $col  = $node['col'];

        if (!$this->inFunction()) {
            throw new RuntimeException("global '{$name}' no permitido fuera de funciones (línea {$line}, columna {$col})");
        }

        // Comprueba que la variable global existe
        $globals = $this->env->allGlobals();
        if (!array_key_exists($name, $globals)) {
            throw new RuntimeException("Variable global '{$name}' no existe (línea {$line}, columna {$col})");
        }

        $ctx =& $this->currentFuncContext();

        // Conflicto con local
        if (isset($ctx['locals'][$name])) {
            throw new RuntimeException(
                "Conflicto: '{$name}' ya es local; no puede declararse global (línea {$line}, columna {$col})"
            );
        }

        // Añadir al conjunto de globales (repetido es benigno)
        $ctx['globals'][$name] = true;
    }

    private function assignTarget(array $target, $value, bool $preserveMatrix = false): void {
        if ($target['type'] === 'var') {
            $name = $target['name'];

            if ($this->inFunction()) {
                $ctx =& $this->currentFuncContext();
                if (isset($ctx['globals'][$name])) {
                    // asignación al global
                    $this->env->setGlobal($name, $value);
                    return;
                }
                // asignación local (y registrar como local)
                $this->env->setLocal($name, $value);
                $ctx['locals'][$name] = true;
                return;
            }

            // Fuera de función: sólo scope global
            $this->env->setLocal($name, $value);
            return;
        }

        if ($target['type'] === 'index') {
            $arrVal = $target['array']['type'] === 'index'
                ? $this->evalIndex($target['array'], true) : $this->evalExpr($target['array']);
            $idx = self::arrayIndex($this->evalExpr($target['index']));
            if (!is_array($arrVal)) {
                $arrVal = [];
            }
            if (!$preserveMatrix && self::isSingleRowMatrix($arrVal)) {
                $arrVal[0][$idx] = $value;
            } else if (!$preserveMatrix && self::isSingleColumnMatrix($arrVal)) {
                $arrVal[$idx] = [$value];
            } else {
                $arrVal[$idx] = $value;
            }
            // reasignar array completo al target base
            $this->assignTarget($target['array'], $arrVal, true);
            return;
        }

        // NEW: asignación a propiedad en cadena
        if ($target['type'] === 'prop') {
            $baseVal = $this->evalExpr($target['object']);
            if (!is_array($baseVal)) {
                $baseVal = [];
            }
            $baseVal[$target['name']] = $value;
            // Reasignar recursivamente la base si no es variable simple
            if ($target['object']['type'] === 'var') {
                $this->assignTarget($target['object'], $baseVal);
            } else {
                // Para casos nested prop/index
                $this->assignTarget($target['object'], $baseVal);
            }
            return;
        }
        throw new RuntimeException("Lado izquierdo de asignación no soportado");
    }

    /** Convert an array index to a nonnegative integer without truncating fractions. */
    private static function arrayIndex($value): int {
        if (!($value instanceof Complex) && !is_int($value) && !is_float($value) &&
                !(is_string($value) && is_numeric($value))) {
            throw new InvalidArgumentException('El índice del array debe ser un entero.');
        }
        try {
            $number = self::toNumber($value);
        } catch (Complex_Exception $e) {
            throw new InvalidArgumentException('El índice del array debe ser real.', 0, $e);
        }
        if (!is_finite((float)$number) || $number < 0 || $number > PHP_INT_MAX ||
                (float)$number !== (float)(int)$number) {
            throw new OutOfRangeException('Índice del array fuera de rango.');
        }
        return (int)$number;
    }

    /** A matrix with exactly one row can be indexed as a flat vector. */
    private static function isSingleRowMatrix(array $array): bool {
        return array_is_list($array) && count($array) === 1 && is_array($array[0]) && array_is_list($array[0]);
    }

    /** A matrix with exactly one cell in each row can be indexed as a flat vector. */
    private static function isSingleColumnMatrix(array $array): bool {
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

    /** Evaluate an index, retaining a matrix row for a following [index]. */
    private function evalIndex(array $node, bool $preserveMatrix = false) {
        $array = $node['array']['type'] === 'index'
            ? $this->evalIndex($node['array'], true) : $this->evalExpr($node['array']);
        $index = self::arrayIndex($this->evalExpr($node['index']));
        if (!is_array($array)) {
            throw new InvalidArgumentException('Solo se pueden indexar arrays.');
        }
        if (!$preserveMatrix && self::isSingleRowMatrix($array)) {
            $array = $array[0];
        } else if (!$preserveMatrix && self::isSingleColumnMatrix($array)) {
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

    private function evalExpr(array $node) {
        $this->step();
        if (isset($node['line'])) {
            $this->currentLine = $node['line'];
        }
        if (isset($node['col'])) {
            $this->currentCol = $node['col'];
        }
        switch ($node['type']) {
            case 'literal':
                $this->executionControl->assertValueWithinLimits($node['value']);
                return $node['value'];

            case 'var':
                $name = $node['name'];
                if ($this->inFunction()) {
                    $ctx =& $this->currentFuncContext();
                    if (isset($ctx['globals'][$name])) {
                        return $this->env->getGlobal($name);
                    }
                }
                return $this->env->get($name);

            // NEW: Increment/Decrement as expressions
            case 'increment':
                $current = $this->evalExpr($node['target']);
                $newValue = Complex::create(self::toNumber($current) + 1, 0);
                $this->assignTarget($node['target'], $newValue);
                // Prefix returns new value, postfix returns old
                return $node['prefix'] ? $newValue : $current;

            case 'decrement':
                $current = $this->evalExpr($node['target']);
                $newValue = Complex::create(self::toNumber($current) - 1, 0);
                $this->assignTarget($node['target'], $newValue);
                // Prefix returns new value, postfix returns old
                return $node['prefix'] ? $newValue : $current;

            // Compound assignments as expressions
            case 'plusAssign':
                $current = $this->evalExpr($node['target']);
                $addValue = $this->evalExpr($node['expr']);
                $newValue = $this->evalBinary('+', $current, $addValue);
                $this->assignTarget($node['target'], $newValue);
                return $newValue;

            case 'minusAssign':
                $current = $this->evalExpr($node['target']);
                $subValue = $this->evalExpr($node['expr']);
                $newValue = $this->evalBinary('-', $current, $subValue);
                $this->assignTarget($node['target'], $newValue);
                return $newValue;

            case 'unary':
                $val = $this->evalExpr($node['expr']);
                if ($node['op'] === '!') {
                    return !self::isTruthy($val);
                }
                if ($node['op'] === '-') {
                    if (is_array($val)) {
                        $result = [];
                        foreach ($val as $k => $elem) {
                            $result[$k] = $this->evalBinary('*', Complex::create(-1,0), $elem);
                        }
                        return $result;
                    }
                    return Complex::negative($val);
                }
                throw new RuntimeException("Operador unario no soportado: {$node['op']}");

            case 'binary':
                $op = $node['op'];
                if ($op === '&&') {
                    $left = $this->evalExpr($node['left']);
                    if (!self::isTruthy($left)) {
                        return false;
                    }
                    $right = $this->evalExpr($node['right']);
                    return self::isTruthy($right);
                }
                if ($op === '||') {
                    $left = $this->evalExpr($node['left']);
                    if (self::isTruthy($left)) {
                        return true;
                    }
                    $right = $this->evalExpr($node['right']);
                    return self::isTruthy($right);
                }
                $left  = $this->evalExpr($node['left']);
                $right = $this->evalExpr($node['right']);
                return $this->evalBinary($op, $left, $right);

            case 'arrayLiteral':
                $array = $this->buildArrayLiteral($node['elements']); // CHANGED
                $this->executionControl->assertValueWithinLimits($array);
                return $array;
            case 'objectLiteral': // NEW: soporte de { key: expr, ... }
                $obj = [];
                foreach ($node['members'] as $m) {
                    $obj[$m['key']] = $this->evalExpr($m['value']);
                    $this->executionControl->assertValueWithinLimits($obj);
                }
                return $obj;
            case 'prop':
                $obj = $this->evalExpr($node['object']);
                $name = $node['name'];
                if (is_array($obj) && array_key_exists($name, $obj)) return $obj[$name];
                return null;
            case 'index':
                return $this->evalIndex($node);

            case 'call':
                $args = [];
                foreach ($node['args'] as $a) {
                    $args[] = $this->evalExpr($a);
                }
                $name = $node['name'];
                if (array_key_exists($name, $this->functions)) {
                    return $this->callUserFunction($name, $args);
                }
                return self::normalizeNumbers($this->callBuiltin($name, $args));

            case 'assignExpr':
                $value = $this->evalExpr($node['expr']);
                $this->assignTarget($node['target'], $value);
                return $value;

            default:

                throw new RuntimeException("Tipo de expresión no soportado: {$node['type']}");
        }
    }

    private function buildArrayLiteral(array $elements) {
        $result = [];
        foreach ($elements as $e) {
            if (is_array($e) && array_key_exists('__key',$e)) {
                $k = $this->evalExpr($e['__key']);
                $v = $this->evalExpr($e['__value']);
                $result[(string)$k] = $v;
            } else {
                $result[] = $this->evalExpr($e);
            }
        }
        return $result;
    }

    private function evalBinary(string $op, $left, $right) {
        switch ($op) {
            case '+':
                if (is_string($left) || is_string($right)) {
                    $lefttext = self::toString($left);
                    $righttext = self::toString($right);
                    $strlen = static fn(string $value): int => function_exists('mb_strlen')
                        ? mb_strlen($value, 'UTF-8') : strlen($value);
                    $this->executionControl->assertGeneratedSize($strlen($lefttext) + $strlen($righttext));
                    return $lefttext . $righttext;
                }
                if (is_array($left) && is_array($right) && count($left) === count($right)) {
                    $result = [];
                    $keys = array_keys($left);
                    foreach ($keys as $k) {
                        $result[$k] = $this->evalBinary('+', $left[$k], $right[$k]);
                    }
                    return $result;
                }
                return Complex::add($left, $right);
            case '-':
                if (is_array($left) && is_array($right) && count($left) === count($right)) {
                    $result = [];
                    $keys = array_keys($left);
                    foreach ($keys as $k) {
                        $result[$k] = $this->evalBinary('-', $left[$k], $right[$k]);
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
            case '==': return Complex::areEqual($left, $right);
            case '!=': return !Complex::areEqual($left, $right);
            case '<':  return self::toNumber($left) <  self::toNumber($right);
            case '<=': return self::toNumber($left) <= self::toNumber($right);
            case '>':  return self::toNumber($left) >  self::toNumber($right);
            case '>=': return self::toNumber($left) >= self::toNumber($right);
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
    public static function normalizeNumbers(mixed $value): mixed {
        if (is_int($value) || is_float($value)) {
            return Complex::create($value, 0);
        }
        if (is_array($value)) {
            foreach ($value as $key => $element) {
                $value[$key] = self::normalizeNumbers($element);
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
    public static function isTruthy($v): bool {
        // FIX: asegurar evaluación booleana consistente
        if ($v === null) return false;
        if (is_bool($v)) return $v;
        if ($v instanceof Complex) return $v->getReal() != 0 || $v->getIm() != 0;
        if (is_numeric($v)) return $v != 0;
        if (is_string($v)) return $v !== '';
        if (is_array($v)) return count($v) > 0;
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
    public static function toNumber($v): float|array {
        if (is_array($v)) {
            $result = [];
            foreach ($v as $key => $elem) {
                $result[$key] = self::toNumber($elem);
            }
            return $result;
        }
        if ($v instanceof Complex) {
            return $v->toNumber();
        }
        if (is_int($v) || is_float($v)) return $v;
        if (is_bool($v)) return $v ? 1 : 0;
        if (is_string($v) && is_numeric($v)) return 0 + $v;
        return 0.0;
    }

    /** Convert a real integral argument to a PHP integer without truncation. */
    public static function toInteger($value, string $argument): int {
        if ($value instanceof Complex) {
            if ($value->getIm() != 0.0) {
                throw new InvalidArgumentException("{$argument} debe ser un entero real.");
            }
            $value = $value->getReal();
        } else if (is_string($value) && is_numeric($value)) {
            $value = 0 + $value;
        }
        if (is_int($value)) { return $value; }
        if (!is_float($value) || !is_finite($value) || floor($value) != $value ||
                $value < (float)PHP_INT_MIN || $value >= (float)PHP_INT_MAX) {
            throw new InvalidArgumentException("{$argument} debe ser un entero real finito dentro del rango admitido.");
        }
        return (int)$value;
    }
    /**
     * Cast to string. Mainly for printing messages.
     * @param mixed $v
     * @return bool|string
     */
    public static function toString($v): string {
        if (is_bool($v)) return $v ? 'true' : 'false';
        if ($v === null) return 'null';
        if (is_array($v)) return json_encode($v);
        return (string)$v;
    }
    /**
     * Call user-defined function.
     * @param string $name
     * @param array $args
     */
    private function callUserFunction(string $name, array $args) {
        $fn      = $this->functions[$name];
        $params  = $fn['params'];

        // Nuevo scope local
        $this->env->pushScope();
        $locals = [];
        foreach ($params as $i => $pname) {
            $this->env->setInCurrent($pname, $args[$i] ?? null);
            $locals[$pname] = true;
        }

        // Contexto de función
        $this->funcContextStack[] = [
            'locals'  => $locals,
            'globals' => []
        ];

        $result = null;
        try {
            try {
                $this->execStmt($fn['body']); // bloque
                $result = null;
            } catch (ReturnException $e) {
                $this->lastEvalResult = $e->value;
                $result = $e->value;
            }
        } finally {
            array_pop($this->funcContextStack);
            $this->env->popScope();
        }

        return $result;
    }
    /** Call a function through the installed package registry. */
    private function callBuiltin(string $name, array $args) {
        if (array_key_exists($name, $this->functions)) {
            return $this->callUserFunction($name, $args);
        }
        $definition = $this->functionRegistry->get($name);
        if ($definition === null) {
            throw new RuntimeException("Función '{$name}' no disponible.");
        }
        $this->validateExpandingFunction($name, $args);
        if ($definition['special']) {
            $result = $definition['package']->invokeSpecial($name, $args, $this);
        } else {
            $result = $this->invokeInstalledFunction($definition['reflection'], $args, $name);
        }
        $this->executionControl->assertValueWithinLimits($result);
        return $result;
    }

    /** Preflight functions whose output allocation is controlled by arguments. */
    private function validateExpandingFunction(string $name, array $args): void {
        if ($name === 'str.repeat') {
            $text = self::toString($args[0] ?? '');
            $times = self::toInteger($args[1] ?? 0, 'str.repeat: número de repeticiones');
            if ($times < 0) {
                throw new InvalidArgumentException('str.repeat espera un número de repeticiones no negativo.');
            }
            $length = function_exists('mb_strlen') ? mb_strlen($text, 'UTF-8') : strlen($text);
            if ($length > 0 && $times > intdiv($this->executionControl->getMaxGeneratedSize(), $length)) {
                $this->executionControl->assertGeneratedSize($this->executionControl->getMaxGeneratedSize() + 1);
            }
            $this->executionControl->assertGeneratedSize($length * $times);
        } else if ($name === 'range') {
            foreach (['inicio' => $args[0] ?? 0, 'fin' => $args[1] ?? null,
                    'paso' => $args[2] ?? null] as $argumentname => $argument) {
                if ($argument !== null && (is_array($argument) || is_object($argument) && !$argument instanceof Complex)) {
                    throw new TypeError("range() espera un número escalar para {$argumentname}; se recibió " .
                        get_debug_type($argument) . '.');
                }
            }
            $start = self::toNumber($args[0] ?? 0);
            $end = array_key_exists(1, $args) ? self::toNumber($args[1]) : $start;
            $step = array_key_exists(2, $args) ? self::toNumber($args[2]) : 0;
            if ($step == 0) {
                $step = $start > $end ? -1 : 1;
            }
            $reachable = ($step > 0 && $start <= $end) || ($step < 0 && $start >= $end);
            $size = $reachable ? (int)floor(abs(($end - $start) / $step)) + 1 : 0;
            $this->executionControl->assertGeneratedSize($size);
        } else if ($name === 'math.toBaseString') {
            $width = isset($args[2]) ? self::toInteger($args[2], 'math.toBaseString: ancho') : 0;
            $value = self::toInteger($args[0] ?? 0, 'math.toBaseString: valor');
            $base = self::toInteger($args[1] ?? 10, 'math.toBaseString: base');
            if ($base < 2 || $base > 36 || $width < 0) {
                throw new InvalidArgumentException('math.toBaseString espera base 2..36 y ancho no negativo.');
            }
            $digits = $value === 0 ? 1 : (int)floor(log(abs((float)$value), $base)) + 1;
            $this->executionControl->assertGeneratedSize(max($digits, $width) + ($value < 0 ? 1 : 0));
        } else if ($name === 'str.number_format') {
            $decimals = isset($args[1]) ? self::toInteger($args[1], 'str.number_format: decimales') : 0;
            if ($decimals < 0) {
                throw new InvalidArgumentException('str.number_format espera un número de decimales no negativo.');
            }
            $this->executionControl->assertGeneratedSize($decimals + 32);
        } else if ($name === 'str.chunk_split') {
            $text = self::toString($args[0] ?? '');
            $chunk = isset($args[1]) ? self::toInteger($args[1], 'str.chunk_split: tamaño') : 76;
            $ending = self::toString($args[2] ?? "\r\n");
            if ($chunk < 1) {
                throw new InvalidArgumentException('str.chunk_split espera un tamaño de fragmento positivo.');
            }
            $length = strlen($text);
            $size = $length + (int)ceil($length / $chunk) * strlen($ending);
            $this->executionControl->assertGeneratedSize($size);
        } else if ($name === 'str.replace' && isset($args[0], $args[1], $args[2]) &&
                is_string($args[0]) && is_string($args[1]) && is_string($args[2])) {
            $occurrences = $args[0] === '' ? 0 : substr_count($args[2], $args[0]);
            $size = strlen($args[2]) + $occurrences * (strlen($args[1]) - strlen($args[0]));
            $this->executionControl->assertGeneratedSize(max(0, $size));
        }
    }

    /** Let a package call another named function without exposing interpreter internals. */
    public function callFunction(string $name, array $args) {
        return $this->callBuiltin($name, $args);
    }

    /** @return array<string, array{format:string,content:string}> */
    public function getFunctionDataFiles(): array {
        return $this->dataFiles;
    }

    public function appendFunctionOutput(string $value): void {
        $this->output[] = $value;
    }

    /** Return metadata from the same registry used to dispatch calls. */
    public function getMetadata(string $section = ''): array|string|null {
        switch ($section) {
            case 'functions':
                return $this->functionRegistry->names();
            case 'functionHelp':
                return $this->functionRegistry->help($this->functionLanguage);
            case 'extensions':
                return $this->functionRegistry->packages();
            case '':
                return [
                    'version' => JPSCRIPTER_VERSION,
                    'built_at' => JPSCRIPTER_BUILD_DATE,
                    'extensions' => count($this->functionRegistry->packages()),
                    'functions' => count($this->functionRegistry->names()),
                ];
            default:
                return null;
        }
    }

    /** @return string[] */
    public function getAvailableFunctionNames(): array {
        return $this->functionRegistry->names();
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
    private function invokeInstalledFunction(ReflectionFunctionAbstract $method, array $args, string $name) {
        $params = $method->getParameters();
        // Convert Complex arguments to php types if needed.
        foreach ($params as $i => $param) {
            if (!array_key_exists($i, $args)) {
                continue;
            }
            $type = $param->getType();
            if ($args[$i] === null && $type && $type->allowsNull()) { continue; }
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
                    $args[$i] = $this->toComplexValue($args[$i]);
                }
                // If the parameter type is number and the argument is Complex, convert to number.
                if ($typename === 'float' || $typename === 'int') {
                    $numericdetected = true;
                    $integerrequired = $typename === 'int';
                }
                if ($typename === 'mixed' && $method->isInternal() && $args[$i] instanceof Complex &&
                        $args[$i]->getIm() == 0) {
                    $numericdetected = true;
                }
            }
            // Convert Complex to number.
            if ($integerrequired) {
                $args[$i] = self::toInteger($args[$i], "{$name}: argumento " . ($i + 1) . " ({$param->getName()})");
            } else if ($numericdetected) {
                if ($args[$i] instanceof \Complex) {
                    $args[$i] = self::toNumber($args[$i]);
                }
            }
        }
        $callable = $method->getClosure();
        return $callable(...$args);
    }
    private function ensureComplexLibrary(): void {
        if (!class_exists('\Complex') || !class_exists('\Complex')) {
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
    private function toComplexValue($value): \Complex {
        $this->ensureComplexLibrary();

        if ($value instanceof \Complex) {
            return $value;
        }

        if (is_array($value)) {
            $real = self::toNumber($value['real'] ?? $value[0] ?? 0);
            $imag = self::toNumber($value['imag'] ?? $value[1] ?? 0);
            return new \Complex($real, $imag);
        }

        if (is_string($value)) {
            $parsed = \Complex::parse($value);
            if ($parsed instanceof \Complex) {
                return $parsed;
            }
        }
        return new \Complex(self::toNumber($value), 0.0);
    }
}
