<?php
// This file is part of Moodle - https://moodle.org/.

namespace qtype_numericaljps;

defined('MOODLE_INTERNAL') || die();

global $CFG;
require_once($CFG->dirroot . '/question/type/numericaljps/JPScript/JPScripterAPI.php');

/** Arithmetic in object literals and non-exported var declarations. */
final class var_declaration_test extends \advanced_testcase {
    public function test_object_values_evaluate_addition_and_subtraction(): void {
        $script = 'objeto = {valor: 10-5, suma: 10+5, valor1: pow(10,5), valor2: 23*2, '
            . 'anidado: 10-(3+2), cientifico: 1.2E-3, complejo: 10-5i};';
        $result = (new \JPScripterInterpreter($script))->runScript((object)['vars' => []]);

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

    public function test_var_is_available_during_execution_but_not_exported(): void {
        $script = 'var base = 10-5; var factor; factor = 2; '
            . 'resultado = base * factor; objeto = {copia: base}; '
            . 'for (var indice = 0; indice < 2; indice++) { resultado += 1; }';
        $result = (new \JPScripterInterpreter($script))->runScript((object)['vars' => []]);

        $this->assertFalse($result->terminated);
        $vars = json_decode(json_encode($result->vars), true);
        $this->assertSame(12, $vars['resultado']);
        $this->assertSame(['copia' => 5], $vars['objeto']);
        $this->assertArrayNotHasKey('base', $vars);
        $this->assertArrayNotHasKey('factor', $vars);
        $this->assertArrayNotHasKey('indice', $vars);
    }

    public function test_var_is_absent_from_context_outputvars(): void {
        $context = new jpscontext();
        $context->script = 'var temporal = 10-5; resultado = temporal * 2;';
        $executed = (new jpscripter($context))->run_script();
        $vars = json_decode(json_encode($executed->outputvars), true);

        $this->assertArrayNotHasKey('temporal', $vars);
        $this->assertSame(10, $vars['resultado']);
    }

    public function test_var_inside_function_does_not_remove_global_of_same_name(): void {
        $script = 'valor = 7; func local() { var valor = 9; return valor; } resultado = local();';
        $result = (new \JPScripterInterpreter($script))->runScript((object)['vars' => []]);

        $this->assertFalse($result->terminated);
        $vars = json_decode(json_encode($result->vars), true);
        $this->assertSame(7, $vars['valor']);
        $this->assertSame(9, $vars['resultado']);
    }

    public function test_var_is_removed_on_halt_and_runtime_error(): void {
        foreach (['halt("stop");', 'missing();'] as $ending) {
            $script = 'var temporal = 4; resultado = temporal+1; ' . $ending;
            $result = (new \JPScripterInterpreter($script))->runScript((object)['vars' => []]);

            $this->assertTrue($result->terminated);
            $vars = json_decode(json_encode($result->vars), true);
            $this->assertSame(5, $vars['resultado']);
            $this->assertArrayNotHasKey('temporal', $vars);
        }
    }

    public function test_var_requires_a_name(): void {
        $this->expectException(\RuntimeException::class);
        new \JPScripterInterpreter('var = 3;');
    }

}
