<?php
// This file is part of Moodle - https://moodle.org/.

namespace qtype_numericaljps;

defined('MOODLE_INTERNAL') || die();

global $CFG;
require_once($CFG->dirroot . '/question/type/numericaljps/JPScript/JPScripterAPI.php');

/** Tests for the determinant builtin. */
final class vec_det_test extends \basic_testcase {
    public function test_real_determinants_and_pivoting(): void {
        foreach ([
            [[5], 5],
            [[[7]], 7],
            [[[1, 2], [3, 4]], -2],
            [[[0, 2], [3, 4]], -6],
            [[[1, 2, 3], [0, 1, 4], [5, 6, 0]], 1],
            [[[1, 2], [2, 4]], 0],
        ] as [$matrix, $expected]) {
            $result = \BuiltinFunctions::vec_det($matrix);
            $this->assertEqualsWithDelta($expected, $result->getReal(), 1e-10);
            $this->assertEqualsWithDelta(0, $result->getIm(), 1e-10);
        }
    }

    public function test_complex_determinant_via_interpreter(): void {
        $script = 'd = vec.det([[1 + 1i, 2], [3, 4 - 1i]]);';
        $result = (new \JPScripterInterpreter($script))->runScript((object)['vars' => []]);
        $this->assertFalse($result->terminated);
        $this->assertNull($result->error ?? null);
        $this->assertEqualsWithDelta(-1, $result->vars['d']->getReal(), 1e-10);
        $this->assertEqualsWithDelta(3, $result->vars['d']->getIm(), 1e-10);
    }

    public function test_invalid_arguments_are_rejected(): void {
        foreach ([[], [[]], [1, 2], [[1, 2], [3]], [[1, 2, 3], [4, 5, 6]],
                [[1, '2'], [3, 4]], [[INF]], [[null]]] as $matrix) {
            try {
                \BuiltinFunctions::vec_det($matrix);
                $this->fail('Invalid matrix was accepted.');
            } catch (\InvalidArgumentException $e) {
                $this->assertStringContainsString('vec.det', $e->getMessage());
            }
        }
    }
}
