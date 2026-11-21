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

defined('MOODLE_INTERNAL') || die();

require_once(__DIR__ . '/../classes/jpscript_mathjs_compiler.php');

/**
 *  Tests conversion of the expression-only JPScript function subset to Math.js.
 *
 * @copyright 2026 Juan Pablo de Castro
 *
 * @license http://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later
 *
 * @package qtype_numericaljps
 * @covers \qtype_numericaljps\jpscript_mathjs_compiler
 */
#[\PHPUnit\Framework\Attributes\CoversClass(\qtype_numericaljps\jpscript_mathjs_compiler::class)]
final class mathjs_function_compiler_test extends \basic_testcase {
    /**
     * Verify converts return expressions and conditional return chains.
     *
     * This test exercises conversion of supported JPScript function AST nodes into plot definitions using the concrete
     * fixture values below.
     * Its assertions protect against MathPlot accepting unsupported functions or losing convertible definitions.
     */
    public function test_converts_return_expressions_and_conditional_return_chains(): void {
        $script = 'func pulse(t) { if (t < 0) { return 0; } else if (t < Ts) { return Ao*t/Ts; } return 0; }'
            . 'func signal(t) { return gain*pulse(t); }';
        $compiler = new jpscript_mathjs_compiler($script);
        $compiled = $compiler->compile_for_plot(['piecewiseFunctions' => [['expr' => 'signal(x)']]]);

        $this->assertSame([
            'pulse(t) = ((t < 0) ? 0 : ((t < Ts) ? ((Ao * t) / Ts) : 0))',
            'signal(t) = (gain * pulse(t))',
        ], array_values($compiled));
        $this->assertEqualsCanonicalizing(['Ts', 'Ao', 'gain'], $compiler->variables_for_plot([
            'piecewiseFunctions' => [['expr' => 'signal(x)']],
        ]));
    }

    /**
     * Verify marks unsupported function with a compile error comment.
     *
     * This test exercises conversion of supported JPScript function AST nodes into plot definitions using the concrete
     * fixture values below.
     * Its assertions protect against MathPlot accepting unsupported functions or losing convertible definitions.
     */
    public function test_marks_unsupported_function_with_a_compile_error_comment(): void {
        $compiler = new jpscript_mathjs_compiler('func iterative(x) { var temp = x; return temp; }');
        $compiled = $compiler->compile_for_plot(['piecewiseFunctions' => [['expr' => 'iterative(x)']]]);

        $this->assertCount(1, $compiled);
        $this->assertStringStartsWith('// Error de compilación en iterative:', array_values($compiled)[0]);
    }

    /**
     * Verify lists all supported functions for the initial editor panel.
     *
     * This test exercises conversion of supported JPScript function AST nodes into plot definitions using the concrete
     * fixture values below.
     * Its assertions protect against MathPlot accepting unsupported functions or losing convertible definitions.
     */
    public function test_lists_all_supported_functions_for_the_initial_editor_panel(): void {
        $script = <<<'JPS'
func Q(x) {
    return exp(-x^2 / 2) / (x * sqrt(2 * pi));
}
func ff(t) {
    if (t < 0) { return 0; }
    else if (t < Ts / 2) { return Ao * 2 * t / Ts; }
    else if (t < Ts) { return Ao * 2 * (Ts - t) / Ts; }
    return 0;
}
func f2(t) {
    if (t < 0) { return 0; }
    else if (t < Ts / 2) { return Ao; }
    else if (t < Ts) { return -Ao; }
    return 0;
}
func f1(t) {
    if (t < 0) { return 0; }
    else if (t < Ts) { return Ao; }
    return 0;
}
func s(t) {
    return d * (s11 * f1(t) + s12 * f2(t) + s01 * f1(t - Ts) + s02 * f2(t - Ts)
        + s31 * f1(t - 2 * Ts) + s32 * f2(t - 2 * Ts)
        + s21 * f1(t - 3 * Ts) + s22 * f2(t - 3 * Ts));
}
func smilis(t) {
    return s(t / 1000) / A0;
}
JPS;

        $compiled = (new jpscript_mathjs_compiler($script))->compile_all();

        $this->assertCount(6, $compiled);
        $this->assertSame(['Q', 'ff', 'f2', 'f1', 's', 'smilis'], array_map(
            static fn($definition) => strstr($definition, '(', true),
            $compiled
        ));
        $this->assertStringContainsString('smilis(t) = ', $compiled[5]);
        $this->assertStringNotContainsString('// Error de compilación', implode("\n", $compiled));
    }
}
