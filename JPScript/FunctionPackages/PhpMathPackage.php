<?php
/** Namespaced wrappers for PHP real-number mathematics. */
final class JPScriptPhpMathPackage extends JPScriptAbstractFunctionPackage {
    public function id(): string {
        return 'math';
    }

    public function definitions(): array {
        return [
            'math.intdiv' => ['function' => 'intdiv', 'extension' => 'standard'],
            'math.sin' => ['function' => 'sin', 'extension' => 'standard'],
            'math.cos' => ['function' => 'cos', 'extension' => 'standard'],
            'math.tan' => ['function' => 'tan', 'extension' => 'standard'],
            'math.asin' => ['function' => 'asin', 'extension' => 'standard'],
            'math.acos' => ['function' => 'acos', 'extension' => 'standard'],
            'math.atan' => ['function' => 'atan', 'extension' => 'standard'],
            'math.sqrt' => ['function' => 'sqrt', 'extension' => 'standard'],
            'math.pow' => ['function' => 'pow', 'extension' => 'standard'],
            'math.log' => ['function' => 'log', 'extension' => 'standard'],
            'math.exp' => ['function' => 'exp', 'extension' => 'standard'],
            'math.abs' => ['function' => 'abs', 'extension' => 'standard'],
            'math.random' => ['function' => 'rand', 'extension' => 'random'],
            'math.seedRandom' => ['function' => 'srand', 'extension' => 'random'],
        ];
    }
}
