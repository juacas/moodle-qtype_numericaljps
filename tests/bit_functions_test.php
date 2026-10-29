<?php
// This file is part of Moodle - https://moodle.org/.

namespace qtype_numericaljps;

defined('MOODLE_INTERNAL') || die();

global $CFG;
require_once($CFG->dirroot . '/question/type/numericaljps/JPScript/JPScripterAPI.php');

/** Bitwise operations and their numeric conversion in JPScript. */
final class bit_functions_test extends \basic_testcase {
    public function test_signed_bitwise_functions(): void {
        $script = 'a = bit.and(12,10); b = bit.or(12,10); c = bit.xor(12,10); '
            . 'd = bit.not(12); mask = bit.and(bit.not(12),255); '
            . 'negative = bit.and(-1,10); zero = bit.xor(0,0);';
        $result = (new \JPScripterInterpreter($script))->runScript((object)['vars' => []]);
        $this->assertFalse($result->terminated, $result->error ?? '');
        foreach (['a' => 8.0, 'b' => 14.0, 'c' => 6.0, 'd' => -13.0,
                'mask' => 243.0, 'negative' => 10.0, 'zero' => 0.0] as $name => $expected) {
            $this->assertSame($expected, $result->vars[$name]->toNumber(), $name);
        }
    }

    public function test_rejects_nonintegers_and_values_that_cannot_be_preserved(): void {
        foreach (['bit.and(1.5,1)', 'bit.or(1,1i)', 'bit.xor(9007199254740992,0)',
                'bit.not(9007199254740991)'] as $expression) {
            $result = (new \JPScripterInterpreter('value = ' . $expression . ';'))
                ->runScript((object)['vars' => []]);
            $this->assertTrue($result->terminated, $expression);
            $this->assertNotEmpty($result->error, $expression);
        }
    }
}
