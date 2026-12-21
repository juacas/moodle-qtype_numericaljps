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
use qtype_numericaljps\jpscript\JPScripterInterpreter;

defined('MOODLE_INTERNAL') || die();

global $CFG;
require_once($CFG->dirroot . '/question/type/numericaljps/JPScript/JPScripterAPI.php');

#[\PHPUnit\Framework\Attributes\CoversClass(BuiltinFunctions::class)]
/**
 *  Bitwise operations and their numeric conversion in JPScript.
 *
 * @copyright 2026 Juan Pablo de Castro
 *
 * @license http://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later
 *
 * @package qtype_numericaljps
 * @covers \qtype_numericaljps\jpscript\BuiltinFunctions
 */
final class bit_functions_test extends \basic_testcase {
    /**
     * Verify signed bitwise functions.
     *
     * This test exercises signed bitwise built-ins and integer normalization using the concrete fixture values below.
     * Its assertions protect against non-integral or non-preservable values being silently truncated.
     */
    public function test_signed_bitwise_functions(): void {
        $script = 'a = bit.and(12,10); b = bit.or(12,10); c = bit.xor(12,10); '
            . 'd = bit.not(12); mask = bit.and(bit.not(12),255); '
            . 'negative = bit.and(-1,10); zero = bit.xor(0,0);';
        $result = (new JPScripterInterpreter($script))->runscript((object)['vars' => []]);
        $this->assertFalse($result->terminated, $result->error ?? '');
        $cases = [
            'a' => 8.0, 'b' => 14.0, 'c' => 6.0, 'd' => -13.0,
            'mask' => 243.0, 'negative' => 10.0, 'zero' => 0.0,
        ];
        foreach ($cases as $name => $expected) {
            $this->assertSame($expected, $result->vars[$name]->tonumber(), $name);
        }
    }

    /**
     * Verify rejects nonintegers and values that cannot be preserved.
     *
     * This test exercises signed bitwise built-ins and integer normalization using the concrete fixture values below.
     * Its assertions protect against non-integral or non-preservable values being silently truncated.
     */
    public function test_rejects_nonintegers_and_values_that_cannot_be_preserved(): void {
        $cases = [
            'bit.and(1.5,1)', 'bit.or(1,1i)', 'bit.xor(9007199254740992,0)',
            'bit.not(9007199254740991)',
        ];
        foreach ($cases as $expression) {
            $result = (new JPScripterInterpreter('value = ' . $expression . ';'))
                ->runscript((object)['vars' => []]);
            $this->assertTrue($result->terminated, $expression);
            $this->assertNotEmpty($result->error, $expression);
        }
    }
}
