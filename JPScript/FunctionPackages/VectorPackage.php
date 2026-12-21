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
 * Describes the jpscript vector package.
 *
 * Vector and matrix functions.
 */
final class JPScriptVectorPackage extends JPScriptAbstractFunctionPackage {
    /**
     * Handles id.
     */
    public function id(): string {
        return 'vec';
    }

    /**
     * Handles definitions.
     */
    public function definitions(): array {
        return [
            'vec.sum' => [
                'allowedinanswerexpression' => false,
                'answerexpressionreason' => 'Requires or returns collections; answer expressions are scalar.',
                'method' => 'BuiltinFunctions::vec_sum',
            ],
            'vec.mean' => [
                'allowedinanswerexpression' => false,
                'answerexpressionreason' => 'Requires or returns collections; answer expressions are scalar.',
                'method' => 'BuiltinFunctions::vec_mean',
            ],
            'vec.median' => [
                'allowedinanswerexpression' => false,
                'answerexpressionreason' => 'Requires or returns collections; answer expressions are scalar.',
                'method' => 'BuiltinFunctions::vec_median',
            ],
            'vec.variance' => [
                'allowedinanswerexpression' => false,
                'answerexpressionreason' => 'Requires or returns collections; answer expressions are scalar.',
                'method' => 'BuiltinFunctions::vec_variance',
            ],
            'vec.stddev' => [
                'allowedinanswerexpression' => false,
                'answerexpressionreason' => 'Requires or returns collections; answer expressions are scalar.',
                'method' => 'BuiltinFunctions::vec_stddev',
            ],
            'vec.min' => [
                'allowedinanswerexpression' => false,
                'answerexpressionreason' => 'Requires or returns collections; answer expressions are scalar.',
                'method' => 'BuiltinFunctions::vec_min',
            ],
            'vec.max' => [
                'allowedinanswerexpression' => false,
                'answerexpressionreason' => 'Requires or returns collections; answer expressions are scalar.',
                'method' => 'BuiltinFunctions::vec_max',
            ],
            'vec.size' => [
                'allowedinanswerexpression' => false,
                'answerexpressionreason' => 'Requires or returns collections; answer expressions are scalar.',
                'method' => 'BuiltinFunctions::vec_size',
            ],
            'vec.det' => [
                'allowedinanswerexpression' => false,
                'answerexpressionreason' => 'Requires or returns collections; answer expressions are scalar.',
                'method' => 'BuiltinFunctions::vec_det',
            ],
            'vec.dot' => [
                'allowedinanswerexpression' => false,
                'answerexpressionreason' => 'Requires or returns collections; answer expressions are scalar.',
                'method' => 'BuiltinFunctions::vec_dot',
            ],
            'vec.cross' => [
                'allowedinanswerexpression' => false,
                'answerexpressionreason' => 'Requires or returns collections; answer expressions are scalar.',
                'method' => 'BuiltinFunctions::vec_cross',
            ],
            'vec.flip' => [
                'allowedinanswerexpression' => false,
                'answerexpressionreason' => 'Requires or returns collections; answer expressions are scalar.',
                'method' => 'BuiltinFunctions::vec_flip',
            ],
            'vec.transpose' => [
                'allowedinanswerexpression' => false,
                'answerexpressionreason' => 'Requires or returns collections; answer expressions are scalar.',
                'method' => 'BuiltinFunctions::vec_flip',
            ],
            'vec.select' => [
                'allowedinanswerexpression' => false,
                'answerexpressionreason' => 'Requires or returns collections; answer expressions are scalar.',
                'method' => 'BuiltinFunctions::vec_select',
            ],
        ];
    }
}
