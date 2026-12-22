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
 *  Tests the vec.size JPScript builtin.
 *
 * @copyright 2026 Juan Pablo de Castro
 *
 * @license http://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later
 *
 * @package qtype_numericaljps
 * @covers \qtype_numericaljps\jpscript\BuiltinFunctions
 */
final class vec_size_test extends \advanced_testcase {
    /**
     * Verify vector and matrix dimensions.
     *
     * This test exercises the `vec.size` built-in and the documented row-vector convention using the concrete fixture
     * values below.
     * Its assertions protect against vectors and matrices reporting inconsistent dimensions.
     */
    public function test_vector_and_matrix_dimensions(): void {
        $this->assertSame([1, 3], BuiltinFunctions::vec_size([1, 2, 3]));
        $this->assertSame([1, 3], BuiltinFunctions::vec_size([[1, 2, 3]]));
        $this->assertSame([3, 1], BuiltinFunctions::vec_size([[1], [2], [3]]));
        $this->assertSame([2, 2], BuiltinFunctions::vec_size([[1, 2], [3, 4]]));
        $this->assertSame([0, 0], BuiltinFunctions::vec_size([]));
        $this->assertSame([1, 0], BuiltinFunctions::vec_size([[]]));
    }

    /**
     * Verify function is available to scripts.
     *
     * This test exercises the `vec.size` built-in and the documented row-vector convention using the concrete fixture
     * values below.
     * Its assertions protect against vectors and matrices reporting inconsistent dimensions.
     */
    public function test_function_is_available_to_scripts(): void {
        $script = 'row = vec.size([1, 2, 3]); col = vec.size([[1], [2], [3]]);';
        $result = (new JPScripterInterpreter($script))->runscript((object)['vars' => []]);
        $this->assertFalse($result->terminated);
        $this->assertSame([1.0, 3.0], JPScripter::tonumber($result->vars['row']));
        $this->assertSame([3.0, 1.0], JPScripter::tonumber($result->vars['col']));
    }

    /**
     * Verify irregular matrix is rejected.
     *
     * This test exercises the `vec.size` built-in and the documented row-vector convention using the concrete fixture
     * values below.
     * Its assertions protect against vectors and matrices reporting inconsistent dimensions.
     */
    public function test_irregular_matrix_is_rejected(): void {
        $this->expectException(\InvalidArgumentException::class);
        BuiltinFunctions::vec_size([[1, 2], [3]]);
    }
}
