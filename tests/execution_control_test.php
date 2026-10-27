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
        set_config('executionmaxsteps', '1', 'qtype_numericaljps');
        set_config('executionmaxtimems', '0', 'qtype_numericaljps');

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

    public function test_attempt_multiplier_only_extends_time_limits(): void {
        $editor = \JPScriptExecutionControl::fromLimits(10000, 0.25);
        $attempt = \JPScriptExecutionControl::fromLimits(10000, 0.25, 2.0);

        $this->assertEqualsWithDelta(0.25, $editor->getMaxSeconds(), 0.000001);
        $this->assertEqualsWithDelta(0.5, $attempt->getMaxSeconds(), 0.000001);
        $this->assertSame(10000, $editor->getMaxSteps());
        $this->assertSame(10000, $attempt->getMaxSteps());

        // The legacy single-value API used by the CLI must apply the multiplier exactly once.
        $legacyattempt = \JPScriptExecutionControl::fromSetting('250ms', 2.0);
        $this->assertEqualsWithDelta(0.5, $legacyattempt->getMaxSeconds(), 0.000001);
    }

    public function test_invalid_time_multiplier_is_rejected(): void {
        $this->expectException(\InvalidArgumentException::class);
        \JPScriptExecutionControl::fromSetting('1s', 0);
    }

    public function test_invalid_setting_is_rejected(): void {
        $this->expectException(\InvalidArgumentException::class);
        \JPScriptExecutionControl::fromSetting('0s');
    }

    public function test_at_least_one_limit_is_required(): void {
        $this->expectException(\InvalidArgumentException::class);
        \JPScriptExecutionControl::fromLimits(0, 0.0);
    }

    public function test_generated_data_limit_is_checked_before_expanding_functions(): void {
        $runner = new \JPScripterInterpreter('value = str.repeat("x", 11);');
        $runner->executionMaxSteps = 100;
        $runner->executionMaxSeconds = 0;
        $runner->functionRegistry = \JPScriptDefaultFunctionPackages::registry();

        $control = \JPScriptExecutionControl::fromLimits(100, null, 1.0, 10);
        $output = [];
        $runtime = new \JPScripter(new \Environment([]), $output, $control, [], $runner->functionRegistry);
        $this->expectException(\RuntimeException::class);
        $runtime->execProgram($runner->ast);
    }

    public function test_generated_data_admin_setting_requires_a_positive_integer(): void {
        $setting = new \qtype_numericaljps\admin\positive_integer_setting(
            'qtype_numericaljps/executionmaxgeneratedsize', 'Size', '', '20000', PARAM_INT);
        $this->assertTrue($setting->validate('20000'));
        $this->assertIsString($setting->validate('0'));
        $this->assertIsString($setting->validate('-1'));
    }

    public function test_admin_settings_reject_disabling_both_limits(): void {
        $setting = new \qtype_numericaljps\admin\execution_limit_setting(
            'qtype_numericaljps/executionmaxsteps',
            'Steps',
            '',
            '10000',
            'qtype_numericaljps/executionmaxtimems'
        );
        $_POST['s_qtype_numericaljps_executionmaxtimems'] = '0';
        $this->assertIsString($setting->validate('0'));
        $_POST['s_qtype_numericaljps_executionmaxtimems'] = '100';
        $this->assertTrue($setting->validate('0'));
        unset($_POST['s_qtype_numericaljps_executionmaxtimems']);
    }
}
