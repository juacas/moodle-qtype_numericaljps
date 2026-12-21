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
 * Describes the jpscript string package.
 *
 * Namespaced wrappers for PHP string functions.
 */
final class JPScriptStringPackage extends JPScriptAbstractFunctionPackage {
    /**
     * Handles id.
     */
    public function id(): string {
        return 'str';
    }

    /**
     * Handles definitions.
     */
    public function definitions(): array {
        return [
            'str.len' => ['function' => 'strlen', 'extension' => 'core'],
            'str.strpos' => ['function' => 'strpos', 'extension' => 'standard'],
            'str.stripos' => ['function' => 'stripos', 'extension' => 'standard'],
            'str.strrpos' => ['function' => 'strrpos', 'extension' => 'standard'],
            'str.substr' => ['function' => 'substr', 'extension' => 'standard'],
            'str.lower' => ['function' => 'strtolower', 'extension' => 'standard'],
            'str.upper' => ['function' => 'strtoupper', 'extension' => 'standard'],
            'str.trim' => ['function' => 'trim', 'extension' => 'standard'],
            'str.ltrim' => ['function' => 'ltrim', 'extension' => 'standard'],
            'str.rtrim' => ['function' => 'rtrim', 'extension' => 'standard'],
            'str.explode' => [
                'allowedinanswerexpression' => false,
                'answerexpressionreason' => 'Returns a collection; answer expressions are scalar.',
                'function' => 'explode',
                'extension' => 'standard',
            ],
            'str.implode' => [
                'allowedinanswerexpression' => false,
                'answerexpressionreason' => 'Requires a collection; answer expressions are scalar.',
                'function' => 'implode',
                'extension' => 'standard',
            ],
            'str.join' => [
                'allowedinanswerexpression' => false,
                'answerexpressionreason' => 'Requires a collection; answer expressions are scalar.',
                'function' => 'implode',
                'extension' => 'standard',
            ],
            'str.replace' => ['function' => 'str_replace', 'extension' => 'standard'],
            'str.repeat' => ['function' => 'str_repeat', 'extension' => 'standard'],
            'str.split' => [
                'allowedinanswerexpression' => false,
                'answerexpressionreason' => 'Returns a collection; answer expressions are scalar.',
                'function' => 'str_split',
                'extension' => 'standard',
            ],
            'str.strcmp' => ['function' => 'strcmp', 'extension' => 'core'],
            'str.strncmp' => ['function' => 'strncmp', 'extension' => 'core'],
            'str.strcasecmp' => ['function' => 'strcasecmp', 'extension' => 'core'],
            'str.substr_count' => ['function' => 'substr_count', 'extension' => 'standard'],
            'str.chunk_split' => ['function' => 'chunk_split', 'extension' => 'standard'],
            'str.printf' => [
                'allowedinanswerexpression' => false,
                'answerexpressionreason' => 'Native formatted output cannot be bounded safely before allocation.',
                'function' => 'sprintf',
                'extension' => 'standard',
            ],
            'str.intval' => ['function' => 'intval', 'extension' => 'standard'],
            'str.floatval' => ['function' => 'floatval', 'extension' => 'standard'],
            'str.val' => ['function' => 'strval', 'extension' => 'standard'],
            'str.is_numeric' => ['function' => 'is_numeric', 'extension' => 'standard'],
            'str.number_format' => ['function' => 'number_format', 'extension' => 'standard'],
        ];
    }
}
