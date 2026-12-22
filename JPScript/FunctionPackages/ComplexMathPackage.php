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

/**
 * Describes the jpscript complex math package.
 *
 * Complex-valued mathematics and the unprefixed random functions.
 */
final class JPScriptComplexMathPackage extends JPScriptAbstractFunctionPackage {
    /**
     * Handles id.
     */
    public function id(): string {
        return 'complexmath';
    }

    /**
     * Handles definitions.
     */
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
            'random' => [
                'allowedinanswerexpression' => false,
                'answerexpressionreason' => 'Produces nondeterministic answers.',
                'function' => 'rand',
                'extension' => 'random',
            ],
            'seedRandom' => [
                'allowedinanswerexpression' => false,
                'answerexpressionreason' => 'Produces nondeterministic answers.',
                'function' => 'srand',
                'extension' => 'random',
            ],
        ];
    }
}
