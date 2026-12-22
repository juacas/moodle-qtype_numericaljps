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

use InvalidArgumentException;

/**
 * Describes the jpscript data package.
 *
 * Attached CSV/JSON readers and date-series conversion.
 */
final class JPScriptDataPackage extends JPScriptAbstractFunctionPackage {
    /**
     * Handles id.
     */
    public function id(): string {
        return 'data';
    }

    /**
     * Handles definitions.
     */
    public function definitions(): array {
        return [
            'data.load' => [
                'allowedinanswerexpression' => false,
                'answerexpressionreason' => 'Accesses attached context data.',
                'special' => true,
            ],
            'data.column' => [
                'allowedinanswerexpression' => false,
                'answerexpressionreason' => 'Accesses attached context data.',
                'special' => true,
            ],
            'data.attribute' => [
                'allowedinanswerexpression' => false,
                'answerexpressionreason' => 'Accesses attached context data.',
                'special' => true,
            ],
            'data.loadNumber' => [
                'allowedinanswerexpression' => false,
                'answerexpressionreason' => 'Accesses attached context data.',
                'special' => true,
            ],
            'data.loadTimes' => [
                'allowedinanswerexpression' => false,
                'answerexpressionreason' => 'Accesses attached context data.',
                'special' => true,
            ],
            'data.loadAttribute' => [
                'allowedinanswerexpression' => false,
                'answerexpressionreason' => 'Accesses attached context data.',
                'special' => true,
            ],
            'data.parseTimes' => [
                'allowedinanswerexpression' => false,
                'answerexpressionreason' => 'Accesses attached context data.',
                'special' => true,
            ],
        ];
    }

    /**
     * Handles invoke special.
     */
    public function invokespecial(string $name, array $args, JPScriptFunctionContext $context) {
        switch ($name) {
            case 'data.load':
                if (!isset($args[0]) || !is_string($args[0])) {
                    throw new InvalidArgumentException('data.load espera el nombre de un adjunto.');
                }
                if (isset($args[1]) && !is_bool($args[1])) {
                    throw new InvalidArgumentException('La opción de cabecera de data.load debe ser booleana.');
                }
                return JPScriptDataFiles::load($context->getfunctiondatafiles(), $args[0], $args[1] ?? false);
            case 'data.column':
                return JPScriptDataFiles::column(
                    $args[0] ?? null,
                    self::requirecolumnindex($args[1] ?? null, 'data.column')
                );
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
                return JPScriptDataFiles::loadnumber(
                    $context->getfunctiondatafiles(),
                    $args[0],
                    self::requirecsvcolumnordinal($args[1] ?? null, 'data.loadNumber'),
                    $args[2] ?? false
                );
            case 'data.loadTimes':
                if (!isset($args[0], $args[2]) || !is_string($args[0]) || !is_string($args[2])) {
                    throw new InvalidArgumentException(
                        'data.loadTimes espera el nombre de un CSV, un ordinal de columna y un formato de fecha.'
                    );
                }
                if (isset($args[3]) && !is_bool($args[3])) {
                    throw new InvalidArgumentException('La opción de cabecera de data.loadTimes debe ser booleana.');
                }
                return JPScriptDataFiles::loadtimes(
                    $context->getfunctiondatafiles(),
                    $args[0],
                    self::requirecsvcolumnordinal($args[1] ?? null, 'data.loadTimes'),
                    $args[2],
                    $args[3] ?? false
                );
            case 'data.loadAttribute':
                if (!isset($args[0], $args[1]) || !is_string($args[0]) || !is_string($args[1])) {
                    throw new InvalidArgumentException('data.loadAttribute espera un adjunto JSON y un atributo.');
                }
                return JPScriptDataFiles::loadattribute($context->getfunctiondatafiles(), $args[0], $args[1]);
            case 'data.parseTimes':
                if (!isset($args[0], $args[1]) || !is_array($args[0]) || !is_string($args[1])) {
                    throw new InvalidArgumentException('data.parseTimes espera un array de textos y un formato PHP.');
                }
                if (isset($args[2]) && !is_string($args[2])) {
                    throw new InvalidArgumentException('La zona horaria de data.parseTimes debe ser texto.');
                }
                return JPScriptDataFiles::parsetimes($args[0], $args[1], $args[2] ?? null);
        }
        return parent::invokespecial($name, $args, $context);
    }

    /**
     * Handles require column index.
     *
     * Validate a zero-based index for the legacy data.column function.
     */
    private static function requirecolumnindex($value, string $function): int {
        if (!($value instanceof Complex) && !is_int($value) && !is_float($value)) {
            throw new InvalidArgumentException("$function espera un índice de columna.");
        }
        $number = JPScripter::tonumber($value);
        if (
            !is_numeric($number) || !is_finite((float)$number) || $number < 0 ||
                $number > PHP_INT_MAX || (float)$number !== (float)(int)$number
        ) {
            throw new InvalidArgumentException("$function espera un índice de columna no negativo.");
        }
        return (int)$number;
    }

    /**
     * Handles require csv column ordinal.
     *
     * Validate a one-based CSV column ordinal.
     */
    private static function requirecsvcolumnordinal($value, string $function): int {
        if (!($value instanceof Complex) && !is_int($value) && !is_float($value)) {
            throw new InvalidArgumentException("$function espera un ordinal de columna CSV.");
        }
        $number = JPScripter::tonumber($value);
        if (
            !is_numeric($number) || !is_finite((float)$number) || $number < 1 ||
                $number > PHP_INT_MAX || (float)$number !== (float)(int)$number
        ) {
            throw new InvalidArgumentException("$function espera un ordinal de columna CSV entero desde 1.");
        }
        return (int)$number;
    }
}
