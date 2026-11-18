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

use qtype_numericaljps\jpscontext;
use qtype_numericaljps\jpscontextmanager;

/**
 * Tests for Moodle backup and restore support.
 *
 * @package qtype_numericaljps
 */
#[\PHPUnit\Framework\Attributes\CoversClass(\restore_qtype_numericaljps_plugin::class)]
/**
 * Restore test.
 *
 * @copyright 2026 Juan Pablo de Castro
 * @license http://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later
 * @package qtype_numericaljps
 */
final class restore_test extends \advanced_testcase {

    /**
     * Verify that a question and its JPScript context survive cross-course restore.
     *
     * The test backs up a linked question, restores it into another course and checks
     * that the restored mapping points to a valid copied context. It protects UUID,
     * ownership and question-link reconstruction in Moodle's restore API.
     */
    public function test_restore_question_with_jps_context(): void {
        global $DB, $CFG, $USER;

        require_once($CFG->dirroot . '/backup/util/includes/backup_includes.php');
        require_once($CFG->dirroot . '/backup/util/includes/restore_includes.php');
        require_once($CFG->dirroot .
            '/question/type/numericaljps/backup/moodle2/restore_qtype_numericaljps_plugin.class.php');

        $this->resetAfterTest();
        $this->setAdminUser();

        $generator = $this->getDataGenerator();
        $questiongenerator = $generator->get_plugin_generator('core_question');
        $course1 = $generator->create_course();
        $qbank1 = $generator->get_plugin_generator('mod_qbank')->create_instance([
            'course' => $course1->id,
        ]);
        $category = $questiongenerator->create_question_category([
            'contextid' => \context_module::instance($qbank1->cmid)->id,
        ]);
        $question = $questiongenerator->create_question('numericaljps', 'pi', [
            'category' => $category->id,
        ]);

        // Attach a real context so the nested jpscontext node is included in
        // the backup and has to be remapped on the destination site.
        $context = new jpscontext();
        $context->uuid = '11111111-1111-4111-8111-111111111111';
        $context->name = 'Restore test context';
        $context->script = 'x = 3.14;';
        $context->inputvars = ['x' => 3.14];
        $storedcontext = jpscontextmanager::store_as_new_version($context, $USER, $course1->id);
        $DB->set_field('question_numericaljps_options', 'jpscontextid', $storedcontext->id, [
            'questionid' => $question->id,
        ]);
        jpscontextmanager::map_question_to_jpscontext($question->id, $storedcontext->id);

        $quiz = $generator->get_plugin_generator('mod_quiz')->create_instance([
            'course' => $course1->id,
            'seb_program_autocomplete_program_quiz' => [],
        ]);
        quiz_add_quiz_question($question->id, $quiz);

        $backupcontroller = new \backup_controller(
            \backup::TYPE_1COURSE,
            $course1->id,
            \backup::FORMAT_MOODLE,
            \backup::INTERACTIVE_NO,
            \backup::MODE_IMPORT,
            $USER->id
        );
        $backupid = $backupcontroller->get_backupid();
        $backupcontroller->execute_plan();
        $backupcontroller->destroy();

        $course2 = $generator->create_course();
        $restorecontroller = new \restore_controller(
            $backupid,
            $course2->id,
            \backup::INTERACTIVE_NO,
            \backup::MODE_IMPORT,
            $USER->id,
            \backup::TARGET_EXISTING_ADDING
        );
        $restorecontroller->execute_precheck();
        $restorecontroller->execute_plan();
        $restorecontroller->destroy();

        $restoredquestions = $DB->get_records('question', [
            'name' => 'Pi to two d.p.',
            'qtype' => 'numericaljps',
        ], 'id ASC');
        $this->assertCount(2, $restoredquestions);
        // The source question has the lower id; the restored question is the
        // last one created by the restore operation.
        $restoredquestion = end($restoredquestions);

        $restoredoption = $DB->get_record('question_numericaljps_options', [
            'questionid' => $restoredquestion->id,
        ]);
        $this->assertNotEmpty($restoredoption->jpscontextid);
        $restoredcontext = $DB->get_record('qtype_numericaljps_context', [
            'id' => $restoredoption->jpscontextid,
        ]);
        $this->assertSame($context->uuid, $restoredcontext->uuid);
        $this->assertSame($context->script, jpscontext::from_json($restoredcontext->contextjson)->script);
        $this->assertTrue($DB->record_exists('qtype_numericaljps_context_map', [
            'questionid' => $restoredquestion->id,
            'contextid' => $restoredcontext->id,
        ]));
        $this->assertSame(5, $DB->count_records('question_answers', [
            'question' => $restoredquestion->id,
        ]));
        $this->assertSame(5, $DB->count_records('question_numericaljps_answer', [
            'question' => $restoredquestion->id,
        ]));
    }

    /**
     * Verify conversion of current and legacy backup XML layouts.
     *
     * Both layouts must retain answer tolerances while normalizing their records into
     * the structure consumed by restore. This prevents older Numerical JPScript
     * backups from silently changing grading boundaries after import.
     *
     * @param array $plugindata Question-type plugin data from the backup converter.
     */
    #[\PHPUnit\Framework\Attributes\DataProvider('backup_layout_provider')]
    public function test_convert_backup_layouts(array $plugindata): void {
        global $CFG;
        require_once($CFG->dirroot . '/backup/util/includes/restore_includes.php');
        require_once($CFG->dirroot .
            '/question/type/numericaljps/backup/moodle2/restore_qtype_numericaljps_plugin.class.php');

        $data = \restore_qtype_numericaljps_plugin::convert_backup_to_questiondata([
            'qtype' => 'numericaljps',
            'name' => 'Question',
            'plugin_qtype_numericaljps_question' => $plugindata,
        ]);

        $this->assertSame('0.05', (string)$data->options->answers[0]->tolerance);
        $this->assertSame('0', (string)$data->options->answers[1]->tolerance);
        $this->assertSame(1, (int)$data->options->showunits);
        $this->assertSame(0.2, (float)$data->options->unitpenalty);
    }

    /**
     * Provide backup layout and answer option data for restore tests.
     *
     * @return array<string, array{0: array}>
     */
    public static function backup_layout_provider(): array {
        $answers = [
            'answer' => [
                ['id' => 10, 'answertext' => '3.14', 'fraction' => 1],
                ['id' => 11, 'answertext' => '*', 'fraction' => 0],
            ],
        ];
        $option = [
            'id' => 20,
            'showunits' => 1,
            'unitsleft' => 0,
            'unitgradingtype' => 1,
            'unitpenalty' => 0.2,
            'jpscontextid' => 30,
        ];
        $records = [
            ['id' => 40, 'answer' => 10, 'tolerance' => '0.05'],
        ];

        return [
            'current' => [[
                'answers' => $answers,
                'numericaljps_option' => $option,
                'numericaljps_record' => $records,
            ]],
            'legacy' => [[
                'answers' => $answers,
                'numericaljps_options' => ['numericaljps_option' => [$option]],
                'numericaljps_records' => ['numericaljps_record' => $records],
            ]],
        ];
    }
}
