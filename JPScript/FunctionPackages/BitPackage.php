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
 * Describes the jpscript bit package.
 *
 * Bitwise operations on integers representable without ambiguity by JPScript numbers.
 */
final class JPScriptBitPackage extends JPScriptAbstractFunctionPackage {
    /**
     * Defines the max_safe_integer value.
     */
    private const MAX_SAFE_INTEGER = 9007199254740991;

    /**
     * Handles id.
     */
    public function id(): string {
        return 'bit';
    }

    /**
     * Handles definitions.
     */
    public function definitions(): array {
        return [
            'bit.and' => ['method' => 'JPScriptBitPackage::bitAnd'],
            'bit.or' => ['method' => 'JPScriptBitPackage::bitOr'],
            'bit.xor' => ['method' => 'JPScriptBitPackage::bitXor'],
            'bit.not' => ['method' => 'JPScriptBitPackage::bitNot'],
        ];
    }

    /**
     * Handles safe integer.
     *
     * Validate both inputs and results before the interpreter converts them to floats.
     */
    private static function safeinteger(int $value): int {
        if ($value < -self::MAX_SAFE_INTEGER || $value > self::MAX_SAFE_INTEGER) {
            throw new InvalidArgumentException('Bitwise operands and results must be safe integers.');
        }
        return $value;
    }

    /**
     * Handles bit and.
     */
    public static function bitand(int $a, int $b): int {
        return self::safeinteger(self::safeinteger($a) & self::safeinteger($b));
    }

    /**
     * Handles bit or.
     */
    public static function bitor(int $a, int $b): int {
        return self::safeinteger(self::safeinteger($a) | self::safeinteger($b));
    }

    /**
     * Handles bit xor.
     */
    public static function bitxor(int $a, int $b): int {
        return self::safeinteger(self::safeinteger($a) ^ self::safeinteger($b));
    }

    /**
     * Handles bit not.
     */
    public static function bitnot(int $value): int {
        return self::safeinteger(~self::safeinteger($value));
    }
}
