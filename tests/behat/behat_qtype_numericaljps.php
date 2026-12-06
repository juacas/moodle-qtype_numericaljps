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

use Behat\Gherkin\Node\TableNode;
use qtype_numericaljps\jpscontext;
use qtype_numericaljps\jpscontextmanager;

/**
 * Behat steps for questions which require a JPScript context.
 *
 * @package qtype_numericaljps
 * @copyright 2026 Juan Pablo de Castro
 * @license http://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later
 */
class behat_qtype_numericaljps extends behat_question_base {
    /**
     * Open the Numerical JPScript question form from the question bank.
     *
     * @Given /^I open a new Numerical JPScript question form$/
     */
    public function i_open_a_new_numericaljps_question_form(): void {
        $this->execute('behat_forms::press_button', get_string('createnewquestion', 'question'));
        $this->execute('behat_forms::i_set_the_field_to', [$this->escape('Numerical JP Script'), 1]);
        $this->execute('behat_general::i_click_on', ['.submitbutton', 'css_element']);
    }

    /**
     * Create a real context owned by the scenario teacher.
     *
     * @param string $name Context name.
     * @return int Stored context ID.
     */
    private function create_test_context(string $name): int {
        global $DB;

        $owner = $DB->get_record('user', ['username' => 'teacher'], '*', MUST_EXIST);
        $courseid = $DB->get_field('course', 'id', ['shortname' => 'C1'], MUST_EXIST);
        $context = new jpscontext();
        $context->name = $name;
        $context->script = 'testvalue = 1;';
        $context = jpscontextmanager::store_as_new_version($context, $owner, (int)$courseid);
        return (int)$context->id;
    }

    /**
     * Create a question through the form and select a real context before saving.
     *
     * The core question helper submits the form immediately after filling its
     * fields. This variant supplies the required context before that submission.
     *
     * @Given /^I add a Numerical JPScript question with a test context filling the form with:$/
     * @param TableNode $questiondata Form field values.
     */
    public function i_add_a_numericaljps_question_with_a_test_context(TableNode $questiondata): void {
        $this->i_open_a_new_numericaljps_question_form();
        $this->execute('behat_forms::i_set_the_following_fields_to_these_values', $questiondata);

        $contextid = $this->create_test_context('Behat question context');
        if (method_exists($this->getSession()->getDriver(), 'getWebDriver')) {
            $this->getSession()->executeScript(
                'document.getElementById("id_jpscontextid").value = ' . $contextid . ';'
            );
        } else {
            $this->getSession()->getPage()->find('css', '#id_jpscontextid')->setValue((string)$contextid);
        }
        $this->execute('behat_forms::press_button', 'id_submitbutton');
    }

    /**
     * Attach a context to a question generated directly into the test database.
     *
     * @Given /^the Numerical JPScript question "([^"]+)" has a test context$/
     * @param string $questionname Generated question name.
     */
    public function the_numericaljps_question_has_a_test_context(string $questionname): void {
        global $DB;

        $questionid = $DB->get_field('question', 'id', ['name' => $questionname], MUST_EXIST);
        $contextid = $this->create_test_context('Behat context for ' . $questionname);
        $DB->set_field('question_numericaljps_options', 'jpscontextid', $contextid, ['questionid' => $questionid]);
        jpscontextmanager::map_question_to_jpscontext((int)$questionid, $contextid);
    }
}
