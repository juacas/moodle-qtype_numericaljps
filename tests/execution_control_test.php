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

use qtype_numericaljps\jpscript\Environment;
use qtype_numericaljps\jpscript\JPScriptDefaultFunctionPackages;
use qtype_numericaljps\jpscript\JPScriptExecutionControl;
use qtype_numericaljps\jpscript\JPScripter;
use qtype_numericaljps\jpscript\JPScripterInterpreter;

defined('MOODLE_INTERNAL') || die();

global $CFG;
require_once($CFG->dirroot . '/question/type/numericaljps/JPScript/JPScripterAPI.php');
require_once($CFG->libdir . '/adminlib.php');

#[\PHPUnit\Framework\Attributes\CoversClass(JPScriptExecutionControl::class)]
/**
 *  Execution limits for JPScript.
 *
 * @copyright 2026 Juan Pablo de Castro
 *
 * @license http://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later
 *
 * @package qtype_numericaljps
 * @covers \qtype_numericaljps\jpscript\JPScriptExecutionControl
 */
final class execution_control_test extends \advanced_testcase {
    /**
     * Verify step limit is reported by API.
     *
     * This test exercises the centralized step, timeout and generated-data execution guards using the concrete fixture
     * values below.
     * Its assertions protect against resource limits being bypassed in authoring or attempt execution.
     */
    public function test_step_limit_is_reported_by_api(): void {
        $runner = new JPScripterInterpreter('value = 1;');
        $runner->executionlimit = '1';
        $result = $runner->runscript((object)['vars' => []]);

        $this->assertTrue($result->terminated);
        $this->assertSame('Límite de pasos excedido', $result->error);
        $this->assertSame(2, $result->steps);
    }

    /**
     * Verify Moodle setting is used when no override is given.
     *
     * This test exercises the centralized step, timeout and generated-data execution guards using the concrete fixture
     * values below.
     * Its assertions protect against resource limits being bypassed in authoring or attempt execution.
     */
    public function test_moodle_setting_is_used_when_no_override_is_given(): void {
        $this->resetAfterTest();
        set_config('executionmaxsteps', '1', 'qtype_numericaljps');
        set_config('executionmaxtimems', '0', 'qtype_numericaljps');

        $result = (new JPScripterInterpreter('value = 1;'))->runscript((object)['vars' => []]);
        $this->assertSame('Límite de pasos excedido', $result->error);
    }

    /**
     * Verify timeout begins on first step.
     *
     * This test exercises the centralized step, timeout and generated-data execution guards using the concrete fixture
     * values below.
     * Its assertions protect against resource limits being bypassed in authoring or attempt execution.
     */
    public function test_timeout_begins_on_first_step(): void {
        $control = JPScriptExecutionControl::fromsetting('1ms');
        usleep(20000);
        $control->step();
        $this->assertSame(1, $control->getstepcount());

        usleep(20000);
        $this->expectExceptionMessage('Tiempo máximo de ejecución excedido');
        $control->step();
    }

    /**
     * Verify attempt multiplier only extends time limits.
     *
     * This test exercises the centralized step, timeout and generated-data execution guards using the concrete fixture
     * values below.
     * Its assertions protect against resource limits being bypassed in authoring or attempt execution.
     */
    public function test_attempt_multiplier_only_extends_time_limits(): void {
        $editor = JPScriptExecutionControl::fromlimits(10000, 0.25);
        $attempt = JPScriptExecutionControl::fromlimits(10000, 0.25, 2.0);

        $this->assertEqualsWithDelta(0.25, $editor->getmaxseconds(), 0.000001);
        $this->assertEqualsWithDelta(0.5, $attempt->getmaxseconds(), 0.000001);
        $this->assertSame(10000, $editor->getmaxsteps());
        $this->assertSame(10000, $attempt->getmaxsteps());

        // The legacy single-value API used by the CLI must apply the multiplier exactly once.
        $legacyattempt = JPScriptExecutionControl::fromsetting('250ms', 2.0);
        $this->assertEqualsWithDelta(0.5, $legacyattempt->getmaxseconds(), 0.000001);
    }

    /**
     * Verify invalid time multiplier is rejected.
     *
     * This test exercises the centralized step, timeout and generated-data execution guards using the concrete fixture
     * values below.
     * Its assertions protect against resource limits being bypassed in authoring or attempt execution.
     */
    public function test_invalid_time_multiplier_is_rejected(): void {
        $this->expectException(\InvalidArgumentException::class);
        JPScriptExecutionControl::fromsetting('1s', 0);
    }

    /**
     * Verify invalid setting is rejected.
     *
     * This test exercises the centralized step, timeout and generated-data execution guards using the concrete fixture
     * values below.
     * Its assertions protect against resource limits being bypassed in authoring or attempt execution.
     */
    public function test_invalid_setting_is_rejected(): void {
        $this->expectException(\InvalidArgumentException::class);
        JPScriptExecutionControl::fromsetting('0s');
    }

    /**
     * Verify at least one limit is required.
     *
     * This test exercises the centralized step, timeout and generated-data execution guards using the concrete fixture
     * values below.
     * Its assertions protect against resource limits being bypassed in authoring or attempt execution.
     */
    public function test_at_least_one_limit_is_required(): void {
        $this->expectException(\InvalidArgumentException::class);
        JPScriptExecutionControl::fromlimits(0, 0.0);
    }

    /**
     * Verify generated data limit is checked before expanding functions.
     *
     * This test exercises the centralized step, timeout and generated-data execution guards using the concrete fixture
     * values below.
     * Its assertions protect against resource limits being bypassed in authoring or attempt execution.
     */
    public function test_generated_data_limit_is_checked_before_expanding_functions(): void {
        $runner = new JPScripterInterpreter('value = str.repeat("x", 11);');
        $runner->executionmaxsteps = 100;
        $runner->executionmaxseconds = 0;
        $runner->functionregistry = JPScriptDefaultFunctionPackages::registry();

        $control = JPScriptExecutionControl::fromlimits(100, null, 1.0, 10);
        $output = [];
        $runtime = new JPScripter(new Environment([]), $output, $control, [], $runner->functionregistry);
        $this->expectException(\RuntimeException::class);
        $runtime->execprogram($runner->ast);
    }

    /**
     * Verify generated data admin setting requires a positive integer.
     *
     * This test exercises the centralized step, timeout and generated-data execution guards using the concrete fixture
     * values below.
     * Its assertions protect against resource limits being bypassed in authoring or attempt execution.
     */
    public function test_generated_data_admin_setting_requires_a_positive_integer(): void {
        $setting = new \qtype_numericaljps\admin\positive_integer_setting(
            'qtype_numericaljps/executionmaxgeneratedsize',
            'Size',
            '',
            '20000',
            PARAM_INT
        );
        $this->assertTrue($setting->validate('20000'));
        $this->assertIsString($setting->validate('0'));
        $this->assertIsString($setting->validate('-1'));
    }

    /**
     * Verify admin settings reject disabling both limits.
     *
     * This test exercises the centralized step, timeout and generated-data execution guards using the concrete fixture
     * values below.
     * Its assertions protect against resource limits being bypassed in authoring or attempt execution.
     */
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
