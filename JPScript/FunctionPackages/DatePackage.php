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
 * Describes the jpscript date package.
 *
 * Namespaced wrappers for PHP date functions.
 */
final class JPScriptDatePackage extends JPScriptAbstractFunctionPackage {
    /**
     * Handles id.
     */
    public function id(): string {
        return 'date';
    }

    /**
     * Handles definitions.
     */
    public function definitions(): array {
        return [
            'date.date' => [
                'allowedinanswerexpression' => false,
                'answerexpressionreason' => 'Depends on server date or time.',
                'function' => 'date',
                'extension' => 'date',
            ],
            'date.time' => [
                'allowedinanswerexpression' => false,
                'answerexpressionreason' => 'Depends on server date or time.',
                'function' => 'time',
                'extension' => 'date',
            ],
            'date.getdate' => [
                'allowedinanswerexpression' => false,
                'answerexpressionreason' => 'Depends on server date or time.',
                'function' => 'getdate',
                'extension' => 'date',
            ],
            'date.strtotime' => [
                'allowedinanswerexpression' => false,
                'answerexpressionreason' => 'Depends on server date or time.',
                'function' => 'strtotime',
                'extension' => 'date',
            ],
            'date.timestamp' => [
                'allowedinanswerexpression' => false,
                'answerexpressionreason' => 'Depends on server date or time.',
                'function' => 'time',
                'extension' => 'date',
            ],
        ];
    }
}
