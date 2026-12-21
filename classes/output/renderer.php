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

namespace qtype_numericaljps\output;

use qtype_numericaljps\jpscripter;
use plugin_renderer_base;
use qtype_renderer;
use question_attempt;
use question_state;
use question_display_options;
use html_writer;
use qtype_numericaljps;

/**
 * numericaljps question renderer class.
 *
 * @package qtype_numericaljps
 * @copyright 2009 The Open University
 * @license http://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later
 */


/**
 * Generates the output for short answer questions.
 *
 * @copyright 2009 The Open University
 * @license http://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later
 */
class renderer extends qtype_renderer {
    /**
     * Handles formulation and controls.
     */
    public function formulation_and_controls(
        question_attempt $qa,
        question_display_options $options
    ) {

        $question = $qa->get_question();
        $currentanswer = $qa->get_last_qt_var('answer');
        if ($question->has_separate_unit_field()) {
            $selectedunit = $qa->get_last_qt_var('unit');
        } else {
            $selectedunit = null;
        }

        $inputname = $qa->get_qt_field_name('answer');
        $inputattributes = [
            'type' => 'text',
            'name' => $inputname,
            'value' => $currentanswer,
            'id' => $inputname,
            'size' => 30,
            'class' => 'form-control d-inline',
        ];
        if ($question->allowanswerexpressions) {
            $inputattributes['maxlength'] = 250;
        }

        if ($options->readonly) {
            $inputattributes['readonly'] = 'readonly';
        }

        $feedbackimg = '';
        if ($options->correctness) {
            [$value, $unit, $multiplier] = $question->process_response_value(
                $currentanswer,
                $selectedunit
            );
            $complexvalue = \qtype_numericaljps\jpscript\Complex::parse((string)$value, false);
            $answer = $question->get_matching_answer($complexvalue, $multiplier);
            if ($answer) {
                $unitisright = $question->is_unit_right($answer, $complexvalue, $multiplier);
                $fraction = $question->apply_unit_penalty($answer->fraction, $unitisright);
            } else {
                $fraction = 0;
            }
            $inputattributes['class'] .= ' ' . $this->feedback_class($fraction);
            $feedbackimg = $this->feedback_image($fraction);
        }

        $questiontext = $question->format_questiontext($qa);
        $placeholder = false;
        if (preg_match('/_____+/', $questiontext, $matches)) {
            $placeholder = $matches[0];
            $inputattributes['size'] = round(strlen($placeholder) * 1.1);
        }

        $input = html_writer::empty_tag('input', $inputattributes) . $feedbackimg;

        if ($question->has_separate_unit_field()) {
            if ($question->unitdisplay == qtype_numericaljps::UNITRADIO) {
                $choices = [];
                $i = 1;
                foreach ($question->ap->get_unit_options() as $unit) {
                    $id = $qa->get_qt_field_name('unit') . '_' . $i++;
                    $radioattrs = ['type' => 'radio', 'id' => $id, 'value' => $unit,
                            'name' => $qa->get_qt_field_name('unit')];
                    if ($unit == $selectedunit) {
                        $radioattrs['checked'] = 'checked';
                    }
                    $choices[] = html_writer::tag(
                        'label',
                        html_writer::empty_tag('input', $radioattrs) . $unit,
                        ['for' => $id, 'class' => 'unitchoice']
                    );
                }

                $unitchoice = html_writer::tag(
                    'span',
                    implode(' ', $choices),
                    ['class' => 'unitchoices']
                );
            } else if ($question->unitdisplay == qtype_numericaljps::UNITSELECT) {
                $unitchoice = html_writer::label(
                    get_string('selectunit', 'qtype_numericaljps'),
                    'menu' . $qa->get_qt_field_name('unit'),
                    false,
                    ['class' => 'accesshide']
                );
                $unitchoice .= html_writer::select(
                    $question->ap->get_unit_options(),
                    $qa->get_qt_field_name('unit'),
                    $selectedunit,
                    ['' => 'choosedots'],
                    ['disabled' => $options->readonly]
                );
            }

            if ($question->ap->are_units_before()) {
                $input = $unitchoice . ' ' . $input;
            } else {
                $input = $input . ' ' . $unitchoice;
            }
        }

        if ($placeholder) {
            $inputinplace = html_writer::tag(
                'label',
                $options->add_question_identifier_to_label(get_string('answer')),
                ['for' => $inputattributes['id'], 'class' => 'sr-only']
            );
            $inputinplace .= $input;
            $questiontext = substr_replace(
                $questiontext,
                $inputinplace,
                strpos($questiontext, $placeholder),
                strlen($placeholder)
            );
        }

        $result = html_writer::tag('div', $questiontext, ['class' => 'qtext']);

        if (!$placeholder) {
            $result .= html_writer::start_tag('div', ['class' => 'ablock d-flex flex-wrap align-items-center']);
            $label = $options->add_question_identifier_to_label(get_string('answercolon', 'qtype_numericaljps'), true);
            $result .= html_writer::tag(
                'label',
                $label,
                ['for' => $inputattributes['id']]
            );
            $result .= html_writer::tag('span', $input, ['class' => 'answer']);
            $result .= html_writer::end_tag('div');
        }

        if ($qa->get_state() == question_state::$invalid) {
            $result .= html_writer::nonempty_tag(
                'div',
                $question->get_validation_error(['answer' => $currentanswer, 'unit' => $selectedunit]),
                ['class' => 'validationerror']
            );
        }
        // Load jscript resources for plotting.
        jpscripter::include_jpscripter_resources($this->page);

        return $result;
    }

    /**
     * Handles specific feedback.
     */
    public function specific_feedback(question_attempt $qa) {
        $question = $qa->get_question();

        if ($question->has_separate_unit_field()) {
            $selectedunit = $qa->get_last_qt_var('unit');
        } else {
            $selectedunit = null;
        }
        [$value, $unit, $multiplier] = $question->process_response_value(
            $qa->get_last_qt_var('answer'),
            $selectedunit
        );
        $complexvalue = \qtype_numericaljps\jpscript\Complex::parse((string)$value, false);
        $answer = $question->get_matching_answer($complexvalue, $multiplier);

        if ($answer && $answer->feedback) {
            $feedback = $question->format_text(
                $answer->feedback,
                $answer->feedbackformat,
                $qa,
                'question',
                'answerfeedback',
                $answer->id
            );
        } else {
            $feedback = '';
        }

        if ($question->unitgradingtype && !$question->ap->is_known_unit($unit)) {
            $feedback .= html_writer::tag('p', get_string('unitincorrect', 'qtype_numericaljps'));
        }

        return $feedback;
    }

    /**
     * Handles correct response.
     */
    public function correct_response(question_attempt $qa) {
        $question = $qa->get_question();
        $answer = $question->get_correct_answer();
        if (!$answer) {
            return '';
        }

        $response = str_replace('.', $question->ap->get_point(), $answer->answer);
        if ($question->unitdisplay != qtype_numericaljps::UNITNONE) {
            $response = $question->ap->add_unit($response);
        }

        return get_string('correctansweris', 'qtype_shortanswer', $response);
    }
}
