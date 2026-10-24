<?php
// This file is part of Moodle - https://moodle.org/.

namespace qtype_numericaljps;

defined('MOODLE_INTERNAL') || die();

global $CFG;
require_once($CFG->dirroot . '/question/type/numericaljps/JPScript/JPScripterAPI.php');

/** Tests for integer conversion helpers in the math package. */
final class math_base_conversion_test extends \advanced_testcase {
    public function test_base_conversion_functions_run_from_jpscript(): void {
        $result = (new \JPScripterInterpreter(
            'binary = math.toBaseString(13, 2, 8); hex = math.toBaseString(255, 16); ' .
            'decimal = math.parseBaseInt("ff", 16); negative = math.parseBaseInt("-101", 2);'
        ))->runScript((object)['vars' => []]);

        $this->assertFalse($result->terminated, $result->error ?? '');
        $this->assertSame('00001101', $result->vars['binary']);
        $this->assertSame('ff', $result->vars['hex']);
        $this->assertSame(255.0, \JPScripter::toNumber($result->vars['decimal']));
        $this->assertSame(-5.0, \JPScripter::toNumber($result->vars['negative']));
    }

    public function test_conversion_handles_sign_and_native_integer_limits(): void {
        $minimum = \JPScriptPhpMathPackage::toBaseString(PHP_INT_MIN, 16);
        $this->assertSame(PHP_INT_MIN, \JPScriptPhpMathPackage::parseBaseInt($minimum, 16));
        $this->assertSame('-00000101', \JPScriptPhpMathPackage::toBaseString(-5, 2, 8));
        $this->assertSame(PHP_INT_MAX, \JPScriptPhpMathPackage::parseBaseInt((string)PHP_INT_MAX, 10));
    }

    public function test_parser_rejects_invalid_digits_bases_and_overflow(): void {
        foreach ([['102', 2], ['1', 1], ['1', 37], [(string)PHP_INT_MAX . '0', 10]] as [$text, $base]) {
            try {
                \JPScriptPhpMathPackage::parseBaseInt($text, $base);
                $this->fail('Expected invalid integer/base to raise an error.');
            } catch (\InvalidArgumentException $exception) {
                $this->assertNotSame('', $exception->getMessage());
            }
        }
    }
}
