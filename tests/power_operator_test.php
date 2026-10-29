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

    public function test_power_function_and_operator_share_real_and_complex_semantics(): void {
        $script = 'a = 2^4; b = pow(2,4); c = intdiv(226, pow(2,4)); '
            . 'd = pow(-2,3); negexp = (-2)^-2; f = pow(1+1i,4); g = (1+1i)^-2; '
            . 'h = pow(-4,0.5); root = (-4)^0.5; j = math.pow(2,4); k = 0^3; '
            . 'complexfunc = pow(1+1i,1+1i); complexop = (1+1i)^(1+1i); '
            . 'quotient = intdiv(226,2^4); zeropower = pow(5,0); realroot = pow(9,0.5);';
        $result = (new \JPScripterInterpreter($script))->runScript((object)['vars' => []]);
        $this->assertFalse($result->terminated, $result->error ?? '');
        $this->assertSame(16.0, $result->vars['a']->toNumber());
        $this->assertSame(16.0, $result->vars['b']->toNumber());
        $this->assertSame(14.0, $result->vars['c']->toNumber());
        $this->assertSame(-8.0, $result->vars['d']->toNumber());
        $this->assertSame(0.25, $result->vars['negexp']->toNumber());
        $this->assertSame(-4.0, $result->vars['f']->toNumber());
        $this->assertSame(0.0, $result->vars['g']->getReal());
        $this->assertSame(-0.5, $result->vars['g']->getIm());
        $this->assertEqualsWithDelta(2.0, $result->vars['h']->getIm(), 1.0e-12);
        $this->assertEqualsWithDelta($result->vars['h']->getReal(), $result->vars['root']->getReal(), 1.0e-12);
        $this->assertEqualsWithDelta($result->vars['h']->getIm(), $result->vars['root']->getIm(), 1.0e-12);
        $this->assertSame(16.0, $result->vars['j']->toNumber());
        $this->assertSame(0.0, $result->vars['k']->toNumber());
        $this->assertEqualsWithDelta($result->vars['complexfunc']->getReal(), $result->vars['complexop']->getReal(), 1.0e-12);
        $this->assertEqualsWithDelta($result->vars['complexfunc']->getIm(), $result->vars['complexop']->getIm(), 1.0e-12);
        $this->assertSame(14.0, $result->vars['quotient']->toNumber());
        $this->assertSame(1.0, $result->vars['zeropower']->toNumber());
        $this->assertSame(3.0, $result->vars['realroot']->toNumber());
    }

    public function test_zero_power_indeterminacy_and_negative_exponents_report_errors(): void {
        foreach (['0^0', 'pow(0,0)', 'math.pow(0,0)', '0^-1', 'pow(0,-1)', 'math.pow(0,-1)',
                'pow(0,1i)'] as $expression) {
            $result = (new \JPScripterInterpreter('value = ' . $expression . ';'))
                ->runScript((object)['vars' => []]);
            $this->assertTrue($result->terminated, $expression);
            $this->assertStringContainsString(in_array($expression, ['0^0', 'pow(0,0)', 'math.pow(0,0)']) ?
                'indeterminate' : 'Zero cannot', $result->error, $expression);
        }
    }
}
