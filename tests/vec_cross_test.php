<?php
// This file is part of Moodle - https://moodle.org/.

namespace qtype_numericaljps;

defined('MOODLE_INTERNAL') || die();

global $CFG;
require_once($CFG->dirroot . '/question/type/numericaljps/JPScript/JPScripterAPI.php');

/** Tests for the cross product builtin. */
final class vec_cross_test extends \basic_testcase {
    public function test_orientations_and_order(): void {
        foreach ([
            [[1, 0, 0], [0, 1, 0], [0, 0, 1]],
            [[[0, 1, 0]], [[1], [0], [0]], [0, 0, -1]],
            [[1, 2, 3], [2, 4, 6], [0, 0, 0]],
        ] as [$x, $y, $expected]) {
            $result = \BuiltinFunctions::vec_cross($x, $y);
            $this->assertEquals($expected, \JPScripter::toNumber($result));
        }
    }

    public function test_complex_vector_in_interpreter(): void {
        $script = 'v = vec.cross([1i, 0, 0], [0, 1, 0]);';
        $result = (new \JPScripterInterpreter($script))->runScript((object)['vars' => []]);
        $this->assertFalse($result->terminated);
        $this->assertNull($result->error ?? null);
        $this->assertEquals(0, $result->vars['v'][2]->getReal());
        $this->assertEquals(1, $result->vars['v'][2]->getIm());
    }

    public function test_invalid_vectors_are_rejected(): void {
        foreach ([[], [1, 2], [1, 2, 3, 4], [[1, 2], [3, 4]], [[1], [2, 3], [4]],
                [1, '2', 3], [1, INF, 3], [1, null, 3]] as $invalid) {
            try {
                \BuiltinFunctions::vec_cross($invalid, [1, 2, 3]);
                $this->fail('Invalid vector was accepted.');
            } catch (\InvalidArgumentException $e) {
                $this->assertStringContainsString('vec.cross', $e->getMessage());
            }
        }
    }
}
