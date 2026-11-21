<?php
// This file is part of Moodle - http://moodle.org/.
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

/**
 *  Statistics must reflect all saved-context executions and concurrent-safe event rows.
 *
 * @copyright 2026 Juan Pablo de Castro
 *
 * @license http://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later
 *
 * @package qtype_numericaljps
 * @covers \qtype_numericaljps\execution_statistics
 */
#[\PHPUnit\Framework\Attributes\CoversClass(\qtype_numericaljps\execution_statistics::class)]
final class execution_statistics_test extends \advanced_testcase {
    /**
     * Verify runner records a saved context execution.
     *
     * This test exercises execution measurement storage, retention, ranking and course attribution using the concrete
     * fixture values below.
     * Its assertions protect against administrative reports omitting runs or retaining records beyond policy.
     */
    public function test_runner_records_a_saved_context_execution(): void {
        global $DB;
        $this->resetAfterTest();
        $owner = $this->getDataGenerator()->create_user();
        $context = new jpscontext();
        $context->name = 'Measured';
        $context->script = 'answer = 42;';
        $context = jpscontextmanager::store_as_new_version($context, $owner, null);

        set_config('executionmaxsteps', '10000', 'qtype_numericaljps');
        set_config('executionmaxtimems', '0', 'qtype_numericaljps');
        set_config('executionlogenabled', 1, 'qtype_numericaljps');
        $sink = $this->redirectEvents();
        (new jpscripter($context))->run_script();
        $row = $DB->get_record('qtype_numericaljps_run', ['contextid' => $context->id], '*', MUST_EXIST);
        $this->assertSame(1, (int)$row->contextversion);
        $this->assertGreaterThan(0, (int)$row->steps);
        $this->assertGreaterThanOrEqual(0, (int)$row->durationus);
        $this->assertSame(0, (int)$row->failed);
        $events = $sink->get_events();
        $this->assertCount(1, $events);
        $this->assertInstanceOf(\qtype_numericaljps\event\context_executed::class, $events[0]);
        $this->assertSame((int)$context->id, (int)$events[0]->objectid);
        $this->assertSame((int)$owner->id, (int)$events[0]->relateduserid);
        $this->assertSame((int)$row->steps, (int)$events[0]->other['steps']);
        $this->assertSame((int)$row->durationus, (int)$events[0]->other['durationus']);
        $this->assertStringContainsString(
            '/question/type/numericaljps/executionstats.php',
            $events[0]->get_url()->out(false)
        );

        execution_statistics::record((int)$context->id, 'different-uuid', 1, 0.5, 100, false);
        $this->assertSame(1, $DB->count_records('qtype_numericaljps_run', ['contextid' => $context->id]));
        $this->assertCount(1, $sink->get_events());

        set_config('executionmaxsteps', '1', 'qtype_numericaljps');
        (new jpscripter($context))->run_script();
        $this->assertSame(1, $DB->count_records(
            'qtype_numericaljps_run',
            ['contextid' => $context->id, 'failed' => 1]
        ));
        $events = $sink->get_events();
        $this->assertCount(2, $events);
        $this->assertInstanceOf(\qtype_numericaljps\event\context_error::class, $events[1]);
        $this->assertSame(1, (int)$events[1]->other['failed']);
        $this->assertNotEmpty($events[1]->other['errormessage']);
        $this->assertSame('error', $events[1]->action);
        $failedrow = $DB->get_record(
            'qtype_numericaljps_run',
            ['contextid' => $context->id, 'failed' => 1],
            '*',
            MUST_EXIST
        );
        $this->assertSame($events[1]->other['errormessage'], $failedrow->errormessage);
        $this->assertStringContainsString($failedrow->errormessage, $events[1]->get_description());
        $sink->close();
    }

    /**
     * Verify log can be disabled and expired measurements are purged.
     *
     * This test exercises execution measurement storage, retention, ranking and course attribution using the concrete
     * fixture values below.
     * Its assertions protect against administrative reports omitting runs or retaining records beyond policy.
     */
    public function test_log_can_be_disabled_and_expired_measurements_are_purged(): void {
        global $DB;
        $this->resetAfterTest();
        $owner = $this->getDataGenerator()->create_user();
        $context = new jpscontext();
        $context->name = 'Retention test';
        $context = jpscontextmanager::store_as_new_version($context, $owner, null);

        set_config('executionlogenabled', 0, 'qtype_numericaljps');
        $sink = $this->redirectEvents();
        execution_statistics::record((int)$context->id, $context->uuid, 1, 0.001, 10, false);
        $this->assertSame(0, $DB->count_records('qtype_numericaljps_run'));
        $this->assertCount(1, $sink->get_events());

        set_config('executionlogenabled', 1, 'qtype_numericaljps');
        foreach ([899, 900, 950] as $timecreated) {
            execution_statistics::record((int)$context->id, $context->uuid, 1, 0.001, 10, false);
            $recordid = $DB->get_field_sql('SELECT MAX(id) FROM {qtype_numericaljps_run}');
            $DB->set_field('qtype_numericaljps_run', 'timecreated', $timecreated, ['id' => $recordid]);
        }
        set_config('executionlogretention', 100, 'qtype_numericaljps');
        $this->assertSame(1, execution_statistics::purge_expired(1000));
        $remaining = $DB->get_fieldset_select(
            'qtype_numericaljps_run',
            'timecreated',
            '1 = 1',
            [],
            'timecreated'
        );
        $this->assertSame([900, 950], array_map('intval', $remaining));
        set_config('executionlogretention', 0, 'qtype_numericaljps');
        $this->assertSame(0, execution_statistics::purge_expired(2000));
        $this->assertSame(2, $DB->count_records('qtype_numericaljps_run'));
        $sink->close();
    }

    /**
     * Verify rankings and context deletion.
     *
     * This test exercises execution measurement storage, retention, ranking and course attribution using the concrete
     * fixture values below.
     * Its assertions protect against administrative reports omitting runs or retaining records beyond policy.
     */
    public function test_rankings_and_context_deletion(): void {
        global $DB, $PAGE;
        $this->resetAfterTest();
        $owner = $this->getDataGenerator()->create_user();
        $first = new jpscontext();
        $first->name = 'High peak';
        $first = jpscontextmanager::store_as_new_version($first, $owner, null);
        $second = new jpscontext();
        $second->name = 'High mean';
        $second = jpscontextmanager::store_as_new_version($second, $owner, null);

        execution_statistics::record((int)$first->id, $first->uuid, 1, 0.001, 10, false);
        execution_statistics::record((int)$first->id, $first->uuid, 1, 0.009, 90, true, 'Maximum steps reached');
        execution_statistics::record((int)$second->id, $second->uuid, 1, 0.006, 60, false);

        $this->assertSame((int)$second->id, (int)execution_statistics::slowest('average')[0]->id);
        $this->assertSame((int)$first->id, (int)execution_statistics::slowest('max')[0]->id);
        $overview = execution_statistics::overview();
        $this->assertSame(3, (int)$overview->runs);
        $this->assertSame(2, (int)$overview->contexts);
        $this->assertSame(1, (int)$overview->failures);
        $this->assertEqualsWithDelta(16000 / 3, (float)$overview->avgdurationus, 0.01);
        $points = execution_statistics::execution_points_for_contexts([(int)$second->id, (int)$first->id]);
        $this->assertSame([1.0, 9.0, 6.0], $points['all']);
        $this->assertSame([(int)$first->id, (int)$first->id, (int)$second->id], $points['allcontextids']);
        $this->assertSame([false, true, false], $points['allfailed']);
        $this->assertSame('High mean', $points['contexts'][0]['name']);
        $this->assertSame([6.0], $points['contexts'][0]['values']);
        $this->assertSame('High peak', $points['contexts'][1]['name']);
        $this->assertSame([1.0, 9.0], $points['contexts'][1]['values']);
        $this->assertSame([false, true], $points['contexts'][1]['failed']);

        $this->setAdminUser();
        $PAGE->set_context(\context_system::instance());
        $PAGE->set_url(new \moodle_url('/question/type/numericaljps/executionstats.php'));
        $table = new execution_statistics_table($PAGE->url);
        ob_start();
        $table->out(25, false);
        $html = ob_get_clean();
        $this->assertCount(2, $table->context_ids());
        $this->assertStringContainsString('tsort=maxtime', $html);
        $this->assertStringContainsString('High peak', $html);
        $this->assertStringContainsString('High mean', $html);
        $this->assertStringContainsString('executionlogs.php?contextid=' . (int)$first->id, $html);

        jpscontextmanager::delete_context_by_id((int)$first->id);
        $this->assertFalse($DB->record_exists('qtype_numericaljps_run', ['contextid' => $first->id]));
    }

    /**
     * Verify courses come from linked questions.
     *
     * This test exercises execution measurement storage, retention, ranking and course attribution using the concrete
     * fixture values below.
     * Its assertions protect against administrative reports omitting runs or retaining records beyond policy.
     */
    public function test_courses_come_from_linked_questions(): void {
        global $DB, $USER;
        $this->resetAfterTest();
        $this->setAdminUser();
        $origin = $this->getDataGenerator()->create_course(['fullname' => 'Origin course']);
        $target = $this->getDataGenerator()->create_course(['fullname' => 'Using course']);
        $ctx = new jpscontext();
        $ctx->name = 'Shared in another course';
        $ctx = jpscontextmanager::store_as_new_version($ctx, $USER, (int)$origin->id);
        $qbank = $this->getDataGenerator()->get_plugin_generator('mod_qbank')->create_instance([
            'course' => $target->id,
        ]);
        $category = $this->getDataGenerator()->get_plugin_generator('core_question')->create_question_category([
            'contextid' => \context_module::instance($qbank->cmid)->id,
        ]);
        $question = $this->getDataGenerator()->get_plugin_generator('core_question')->create_question(
            'numericaljps',
            'pi',
            ['category' => $category->id]
        );
        jpscontextmanager::map_question_to_jpscontext((int)$question->id, (int)$ctx->id);
        $DB->set_field(
            'question_numericaljps_options',
            'jpscontextid',
            $ctx->id,
            ['questionid' => $question->id]
        );

        $courses = execution_statistics::courses_for_contexts([(int)$ctx->id]);
        $this->assertSame([(int)$target->id => 'Using course'], $courses[(int)$ctx->id]);
    }
}
