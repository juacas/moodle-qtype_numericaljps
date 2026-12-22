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
 *  Arithmetic in object literals and non-exported var declarations.
 *
 * @copyright 2026 Juan Pablo de Castro
 *
 * @license http://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later
 *
 * @package qtype_numericaljps
 * @covers \qtype_numericaljps\jpscript\JPScripterInterpreter
 */
final class var_declaration_test extends \advanced_testcase {
    /**
     * Verify object values evaluate addition and subtraction.
     *
     * This test exercises the non-exported `var` declaration lifecycle using the concrete fixture values below.
     * Its assertions protect against temporary variables leaking into output or shadowing globals incorrectly.
     */
    public function test_object_values_evaluate_addition_and_subtraction(): void {
        $script = 'objeto = {valor: 10-5, suma: 10+5, valor1: pow(10,5), valor2: 23*2, '
            . 'anidado: 10-(3+2), cientifico: 1.2E-3, complejo: 10-5i};';
        $result = (new JPScripterInterpreter($script))->runscript((object)['vars' => []]);

        $this->assertFalse($result->terminated);
        $vars = json_decode(json_encode($result->vars), true);
        $this->assertSame(5, $vars['objeto']['valor']);
        $this->assertSame(15, $vars['objeto']['suma']);
        $this->assertEqualsWithDelta(100000, $vars['objeto']['valor1'], 0.000001);
        $this->assertSame(46, $vars['objeto']['valor2']);
        $this->assertSame(5, $vars['objeto']['anidado']);
        $this->assertEqualsWithDelta(0.0012, $vars['objeto']['cientifico'], 0.00000001);
        $this->assertSame('10-5i', $vars['objeto']['complejo']);
    }

    /**
     * Verify var is available during execution but not exported.
     *
     * This test exercises the non-exported `var` declaration lifecycle using the concrete fixture values below.
     * Its assertions protect against temporary variables leaking into output or shadowing globals incorrectly.
     */
    public function test_var_is_available_during_execution_but_not_exported(): void {
        $script = 'var base = 10-5; var factor; factor = 2; '
            . 'resultado = base * factor; objeto = {copia: base}; '
            . 'for (var indice = 0; indice < 2; indice++) { resultado += 1; }';
        $result = (new JPScripterInterpreter($script))->runscript((object)['vars' => []]);

        $this->assertFalse($result->terminated);
        $vars = json_decode(json_encode($result->vars), true);
        $this->assertSame(12, $vars['resultado']);
        $this->assertSame(['copia' => 5], $vars['objeto']);
        $this->assertArrayNotHasKey('base', $vars);
        $this->assertArrayNotHasKey('factor', $vars);
        $this->assertArrayNotHasKey('indice', $vars);
    }

    /**
     * Verify var is absent from context outputvars.
     *
     * This test exercises the non-exported `var` declaration lifecycle using the concrete fixture values below.
     * Its assertions protect against temporary variables leaking into output or shadowing globals incorrectly.
     */
    public function test_var_is_absent_from_context_outputvars(): void {
        $context = new jpscontext();
        $context->script = 'var temporal = 10-5; resultado = temporal * 2;';
        $executed = (new jpscripter($context))->run_script();
        $vars = json_decode(json_encode($executed->outputvars), true);

        $this->assertArrayNotHasKey('temporal', $vars);
        $this->assertSame(10, $vars['resultado']);
    }

    /**
     * Verify var inside function does not remove global of same name.
     *
     * This test exercises the non-exported `var` declaration lifecycle using the concrete fixture values below.
     * Its assertions protect against temporary variables leaking into output or shadowing globals incorrectly.
     */
    public function test_var_inside_function_does_not_remove_global_of_same_name(): void {
        $script = 'valor = 7; func local() { var valor = 9; return valor; } resultado = local();';
        $result = (new JPScripterInterpreter($script))->runscript((object)['vars' => []]);

        $this->assertFalse($result->terminated);
        $vars = json_decode(json_encode($result->vars), true);
        $this->assertSame(7, $vars['valor']);
        $this->assertSame(9, $vars['resultado']);
    }

    /**
     * Verify var is removed on halt and runtime error.
     *
     * This test exercises the non-exported `var` declaration lifecycle using the concrete fixture values below.
     * Its assertions protect against temporary variables leaking into output or shadowing globals incorrectly.
     */
    public function test_var_is_removed_on_halt_and_runtime_error(): void {
        foreach (['halt("stop");', 'missing();'] as $ending) {
            $script = 'var temporal = 4; resultado = temporal+1; ' . $ending;
            $result = (new JPScripterInterpreter($script))->runscript((object)['vars' => []]);

            $this->assertTrue($result->terminated);
            $vars = json_decode(json_encode($result->vars), true);
            $this->assertSame(5, $vars['resultado']);
            $this->assertArrayNotHasKey('temporal', $vars);
        }
    }

    /**
     * Verify var requires a name.
     *
     * This test exercises the non-exported `var` declaration lifecycle using the concrete fixture values below.
     * Its assertions protect against temporary variables leaking into output or shadowing globals incorrectly.
     */
    public function test_var_requires_a_name(): void {
        $this->expectException(\RuntimeException::class);
        new JPScripterInterpreter('var = 3;');
    }
}
