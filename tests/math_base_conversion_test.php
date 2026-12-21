<?php
// This file is part of Moodle - https://moodle.org/.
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

namespace qtype_numericaljps;

use qtype_numericaljps\jpscript\BuiltinFunctions;
use qtype_numericaljps\jpscript\JPScriptPhpMathPackage;
use qtype_numericaljps\jpscript\JPScripter;
use qtype_numericaljps\jpscript\JPScripterInterpreter;

defined('MOODLE_INTERNAL') || die();

global $CFG;
require_once($CFG->dirroot . '/question/type/numericaljps/JPScript/JPScripterAPI.php');

#[\PHPUnit\Framework\Attributes\CoversClass(BuiltinFunctions::class)]
/**
 *  Tests for integer conversion helpers in the math package.
 *
 * @copyright 2026 Juan Pablo de Castro
 *
 * @license http://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later
 *
 * @package qtype_numericaljps
 * @covers \qtype_numericaljps\jpscript\BuiltinFunctions
 */
final class math_base_conversion_test extends \advanced_testcase {
    /**
     * Verify base conversion functions run from JPScript.
     *
     * This test exercises integer base formatting and parsing through the public math built-ins using the concrete
     * fixture values below.
     * Its assertions protect against sign, padding, digit validation or native-integer overflow regressions.
     */
    public function test_base_conversion_functions_run_from_jpscript(): void {
        $result = (new JPScripterInterpreter(
            'binary = math.toBaseString(13, 2, 8); hex = math.toBaseString(255, 16); ' .
            'decimal = math.parseBaseInt("ff", 16); negative = math.parseBaseInt("-101", 2);'
        ))->runscript((object)['vars' => []]);

        $this->assertFalse($result->terminated, $result->error ?? '');
        $this->assertSame('00001101', $result->vars['binary']);
        $this->assertSame('ff', $result->vars['hex']);
        $this->assertSame(255.0, JPScripter::tonumber($result->vars['decimal']));
        $this->assertSame(-5.0, JPScripter::tonumber($result->vars['negative']));
    }

    /**
     * Verify conversion handles sign and native integer limits.
     *
     * This test exercises integer base formatting and parsing through the public math built-ins using the concrete
     * fixture values below.
     * Its assertions protect against sign, padding, digit validation or native-integer overflow regressions.
     */
    public function test_conversion_handles_sign_and_native_integer_limits(): void {
        $minimum = JPScriptPhpMathPackage::tobasestring(PHP_INT_MIN, 16);
        $this->assertSame(PHP_INT_MIN, JPScriptPhpMathPackage::parsebaseint($minimum, 16));
        $this->assertSame('-00000101', JPScriptPhpMathPackage::tobasestring(-5, 2, 8));
        $this->assertSame(PHP_INT_MAX, JPScriptPhpMathPackage::parsebaseint((string)PHP_INT_MAX, 10));
    }

    /**
     * Verify parser rejects invalid digits bases and overflow.
     *
     * This test exercises integer base formatting and parsing through the public math built-ins using the concrete
     * fixture values below.
     * Its assertions protect against sign, padding, digit validation or native-integer overflow regressions.
     */
    public function test_parser_rejects_invalid_digits_bases_and_overflow(): void {
        foreach ([['102', 2], ['1', 1], ['1', 37], [(string)PHP_INT_MAX . '0', 10]] as [$text, $base]) {
            try {
                JPScriptPhpMathPackage::parsebaseint($text, $base);
                $this->fail('Expected invalid integer/base to raise an error.');
            } catch (\InvalidArgumentException $exception) {
                $this->assertNotSame('', $exception->getMessage());
            }
        }
    }
}
