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

use qtype_numericaljps\local\attempt_initializer;

/**
 * Checks that all JPS questions in a quiz receive the saved usage ID.
 *
 * @package qtype_numericaljps
 */
#[\PHPUnit\Framework\Attributes\CoversClass(\qtype_numericaljps\local\attempt_initializer::class)]
/**
 * Attempt initializer test.
 *
 * @copyright 2026 Juan Pablo de Castro
 * @license http://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later
 * @package qtype_numericaljps
 */
final class attempt_initializer_test extends \advanced_testcase {
    /**
     * Verify quiz without jps uses only the type check.
     *
     * This test exercises attempt initialization and sharing of persisted quiz identifiers using the concrete fixture
     * values below.
     * Its assertions protect against coordinated Numerical JPScript and MAJPScript questions receiving inconsistent
     * attempt data.
     */
    public function test_quiz_without_jps_uses_only_the_type_check(): void {
        global $CFG, $DB, $SITE;

        require_once($CFG->dirroot . '/mod/quiz/locallib.php');
        $this->resetAfterTest();
        $this->setAdminUser();

        $generator = $this->getDataGenerator();
        $quiz = $generator->get_plugin_generator('mod_quiz')->create_instance([
            'course' => $SITE->id,
            'seb_program_autocomplete_program_quiz' => [],
        ]);
        $questiongenerator = $generator->get_plugin_generator('core_question');
        $category = $questiongenerator->create_question_category();
        $question = $questiongenerator->create_question('truefalse', 'true', ['category' => $category->id]);
        quiz_add_quiz_question($question->id, $quiz, 0, 1);
        $DB->set_field('quiz', 'sumgrades', 1, ['id' => $quiz->id]);

        $student = $generator->create_user();
        $quizobj = \mod_quiz\quiz_settings::create($quiz->id, $student->id);
        $quba = \question_engine::make_questions_usage_by_activity('mod_quiz', $quizobj->get_context());
        $quba->set_preferred_behaviour($quizobj->get_quiz()->preferredbehaviour);
        $attempt = quiz_create_attempt($quizobj, 1, false, time(), false, $student->id);
        quiz_start_new_attempt($quizobj, $quba, $attempt, 1, time());
        $attempt = quiz_attempt_save_started($quizobj, $quba, $attempt);

        $queriesbefore = $DB->perf_get_queries();
        $this->assertSame(0, attempt_initializer::initialise_usage((int)$attempt->uniqueid));
        $this->assertSame(1, $DB->perf_get_queries() - $queriesbefore);
        $step = \question_engine::load_questions_usage_by_activity($attempt->uniqueid)
            ->get_question_attempt(1)->get_step(0);
        $this->assertNull($step->get_qt_var('_jps_attemptid'));
    }

    /**
     * Verify MAJPScript receives persisted attempt id.
     *
     * This test exercises attempt initialization and sharing of persisted quiz identifiers using the concrete fixture
     * values below.
     * Its assertions protect against coordinated Numerical JPScript and MAJPScript questions receiving inconsistent
     * attempt data.
     */
    public function test_majpscript_receives_persisted_attempt_id(): void {
        global $CFG, $DB, $SITE, $USER;

        require_once($CFG->dirroot . '/mod/quiz/locallib.php');
        $this->resetAfterTest();
        $this->setAdminUser();

        $generator = $this->getDataGenerator();
        $quiz = $generator->get_plugin_generator('mod_quiz')->create_instance([
            'course' => $SITE->id,
            'seb_program_autocomplete_program_quiz' => [],
        ]);
        $context = new jpscontext();
        $context->name = 'Embedded attempt ID test';
        $context->script = 'value = attemptid;';
        $context = jpscontextmanager::store_as_new_version($context, $USER, $SITE->id);
        $category = $generator->get_plugin_generator('core_question')->create_question_category();

        // Use core's Cloze generator to create the wrapped questions, then
        // attach the majpscript option record to that saved question.
        $question = $generator->get_plugin_generator('core_question')->create_question('multianswer', 'twosubq', [
            'category' => $category->id,
            'questiontext' => [
                'text' => 'Usage [value] {1:SHORTANSWER:=yes}',
                'format' => FORMAT_HTML,
            ],
        ]);
        $sequence = $DB->get_field('question_multianswer', 'sequence', ['question' => $question->id]);
        $DB->set_field('question', 'qtype', 'majpscript', ['id' => $question->id]);
        $DB->insert_record('question_majpscript', (object)[
            'question' => $question->id,
            'sequence' => $sequence,
            'jpscontextid' => $context->id,
        ]);
        quiz_add_quiz_question($question->id, $quiz, 0, 1);
        $standard = $generator->get_plugin_generator('core_question')->create_question('truefalse', 'true', [
            'category' => $category->id,
        ]);
        quiz_add_quiz_question($standard->id, $quiz, 0, 1);
        $DB->set_field('quiz', 'sumgrades', 2, ['id' => $quiz->id]);

        $student = $generator->create_user();
        $quizobj = \mod_quiz\quiz_settings::create($quiz->id, $student->id);
        $quba = \question_engine::make_questions_usage_by_activity('mod_quiz', $quizobj->get_context());
        $quba->set_preferred_behaviour($quizobj->get_quiz()->preferredbehaviour);
        $attempt = quiz_create_attempt($quizobj, 1, false, time(), false, $student->id);
        quiz_start_new_attempt($quizobj, $quba, $attempt, 1, time());
        $attempt = quiz_attempt_save_started($quizobj, $quba, $attempt);

        $qa = \question_engine::load_questions_usage_by_activity($attempt->uniqueid)->get_question_attempt(1);
        $step = $qa->get_step(0);
        $vars = json_decode($step->get_qt_var('_jps_vars'), true);
        $this->assertSame((int)$attempt->uniqueid, (int)$vars['attemptid']);
        $this->assertSame((int)$step->get_id(), (int)$vars['attemptstepid']);
        $this->assertNull($step->get_qt_var('sub1__jps_vars'));
        $this->assertStringContainsString((string)$attempt->uniqueid, $qa->get_question_summary());
        $standardstep = \question_engine::load_questions_usage_by_activity($attempt->uniqueid)
            ->get_question_attempt(2)->get_step(0);
        $this->assertNull($standardstep->get_qt_var('_jps_attemptid'));
    }

    /**
     * Verify quiz questions share persisted attempt id.
     *
     * This test exercises attempt initialization and sharing of persisted quiz identifiers using the concrete fixture
     * values below.
     * Its assertions protect against coordinated Numerical JPScript and MAJPScript questions receiving inconsistent
     * attempt data.
     */
    public function test_quiz_questions_share_persisted_attempt_id(): void {
        global $CFG, $DB, $SITE, $USER;

        require_once($CFG->dirroot . '/mod/quiz/locallib.php');
        $this->resetAfterTest();
        $this->setAdminUser();

        $generator = $this->getDataGenerator();
        $quiz = $generator->get_plugin_generator('mod_quiz')->create_instance([
            'course' => $SITE->id,
            'questionsperpage' => 0,
            'seb_program_autocomplete_program_quiz' => [],
        ]);
        $questiongenerator = $generator->get_plugin_generator('core_question');
        $category = $questiongenerator->create_question_category();

        $context = new jpscontext();
        $context->name = 'Attempt ID test';
        $context->script = 'value = attemptid; stepvalue = attemptstepid;';
        $context = jpscontextmanager::store_as_new_version($context, $USER, $SITE->id);

        for ($i = 0; $i < 2; $i++) {
            $question = $questiongenerator->create_question('numericaljps', 'pi', [
                'category' => $category->id,
                'questiontext' => ['text' => 'Usage [value]', 'format' => FORMAT_HTML],
            ]);
            $DB->set_field('question_numericaljps_options', 'jpscontextid', $context->id, [
                'questionid' => $question->id,
            ]);
            quiz_add_quiz_question($question->id, $quiz, 0, 1);
        }
        $DB->set_field('quiz', 'sumgrades', 2, ['id' => $quiz->id]);

        $student = $generator->create_user();
        $quizobj = \mod_quiz\quiz_settings::create($quiz->id, $student->id);
        $quba = \question_engine::make_questions_usage_by_activity('mod_quiz', $quizobj->get_context());
        $quba->set_preferred_behaviour($quizobj->get_quiz()->preferredbehaviour);
        $now = time();
        $attempt = quiz_create_attempt($quizobj, 1, false, $now, false, $student->id);
        quiz_start_new_attempt($quizobj, $quba, $attempt, 1, $now);
        $attempt = quiz_attempt_save_started($quizobj, $quba, $attempt);

        // The hook runs when the quiz starts. A second call must be idempotent.
        $this->assertSame(0, attempt_initializer::initialise_usage((int)$attempt->uniqueid));
        $loaded = \question_engine::load_questions_usage_by_activity($attempt->uniqueid);
        $stepids = [];
        foreach ($loaded->get_slots() as $slot) {
            $qa = $loaded->get_question_attempt($slot);
            $step = $qa->get_step(0);
            $vars = json_decode($step->get_qt_var('_jps_vars'), true);
            $this->assertSame((int)$attempt->uniqueid, (int)$vars['attemptid']);
            $this->assertSame((int)$step->get_id(), (int)$vars['attemptstepid']);
            $this->assertSame((int)$attempt->uniqueid, (int)$vars['value']);
            $this->assertSame((int)$step->get_id(), (int)$vars['stepvalue']);
            $defaults = jpscontextmanager::add_default_initial_vars(new jpscontext(), $step, $qa->get_question(false));
            $this->assertSame((int)$attempt->uniqueid, $defaults->inputvars['attemptid']);
            $this->assertSame((int)$step->get_id(), $defaults->inputvars['attemptstepid']);
            $this->assertStringContainsString((string)$attempt->uniqueid, $qa->get_question_summary());
            $stepids[] = $step->get_id();
        }
        $this->assertCount(2, array_unique($stepids));

        // Redo moves the previous question attempt to another usage slot.
        $redonequestion = \question_bank::load_question($loaded->get_question_attempt(1)->get_question(false)->id);
        $redoneslot = $loaded->add_question_in_place_of_other(1, $redonequestion);
        $loaded->start_question(1, 1);
        $loaded->set_question_attempt_metadata($redoneslot, 'originalslot', 1);
        \question_engine::save_questions_usage_by_activity($loaded);
        $event = \mod_quiz\event\attempt_question_restarted::create([
            'objectid' => $attempt->id,
            'relateduserid' => $student->id,
            'courseid' => $SITE->id,
            'context' => $quizobj->get_context(),
            'other' => [
                'quizid' => $quiz->id,
                'page' => 0,
                'slot' => 1,
                'newquestionid' => $redonequestion->id,
            ],
        ]);
        $event->trigger();
        $this->assertSame(0, attempt_initializer::initialise_usage((int)$attempt->uniqueid));
        $redoneloaded = \question_engine::load_questions_usage_by_activity($attempt->uniqueid);
        $this->assertSame($stepids[0], $redoneloaded->get_question_attempt($redoneslot)->get_step(0)->get_id());
        $redone = $redoneloaded->get_question_attempt(1)->get_step(0);
        $redonevars = json_decode($redone->get_qt_var('_jps_vars'), true);
        $this->assertSame((int)$attempt->uniqueid, (int)$redonevars['attemptid']);
        $this->assertSame((int)$redone->get_id(), (int)$redonevars['attemptstepid']);
        $this->assertNotSame($stepids[0], $redone->get_id());

        // A later attempt by the same student gets a different usage ID.
        $secondquba = \question_engine::make_questions_usage_by_activity('mod_quiz', $quizobj->get_context());
        $secondquba->set_preferred_behaviour($quizobj->get_quiz()->preferredbehaviour);
        $secondattempt = quiz_create_attempt($quizobj, 2, false, $now + 1, false, $student->id);
        quiz_start_new_attempt($quizobj, $secondquba, $secondattempt, 2, $now + 1);
        $secondattempt = quiz_attempt_save_started($quizobj, $secondquba, $secondattempt);
        $this->assertNotSame($attempt->uniqueid, $secondattempt->uniqueid);
        $secondloaded = \question_engine::load_questions_usage_by_activity($secondattempt->uniqueid);
        foreach ($secondloaded->get_slots() as $slot) {
            $vars = json_decode($secondloaded->get_question_attempt($slot)->get_step(0)->get_qt_var('_jps_vars'), true);
            $this->assertSame((int)$secondattempt->uniqueid, (int)$vars['attemptid']);
        }

        // A quiz configured to build on the previous attempt must replace
        // the inherited ID with the ID of the new usage.
        $quizobj->get_quiz()->attemptonlast = 1;
        $basedquba = \question_engine::make_questions_usage_by_activity('mod_quiz', $quizobj->get_context());
        $basedquba->set_preferred_behaviour($quizobj->get_quiz()->preferredbehaviour);
        $basedattempt = quiz_create_attempt($quizobj, 3, clone $secondattempt, $now + 2, false, $student->id);
        quiz_start_attempt_built_on_last($basedquba, $basedattempt, $secondattempt);
        $basedattempt = quiz_attempt_save_started($quizobj, $basedquba, $basedattempt);
        $this->assertNotSame($secondattempt->uniqueid, $basedattempt->uniqueid);
        $basedloaded = \question_engine::load_questions_usage_by_activity($basedattempt->uniqueid);
        foreach ($basedloaded->get_slots() as $slot) {
            $qa = $basedloaded->get_question_attempt($slot);
            $vars = json_decode($qa->get_step(0)->get_qt_var('_jps_vars'), true);
            $this->assertSame((int)$basedattempt->uniqueid, (int)$vars['attemptid']);
            $this->assertStringContainsString((string)$basedattempt->uniqueid, $qa->get_question_summary());
        }

        $quizobj->get_quiz()->attemptonlast = 0;
        $previewquba = \question_engine::make_questions_usage_by_activity('mod_quiz', $quizobj->get_context());
        $previewquba->set_preferred_behaviour($quizobj->get_quiz()->preferredbehaviour);
        $preview = quiz_create_attempt($quizobj, 4, false, $now + 3, true, $student->id);
        quiz_start_new_attempt($quizobj, $previewquba, $preview, 4, $now + 3);
        $preview = quiz_attempt_save_started($quizobj, $previewquba, $preview);
        $this->assertSame(1, (int)$preview->preview);
        $previewloaded = \question_engine::load_questions_usage_by_activity($preview->uniqueid);
        foreach ($previewloaded->get_slots() as $slot) {
            $vars = json_decode($previewloaded->get_question_attempt($slot)->get_step(0)->get_qt_var('_jps_vars'), true);
            $this->assertSame((int)$preview->uniqueid, (int)$vars['attemptid']);
        }
    }
}
