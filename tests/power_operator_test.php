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
 *  Tests JPScript's ^ exponentiation operator and its precedence.
 *
 * @copyright 2026 Juan Pablo de Castro
 *
 * @license http://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later
 *
 * @package qtype_numericaljps
 * @covers \qtype_numericaljps\jpscript\JPScripterInterpreter
 */
final class power_operator_test extends \basic_testcase {
    /**
     * Verify power precedence and associativity.
     *
     * This test exercises the JPScript parser and numeric evaluator for the `^` operator using the concrete fixture
     * values below.
     * Its assertions protect against operator precedence or Complex-number power semantics changing silently.
     */
    public function test_power_precedence_and_associativity(): void {
        $script = 'right = 2^3^2; negative = -2^2; grouped = (-2)^2; '
            . 'negative_exponent = 2^-2; product = 3*2^2;';
        $result = (new JPScripterInterpreter($script))->runscript((object)['vars' => []]);

        $this->assertFalse($result->terminated, $result->error ?? '');
        $this->assertSame(512.0, $result->vars['right']->getreal());
        $this->assertSame(-4.0, $result->vars['negative']->getreal());
        $this->assertEqualsWithDelta(4.0, $result->vars['grouped']->getreal(), 1.0e-12);
        $this->assertEqualsWithDelta(0.25, $result->vars['negative_exponent']->getreal(), 1.0e-12);
        $this->assertSame(12.0, $result->vars['product']->getreal());
    }

    /**
     * Verify power function and operator share real and complex semantics.
     *
     * This test exercises the JPScript parser and numeric evaluator for the `^` operator using the concrete fixture
     * values below.
     * Its assertions protect against operator precedence or Complex-number power semantics changing silently.
     */
    public function test_power_function_and_operator_share_real_and_complex_semantics(): void {
        $script = 'a = 2^4; b = pow(2,4); c = intdiv(226, pow(2,4)); '
            . 'd = pow(-2,3); negexp = (-2)^-2; f = pow(1+1i,4); g = (1+1i)^-2; '
            . 'h = pow(-4,0.5); root = (-4)^0.5; j = math.pow(2,4); k = 0^3; '
            . 'complexfunc = pow(1+1i,1+1i); complexop = (1+1i)^(1+1i); '
            . 'quotient = intdiv(226,2^4); zeropower = pow(5,0); realroot = pow(9,0.5);';
        $result = (new JPScripterInterpreter($script))->runscript((object)['vars' => []]);
        $this->assertFalse($result->terminated, $result->error ?? '');
        $this->assertSame(16.0, $result->vars['a']->tonumber());
        $this->assertSame(16.0, $result->vars['b']->tonumber());
        $this->assertSame(14.0, $result->vars['c']->tonumber());
        $this->assertSame(-8.0, $result->vars['d']->tonumber());
        $this->assertSame(0.25, $result->vars['negexp']->tonumber());
        $this->assertSame(-4.0, $result->vars['f']->tonumber());
        $this->assertSame(0.0, $result->vars['g']->getreal());
        $this->assertSame(-0.5, $result->vars['g']->getim());
        $this->assertEqualsWithDelta(2.0, $result->vars['h']->getim(), 1.0e-12);
        $this->assertEqualsWithDelta($result->vars['h']->getreal(), $result->vars['root']->getreal(), 1.0e-12);
        $this->assertEqualsWithDelta($result->vars['h']->getim(), $result->vars['root']->getim(), 1.0e-12);
        $this->assertSame(16.0, $result->vars['j']->tonumber());
        $this->assertSame(0.0, $result->vars['k']->tonumber());
        $this->assertEqualsWithDelta($result->vars['complexfunc']->getreal(), $result->vars['complexop']->getreal(), 1.0e-12);
        $this->assertEqualsWithDelta($result->vars['complexfunc']->getim(), $result->vars['complexop']->getim(), 1.0e-12);
        $this->assertSame(14.0, $result->vars['quotient']->tonumber());
        $this->assertSame(1.0, $result->vars['zeropower']->tonumber());
        $this->assertSame(3.0, $result->vars['realroot']->tonumber());
    }

    /**
     * Verify zero power indeterminacy and negative exponents report errors.
     *
     * This test exercises the JPScript parser and numeric evaluator for the `^` operator using the concrete fixture
     * values below.
     * Its assertions protect against operator precedence or Complex-number power semantics changing silently.
     */
    public function test_zero_power_indeterminacy_and_negative_exponents_report_errors(): void {
        $cases = [
            '0^0', 'pow(0,0)', 'math.pow(0,0)', '0^-1', 'pow(0,-1)', 'math.pow(0,-1)',
            'pow(0,1i)',
        ];
        foreach ($cases as $expression) {
            $result = (new JPScripterInterpreter('value = ' . $expression . ';'))
                ->runscript((object)['vars' => []]);
            $this->assertTrue($result->terminated, $expression);
            $this->assertStringContainsString(in_array($expression, ['0^0', 'pow(0,0)', 'math.pow(0,0)']) ?
                'indeterminate' : 'Zero cannot', $result->error, $expression);
        }
    }
}
