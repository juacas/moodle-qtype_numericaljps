<?php
// This file is part of Moodle - https://moodle.org/.

namespace qtype_numericaljps;

defined('MOODLE_INTERNAL') || die();

global $CFG;
require_once($CFG->dirroot . '/question/type/numericaljps/JPScript/JPScripterAPI.php');

/** Statistics over numeric series exposed in the JPScript vec namespace. */
final class vector_statistics_test extends \basic_testcase {
    public function test_statistics_return_complex_values_and_use_population_defaults(): void {
        $script = 'values = [1, 2, 3, 4]; mean = vec.mean(values); median = vec.median(values); '
            . 'variance = vec.variance(values); stddev = vec.stddev(values); '
            . 'samplevariance = vec.variance(values, true); samplestddev = vec.stddev(values, true); '
            . 'minimum = vec.min(values); maximum = vec.max(values);';
        $result = (new \JPScripterInterpreter($script))->runScript((object)['vars' => []]);

        $this->assertFalse($result->terminated, $result->error ?? '');
        foreach (['mean', 'median', 'variance', 'stddev', 'samplevariance', 'samplestddev', 'minimum', 'maximum'] as $name) {
            $this->assertInstanceOf(\Complex::class, $result->vars[$name]);
        }
        $this->assertSame(2.5, $result->vars['mean']->toNumber());
        $this->assertSame(2.5, $result->vars['median']->toNumber());
        $this->assertSame(1.25, $result->vars['variance']->toNumber());
        $this->assertEqualsWithDelta(sqrt(1.25), $result->vars['stddev']->toNumber(), 1e-12);
        $this->assertSame(5 / 3, $result->vars['samplevariance']->toNumber());
        $this->assertEqualsWithDelta(sqrt(5 / 3), $result->vars['samplestddev']->toNumber(), 1e-12);
        $this->assertSame(1.0, $result->vars['minimum']->toNumber());
        $this->assertSame(4.0, $result->vars['maximum']->toNumber());
    }

    public function test_statistics_reject_empty_complex_and_nested_series(): void {
        foreach ([
            ['script' => 'v = vec.mean([]);', 'message' => 'serie no vacía'],
            ['script' => 'v = vec.median([[1, 2]]);', 'message' => 'elemento 0 no válido'],
            ['script' => 'v = vec.stddev([1+2i]);', 'message' => 'non-zero imaginary part'],
            ['script' => 'v = vec.variance([1], true);', 'message' => 'al menos dos valores'],
        ] as $case) {
            $result = (new \JPScripterInterpreter($case['script']))->runScript((object)['vars' => []]);
            $this->assertTrue($result->terminated, $case['script']);
            $this->assertStringContainsString($case['message'], $result->error, $case['script']);
        }
    }
}
