<?php
// This file is part of Moodle - http://moodle.org/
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

global $CFG;
require_once($CFG->dirroot . '/question/engine/tests/helpers.php');
require_once($CFG->dirroot . '/question/type/numericaljps/tests/helper.php');
require_once($CFG->dirroot . '/question/type/majpscript/question.php');

/**
 *
 * Context edits must be applied when a quiz attempt is regraded.
 *
 * @package qtype_numericaljps
 *
 *
 * @copyright 2026 Juan Pablo de Castro
 *
 * @license http://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later
 */
#[\PHPUnit\Framework\Attributes\CoversNothing]
final class regrade_context_test extends \qbehaviour_walkthrough_test_base {
    /**
     * Create and persist the JPScript context used by the fixture questions.
     */
    private function make_context(): jpscontext {
        global $USER;
        $context = new jpscontext();
        $context->name = 'Regrade context';
        $context->script = 'value = 3.14;';
        return jpscontextmanager::store_as_new_version($context, $USER, SITEID);
    }

    /**
     * Create a numerical question bound to the supplied context.
     */
    private function make_numerical_question(int $contextid): \qtype_numericaljps_question {
        $question = \test_question_maker::make_question('numericaljps', 'pi');
        $question->jpscontextid = $contextid;
        $question->questiontext = 'Value [value]';
        $question->answers[13]->answer = '[value]';
        return $question;
    }

    /**
     * Create a MAJPScript question containing the supplied numerical question.
     */
    private function make_embedded_question(int $contextid): \qtype_majpscript_question {
        $question = new \qtype_majpscript_question();
        \test_question_maker::initialise_a_question($question);
        $question->qtype = \question_bank::get_qtype('majpscript');
        $question->jpscontextid = $contextid;
        $question->questiontext = 'Value [value] {#1}';
        $question->textfragments = ['Value [value] ', ''];
        $question->places = [1 => 1];
        $question->subquestions = [1 => $this->make_numerical_question($contextid)];
        $question->defaultmark = 1;
        return $question;
    }

    /**
     * Verify regrading after editing the context used by the same question version.
     *
     * The attempt first stores values from the original context. After the context
     * changes, regrading must rebuild the snapshot and grade with the edited values
     * while retaining the identity of the Moodle question version.
     */
    public function test_numerical_context_edit_regrades_answer(): void {
        global $USER;
        $context = $this->make_context();
        $this->start_attempt_at_question(
            $this->make_numerical_question((int)$context->id),
            'deferredfeedback',
            1
        );
        $this->process_submission(['answer' => '3.14']);
        $this->finish();
        $this->check_current_mark(1);
        $oldstep = $this->get_question_attempt()->get_step(0);
        $this->assertSame(1, (int)$oldstep->get_qt_var('_jps_version'));

        $context->script = 'value = 2.5;';
        jpscontextmanager::store_as_new_version($context, $USER, SITEID);
        $this->quba->regrade_question(
            $this->slot,
            true,
            null,
            $this->make_numerical_question((int)$context->id)
        );

        $step = $this->get_question_attempt()->get_step(0);
        $this->assertSame(2, (int)$step->get_qt_var('_jps_version'));
        $this->assertEquals(2.5, json_decode($step->get_qt_var('_jps_vars'), true)['value']);
        $this->assertSame(1, (int)$oldstep->get_qt_var('_jps_version'));
        $this->check_current_mark(0);
        $this->assertStringContainsString('2.5', $this->get_question_attempt()->get_question_summary());
    }

    /**
     * Verify that embedded Numerical JPScript questions receive a refreshed snapshot.
     *
     * This covers the MAJPScript-style path where a root question owns the context
     * and nested numerical subquestions consume its values. Regrading must propagate
     * the new root snapshot to every embedded question instead of using stale data.
     */
    public function test_embedded_context_edit_regrades_answer(): void {
        global $USER;
        $context = $this->make_context();
        $this->start_attempt_at_question(
            $this->make_embedded_question((int)$context->id),
            'deferredfeedback',
            1
        );
        $this->process_submission(['sub1_answer' => '3.14']);
        $this->finish();
        $this->check_current_mark(1);

        $context->script = 'value = 2.5;';
        jpscontextmanager::store_as_new_version($context, $USER, SITEID);
        $this->quba->regrade_question(
            $this->slot,
            true,
            null,
            $this->make_embedded_question((int)$context->id)
        );

        $step = $this->get_question_attempt()->get_step(0);
        $this->assertSame(2, (int)$step->get_qt_var('_jps_version'));
        $this->assertNull($step->get_qt_var('_sub1_jps_vars'));
        $this->assertEquals(2.5, json_decode($step->get_qt_var('_jps_vars'), true)['value']);
        $this->check_current_mark(0);
        $this->assertStringContainsString('2.5', $this->get_question_attempt()->get_question_summary());
    }

    /**
     * Verify regrading after selecting a different context with a lower version number.
     *
     * Snapshot replacement is determined by context identity as well as version. A
     * newly selected UUID at version one must replace values from an older context
     * even when that previous context had reached a higher version.
     */
    public function test_context_id_change_regrades_answer(): void {
        global $USER;
        $oldcontext = $this->make_context();
        $this->start_attempt_at_question(
            $this->make_numerical_question((int)$oldcontext->id),
            'deferredfeedback',
            1
        );
        $this->process_submission(['answer' => '3.14']);
        $this->finish();
        $this->check_current_mark(1);

        $newcontext = new jpscontext();
        $newcontext->name = 'Replacement regrade context';
        $newcontext->script = 'value = 2.5;';
        $newcontext = jpscontextmanager::store_as_new_version($newcontext, $USER, SITEID);
        $this->quba->regrade_question(
            $this->slot,
            true,
            null,
            $this->make_numerical_question((int)$newcontext->id)
        );

        $step = $this->get_question_attempt()->get_step(0);
        $this->assertSame((int)$newcontext->id, (int)$step->get_qt_var('_jpscontextid'));
        $this->assertSame(1, (int)$step->get_qt_var('_jps_version'));
        $this->assertEquals(2.5, json_decode($step->get_qt_var('_jps_vars'), true)['value']);
        $this->check_current_mark(0);
    }
}
