<?php
// This file is part of Moodle - http://moodle.org/.

namespace qtype_numericaljps;

defined('MOODLE_INTERNAL') || die();

/** Statistics must reflect all saved-context executions and concurrent-safe event rows. */
final class execution_statistics_test extends \advanced_testcase {
    public function test_runner_records_a_saved_context_execution(): void {
        global $DB;
        $this->resetAfterTest();
        $owner = $this->getDataGenerator()->create_user();
        $context = new jpscontext();
        $context->name = 'Measured';
        $context->script = 'answer = 42;';
        $context = jpscontextmanager::store_as_new_version($context, $owner, null);

        set_config('executionlimit', '10000', 'qtype_numericaljps');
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
        $this->assertStringContainsString('/question/type/numericaljps/executionstats.php',
            $events[0]->get_url()->out(false));

        execution_statistics::record((int)$context->id, 'different-uuid', 1, 0.5, 100, false);
        $this->assertSame(1, $DB->count_records('qtype_numericaljps_run', ['contextid' => $context->id]));
        $this->assertCount(1, $sink->get_events());

        set_config('executionlimit', '1', 'qtype_numericaljps');
        (new jpscripter($context))->run_script();
        $this->assertSame(1, $DB->count_records('qtype_numericaljps_run',
            ['contextid' => $context->id, 'failed' => 1]));
        $events = $sink->get_events();
        $this->assertCount(2, $events);
        $this->assertSame(1, (int)$events[1]->other['failed']);
        $sink->close();
    }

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
        execution_statistics::record((int)$first->id, $first->uuid, 1, 0.009, 90, true);
        execution_statistics::record((int)$second->id, $second->uuid, 1, 0.006, 60, false);

        $this->assertSame((int)$second->id, (int)execution_statistics::slowest('average')[0]->id);
        $this->assertSame((int)$first->id, (int)execution_statistics::slowest('max')[0]->id);
        $overview = execution_statistics::overview();
        $this->assertSame(3, (int)$overview->runs);
        $this->assertSame(2, (int)$overview->contexts);
        $this->assertSame(1, (int)$overview->failures);
        $this->assertEqualsWithDelta(16000 / 3, (float)$overview->avgdurationus, 0.01);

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

        jpscontextmanager::delete_context_by_id((int)$first->id);
        $this->assertFalse($DB->record_exists('qtype_numericaljps_run', ['contextid' => $first->id]));
    }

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
            'numericaljps', 'pi', ['category' => $category->id]);
        jpscontextmanager::map_question_to_jpscontext((int)$question->id, (int)$ctx->id);
        $DB->set_field('question_numericaljps_options', 'jpscontextid', $ctx->id,
            ['questionid' => $question->id]);

        $courses = execution_statistics::courses_for_contexts([(int)$ctx->id]);
        $this->assertSame([(int)$target->id => 'Using course'], $courses[(int)$ctx->id]);
    }
}
