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

use RuntimeException;

/**
 * Describes the jpscript core package.
 *
 * Core output, conversion, collection and interpreter control functions.
 */
final class JPScriptCorePackage extends JPScriptAbstractFunctionPackage {
    /**
     * Handles id.
     */
    public function id(): string {
        return 'core';
    }

    /**
     * Handles definitions.
     */
    public function definitions(): array {
        return [
            'print' => [
                'allowedinanswerexpression' => false,
                'answerexpressionreason' => 'Produces output as a side effect.',
                'special' => true,
            ],
            'info' => [
                'allowedinanswerexpression' => false,
                'answerexpressionreason' => 'Exposes interpreter metadata.',
                'special' => true,
            ],
            'sample' => [
                'allowedinanswerexpression' => false,
                'answerexpressionreason' => 'Dispatches another function dynamically.',
                'special' => true,
            ],
            'halt' => [
                'allowedinanswerexpression' => false,
                'answerexpressionreason' => 'Changes interpreter control flow.',
                'special' => true,
            ],
            'bp' => [
                'allowedinanswerexpression' => false,
                'answerexpressionreason' => 'Changes interpreter control flow.',
                'special' => true,
            ],
            'str' => ['method' => 'BuiltinFunctions::to_string'],
            'toString' => ['method' => 'BuiltinFunctions::to_string'],
            'toNumber' => ['method' => 'BuiltinFunctions::to_number'],
            'array' => [
                'allowedinanswerexpression' => false,
                'answerexpressionreason' => 'Returns a collection; answer expressions are scalar.',
                'method' => 'BuiltinFunctions::array',
            ],
            'len' => [
                'allowedinanswerexpression' => false,
                'answerexpressionreason' => 'Requires a collection; answer expressions are scalar.',
                'function' => 'count',
                'extension' => 'standard',
            ],
            'range' => [
                'allowedinanswerexpression' => false,
                'answerexpressionreason' => 'Returns a collection; answer expressions are scalar.',
                'method' => 'BuiltinFunctions::range',
            ],
            'min' => [
                'allowedinanswerexpression' => false,
                'answerexpressionreason' => 'Accepts collection arguments; answer expressions are scalar.',
                'method' => 'BuiltinFunctions::min',
            ],
            'max' => [
                'allowedinanswerexpression' => false,
                'answerexpressionreason' => 'Accepts collection arguments; answer expressions are scalar.',
                'method' => 'BuiltinFunctions::max',
            ],
            'round' => ['method' => 'BuiltinFunctions::round'],
            'toPoints' => [
                'allowedinanswerexpression' => false,
                'answerexpressionreason' => 'Returns a collection; answer expressions are scalar.',
                'method' => 'BuiltinFunctions::to_points',
            ],
            'fromPoints' => [
                'allowedinanswerexpression' => false,
                'answerexpressionreason' => 'Returns a collection; answer expressions are scalar.',
                'method' => 'BuiltinFunctions::from_points',
            ],
        ];
    }

    /**
     * Handles invoke special.
     */
    public function invokespecial(string $name, array $args, JPScriptFunctionContext $context) {
        switch ($name) {
            case 'print':
                foreach ($args as $arg) {
                    $context->appendfunctionoutput(JPScripter::tostring($arg));
                }
                return null;
            case 'info':
                return $context->getmetadata($args[0] ?? '');
            case 'sample':
                $items = $args[0] ?? [];
                $function = $args[1] ?? null;
                if (!is_array($items)) {
                    throw new RuntimeException('sample() espera un array como primer argumento');
                }
                if (!is_string($function)) {
                    throw new RuntimeException('sample() espera un nombre de función como segundo argumento');
                }
                $result = [];
                foreach ($items as $item) {
                    $result[] = $context->callfunction($function, is_array($item) ? $item : [$item]);
                }
                return $result;
            case 'halt':
                $message = isset($args[0]) ? JPScripter::tostring($args[0]) : null;
                throw new HaltExecution($message);
            case 'bp':
                $minimum = isset($args[0]) ? JPScripter::tointeger($args[0], 'bp: paso mínimo') : 0;
                if ($context->getstepcount() > $minimum) {
                    throw new HaltExecution('BP Reached');
                }
                return null;
        }
        return parent::invokespecial($name, $args, $context);
    }
}
