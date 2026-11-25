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

namespace qtype_numericaljps\local;

/**
 * Finish JPScript initialisation after Moodle has persisted a question usage.
 * This allows the JPScript to access the usage ID and step ID, which are not available
 * when the question is first loaded.
 * The usage ID is the quiz_attempts.uniqueid, which is the question usage ID and is
 * populated as built-in variable for the JPScript as "attemptid" and "attemptstepid".
 *
 * @package qtype_numericaljps
 * @copyright  2025 Juan Pablo de Castro <juan.pablo.de.castro@gmail.com>
 * @license    http://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later
 */
class attempt_initializer {
    /**
     * Initialise the JPS questions in a saved usage. Repeated calls are harmless.
     *
     * @param int $usageid The question usage ID (quiz_attempts.uniqueid).
     * @return int Number of question attempts updated.
     */
    public static function initialise_usage(int $usageid): int {
        global $DB;

        // Most quizzes do not contain JPS questions. Check the saved question
        // types before loading and reconstructing the entire question usage.
        $hasjpsquestions = $DB->record_exists_sql(
            'SELECT 1
               FROM {question_attempts} qa
               JOIN {question} q ON q.id = qa.questionid
              WHERE qa.questionusageid = ?
                AND q.qtype IN (?, ?)',
            [$usageid, 'numericaljps', 'majpscript']
        );
        if (!$hasjpsquestions) {
            return 0;
        }

        $transaction = $DB->start_delegated_transaction();
        $quba = \question_engine::load_questions_usage_by_activity($usageid);
        $updatedslots = [];

        foreach ($quba->get_slots() as $slot) {
            $qa = $quba->get_question_attempt($slot);
            $question = $qa->get_question(false);
            if (!in_array($question->get_type_name(), ['numericaljps', 'majpscript'], true)) {
                continue;
            }

            $step = $qa->get_step(0);
            $stepid = (int)$step->get_id();
            if (!$stepid) {
                throw new \coding_exception('Cannot initialise JPScript before the question attempt step is saved.');
            }
            if (
                (int)$step->get_qt_var('_jps_attemptid') === $usageid &&
                    (int)$step->get_qt_var('_jps_attemptstepid') === $stepid
            ) {
                continue;
            }

            // Loaded steps are read-only. Keep the saved step ID in a mutable
            // copy while running the script, then persist its output below.
            $workingstep = new \question_attempt_step(
                $step->get_all_data(),
                $step->get_timecreated(),
                $step->get_user_id(),
                $stepid
            );
            $context = jps_context_service::run_for_attempt(
                $question,
                $workingstep,
                $qa->get_variant(),
                0,
                $usageid
            );
            if ($context === null) {
                continue;
            }

            $data = array_merge(jps_context_service::attempt_state($context), [
                '_jps_attemptid' => $usageid,
                '_jps_attemptstepid' => $stepid,
            ]);

            foreach ($data as $name => $value) {
                $recordid = $DB->get_field('question_attempt_step_data', 'id', [
                    'attemptstepid' => $stepid,
                    'name' => $name,
                ]);
                if ($recordid) {
                    $DB->set_field('question_attempt_step_data', 'value', (string)$value, ['id' => $recordid]);
                } else {
                    $DB->insert_record('question_attempt_step_data', (object)[
                        'attemptstepid' => $stepid,
                        'name' => $name,
                        'value' => (string)$value,
                    ]);
                }
            }
            $updatedslots[] = $slot;
        }

        if ($updatedslots) {
            // Loading again applies the saved variables to fresh question
            // definitions. Regrade refreshes the persisted answer summaries.
            $quba = \question_engine::load_questions_usage_by_activity($usageid);
            foreach ($updatedslots as $slot) {
                $quba->regrade_question($slot);
            }
            \question_engine::save_questions_usage_by_activity($quba);
        }
        $transaction->allow_commit();
        return count($updatedslots);
    }

    /**
     * Initialise a quiz usage after Moodle saves its attempt and question steps.
     *
     * Both the normal and preview start events carry a snapshot of the saved
     * attempt. The state-change hook in Moodle 4.5 fires before this point, when
     * uniqueid has not yet been assigned.
     *
     * @param \core\event\base $event Started quiz attempt event.
     */
    public static function quiz_attempt_saved(\core\event\base $event): void {
        global $DB;

        $attempt = $event->get_record_snapshot('quiz_attempts', $event->objectid);
        if (!$attempt) {
            $attempt = $DB->get_record('quiz_attempts', ['id' => $event->objectid], 'id, uniqueid');
        }
        if ($attempt && !empty($attempt->uniqueid)) {
            self::initialise_usage((int)$attempt->uniqueid);
        }
    }

    /**
     * A redo adds a new step after the quiz attempt has already started.
     *
     * @param \mod_quiz\event\attempt_question_restarted $event Restart event.
     */
    public static function question_restarted(\mod_quiz\event\attempt_question_restarted $event): void {
        global $DB;

        $usageid = (int)$DB->get_field('quiz_attempts', 'uniqueid', ['id' => $event->objectid]);
        if ($usageid) {
            // Redo moves the old attempt to a new slot and starts a fresh one
            // in the original slot. Markers identify which one needs work.
            self::initialise_usage($usageid);
        }
    }
}
