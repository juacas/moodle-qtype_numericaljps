<?php

use PHP_CodeSniffer\Tests\Core\File\GetMemberPropertiesTest;
require_once('Environment.php');
require_once('ReturnException.php');
require_once('HaltException.php');
require_once('Lexer.php');
require_once('Parser.php');
require_once('Complex.php');
require_once('BuiltinFunctions.php');
require_once('DataFiles.php');
require_once('ExecutionControl.php');

const JPSCRIPTER_VERSION = '1.0.0';
const JPSCRIPTER_BUILD_DATE = '2025-12-10';
/* =======================
*  JPScripter
* ======================= */
class JPScripter {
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

    /** @var array<string,array{extension?:?string,functions:array<string,mixed>}> */
    private array $extensionAdapters = [
        'builtin' => [
            'prefix' => '',
            'functions' => [
                'print' => ['name' => 'print', 'extension' => 'builtin'],
                'info' => ['name' => 'info', 'extension' => 'builtin'],
                'sample' => ['name' => 'sample', 'extension' => 'builtin'],
                'halt' => ['name' => 'halt', 'extension' => 'builtin'],
                'toPoints' => ['method' => 'BuiltinFunctions::to_points'],
                'fromPoints' => ['method' => 'BuiltinFunctions::from_points'],
                'str' => ['method' => 'BuiltinFunctions::to_string'],
                'toString' => ['method' => 'BuiltinFunctions::to_string'],
                'toNumber' => ['method' => 'BuiltinFunctions::to_number'],
                'min' => ['method' => 'BuiltinFunctions::min'],
                'max' => ['method' => 'BuiltinFunctions::max'],
                'round' => ['method' => 'BuiltinFunctions::round'],
                'vec.sum' => ['method' => 'BuiltinFunctions::vec_sum'],
                'vec.mean' => ['method' => 'BuiltinFunctions::vec_mean'],
                'vec.median' => ['method' => 'BuiltinFunctions::vec_median'],
                'vec.variance' => ['method' => 'BuiltinFunctions::vec_variance'],
                'vec.stddev' => ['method' => 'BuiltinFunctions::vec_stddev'],
                'vec.min' => ['method' => 'BuiltinFunctions::vec_min'],
                'vec.max' => ['method' => 'BuiltinFunctions::vec_max'],
                'vec.size' => ['method' => 'BuiltinFunctions::vec_size'],
                'vec.dot' => ['method' => 'BuiltinFunctions::vec_dot'],
                'vec.flip' => ['method' => 'BuiltinFunctions::vec_flip'],
                'vec.transpose' => ['method' => 'BuiltinFunctions::vec_flip'],
                'vec.select' => ['method' => 'BuiltinFunctions::vec_select'],
                'array' => ['method' => 'BuiltinFunctions::array'],
                'len' => ['name' => 'count', 'extension' => 'standard'],
                'range' => ['method' => 'BuiltinFunctions::range'],
                'data.load' => ['name' => 'data.load', 'extension' => 'builtin'],
                'data.column' => ['name' => 'data.column', 'extension' => 'builtin'],
                'data.attribute' => ['name' => 'data.attribute', 'extension' => 'builtin'],
                'data.loadNumber' => ['name' => 'data.loadNumber', 'extension' => 'builtin'],
                'data.loadTimes' => ['name' => 'data.loadTimes', 'extension' => 'builtin'],
                'data.loadAttribute' => ['name' => 'data.loadAttribute', 'extension' => 'builtin'],
                'data.parseTimes' => ['name' => 'data.parseTimes', 'extension' => 'builtin'],
            ],
        ],
        'basicmath' => [
            'prefix' => '',
            'functions' => [
                'intdiv' => ['name' => 'intdiv', 'extension' => 'standard'],
                'abs' => ['method' => 'Complex::absOp'],
                'abs2' => ['method' => 'Complex::abs2Op'],
                'arg' => ['method' => 'Complex::argOp'],
                'real' => ['method' => 'Complex::realOp'],
                'imag' => ['method' => 'Complex::imagOp'],
                'conj' => ['method' => 'Complex::conjugate'],
                'floor' => 'floor',
                'ceil' => 'ceil',
                'sin' => [ 'method' => 'Complex::sin'],
                'cos' => [ 'method' => 'Complex::cos'],
                'tan' => [ 'method' => 'Complex::tan'],
                'asin' => [ 'method' => 'Complex::asin'],
                'acos' => [ 'method' => 'Complex::acos'],
                'atan' => [ 'method' => 'Complex::atan'],
                'sqrt' => [ 'method' => 'Complex::sqrt'],
                'sinh' => [ 'method' => 'Complex::sinh'],
                'cosh' => [ 'method' => 'Complex::cosh'],
                'tanh' => [ 'method' => 'Complex::tanh'],
                'pow' => [ 'method' => 'Complex::pow'],
                'log' => [ 'method' => 'Complex::log10'],
                'ln' => [ 'method' => 'Complex::log'],
                'logbase' => [ 'method' => 'Complex::logBase'],
                'exp' => [ 'method' => 'Complex::exp'],
                'random' => ['name' => 'rand', 'extension' => 'random'],
                'seedRandom' => ['name' => 'srand', 'extension' => 'random'],
            ],
        ],
        'str' => [
            'extension' => 'standard',
            'prefix' => 'str',
            'functions' => [
                'len' => ['name' => 'strlen', 'extension' => 'core'],
                'strpos' => 'strpos',
                'stripos' => 'stripos',
                'strrpos' => 'strrpos',
                'substr' => 'substr',
                'lower' => 'strtolower',
                'upper' => 'strtoupper',
                'trim' => 'trim',
                'ltrim' => 'ltrim',
                'rtrim' => 'rtrim',
                'explode' => 'explode',
                'implode' => 'implode',
                'join' => 'implode',
                'replace' => 'str_replace',
                'repeat' => 'str_repeat',
                'split' => 'str_split',
                'strcmp' => ['name' => 'strcmp', 'extension' => 'core'],
                'strncmp' => ['name' => 'strncmp', 'extension' => 'core'],
                'strcasecmp' => ['name' => 'strcasecmp', 'extension' => 'core'],
                'substr_count' => 'substr_count',
                'chunk_split' => 'chunk_split',
                'printf' => 'sprintf',
                'intval' => 'intval',
                'floatval' => 'floatval',
                'val' => 'strval',
                'is_numeric' => 'is_numeric',
                'number_format' => 'number_format',
            ],
        ],
        'date' => [
            'extension' => 'date',
            'prefix' => 'date',
            'functions' => [
                'date' => 'date',
                'time' => 'time',
                'getdate' => 'getdate',
                'strtotime' => 'strtotime',
                'timestamp' => 'time',
            ],
        ],
        'math' => [
            'extension' => 'standard',
            'prefix' => 'math',
            'functions' => [
                'intdiv' => 'intdiv',
                'sin' => 'sin',
                'cos' => 'cos',
                'tan' => 'tan',
                'asin' => 'asin',
                'acos' => 'acos',
                'atan' => 'atan',
                'sqrt' => 'sqrt',
                'pow' => 'pow',
                'log' => 'log',
                'exp' => 'exp',
                'abs' => 'abs',
                'random' => ['name' => 'rand', 'extension' => 'random'],
                'seedRandom' => ['name' => 'srand', 'extension' => 'random'],
            ],
        ],
    ];

    /** @var array<string,array<string,callable>> */
    private array $extensionFunctionCache = [];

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
     */
    public function __construct(Environment $env, array &$output, ?JPScriptExecutionControl $executionControl = null,
            array $dataFiles = []) {
        $this->env      = $env;
        foreach ($env->allGlobals() as $name => $value) {
            $env->setGlobal($name, self::normalizeNumbers($value));
        }
        $this->output   =& $output;
        JPScriptDataFiles::validate($dataFiles);
        $this->dataFiles = $dataFiles;
        $this->executionControl = $executionControl ?? JPScriptExecutionControl::fromSetting('10000');
        // Pre-build callable function cache for extensions.
        $this->buildExtensionFunctionCache();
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
                return $this->buildArrayLiteral($node['elements']); // CHANGED
            case 'objectLiteral': // NEW: soporte de { key: expr, ... }
                $obj = [];
                foreach ($node['members'] as $m) {
                    $obj[$m['key']] = $this->evalExpr($m['value']);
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
                    return self::toString($left) . self::toString($right);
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
    /**
     * Call a built-in function by name with arguments.
     * Also call php functions from core and standar extensions.
     */
    private function callBuiltin(string $name, array $args) {
        switch ($name) {
            case 'data.load':
                if (!isset($args[0]) || !is_string($args[0])) {
                    throw new InvalidArgumentException('data.load espera el nombre de un adjunto.');
                }
                if (isset($args[1]) && !is_bool($args[1])) {
                    throw new InvalidArgumentException('La opción de cabecera de data.load debe ser booleana.');
                }
                return JPScriptDataFiles::load($this->dataFiles, $args[0], $args[1] ?? false);
            case 'data.column':
                // Caducada: use vec.select(matrix, '*', [index]) for matrix selection.
                return JPScriptDataFiles::column($args[0] ?? null,
                    self::requireColumnIndex($args[1] ?? null, 'data.column'));
            case 'data.attribute':
                if (!isset($args[1]) || !is_string($args[1])) {
                    throw new InvalidArgumentException('data.attribute espera el nombre del atributo.');
                }
                return JPScriptDataFiles::attribute($args[0] ?? null, $args[1]);
            case 'data.loadNumber':
                if (!isset($args[0]) || !is_string($args[0])) {
                    throw new InvalidArgumentException('data.loadNumber espera el nombre de un adjunto CSV.');
                }
                if (isset($args[2]) && !is_bool($args[2])) {
                    throw new InvalidArgumentException('La opción de cabecera de data.loadNumber debe ser booleana.');
                }
                return JPScriptDataFiles::loadNumber($this->dataFiles, $args[0],
                    self::requireCsvColumnOrdinal($args[1] ?? null, 'data.loadNumber'), $args[2] ?? false);
            case 'data.loadTimes':
                if (!isset($args[0], $args[2]) || !is_string($args[0]) || !is_string($args[2])) {
                    throw new InvalidArgumentException('data.loadTimes espera el nombre de un CSV, un ordinal de columna y un formato de fecha.');
                }
                if (isset($args[3]) && !is_bool($args[3])) {
                    throw new InvalidArgumentException('La opción de cabecera de data.loadTimes debe ser booleana.');
                }
                return JPScriptDataFiles::loadTimes($this->dataFiles, $args[0],
                    self::requireCsvColumnOrdinal($args[1] ?? null, 'data.loadTimes'), $args[2], $args[3] ?? false);
            case 'data.loadAttribute':
                if (!isset($args[0], $args[1]) || !is_string($args[0]) || !is_string($args[1])) {
                    throw new InvalidArgumentException('data.loadAttribute espera un adjunto JSON y un atributo.');
                }
                return JPScriptDataFiles::loadAttribute($this->dataFiles, $args[0], $args[1]);
            case 'data.parseTimes':
                if (!isset($args[0], $args[1]) || !is_array($args[0]) || !is_string($args[1])) {
                    throw new InvalidArgumentException('data.parseTimes espera un array de textos y un formato PHP.');
                }
                if (isset($args[2]) && !is_string($args[2])) {
                    throw new InvalidArgumentException('La zona horaria de data.parseTimes debe ser texto.');
                }
                return JPScriptDataFiles::parseTimes($args[0], $args[1], $args[2] ?? null);
            /**
             * Output function: appends stringified arguments to output array.
             */
            case 'print':
                foreach ($args as $a) {
                    $this->output[] = self::toString($a);
                }
                return null;
            case 'info':
                $section = $args[0] ?? '';
                return $this->getMetadata($section);
            /**
             * sample(array, function): evaluates the function for each element of the array and returns an array of results.
             * Each element is passed as argument to the function.
             * Function is a user defined callable or a builtin function.
             */
            case 'sample':
                $arr = $args[0] ?? [];
                $fnName = $args[1] ?? null;
                if (!is_array($arr)) {
                    throw new RuntimeException("sample() espera un array como primer argumento");
                }
                if (!is_string($fnName)) {
                    throw new RuntimeException("sample() espera un nombre de función como segundo argumento");
                }
                $result = [];
                foreach ($arr as $elem) {
                    $args = is_array($elem) ? $elem : [$elem];
                    $result[] = $this->callBuiltin($fnName, $args);
                }
                return $result;

            /**
             * Halt execution immediately by throwing a HaltExecution exception with optional message. Used for debugging or to implement stop conditions in scripts.
            */
            case 'halt':
                $msg = isset($args[0]) ? self::toString($args[0]) : null;
                throw new HaltExecution($msg);
            /**
             * Breakpoint: throws HaltExecution if step count exceeds given minimum.
             * Used for debugging by the frontend.
             */
            case 'bp':
                $minsteps = isset($args[0]) ? (int)self::toNumber($args[0]) : 0;
                if ($this->getStepCount() > $minsteps) {
                    throw new HaltExecution('BP Reached');
                }
                return null;
            default:
                $handled = false;
                $result = $this->invokeInstalledFunction($name, $args, $handled);
                if ($handled) {
                    return $result;
                }
        }
        throw new RuntimeException(message: "Función no definida: $name");
    }
    /**
     * Builtin function help to get metadata from JPScripter.
     * @param string $section
     * @return array<string,mixed>|string|null
     */
    public function getMetadata(string $section = ''): array|string|null {
        switch ($section) {
            case 'functions':
                return $this->getAvailableFunctionNames();
            case 'functionHelp':
                $help = json_decode(file_get_contents(__DIR__ . '/functionHelp.json'), true, 512, JSON_THROW_ON_ERROR);
                return array_intersect_key($help, array_flip($this->getAvailableFunctionNames()));
            case 'extensions':
                $exts = [];
                foreach ($this->extensionAdapters as $alias => $config) {
                    $exts[] = [
                        'pack' => $alias,
                        'function_count' => count($config['functions'] ?? []),
                    ];
                }
                return $exts;
            case '':
                return [
                    'version' => JPSCRIPTER_VERSION,
                    'built_at' => JPSCRIPTER_BUILD_DATE,
                    'extensions' => count($this->extensionAdapters),
                    'functions' => count($this->getAvailableFunctionNames()),
                ];
            default:
                return null;
        }
    }
    /**
     * Builtin function to return an array of function names available.
     * Names are in the form 'prefix.method' or just 'method' for core functions.
     * Get functions from all registered extensions and builtins.
     * Returns array of strings.
     * @return array<string>
     */
    public function getAvailableFunctionNames(): array {
        return array_values(array_unique(array_merge(
            array_keys($this->extensionFunctionCache['functions'] ?? []),
            ['print', 'info', 'sample', 'halt', 'bp', 'data.load', 'data.column', 'data.attribute',
                'data.loadNumber', 'data.loadTimes', 'data.loadAttribute', 'data.parseTimes']
        )));
    }

    /** Validate a zero-based column index supplied by JPScript. */
    private static function requireColumnIndex($value, string $function): int {
        if (!($value instanceof Complex) && !is_int($value) && !is_float($value)) {
            throw new InvalidArgumentException("$function espera un índice de columna.");
        }
        $number = self::toNumber($value);
        if (!is_numeric($number) || !is_finite((float)$number) || $number < 0 ||
                $number > PHP_INT_MAX || (float)$number !== (float)(int)$number) {
            throw new InvalidArgumentException("$function espera un índice de columna no negativo.");
        }
        return (int)$number;
    }

    /** Validate a one-based CSV column ordinal. */
    private static function requireCsvColumnOrdinal($value, string $function): int {
        if (!($value instanceof Complex) && !is_int($value) && !is_float($value)) {
            throw new InvalidArgumentException("$function espera un ordinal de columna CSV.");
        }
        $number = self::toNumber($value);
        if (!is_numeric($number) || !is_finite((float)$number) || $number < 1 ||
                $number > PHP_INT_MAX || (float)$number !== (float)(int)$number) {
            throw new InvalidArgumentException("$function espera un ordinal de columna CSV entero desde 1.");
        }
        return (int)$number;
    }

    /**
     * Adapt runtime arguments to a registered PHP function's declared parameter types.
     *
     * Complex parameters retain their value; real Complex arguments become native
     * int/float values for PHP numeric parameters. Integer parameters use an explicit
     * cast to avoid PHP's implicit float-to-int precision-loss deprecations. Non-real
     * complex numbers cannot be passed to real numeric parameters.
     * Internal PHP functions with mixed parameters also receive real Complex values
     * as native numbers (for example intval and is_numeric).
     *
     * @param string $name Registered function name.
     * @param array $args Arguments evaluated by the interpreter.
     * @param bool $handled Set to true when the registered function is found.
     * @return mixed Raw PHP result; the expression call boundary normalizes it.
     * @throws Complex_Exception If a non-real number is required to be real.
     */
    private function invokeInstalledFunction(string $name, array $args, bool &$handled) {
        $handled = false;
        // Check if function exists as user-defined in context.
        if (array_key_exists($name, $this->functions)) {
            $handled = true;
            return $this->callUserFunction($name, $args);
        }

        if (!array_key_exists($name, $this->extensionFunctionCache['functions'] ?? [])) {
            throw new RuntimeException("Función '{$name}' no disponible.");
        }
        $handled = true;
        $method = $this->extensionFunctionCache['functions'][$name];
        /** @var \ReflectionFunction $method */
        $params = $method->getParameters();
        // Convert Complex arguments to php types if needed.
        foreach ($params as $i => $param) {
            if (!isset($args[$i])) {
                continue;
            }
            $type = $param->getType();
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
            if ($numericdetected) {
                if ($args[$i] instanceof \Complex) {
                    $number = self::toNumber($args[$i]);
                    $args[$i] = $integerrequired ? (int)$number : $number;
                }
            }
        }
        $callable = $method->getClosure();
        return $callable(...$args);
    }
    /**
     * Build a function cache for all extensions in extensionAdapters.
     * Cache maps lowercase function names (with prefix if applicable) to their ReflectionFunction or ReflectionMethod objects.
     * @param string $aliasKey
     * @param array $config
     * @throws RuntimeException
     * @return array<ReflectionFunction|ReflectionMethod>
     */
    private function buildExtensionFunctionCache(): void {
        foreach ($this->extensionAdapters as $alias => $config) {
            $extensionfunctioncache = $this->buildExtensionFunctionCacheForAlias($alias, $config);
            // Adds functions with prefix to the global cache for direct access.
            $prefix = $config['prefix'] ?? '';
            foreach ($extensionfunctioncache as $labelKey => $ref) {
                if ($prefix !== '') {
                    $functionname = $prefix . '.' . $labelKey;
                } else {
                    $functionname = $labelKey;
                }
                $this->extensionFunctionCache['functions'][$functionname] = $ref;
            }
        }
    }
    private function buildExtensionFunctionCacheForAlias(string $aliasKey, array $config): array {
        $cache = [];
        $functions = $config['functions'] ?? [];
        $defaultExtension = $config['extension'] ?? null;

        foreach ($functions as $label => $entry) {
            $callable = null;
            $fnName = null;
            $expectedExtension = $defaultExtension;
            // Reflection object for the function or method.
            $ref = null;

            if (is_string($entry)) {
                $fnName = $entry;
            } else if (is_array($entry)) {
                if (isset($entry['method'])) {
                    // Método estático en una clase.
                    [$className, $methodName] = explode('::', $entry['method'], 2);
                    $ref = new \ReflectionMethod($className, $methodName);
                    if (!$ref->isStatic()) {
                        throw new RuntimeException("Coding ERROR: Método {$entry['method']}' no es estático.");
                    }
                } else {
                    // Nombre de función posiblemente con extensión esperada.
                    $fnName = $entry['name'] ?? $entry['function'] ?? $label;
                    if (isset($entry['extension'])) {
                        $expectedExtension = $entry['extension'];
                    }
                }
            } else {
                continue;
            }

            if ($fnName !== null && $expectedExtension !== 'builtin') {
                $ref = $this->createVerifiedReflection($fnName, $expectedExtension);
            }

            if ($ref === null) {
                continue;
            }

            $cache[$label] = $ref;

            if ($fnName !== null) {
                $cache[strtolower($fnName)] = $ref;
            }
        }

        return $this->extensionFunctionCache[$aliasKey] = $cache;
    }

    private function createVerifiedReflection(string $functionName, ?string $expectedExtension): ?\ReflectionFunction {
        if (!function_exists($functionName)) {
            return null;
        }

        $ref = new \ReflectionFunction($functionName);
        if (!$ref->isInternal()) {
            return null;
        }

        $ext = $ref->getExtensionName();
        $ext = ($ext === null || $ext === false) ? 'unknown' : $ext;

        $normalizedActual = strtolower($ext);

        if ($expectedExtension !== null && strtolower($expectedExtension) !== $normalizedActual) {
            throw new RuntimeException("Coding ERROR: Función '{$functionName}' no pertenece a la extensión autorizada '{$expectedExtension} ' (encontrada: '{$normalizedActual}')");
        }

        return $ref;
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
