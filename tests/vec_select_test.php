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
 *  Tests the vec.select JPScript builtin.
 *
 * @copyright 2026 Juan Pablo de Castro
 *
 * @license http://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later
 *
 * @package qtype_numericaljps
 * @covers \qtype_numericaljps\jpscript\BuiltinFunctions
 */
final class vec_select_test extends \advanced_testcase {
    /**
     * Verify matrix and vector selection.
     *
     * This test exercises the `vec.select` row and column selection rules using the concrete fixture values below.
     * Its assertions protect against vectors, columns and matrices returning the wrong orientation or bounds behaviour.
     */
    public function test_matrix_and_vector_selection(): void {
        $matrix = [[1, 2, 3], [4, 5, 6], [7, 8, 9]];
        $this->assertSame([[8, 9], [2, 3]], BuiltinFunctions::vec_select($matrix, [2, 0], [1, 2]));
        $this->assertSame([[3], [6], [9]], BuiltinFunctions::vec_select($matrix, '*', [2]));
        $this->assertSame([['y2'], ['23'], ['21'], ['21']], BuiltinFunctions::vec_select(
            [['x', 'y1', 'y2'], ['1', '20', '23'], ['2', '19', '21'], ['3', '18', '21']],
            '*',
            [2]
        ));
        $this->assertSame([[8, 8], [2, 2]], BuiltinFunctions::vec_select($matrix, [2, 0], [1, 1]));
        $this->assertSame([30, 10], BuiltinFunctions::vec_select([10, 20, 30], [0], [2, 0]));
        $this->assertSame([30, 10], BuiltinFunctions::vec_select([[10, 20, 30]], [0], [2, 0]));
        $this->assertSame([10, 20, 30], BuiltinFunctions::vec_select([10, 20, 30]));
        $this->assertSame([10, 20, 30], BuiltinFunctions::vec_select([[10, 20, 30]]));
        $this->assertSame([[3], [6], [9]], BuiltinFunctions::vec_select([[3], [6], [9]], '*', '*'));
        $this->assertSame([], BuiltinFunctions::vec_select($matrix, [], [1]));
    }

    /**
     * Verify function is available to scripts.
     *
     * This test exercises the `vec.select` row and column selection rules using the concrete fixture values below.
     * Its assertions protect against vectors, columns and matrices returning the wrong orientation or bounds behaviour.
     */
    public function test_function_is_available_to_scripts(): void {
        $script = 'm = [[1,2],[3,4]]; picked = vec.select(m, "*", [1]);'
            . ' row = vec.select([10,20,30], [0], [2,0]);'
            . ' same = vec.select([[10,20,30]], [0], [2,0]);';
        $result = (new JPScripterInterpreter($script))->runscript((object)['vars' => []]);
        $this->assertFalse($result->terminated);
        $this->assertSame([[2], [4]], json_decode(json_encode($result->vars['picked']), true));
        $this->assertSame([30, 10], json_decode(json_encode($result->vars['row']), true));
        $this->assertSame(
            json_decode(json_encode($result->vars['row']), true),
            json_decode(json_encode($result->vars['same']), true)
        );
    }

    /**
     * Verify out of range index is rejected.
     *
     * This test exercises the `vec.select` row and column selection rules using the concrete fixture values below.
     * Its assertions protect against vectors, columns and matrices returning the wrong orientation or bounds behaviour.
     */
    public function test_out_of_range_index_is_rejected(): void {
        $this->expectException(\OutOfRangeException::class);
        BuiltinFunctions::vec_select([[1, 2]], [1], '*');
    }

    /**
     * Verify vector has only row zero.
     *
     * This test exercises the `vec.select` row and column selection rules using the concrete fixture values below.
     * Its assertions protect against vectors, columns and matrices returning the wrong orientation or bounds behaviour.
     */
    public function test_vector_has_only_row_zero(): void {
        $this->expectException(\OutOfRangeException::class);
        BuiltinFunctions::vec_select([10, 20, 30], [2], '*');
    }

    /**
     * Verify irregular matrix is rejected.
     *
     * This test exercises the `vec.select` row and column selection rules using the concrete fixture values below.
     * Its assertions protect against vectors, columns and matrices returning the wrong orientation or bounds behaviour.
     */
    public function test_irregular_matrix_is_rejected(): void {
        $this->expectException(\InvalidArgumentException::class);
        BuiltinFunctions::vec_select([[1, 2], [3]], '*', '*');
    }
}
