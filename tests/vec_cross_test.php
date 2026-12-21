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
use qtype_numericaljps\jpscript\JPScripter;
use qtype_numericaljps\jpscript\JPScripterInterpreter;

defined('MOODLE_INTERNAL') || die();

global $CFG;
require_once($CFG->dirroot . '/question/type/numericaljps/JPScript/JPScripterAPI.php');

#[\PHPUnit\Framework\Attributes\CoversClass(BuiltinFunctions::class)]
/**
 *  Tests for the cross product builtin.
 *
 * @copyright 2026 Juan Pablo de Castro
 *
 * @license http://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later
 *
 * @package qtype_numericaljps
 * @covers \qtype_numericaljps\jpscript\BuiltinFunctions
 */
final class vec_cross_test extends \basic_testcase {
    /**
     * Verify orientations and order.
     *
     * This test exercises the `vec.cross` implementation and its row-vector convention using the concrete fixture
     * values below.
     * Its assertions protect against operand order, orientation or Complex arithmetic regressions.
     */
    public function test_orientations_and_order(): void {
        $cases = [
            [[1, 0, 0], [0, 1, 0], [0, 0, 1]],
            [[[0, 1, 0]], [[1], [0], [0]], [0, 0, -1]],
            [[1, 2, 3], [2, 4, 6], [0, 0, 0]],
        ];
        foreach ($cases as [$x, $y, $expected]) {
            $result = BuiltinFunctions::vec_cross($x, $y);
            $this->assertEquals($expected, JPScripter::tonumber($result));
        }
    }

    /**
     * Verify complex vector in interpreter.
     *
     * This test exercises the `vec.cross` implementation and its row-vector convention using the concrete fixture
     * values below.
     * Its assertions protect against operand order, orientation or Complex arithmetic regressions.
     */
    public function test_complex_vector_in_interpreter(): void {
        $script = 'v = vec.cross([1i, 0, 0], [0, 1, 0]);';
        $result = (new JPScripterInterpreter($script))->runscript((object)['vars' => []]);
        $this->assertFalse($result->terminated);
        $this->assertNull($result->error ?? null);
        $this->assertEquals(0, $result->vars['v'][2]->getreal());
        $this->assertEquals(1, $result->vars['v'][2]->getim());
    }

    /**
     * Verify invalid vectors are rejected.
     *
     * This test exercises the `vec.cross` implementation and its row-vector convention using the concrete fixture
     * values below.
     * Its assertions protect against operand order, orientation or Complex arithmetic regressions.
     */
    public function test_invalid_vectors_are_rejected(): void {
        $cases = [
            [], [1, 2], [1, 2, 3, 4], [[1, 2], [3, 4]], [[1], [2, 3], [4]],
            [1, '2', 3], [1, INF, 3], [1, null, 3],
        ];
        foreach ($cases as $invalid) {
            try {
                BuiltinFunctions::vec_cross($invalid, [1, 2, 3]);
                $this->fail('Invalid vector was accepted.');
            } catch (\InvalidArgumentException $e) {
                $this->assertStringContainsString('vec.cross', $e->getMessage());
            }
        }
    }
}
