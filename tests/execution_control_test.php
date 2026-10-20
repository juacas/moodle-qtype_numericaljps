<?php
// This file is part of Moodle - https://moodle.org/.

namespace qtype_numericaljps;

defined('MOODLE_INTERNAL') || die();

global $CFG;
require_once($CFG->dirroot . '/question/type/numericaljps/JPScript/JPScripterAPI.php');

/** Execution limits for JPScript. */
final class execution_control_test extends \advanced_testcase {
    public function test_step_limit_is_reported_by_api(): void {
        $runner = new \JPScripterInterpreter('value = 1;');
        $runner->executionLimit = '1';
        $result = $runner->runScript((object)['vars' => []]);

        $this->assertTrue($result->terminated);
        $this->assertSame('Límite de pasos excedido', $result->error);
        $this->assertSame(2, $result->steps);
    }

    public function test_moodle_setting_is_used_when_no_override_is_given(): void {
        $this->resetAfterTest();
        set_config('executionlimit', '1', 'qtype_numericaljps');

        $result = (new \JPScripterInterpreter('value = 1;'))->runScript((object)['vars' => []]);
        $this->assertSame('Límite de pasos excedido', $result->error);
    }

    public function test_timeout_begins_on_first_step(): void {
        $control = \JPScriptExecutionControl::fromSetting('1ms');
        usleep(20000);
        $control->step();
        $this->assertSame(1, $control->getStepCount());

        usleep(20000);
        $this->expectExceptionMessage('Tiempo máximo de ejecución excedido');
        $control->step();
    }

    public function test_invalid_setting_is_rejected(): void {
        $this->expectException(\InvalidArgumentException::class);
        \JPScriptExecutionControl::fromSetting('0s');
    }
}
