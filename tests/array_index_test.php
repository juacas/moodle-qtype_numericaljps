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

use qtype_numericaljps\jpscript\JPScripterInterpreter;

defined('MOODLE_INTERNAL') || die();

global $CFG;
require_once($CFG->dirroot . '/question/type/numericaljps/JPScript/JPScripterAPI.php');

#[\PHPUnit\Framework\Attributes\CoversClass(JPScripterInterpreter::class)]
/**
 *  Tests direct and nested indexing of vectors and matrices.
 *
 * @copyright 2026 Juan Pablo de Castro
 *
 * @license http://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later
 *
 * @package qtype_numericaljps
 * @covers \qtype_numericaljps\jpscript\JPScripterInterpreter
 */
final class array_index_test extends \advanced_testcase {
    /**
     * Verify one dimensional representations have direct indexing.
     *
     * This test exercises array and matrix indexing in the JPScript evaluator using the concrete fixture values below.
     * Its assertions protect against row, column and out-of-range access returning the wrong shape or value.
     */
    public function test_one_dimensional_representations_have_direct_indexing(): void {
        $script = 'column = [[3], [45], ["e"]]; c = column[1]; cnested = column[1][0];'
            . ' row = [[3, 45, "e"]]; r = row[1]; rnested = row[0][1];'
            . ' flat = [3, 45, "e"]; f = flat[1];'
            . ' matrix = [[1, 2], [3, 4]]; matrixrow = matrix[1];'
            . ' nullable = [null]; validnull = nullable[0];';
        $result = (new JPScripterInterpreter($script))->runscript((object)['vars' => []]);

        $this->assertFalse($result->terminated);
        $vars = json_decode(json_encode($result->vars), true);
        foreach (['c', 'cnested', 'r', 'rnested', 'f'] as $name) {
            $this->assertSame(45, $vars[$name]);
        }
        $this->assertSame([3, 4], $vars['matrixrow']);
        $this->assertNull($vars['validnull']);
    }

    /**
     * Verify assignment keeps row and column shapes.
     *
     * This test exercises array and matrix indexing in the JPScript evaluator using the concrete fixture values below.
     * Its assertions protect against row, column and out-of-range access returning the wrong shape or value.
     */
    public function test_assignment_keeps_row_and_column_shapes(): void {
        $script = 'column = [[3], [45]]; column[1] = 7; column[0][0] = 8;'
            . ' row = [[3, 45]]; row[1] = 7; row[0][0] = 8;';
        $result = (new JPScripterInterpreter($script))->runscript((object)['vars' => []]);

        $this->assertFalse($result->terminated);
        $vars = json_decode(json_encode($result->vars), true);
        $this->assertSame([[8], [7]], $vars['column']);
        $this->assertSame([[8, 7]], $vars['row']);
    }

    /**
     * Verify out of range reads are errors.
     *
     * This test exercises array and matrix indexing in the JPScript evaluator using the concrete fixture values below.
     * Its assertions protect against row, column and out-of-range access returning the wrong shape or value.
     */
    public function test_out_of_range_reads_are_errors(): void {
        $cases = [
            'v = [1, 2]; x = v[2];',
            'v = [[1, 2]]; x = v[2];',
            'v = [[1], [2]]; x = v[2];',
            'v = [[1, 2], [3, 4]]; x = v[0][2];',
            'v = []; x = v[0];',
        ];
        foreach ($cases as $script) {
            $result = (new JPScripterInterpreter($script))->runscript((object)['vars' => []]);
            $this->assertTrue($result->terminated, $script);
            $this->assertStringContainsString('fuera de rango', $result->error, $script);
        }
    }
}
