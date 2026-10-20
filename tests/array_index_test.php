<?php
// This file is part of Moodle - https://moodle.org/.

namespace qtype_numericaljps;

defined('MOODLE_INTERNAL') || die();

global $CFG;
require_once($CFG->dirroot . '/question/type/numericaljps/JPScript/JPScripterAPI.php');

/** Tests direct and nested indexing of vectors and matrices. */
final class array_index_test extends \advanced_testcase {
    public function test_one_dimensional_representations_have_direct_indexing(): void {
        $script = 'column = [[3], [45], ["e"]]; c = column[1]; cnested = column[1][0];'
            . ' row = [[3, 45, "e"]]; r = row[1]; rnested = row[0][1];'
            . ' flat = [3, 45, "e"]; f = flat[1];'
            . ' matrix = [[1, 2], [3, 4]]; matrixrow = matrix[1];'
            . ' nullable = [null]; validnull = nullable[0];';
        $result = (new \JPScripterInterpreter($script))->runScript((object)['vars' => []]);

        $this->assertFalse($result->terminated);
        $vars = json_decode(json_encode($result->vars), true);
        foreach (['c', 'cnested', 'r', 'rnested', 'f'] as $name) {
            $this->assertSame(45, $vars[$name]);
        }
        $this->assertSame([3, 4], $vars['matrixrow']);
        $this->assertNull($vars['validnull']);
    }

    public function test_assignment_keeps_row_and_column_shapes(): void {
        $script = 'column = [[3], [45]]; column[1] = 7; column[0][0] = 8;'
            . ' row = [[3, 45]]; row[1] = 7; row[0][0] = 8;';
        $result = (new \JPScripterInterpreter($script))->runScript((object)['vars' => []]);

        $this->assertFalse($result->terminated);
        $vars = json_decode(json_encode($result->vars), true);
        $this->assertSame([[8], [7]], $vars['column']);
        $this->assertSame([[8, 7]], $vars['row']);
    }

    public function test_out_of_range_reads_are_errors(): void {
        foreach ([
            'v = [1, 2]; x = v[2];',
            'v = [[1, 2]]; x = v[2];',
            'v = [[1], [2]]; x = v[2];',
            'v = [[1, 2], [3, 4]]; x = v[0][2];',
            'v = []; x = v[0];',
        ] as $script) {
            $result = (new \JPScripterInterpreter($script))->runScript((object)['vars' => []]);
            $this->assertTrue($result->terminated, $script);
            $this->assertStringContainsString('fuera de rango', $result->error, $script);
        }
    }
}
