<?php
// This file is part of Moodle - https://moodle.org/.

namespace qtype_numericaljps;

defined('MOODLE_INTERNAL') || die();

global $CFG;
require_once($CFG->dirroot . '/question/type/numericaljps/JPScript/JPScripterAPI.php');

/** Tests JPScript's ^ exponentiation operator and its precedence. */
final class power_operator_test extends \basic_testcase {
    public function test_power_precedence_and_associativity(): void {
        $script = 'right = 2^3^2; negative = -2^2; grouped = (-2)^2; '
            . 'negative_exponent = 2^-2; product = 3*2^2;';
        $result = (new \JPScripterInterpreter($script))->runScript((object)['vars' => []]);

        $this->assertFalse($result->terminated, $result->error ?? '');
        $this->assertSame(512.0, $result->vars['right']->getReal());
        $this->assertSame(-4.0, $result->vars['negative']->getReal());
        $this->assertEqualsWithDelta(4.0, $result->vars['grouped']->getReal(), 1.0e-12);
        $this->assertEqualsWithDelta(0.25, $result->vars['negative_exponent']->getReal(), 1.0e-12);
        $this->assertSame(12.0, $result->vars['product']->getReal());
    }
}
