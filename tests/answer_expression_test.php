<?php

namespace qtype_numericaljps;

defined('MOODLE_INTERNAL') || die();

global $CFG;
require_once($CFG->dirroot . '/question/type/numericaljps/JPScript/AnswerExpression.php');

/** Security and resource limits of context-free answer expressions. */
final class answer_expression_test extends \advanced_testcase {
    public function test_scalar_arithmetic_and_functions_are_evaluated(): void {
        $this->assertEqualsWithDelta(2 * M_PI,
            \JPScripter::toNumber(\JPScriptAnswerExpression::evaluateResponse('=2*pi')), 1e-12);
        $this->assertSame('5', \JPScriptAnswerExpression::toText(
            \JPScriptAnswerExpression::evaluateResponse('=sqrt(25)')));
    }

    /** @dataProvider forbidden_expression_provider */
    public function test_context_state_and_collections_are_rejected(string $expression): void {
        $this->expectException(\InvalidArgumentException::class);
        \JPScriptAnswerExpression::evaluateResponse($expression);
    }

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

    public function test_input_and_generated_text_are_limited(): void {
        try {
            \JPScriptAnswerExpression::evaluateResponse('=' . str_repeat('1', 250));
            $this->fail('An input over 250 characters was accepted.');
        } catch (\InvalidArgumentException $error) {
            $this->assertStringContainsString('250', $error->getMessage());
        }

        $this->expectException(\RuntimeException::class);
        \JPScriptAnswerExpression::evaluateResponse('=str.repeat("a", 251)');
    }

    public function test_registry_requires_a_reason_for_forbidden_functions(): void {
        $package = new class extends \JPScriptAbstractFunctionPackage {
            public function id(): string { return 'missingreason'; }
            public function definitions(): array {
                return ['probe' => ['function' => 'strlen', 'extension' => 'core',
                    'allowedinanswerexpression' => false]];
            }
            public function help(string $language): array {
                return ['probe' => ['signature' => 'probe(text)', 'description' => 'Probe.',
                    'example' => 'probe("x");', 'output' => '1']];
            }
        };
        $this->expectException(\LogicException::class);
        new \JPScriptFunctionRegistry([$package]);
    }
}
