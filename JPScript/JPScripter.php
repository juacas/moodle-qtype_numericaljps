<?php

use PHP_CodeSniffer\Tests\Core\File\GetMemberPropertiesTest;
require_once 'Environment.php';
require_once 'ReturnException.php';
require_once 'HaltException.php';
require_once 'Lexer.php';
require_once 'Parser.php';
require_once 'Complex.php';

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
    /* @var int Step counter in AST array */
    private int $steps = 0;
    /* @var int Current Token line number */
    private int $currentLine = 0;
    /* @var int Current Token column number */
    private int $currentCol = 0;
    /* @var int Maximum number of steps allowed */
    private int $maxSteps;
    /** @var mixed Last evaluated result to use in console CLI. */
    private $lastEvalResult = null;

    /** @var array<string,array> */
    private array $functions = [];

    /**
     * Pila de contextos de función:
     * cada elemento: ['locals' => [name=>true], 'globals' => [name=>true]]
     */
    private array $funcContextStack = [];

    /** @var array<string,array{extension?:?string,functions:array<string,mixed>}> */
    private array $extensionAdapters = [
        '' => [
            'extension' => 'standard',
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

    public function __construct(Environment $env, array &$output, int $maxSteps = 100000) {
        $this->env      = $env;
        $this->output   =& $output;
        $this->maxSteps  = $maxSteps;
    }
    public function getLastEvalResult() {
        return $this->lastEvalResult;
    }
    public function getStepCount(): int {
        return $this->steps;
    }
    public function getLastLine(): int {
        return $this->currentLine;
    }
    public function getLastCol(): int {
        return $this->currentCol;
    }

    private function step(): void {
        $this->steps++;
        if ($this->steps > $this->maxSteps) {
            throw new RuntimeException("Límite de pasos excedido");
        }
    }

    private function inFunction(): bool {
        return !empty($this->funcContextStack);
    }

    private function &currentFuncContext(): array {
        $i = count($this->funcContextStack) - 1;
        return $this->funcContextStack[$i];
    }

    public function execProgram(array $stmts): void {
        foreach ($stmts as $stmt) {
            $this->execStmt($stmt);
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
                $newValue = $this->toNumber($current) + 1;
                $this->assignTarget($node['target'], $newValue);
                break;

            case 'decrement':
                $current = $this->evalExpr($node['target']);
                $newValue = $this->toNumber($current) - 1;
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
                if ($this->isTruthy($cond)) {
                    $this->execStmt($node['then']);
                } elseif ($node['else'] !== null) {
                    $this->execStmt($node['else']);
                }
                break;

            case 'while':
                while ($this->isTruthy($this->evalExpr($node['cond']))) {
                    $this->step();
                    $this->execStmt($node['body']);
                }
                break;

            case 'for':
                // existing for
                if ($node['init'] !== null) {
                    $this->evalExpr($node['init']);
                }
                while (true) {
                    if ($node['cond'] !== null) {
                        $cond = $this->evalExpr($node['cond']);
                        if (!$this->isTruthy($cond)) break;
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

    private function assignTarget(array $target, $value): void {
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
            $arrVal = $this->evalExpr($target['array']);
            $idxVal = $this->evalExpr($target['index']);
            $idx    = (int)$this->toNumber($idxVal);
            if (!is_array($arrVal)) {
                $arrVal = [];
            }
            $arrVal[$idx] = $value;
            // reasignar array completo al target base
            $this->assignTarget($target['array'], $arrVal);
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
                $newValue = $this->toNumber($current) + 1;
                $this->assignTarget($node['target'], Complex::create($newValue, 0));
                // Prefix returns new value, postfix returns old
                return $node['prefix'] ? $newValue : $current;

            case 'decrement':
                $current = $this->evalExpr($node['target']);
                $newValue = $this->toNumber($current) - 1;
                $this->assignTarget($node['target'], Complex::create($newValue, 0));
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
                    return !$this->isTruthy($val);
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
                    if (!$this->isTruthy($left)) {
                        return false;
                    }
                    $right = $this->evalExpr($node['right']);
                    return $this->isTruthy($right);
                }
                if ($op === '||') {
                    $left = $this->evalExpr($node['left']);
                    if ($this->isTruthy($left)) {
                        return true;
                    }
                    $right = $this->evalExpr($node['right']);
                    return $this->isTruthy($right);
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
                if (is_array($obj) && array_key_exists($name,$obj)) return $obj[$name];
                return null;
            case 'index':
                $arr  = $this->evalExpr($node['array']);
                $idxV = $this->evalExpr($node['index']);
                $idx  = (int)$this->toNumber($idxV);
                if (!is_array($arr)) {
                    return null;
                }
                return $arr[$idx] ?? null;

            case 'call':
                $args = [];
                foreach ($node['args'] as $a) {
                    $args[] = $this->evalExpr($a);
                }
                $name = $node['name'];
                $result = null;
                if (array_key_exists($name, $this->functions)) {
                    $result = $this->callUserFunction($name, $args);
                } else {
                    $result = $this->callBuiltin($name, $args);
                }
                // If result is numeric, convert to Complex.
                if (is_int($result) || is_float($result)) {
                    return Complex::create($result, 0);
                }
                return $result;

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
                    return $this->toString($left) . $this->toString($right);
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
            case '<':  return $this->toNumber($left) <  $this->toNumber($right);
            case '<=': return $this->toNumber($left) <= $this->toNumber($right);
            case '>':  return $this->toNumber($left) >  $this->toNumber($right);
            case '>=': return $this->toNumber($left) >= $this->toNumber($right);
        }
        throw new RuntimeException("Operador binario no soportado: $op");
    }

    private function isTruthy($v): bool {
        // FIX: asegurar evaluación booleana consistente
        if ($v === null) return false;
        if (is_bool($v)) return $v;
        if (is_numeric($v)) return $v != 0;
        if (is_string($v)) return $v !== '';
        if (is_array($v)) return count($v) > 0;
        return (bool)$v;
    }

    private function toNumber($v): float|array {
        if (is_array($v)) {
            $result = [];
            foreach ($v as $key => $elem) {
                $result[$key] = $this->toNumber($elem);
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

    private function toString($v): string {
        if (is_bool($v)) return $v ? 'true' : 'false';
        if ($v === null) return 'null';
        if (is_array($v)) return json_encode($v);
        return (string)$v;
    }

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
            /**
             * Output function: appends stringified arguments to output array.
             */
            case 'print':
                foreach ($args as $a) {
                    $this->output[] = $this->toString($a);
                }
                return null;
            case 'info':
                $section = $args[0] ?? '';
                return $this->getMetadata($section);
            /**
             * Convert from paired array to array of objects {x:val1, y:val2}
             */
            case 'toPoints':
                $arrX = $args[0] ?? [];
                $arrY = $args[1] ?? [];
                if (!is_array($arrX)) $arrX = [];
                if (!is_array($arrY)) $arrY = [];
                $len = min(count($arrX), count($arrY));
                $result = [];
                for ($i=0; $i<$len; $i++) {
                    $result[] = ['x' => $arrX[$i], 'y' => $arrY[$i]];
                }
                return $result;
            /**
             * Convert from array of objects {x:val1, y:val2} to two paired array.
             */
            case 'fromPoints':
                $objArr = $args[0] ?? [];
                if (!is_array($objArr)) $objArr = [];
                $arrX = [];
                $arrY = [];
                foreach ($objArr as $obj) {
                    if (is_array($obj) && array_key_exists('x',$obj) && array_key_exists('y',$obj)) {
                        $arrX[] = $obj['x'];
                        $arrY[] = $obj['y'];
                    } else {
                        throw new RuntimeException("fromPoints() espera un array de objetos con propiedades 'x' y 'y'. Se encontró un elemento inválido: " . $this->toString($obj));
                    }
                }
                return ['x_data' => $arrX, 'y_data' => $arrY];
            case 'str':
            case 'toString':
                return $this->toString($args[0] ?? null);
            case 'toNumber':
                return $this->toNumber($args[0] ?? 0);
            case 'min':
                $args = $this->toNumber($args);
                return min(...$args);
            case 'max':
                $args = $this->toNumber($args);
                return max(...$args);
            case 'round':
                $num = $args[0] ?? 0;
                $precision = isset($args[1]) ? (int)$this->toNumber($args[1]) : 0;
                if (is_array($num)) {
                    $result = [];
                    foreach ($num as $n) {
                        $result[] = $this->callBuiltin('round', [$n, $precision]);
                    }
                    return $result;
                } else {
                    return Complex::round($num, $precision);
                }
            /**
             * Sum vector or matrix elements.
             * Vector: array of numbers.
             * Matrix: array of arrays of numbers (rows).
             */
            case 'vec.sum':
                $arr = $args[0] ?? [];
                if (!is_array($arr)) {
                    throw new RuntimeException("sum() espera un array como argumento");
                }
                $total = Complex::create(0,0);
                foreach ($arr as $v) {
                    if (is_array($v)) {
                        // fila de matriz
                        foreach ($v as $vv) {
                            $total = Complex::add($total, $vv);
                        }
                        continue;
                    } else {
                        // elemento de vector
                        $total = Complex::add($total, $v);
                    }
                }
                return $total;
            /**
             * Inner product of a vector or a matrix with itself or another one.
             * Vector: array of numbers (rows).
             * Matrix: array of arrays of numbers (rows).
             * Returns resulting matrix, a number y dimension is 1x1
             */
            case 'vec.dot':
                $arrA = $args[0] ?? null;
                $arrB = $args[1] ?? null;
                if (!is_array($arrA) || !is_array($arrB)) {
                    throw new RuntimeException("dot(A,B) esperan dos arrays ");
                }
                $matrixA = [];
                $matrixB = [];
                // If any of the arrays is a vector, convert to single-row matrix.
                if (array_keys($arrA) === range(0, count($arrA) - 1) && !is_array($arrA[0])) {
                    // arrayA is a vector
                    $matrixA[] = $arrA;
                } else {
                    $matrixA = $arrA;
                }
                if (array_keys($arrB) === range(0, count($arrB) - 1) && !is_array($arrB[0])) {
                    // arrayB is a vector
                    $matrixB[] = $arrB;
                } else {
                    $matrixB = $arrB;
                }
                // Validate dimensions
                $rowsA = count($matrixA);
                $colsA = count($matrixA[0]);
                $rowsB = count($matrixB);
                $colsB = count($matrixB[0]);
                if ($colsA !== $rowsB) {
                    throw new RuntimeException("dot() dimensiones incompatibles: ({$rowsA}x{$colsA}) · ({$rowsB}x{$colsB})");
                }
                // Compute product
                $result = [];
                for ($i = 0; $i < $rowsA; $i++) {
                    $resultRow = [];
                    for ($j = 0; $j < $colsB; $j++) {
                        $sum = Complex::create(0,0);
                        for ($k = 0; $k < $colsA; $k++) {
                            $sum = Complex::add($sum, Complex::mult($matrixA[$i][$k] , $matrixB[$k][$j] ) );
                        }
                        $resultRow[] = $sum;
                    }
                    $result[] = $resultRow;
                }
                // If result is 1x1, return single number
                if (count($result) === 1 && count($result[0]) === 1) {
                    return $result[0][0];
                }
                return $result;
            /**
             * Traspose a vector or matrix.
             * Vector: array of numbers.
             * Matrix: array of arrays of numbers (rows).
             */
            case 'vec.flip':
            case 'vec.transpose':
                $arr = $args[0] ?? [];
                if (!is_array($arr)) {
                    throw new RuntimeException("transpose() espera un array como argumento");
                }
                $matrix = [];
                // If the array is a vector, convert to single-row matrix.
                if (array_keys($arr) === range(0, count($arr) - 1) && !is_array($arr[0])) {
                    // array is a vector
                    $matrix[] = $arr;
                } else {
                    $matrix = $arr;
                }

                return $this->transposeMatrix($matrix);
            case 'array':
                return $args;
            case 'halt':
                $msg = isset($args[0]) ? $this->toString($args[0]) : null;
                throw new HaltExecution($msg);
            /**
             * Breakpoint: throws HaltExecution if step count exceeds given minimum.
             * Used for debugging by the frontend.
             */
            case 'bp':
                $minsteps = isset($args[0]) ? (int)$this->toNumber($args[0]) : 0;
                if ($this->steps > $minsteps) {
                    throw new HaltExecution('BP Reached');
                }
                return null;
            default:
                $handled = false;
                $result = $this->invokeDynamicIntrinsic($name, $args, $handled);
                if ($handled) {
                    return $result;
                }
        }
        throw new RuntimeException("Función no definida: $name");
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
            case 'extensions':
                $exts = [];
                foreach ($this->extensionAdapters as $alias => $config) {
                    $exts[] = [
                        'alias' => $alias,
                        'extension' => $config['extension'] ?? null,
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
     * Names are in the form 'alias.method' or just 'method' for core functions.
     * Get functions from all registered extensions and builtins.
     * Returns array of strings.
     * @return array<string>
     */
    public function getAvailableFunctionNames(): array {
        $names = [];
        foreach ($this->extensionAdapters as $aliasKey => $config) {
            $alias = $aliasKey;
            if ($alias === 'core') {
                $alias = '';
            }
            $functions = $config['functions'] ?? [];
            foreach ($functions as $label => $entry) {
                if (is_string($entry)) {
                    $fnName = $entry;
                } elseif (is_array($entry)) {
                    if (isset($entry['method'])) {
                        [$className, $methodName] = explode('::', $entry['method'], 2);
                        $fnName = $methodName;
                    } else {
                        $fnName = $entry['name'] ?? $entry['function'] ?? $label;
                    }
                } else {
                    continue;
                }
                if ($alias !== '') {
                    $names[] = "{$alias}.{$fnName}";
                } else {
                    $names[] = $fnName;
                }
            }
        }
        return $names;
    }
    /**
     * Builtin function to transpose a matrix (array of arrays).
     */
    private function transposeMatrix(array $matrix): array {
        $rows = count($matrix);
        if ($rows === 0) {
            return [];
        }
        $cols = count($matrix[0]);
        $transposed = [];
        for ($j = 0; $j < $cols; $j++) {
            $newRow = [];
            for ($i = 0; $i < $rows; $i++) {
                $newRow[] = $matrix[$i][$j] ?? 0;
            }
            $transposed[] = $newRow;
        }
        return $transposed;
    }
    private function invokeDynamicIntrinsic(string $name, array $args, bool &$handled) {
        $handled = false;

        $alias = '';
        $method = $name;

        if (strpos($name, '.') !== false) {
            [$alias, $method] = explode('.', $name, 2);
        }

        return $this->invokeExtensionAlias($alias, $method, $args, $handled);
    }

    private function invokeExtensionAlias(string $alias, string $method, array $args, bool &$handled) {
        $handled = false;
        $aliasKey = strtolower($alias);

        if (!array_key_exists($aliasKey, $this->extensionAdapters)) {
            return null;
        }

        $config = $this->extensionAdapters[$aliasKey];
        $cache = $this->extensionFunctionCache[$aliasKey] ?? $this->buildExtensionFunctionCache($aliasKey, $config);
        $methodKey = strtolower($method);

        if (!isset($cache[$methodKey])) {
            if ($aliasKey === '') {
                return null;
            }
            $handled = true;
            throw new RuntimeException("Función '{$method}' no disponible en extensión '{$alias}'");
        }
        $handled = true;
        $method = $cache[$methodKey];
        /** @var \ReflectionFunction $method */
        $params = $method->getParameters();
        // Convert Complex arguments to php types if needed.
        foreach ($params as $i => $param) {
            if (!isset($args[$i])) {
                continue;
            }
            $type = $param->getType();
            $numericdetected = false;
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
                }
            }
            // Convert Complex to number.
            if ($numericdetected) {
                if ($args[$i] instanceof \Complex) {
                    $args[$i] = $this->toNumber($args[$i]);
                }
            }
        }
        $callable = $method->getClosure();
        return $callable(...$args);
    }

    private function buildExtensionFunctionCache(string $aliasKey, array $config): array {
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
            } elseif (is_array($entry)) {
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

            if ($fnName !== null) {
                $ref = $this->createVerifiedReflection($fnName, $expectedExtension);
            }

            if ($ref === null) {
                continue;
            }

            $labelKey = strtolower($label);
            $cache[$labelKey] = $ref;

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

    private function toComplexValue($value): \Complex {
        $this->ensureComplexLibrary();

        if ($value instanceof \Complex) {
            return $value;
        }

        if (is_array($value)) {
            $real = $this->toNumber($value['real'] ?? $value[0] ?? 0);
            $imag = $this->toNumber($value['imag'] ?? $value[1] ?? 0);
            return new \Complex($real, $imag);
        }

        if (is_string($value)) {
            $parsed = \Complex::parse($value);
            if ($parsed instanceof \Complex) {
                return $parsed;
            }
        }
        return new \Complex($this->toNumber($value), 0.0);
    }
}
