<?php
// This file is part of Moodle - https://moodle.org/.

namespace qtype_numericaljps;

defined('MOODLE_INTERNAL') || die();

global $CFG;
require_once($CFG->dirroot . '/question/type/numericaljps/JPScript/JPScripterAPI.php');

/** Tests the vec.size JPScript builtin. */
final class vec_size_test extends \advanced_testcase {
    public function test_vector_and_matrix_dimensions(): void {
        $this->assertSame([1, 3], \BuiltinFunctions::vec_size([1, 2, 3]));
        $this->assertSame([1, 3], \BuiltinFunctions::vec_size([[1, 2, 3]]));
        $this->assertSame([3, 1], \BuiltinFunctions::vec_size([[1], [2], [3]]));
        $this->assertSame([2, 2], \BuiltinFunctions::vec_size([[1, 2], [3, 4]]));
        $this->assertSame([0, 0], \BuiltinFunctions::vec_size([]));
        $this->assertSame([1, 0], \BuiltinFunctions::vec_size([[]]));
    }

    public function test_function_is_available_to_scripts(): void {
        $script = 'row = vec.size([1, 2, 3]); col = vec.size([[1], [2], [3]]);';
        $result = (new \JPScripterInterpreter($script))->runScript((object)['vars' => []]);
        $this->assertFalse($result->terminated);
        $this->assertSame([1.0, 3.0], \JPScripter::toNumber($result->vars['row']));
        $this->assertSame([3.0, 1.0], \JPScripter::toNumber($result->vars['col']));
    }

    public function test_irregular_matrix_is_rejected(): void {
        $this->expectException(\InvalidArgumentException::class);
        \BuiltinFunctions::vec_size([[1, 2], [3]]);
    }
}
