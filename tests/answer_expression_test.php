<?php
// This file is part of Moodle - https://moodle.org/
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

use qtype_numericaljps\jpscript\JPScriptAbstractFunctionPackage;
use qtype_numericaljps\jpscript\JPScriptAnswerExpression;
use qtype_numericaljps\jpscript\JPScriptFunctionRegistry;
use qtype_numericaljps\jpscript\JPScripter;

defined('MOODLE_INTERNAL') || die();

global $CFG;
require_once($CFG->dirroot . '/question/type/numericaljps/JPScript/AnswerExpression.php');

#[\PHPUnit\Framework\Attributes\CoversClass(JPScriptAnswerExpression::class)]
/**
 *  Security and resource limits of context-free answer expressions.
 *
 * @copyright 2026 Juan Pablo de Castro
 *
 * @license http://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later
 *
 * @package qtype_numericaljps
 * @covers \qtype_numericaljps\jpscript\JPScriptAnswerExpression
 */
final class answer_expression_test extends \advanced_testcase {
    /**
     * Verify scalar arithmetic and functions are evaluated.
     *
     * This test exercises the restricted answer-expression evaluator using the concrete fixture values below.
     * Its assertions protect against student expressions escaping the scalar-only sandbox or bypassing size and
     * function limits.
     */
    public function test_scalar_arithmetic_and_functions_are_evaluated(): void {
        $this->assertEqualsWithDelta(
            2 * M_PI,
            JPScripter::tonumber(JPScriptAnswerExpression::evaluateresponse('=2*pi')),
            1e-12
        );
        $this->assertSame('5', JPScriptAnswerExpression::totext(
            JPScriptAnswerExpression::evaluateresponse('=sqrt(25)')
        ));
    }

    #[\PHPUnit\Framework\Attributes\DataProvider('forbidden_expression_provider')]
    /**
     * Verify context state and collections are rejected.
     *
     * This test exercises the restricted answer-expression evaluator using the concrete fixture values below.
     * Its assertions protect against student expressions escaping the scalar-only sandbox or bypassing size and
     * function limits.
     * @dataProvider forbidden_expression_provider
     */
    public function test_context_state_and_collections_are_rejected(string $expression): void {
        $this->expectException(\InvalidArgumentException::class);
        JPScriptAnswerExpression::evaluateresponse($expression);
    }

    /**
     * Provide expressions that must be excluded from answers.
     */
    public static function forbidden_expression_provider(): array {
        return [
            'variable' => ['=secret + 1'],
            'array' => ['=[1, 2]'],
            'object' => ['={value: 1}'],
            'random' => ['=random(1, 10)'],
            'attachment' => ['=data.load("scores.csv")'],
            'second statement' => ['=2 + 2; 3 + 3'],
        ];
    }

    /**
     * Verify input and generated text are limited.
     *
     * This test exercises the restricted answer-expression evaluator using the concrete fixture values below.
     * Its assertions protect against student expressions escaping the scalar-only sandbox or bypassing size and
     * function limits.
     */
    public function test_input_and_generated_text_are_limited(): void {
        try {
            JPScriptAnswerExpression::evaluateresponse('=' . str_repeat('1', 250));
            $this->fail('An input over 250 characters was accepted.');
        } catch (\InvalidArgumentException $error) {
            $this->assertStringContainsString('250', $error->getMessage());
        }

        $this->expectException(\RuntimeException::class);
        JPScriptAnswerExpression::evaluateresponse('=str.repeat("a", 251)');
    }

    /**
     * Verify registry requires a reason for forbidden functions.
     *
     * This test exercises the restricted answer-expression evaluator using the concrete fixture values below.
     * Its assertions protect against student expressions escaping the scalar-only sandbox or bypassing size and
     * function limits.
     */
    public function test_registry_requires_a_reason_for_forbidden_functions(): void {
        $package = new class extends JPScriptAbstractFunctionPackage {
            /**
             * Return this package's registry identifier.
             */
            public function id(): string {
                return 'missingreason';
            }

            /**
             * Describe the probe function for registration.
             */
            public function definitions(): array {
                return ['probe' => ['function' => 'strlen', 'extension' => 'core',
                    'allowedinanswerexpression' => false]];
            }
            /**
             * Return user-facing help metadata for the probe.
             */
            public function help(string $language): array {
                return ['probe' => ['signature' => 'probe(text)', 'description' => 'Probe.',
                    'example' => 'probe("x");', 'output' => '1']];
            }
        };
        $this->expectException(\LogicException::class);
        new JPScriptFunctionRegistry([$package]);
    }
}
