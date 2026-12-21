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
 *  Tests for the determinant builtin.
 *
 * @copyright 2026 Juan Pablo de Castro
 *
 * @license http://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later
 *
 * @package qtype_numericaljps
 * @covers \qtype_numericaljps\jpscript\BuiltinFunctions
 */
final class vec_det_test extends \basic_testcase {
    /**
     * Verify real determinants and pivoting.
     *
     * This test exercises the `vec.det` implementation for real and Complex matrices using the concrete fixture values
     * below.
     * Its assertions protect against pivoting, determinant arithmetic or matrix validation regressions.
     */
    public function test_real_determinants_and_pivoting(): void {
        $cases = [
            [[5], 5],
            [[[7]], 7],
            [[[1, 2], [3, 4]], -2],
            [[[0, 2], [3, 4]], -6],
            [[[1, 2, 3], [0, 1, 4], [5, 6, 0]], 1],
            [[[1, 2], [2, 4]], 0],
        ];
        foreach ($cases as [$matrix, $expected]) {
            $result = BuiltinFunctions::vec_det($matrix);
            $this->assertEqualsWithDelta($expected, $result->getreal(), 1e-10);
            $this->assertEqualsWithDelta(0, $result->getim(), 1e-10);
        }
    }

    /**
     * Verify complex determinant via interpreter.
     *
     * This test exercises the `vec.det` implementation for real and Complex matrices using the concrete fixture values
     * below.
     * Its assertions protect against pivoting, determinant arithmetic or matrix validation regressions.
     */
    public function test_complex_determinant_via_interpreter(): void {
        $script = 'd = vec.det([[1 + 1i, 2], [3, 4 - 1i]]);';
        $result = (new JPScripterInterpreter($script))->runscript((object)['vars' => []]);
        $this->assertFalse($result->terminated);
        $this->assertNull($result->error ?? null);
        $this->assertEqualsWithDelta(-1, $result->vars['d']->getreal(), 1e-10);
        $this->assertEqualsWithDelta(3, $result->vars['d']->getim(), 1e-10);
    }

    /**
     * Verify invalid arguments are rejected.
     *
     * This test exercises the `vec.det` implementation for real and Complex matrices using the concrete fixture values
     * below.
     * Its assertions protect against pivoting, determinant arithmetic or matrix validation regressions.
     */
    public function test_invalid_arguments_are_rejected(): void {
        $cases = [
            [], [[]], [1, 2], [[1, 2], [3]], [[1, 2, 3], [4, 5, 6]],
            [[1, '2'], [3, 4]], [[INF]], [[null]],
        ];
        foreach ($cases as $matrix) {
            try {
                BuiltinFunctions::vec_det($matrix);
                $this->fail('Invalid matrix was accepted.');
            } catch (\InvalidArgumentException $e) {
                $this->assertStringContainsString('vec.det', $e->getMessage());
            }
        }
    }
}
