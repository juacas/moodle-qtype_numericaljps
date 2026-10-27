<?php
/** Complex-valued mathematics and the unprefixed random functions. */
final class JPScriptComplexMathPackage extends JPScriptAbstractFunctionPackage {
    public function id(): string {
        return 'complexmath';
    }

    public function definitions(): array {
        return [
            'intdiv' => ['function' => 'intdiv', 'extension' => 'standard'],
            'abs' => ['method' => 'Complex::absOp'],
            'abs2' => ['method' => 'Complex::abs2Op'],
            'arg' => ['method' => 'Complex::argOp'],
            'real' => ['method' => 'Complex::realOp'],
            'imag' => ['method' => 'Complex::imagOp'],
            'conj' => ['method' => 'Complex::conjugate'],
            'floor' => ['function' => 'floor'],
            'ceil' => ['function' => 'ceil'],
            'sin' => ['method' => 'Complex::sin'],
            'cos' => ['method' => 'Complex::cos'],
            'tan' => ['method' => 'Complex::tan'],
            'asin' => ['method' => 'Complex::asin'],
            'acos' => ['method' => 'Complex::acos'],
            'atan' => ['method' => 'Complex::atan'],
            'sqrt' => ['method' => 'Complex::sqrt'],
            'sinh' => ['method' => 'Complex::sinh'],
            'cosh' => ['method' => 'Complex::cosh'],
            'tanh' => ['method' => 'Complex::tanh'],
            'pow' => ['method' => 'Complex::pow'],
            'log' => ['method' => 'Complex::log10'],
            'ln' => ['method' => 'Complex::log'],
            'logbase' => ['method' => 'Complex::logBase'],
            'exp' => ['method' => 'Complex::exp'],
            'random' => ['allowedinanswerexpression' => false, 'answerexpressionreason' => 'Produces nondeterministic answers.', 'function' => 'rand', 'extension' => 'random'],
            'seedRandom' => ['allowedinanswerexpression' => false, 'answerexpressionreason' => 'Produces nondeterministic answers.', 'function' => 'srand', 'extension' => 'random'],
        ];
    }
}
