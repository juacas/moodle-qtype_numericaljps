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
// along with Moodle.  If not, see <http://www.gnu.org/licenses/>.

/**
 * Test helpers for the numericaljps question type.
 *
 * @package    qtype
 * @subpackage numericaljps
 * @copyright  2011 The Open University
 * @license    http://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later
 */


/**
 * Test helper class for the numericaljps question type.
 *
 * @copyright  2011 The Open University
 * @license    http://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later
 * @package qtype_numericaljps
 */
class qtype_numericaljps_test_helper extends question_test_helper {
    /**
     * Return the names of the question fixtures provided by this helper.
     */
    public function get_test_questions() {
        return ['pi', 'unit', 'currency', 'pi3tries'];
    }

    /**
     * Build the shared currency fixture used by grading and behaviour tests.
     *
     * The question asks for `$666 + $666`, accepts the numeric value 1332 and
     * configures `$` as a unit with multiplier 1. The unit is entered in the
     * same response field and displayed to the left of the number. Omitting or
     * replacing it therefore exercises Moodle's unit penalty and validation
     * paths while keeping the underlying expected answer purely numeric.
     *
     * @return qtype_numericaljps_question Configured currency question.
     */
    public function make_numericaljps_question_pi() {
        question_bank::load_question_definition_classes('numericaljps');
        $num = new qtype_numericaljps_question();
        test_question_maker::initialise_a_question($num);
        $num->name = 'Pi to two d.p.';
        $num->questiontext = 'What is pi to two d.p.?';
        $num->generalfeedback = 'Generalfeedback: 3.14 is the right answer.';
        $num->answers = [
            13 => new qtype_numericaljps_answer(
                13,
                '3.14',
                1.0,
                'Very good.',
                FORMAT_HTML,
                0
            ),
            14 => new qtype_numericaljps_answer(
                14,
                '3.142',
                0.0,
                'Too accurate.',
                FORMAT_HTML,
                0.005
            ),
            15 => new qtype_numericaljps_answer(
                15,
                '3.1',
                0.0,
                'Not accurate enough.',
                FORMAT_HTML,
                0.05
            ),
            16 => new qtype_numericaljps_answer(
                16,
                '3',
                0.0,
                'Not accurate enough.',
                FORMAT_HTML,
                0.5
            ),
            17 => new qtype_numericaljps_answer(
                17,
                '*',
                0.0,
                'Completely wrong.',
                FORMAT_HTML,
                0
            ),
        ];
        $num->qtype = question_bank::get_qtype('numericaljps');
        $num->unitdisplay = qtype_numericaljps::UNITOPTIONAL;
        $num->unitgradingtype = 0;
        $num->unitpenalty = 0.2;
        $num->ap = new qtype_numericaljps_answer_processor([]);

        return $num;
    }

    /**
     * Get the form data that corresponds to saving a numericaljps question.
     *
     * This question asks for Pi to two decimal places. It has feedback
     * for various wrong responses. There is hint data there, but
     * it is all blank, so no hints are created if this question is saved.
     *
     * @return stdClass simulated question form data.
     */
    public function get_numericaljps_question_form_data_pi() {
        $form = new stdClass();
        $form->name = 'Pi to two d.p.';
        $form->questiontext = [];
        $form->questiontext['format'] = '1';
        $form->questiontext['text'] = 'What is pi to two d.p.?';

        $form->defaultmark = 1;
        $form->generalfeedback = [];
        $form->generalfeedback['format'] = '1';
        $form->generalfeedback['text'] = 'Generalfeedback: 3.14 is the right answer.';

        $form->noanswers = 6;
        $form->answer = [];
        $form->answer[0] = '3.14';
        $form->answer[1] = '3.142';
        $form->answer[2] = '3.1';
        $form->answer[3] = '3';
        $form->answer[4] = '*';
        $form->answer[5] = '';

        $form->tolerance = [];
        $form->tolerance[0] = 0;
        $form->tolerance[1] = 0;
        $form->tolerance[2] = 0;
        $form->tolerance[3] = 0;
        $form->tolerance[4] = 0;
        $form->tolerance[5] = 0;

        $form->fraction = [];
        $form->fraction[0] = '1.0';
        $form->fraction[1] = '0.0';
        $form->fraction[2] = '0.0';
        $form->fraction[3] = '0.0';
        $form->fraction[4] = '0.0';
        $form->fraction[5] = '0.0';

        $form->feedback = [];
        $form->feedback[0] = [];
        $form->feedback[0]['format'] = '1';
        $form->feedback[0]['text'] = 'Very good.';

        $form->feedback[1] = [];
        $form->feedback[1]['format'] = '1';
        $form->feedback[1]['text'] = 'Too accurate.';

        $form->feedback[2] = [];
        $form->feedback[2]['format'] = '1';
        $form->feedback[2]['text'] = 'Not accurate enough.';

        $form->feedback[3] = [];
        $form->feedback[3]['format'] = '1';
        $form->feedback[3]['text'] = 'Not accurate enough.';

        $form->feedback[4] = [];
        $form->feedback[4]['format'] = '1';
        $form->feedback[4]['text'] = 'Completely wrong.';

        $form->feedback[5] = [];
        $form->feedback[5]['format'] = '1';
        $form->feedback[5]['text'] = '';

        $form->unitrole = '3';
        $form->unitpenalty = 0.1;
        $form->unitgradingtypes = '1';
        $form->unitsleft = '0';
        $form->nounits = 1;
        $form->multiplier = [];
        $form->multiplier[0] = '1.0';

        $form->penalty = '0.3333333';
        $form->numhints = 2;
        $form->hint = [];
        $form->hint[0] = [];
        $form->hint[0]['format'] = '1';
        $form->hint[0]['text'] = '';

        $form->hint[1] = [];
        $form->hint[1]['format'] = '1';
        $form->hint[1]['text'] = '';

        $form->qtype = 'numericaljps';
        $form->status = \core_question\local\bank\question_version_status::QUESTION_STATUS_READY;

        $form->hint = [
            [
                'text' => 'Just over 3',
                'format' => FORMAT_HTML,
            ],
        ];

        return $form;
    }

    /**
     * Get the form data that corresponds to saving a numericaljps question.
     *
     * Like {@link get_numericaljps_question_form_data_pi()}, but
     * this time with two hints, making this suitable for use
     * with the Interactive with multiple tries behaviour.
     *
     * @return stdClass simulated question form data.
     */
    public function get_numericaljps_question_form_data_pi3tries() {
        $form = $this->get_numericaljps_question_form_data_pi();
        $form->hint = [
            [
                'text' => 'First hint',
                'format' => FORMAT_HTML,
            ],
            [
                'text' => 'Second hint',
                'format' => FORMAT_HTML,
            ],
        ];
        return $form;
    }

    /**
     * Build the standard question fixture for the pi grading tests.
     */
    public function get_numericaljps_question_data_pi() {
        $q = new stdClass();
        $q->name = 'Pi to two d.p.';
        $q->questiontext = 'What is pi to two d.p.?';
        $q->questiontextformat = FORMAT_HTML;
        $q->generalfeedback = 'Generalfeedback: 3.14 is the right answer.';
        $q->generalfeedbackformat = FORMAT_HTML;
        $q->defaultmark = 1;
        $q->penalty = 0.3333333;
        $q->qtype = 'numericaljps';
        $q->length = '1';
        $q->status = \core_question\local\bank\question_version_status::QUESTION_STATUS_READY;
        $q->version = 1;
        $q->createdby = '2';
        $q->modifiedby = '2';
        $q->options = new stdClass();
        $q->options->answers = [];
        $q->options->answers[0] = new stdClass();
        $q->options->answers[0]->answer = '3.14';
        $q->options->answers[0]->fraction = 1.0;
        $q->options->answers[0]->feedback = 'Very good.';
        $q->options->answers[0]->feedbackformat = FORMAT_HTML;
        $q->options->answers[0]->tolerance = '0';

        $q->options->answers[1] = new stdClass();
        $q->options->answers[1]->answer = '3.142';
        $q->options->answers[1]->fraction = 0.0;
        $q->options->answers[1]->feedback = 'Too accurate.';
        $q->options->answers[1]->feedbackformat = FORMAT_HTML;
        $q->options->answers[1]->tolerance = '0';

        $q->options->answers[2] = new stdClass();
        $q->options->answers[2]->answer = '3.1';
        $q->options->answers[2]->fraction = 0.0;
        $q->options->answers[2]->feedback = 'Not accurate enough.';
        $q->options->answers[2]->feedbackformat = FORMAT_HTML;
        $q->options->answers[2]->tolerance = '0';

        $q->options->answers[3] = new stdClass();
        $q->options->answers[3]->answer = '3';
        $q->options->answers[3]->answerformat = '0';
        $q->options->answers[3]->fraction = 0.0;
        $q->options->answers[3]->feedback = 'Not accurate enough.';
        $q->options->answers[3]->feedbackformat = FORMAT_HTML;
        $q->options->answers[3]->tolerance = '0';

        $q->options->answers[4] = new stdClass();
        $q->options->answers[4]->answer = '*';
        $q->options->answers[4]->answerformat = '0';
        $q->options->answers[4]->fraction = 0.0;
        $q->options->answers[4]->feedback = 'Completely wrong.';
        $q->options->answers[4]->feedbackformat = FORMAT_HTML;
        $q->options->answers[4]->tolerance = '0';

        $q->options->units = [];

        $q->options->unitgradingtype = '0';
        $q->options->unitpenalty = 0.1;
        $q->options->showunits = '3';
        $q->options->unitsleft = '0';

        return $q;
    }

        /**
         * Makes a numericaljps question with a choice (select menu) of units.
         * @return qtype_numericaljps_question
         */
    public function make_numericaljps_question_unit() {
        question_bank::load_question_definition_classes('numericaljps');
        $num = new qtype_numericaljps_question();
        test_question_maker::initialise_a_question($num);
        $num->name = 'numericaljps with units';
        $num->questiontext = 'What is 1 m + 25 cm?';
        $num->generalfeedback = 'Generalfeedback: 1.25m or 125cm is the right answer.';
        $num->answers = [
            13 => new qtype_numericaljps_answer(13, '1.25', 1.0, 'Very good.', FORMAT_HTML, 0),
            14 => new qtype_numericaljps_answer(14, '1.25', 0.5, 'Vaguely right.', FORMAT_HTML, 0.05),
            17 => new qtype_numericaljps_answer(17, '*', 0.0, 'Completely wrong.', FORMAT_HTML, 0),
        ];
        $num->qtype = question_bank::get_qtype('numericaljps');
        $num->unitdisplay = qtype_numericaljps::UNITSELECT;
        $num->unitgradingtype = qtype_numericaljps::UNITGRADEDOUTOFMARK;
        $num->unitpenalty = 0.5;
        $num->ap = new qtype_numericaljps_answer_processor(['m' => 1, 'cm' => 100]);

        return $num;
    }

    /**
     * Makes a numericaljps question with correct ansewer 3.14, and various incorrect
     * answers with different feedback.
     * @return qtype_numericaljps_question
     */
    public function make_numericaljps_question_currency() {
        question_bank::load_question_definition_classes('numericaljps');
        $num = new qtype_numericaljps_question();
        test_question_maker::initialise_a_question($num);
        $num->name = 'Add money';
        $num->questiontext = 'What is $666 + $666?';
        $num->generalfeedback = 'Generalfeedback: $1,332 is the right answer.';
        $num->answers = [
            13 => new qtype_numericaljps_answer(13, '1332', 1.0, 'Very good.', FORMAT_HTML, 0),
            14 => new qtype_numericaljps_answer(14, '*', 0.0, 'Wrong.', FORMAT_HTML, 0),
        ];
        $num->qtype = question_bank::get_qtype('numericaljps');
        $num->unitdisplay = qtype_numericaljps::UNITINPUT;
        $num->unitgradingtype = qtype_numericaljps::UNITGRADEDOUTOFMAX;
        $num->unitpenalty = 0.2;
        $num->ap = new qtype_numericaljps_answer_processor(['$' => 1], true);

        return $num;
    }
}
