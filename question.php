<?php

use qtype_numericaljps\jpscontext;
use qtype_numericaljps\jpscontextmanager;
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
 * numericaljps question definition class.
 *
 * @package    qtype
 * @subpackage numericaljps
 * @copyright  2009 The Open University
 * @license    http://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later
 */


defined('MOODLE_INTERNAL') || die();

require_once($CFG->dirroot . '/question/type/questionbase.php');

/**
 * Represents a numericaljps question.
 *
 * @copyright  2009 The Open University
 * @license    http://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later
 */
class qtype_numericaljps_question extends question_graded_automatically {
    /** @var array of jpscript variables. */
    public $vars = [];
    /** @var array of question_answer. */
    public $answers = [];

    /** @var int one of the constants UNITNONE, UNITRADIO, UNITSELECT or UNITINPUT. */
    public $unitdisplay;
    /** @var int one of the constants UNITGRADEDOUTOFMARK or UNITGRADEDOUTOFMAX. */
    public $unitgradingtype;
    /** @var number the penalty for a missing or unrecognised unit. */
    public $unitpenalty;
    /** @var boolean whether the units come before or after the number */
    public $unitsleft;
    /** @var boolean whether to show the units in the question text */
    public $showunits;
    /** @var int jpscontextid and vars. */
    public $jpscontextid = null;
    /** @var qtype_numericaljps_answer_processor */
    public $ap;

    public function get_expected_data() {
        $expected = array('answer' => PARAM_RAW_TRIMMED);
        if ($this->has_separate_unit_field()) {
            $expected['unit'] = PARAM_RAW_TRIMMED;
        }
        return $expected;
    }

    public function has_separate_unit_field() {
        return $this->unitdisplay == qtype_numericaljps::UNITRADIO ||
                $this->unitdisplay == qtype_numericaljps::UNITSELECT;
    }

    /**
     * Utility: compute variables using a shared var generator.
     * @param question_attempt_step $step
     * @param mixed $variant
     * @return array
    */
    protected function compute_attempt_variables(question_attempt_step $step, $variant): array {
        // Load context.
        $jpscontext = jpscontextmanager::get_context_by_id((int)$this->jpscontextid);
        if (!$jpscontext) {
            return []; // No context found.
        }
        // Add input parameters from the attempt step.
        $stepdata = $step->get_all_data();
        $stepvars = [];
        if ($step) {
            $stepvars['attemptid'] = $step->get_id();
            $stepvars['questionid'] = $this->id;
            $stepvars['userid'] = $step->get_user_id();
        }
        foreach ($stepvars as $varname => $value) {
            $jpscontext->inputvars[$varname] = $value;
        }

        // Create jpscripter and run.
        $scripter = new qtype_numericaljps\jpscripter($jpscontext);
        $result = $scripter->run_script();
        $vars = $result->vars;

        return $vars;
    }
    /**
     * Get variables from question_attempt_step state.
     * @param mixed $step
     * @return array
     */
    protected function get_step_vars(?question_attempt_step $step): array {
        if (!$step) {
            return [];
        }
        if ($this->vars) {
            return $this->vars;
        }
        $json = $step->get_qt_var('_jps_vars');
        if (!$json) {
            return [];
        }
        $this->vars = json_decode($json, true);
        return is_array($this->vars) ? $this->vars : [];
    }
    public function start_attempt(question_attempt_step $step, $variant) {
        $step->set_qt_var('_separators',
                $this->ap->get_point() . '$' . $this->ap->get_separator());
        // TODO: Add jpscript vars if step does not already have them.
        $this->vars = $this->compute_attempt_variables($step, $variant);
        $step->set_qt_var('_jps_vars', json_encode($this->vars));
        $this->apply_attempt_state($step);
    }
    public function apply_attempt_state(question_attempt_step $step) {
        list($point, $separator) = explode('$', $step->get_qt_var('_separators'));
                $this->ap->set_characters($point, $separator);
        // Get jpscript vars.
        // Restore variables from step for consistent rendering.
        $vars = $this->get_step_vars($step);

        // Subtitute placeholders in text fragments and answers.
        $this->questiontext = $this->apply_placeholders_to_text($this->questiontext, $vars);
        $this->generalfeedback = $this->apply_placeholders_to_text($this->generalfeedback, $vars);
        // $this->textfragments = $this->apply_placeholders_to_fragments($this->textfragments, $this->vars);
        foreach ($this->answers as $answer) {
            $answer->answer = $this->apply_placeholders_to_text($answer->answer, $vars);
            $answer->feedback = $this->apply_placeholders_to_text($answer->feedback, $vars);
        }
        // Question hints.
        foreach ($this->hints as $hint) {
            $hint->hint = $this->apply_placeholders_to_text($hint->hint, $vars);
        }
        // Insert plots in any at marks $plot[plotname].
        // TODO.
        $this->questiontext = $this->insert_mathplot_widgets($this->questiontext, $vars);
    }
    /**
     * Insert mathPlotWidget.
     */
    public function insert_mathplot_widgets($text, $vars): string {
        if (isset($vars['plotdefs'])) {
            foreach ($vars['plotdefs'] as $plotdef) {
                if (!isset($plotdef['name'])) {
                    continue;
                }
                $plotname = $plotdef['name'];
                $text = $this->insert_plot_in_text(
                    $text,
                    $plotname,
                    $plotdef
                );
            }
        }
        return $text;
    }
    public function insert_plot_in_text($text, $plotname, $plotdef) {
        global $PAGE;
        $placeholder = '$plot[' . $plotname . ']';
        $plotdivid = 'mathplotwidget_' . $plotname . '_' . uniqid();
        $widgetdef = self::encodeURIComponent(json_encode($plotdef));
        $div = html_writer::tag('div', "", ['id' => $plotdivid, 'data-mathplotwidget' => $widgetdef]);
        return str_replace($placeholder, $div, $text);
    }
    /**
     * Source - https://stackoverflow.com/a
     * Posted by Gumbo, modified by community. See post 'Timeline' for change history
     * Retrieved 2025-12-04, License - CC BY-SA 3.0
     */
    public static function encodeURIComponent($str) { // phpcs:ignore
        $revert = array('%21'=>'!', '%2A'=>'*', '%27'=>"'", '%28'=>'(', '%29'=>')');
        return strtr(rawurlencode($str), $revert);
    }
    /**
     * Apply placeholeders to text.
     * @param string $text
     * @param array $vars
     * @return string
     */
    protected function apply_placeholders_to_text($text, $vars) {
        // Create array of placeholders with dollar signs.
        $placeholders = [];
        foreach ($vars as $varname => $value) {
            if (is_array($value) || is_object($value)) {
                continue; // Cannot replace complex values, TODO: handle array?
            }
            $placeholders['$' . $varname ] = $value;
        }
        // Replace all placeholders in text.
        $text = str_replace(array_keys($placeholders), array_values($placeholders), $text);
        return $text;
    }
    /**
     * Apply placeholders to fragments.
     * @param array $fragments
     * @param array $vars
     * @return array
     */
    protected function apply_placeholders_to_fragments(array $fragments, array $vars): array {
        if (empty($vars) || empty($fragments)) {
            return $fragments;
        }
        $replaced = [];
        foreach ($fragments as $frag) {
            $replaced[] = $this->apply_placeholders_to_text((string)$frag, $vars);
        }
        return $replaced;
    }
    public function summarise_response(array $response) {
        if (isset($response['answer'])) {
            $resp = $response['answer'];
        } else {
            $resp = null;
        }

        if ($this->has_separate_unit_field() && !empty($response['unit'])) {
            $resp = $this->ap->add_unit($resp, $response['unit']);
        }

        return $resp;
    }

    public function un_summarise_response(string $summary) {
        if ($this->has_separate_unit_field()) {
            throw new coding_exception('Sorry, but at the moment un_summarise_response cannot handle the
                has_separate_unit_field case for numericaljps questions.
                    If you need this, you will have to implement it yourself.');
        }

        if (!empty($summary)) {
            return ['answer' => $summary];
        } else {
            return [];
        }
    }

        /**
     * Generate a brief, plain-text, summary of the correct answer to this question.
     * This is used by various reports, and can also be useful when testing.
     * This method will return null if such a summary is not possible, or
     * inappropriate.
     * @return string|null a plain text summary of the right answer to this question.
     */
    public function get_right_answer_summary() {
        $answer = $this->get_correct_answer();
        if (!$answer) {
            return null;
        }

        $response = str_replace('.', $this->ap->get_point(), $answer->answer);

        if ($this->has_separate_unit_field()) {
            $response = $this->ap->add_unit($response, $this->ap->get_default_unit());
        } else if ($this->unitdisplay == qtype_numericaljps::UNITINPUT) {
            $response = $this->ap->add_unit($response);
        }
        // Add list of vars to te summary.
        $response .= ' ( Vars in context = ' . implode(', ', array_keys($this->vars)) . ' )';

        return $response;
    }

    public function is_gradable_response(array $response) {
        return array_key_exists('answer', $response) &&
                ($response['answer'] || $response['answer'] === '0' || $response['answer'] === 0);
    }

    public function is_complete_response(array $response) {
        if (!$this->is_gradable_response($response)) {
            return false;
        }

        list($value, $unit) = $this->ap->apply_units($response['answer']);
        if (is_null($value)) {
            return false;
        }

        if ($this->unitdisplay != qtype_numericaljps::UNITINPUT && $unit) {
            return false;
        }

        if ($this->has_separate_unit_field() && empty($response['unit'])) {
            return false;
        }

        if ($this->ap->contains_thousands_seaparator($response['answer'])) {
            return false;
        }

        return true;
    }

    public function get_validation_error(array $response) {
        if (!$this->is_gradable_response($response)) {
            return get_string('pleaseenterananswer', 'qtype_numericaljps');
        }

        list($value, $unit) = $this->ap->apply_units($response['answer']);
        if (is_null($value)) {
            return get_string('invalidnumber', 'qtype_numericaljps');
        }

        if ($this->unitdisplay != qtype_numericaljps::UNITINPUT && $unit) {
            return get_string('invalidnumbernounit', 'qtype_numericaljps');
        }

        if ($this->has_separate_unit_field() && empty($response['unit'])) {
            return get_string('unitnotselected', 'qtype_numericaljps');
        }

        if ($this->ap->contains_thousands_seaparator($response['answer'])) {
            return get_string('pleaseenteranswerwithoutthousandssep', 'qtype_numericaljps',
                    $this->ap->get_separator());
        }

        return '';
    }

    public function is_same_response(array $prevresponse, array $newresponse) {
        if (!question_utils::arrays_same_at_key_missing_is_blank(
                $prevresponse, $newresponse, 'answer')) {
            return false;
        }

        if ($this->has_separate_unit_field()) {
            return question_utils::arrays_same_at_key_missing_is_blank(
                $prevresponse, $newresponse, 'unit');
        }

        return true;
    }

    public function get_correct_response() {
        $answer = $this->get_correct_answer();
        if (!$answer) {
            return array();
        }

        $response = array('answer' => str_replace('.', $this->ap->get_point(), $answer->answer));

        if ($this->has_separate_unit_field()) {
            $response['unit'] = $this->ap->get_default_unit();
        } else if ($this->unitdisplay == qtype_numericaljps::UNITINPUT) {
            $response['answer'] = $this->ap->add_unit($answer->answer);
        }

        return $response;
    }

    /**
     * Get an answer that contains the feedback and fraction that should be
     * awarded for this response.
     * @param number $value the numericaljps value of a response.
     * @param number $multiplier for the unit the student gave, if any. When no
     *      unit was given, or an unrecognised unit was given, $multiplier will be null.
     * @return question_answer the matching answer.
     */
    public function get_matching_answer($value, $multiplier) {
        if (is_null($value) || $value === '' || !is_numeric($value)) {
            return null;
        }

        if (!is_null($multiplier)) {
            $scaledvalue = $value * $multiplier;
        } else {
            $scaledvalue = $value;
        }
        foreach ($this->answers as $answer) {
            if ($answer->within_tolerance($scaledvalue)) {
                return $answer;
            } else if ($answer->within_tolerance($value)) {
                return $answer;
            }
        }

        return null;
    }

    /**
     * Checks if the provided $multiplier is appropriate for the unit of the given $value,
     * ensuring that multiplying $value by the $multiplier yields the expected $answer.
     *
     * @param qtype_numericaljps_answer $answer The expected result when multiplying $value by the appropriate $multiplier.
     * @param float $value The provided value
     * @param float|null $multiplier The multiplier value for the unit of $value.
     * @return bool Returns true if the $multiplier is correct for the unit of $value, false otherwise.
     */
    public function is_unit_right(qtype_numericaljps_answer $answer, float $value, ?float $multiplier): bool {
        if (is_null($multiplier)) {
            return false;
        }

        return $answer->within_tolerance($multiplier * $value);
    }

    public function get_correct_answer() {
        foreach ($this->answers as $answer) {
            $state = question_state::graded_state_for_fraction($answer->fraction);
            if ($state == question_state::$gradedright) {
                return $answer;
            }
        }
        return null;
    }

    /**
     * Adjust the fraction based on whether the unit was correct.
     * @param number $fraction
     * @param bool $unitisright
     * @return number
     */
    public function apply_unit_penalty($fraction, $unitisright) {
        if ($unitisright) {
            return $fraction;
        }

        if ($this->unitgradingtype == qtype_numericaljps::UNITGRADEDOUTOFMARK) {
            $fraction -= $this->unitpenalty * $fraction;
        } else if ($this->unitgradingtype == qtype_numericaljps::UNITGRADEDOUTOFMAX) {
            $fraction -= $this->unitpenalty;
        }
        return max($fraction, 0);
    }

    public function grade_response(array $response) {
        if ($this->has_separate_unit_field()) {
            $selectedunit = $response['unit'];
        } else {
            $selectedunit = null;
        }
        list($value, $unit, $multiplier) = $this->ap->apply_units(
                $response['answer'], $selectedunit);

        /** @var qtype_numericaljps_answer $answer */
        $answer = $this->get_matching_answer($value, $multiplier);
        if (!$answer) {
            return array(0, question_state::$gradedwrong);
        }

        $unitisright = $this->is_unit_right($answer, $value, $multiplier);
        $fraction = $this->apply_unit_penalty($answer->fraction, $unitisright);
        return array($fraction, question_state::graded_state_for_fraction($fraction));
    }

    public function classify_response(array $response) {
        if (!$this->is_gradable_response($response)) {
            return array($this->id => question_classified_response::no_response());
        }

        if ($this->has_separate_unit_field()) {
            $selectedunit = $response['unit'];
        } else {
            $selectedunit = null;
        }
        list($value, $unit, $multiplier) = $this->ap->apply_units($response['answer'], $selectedunit);
        /** @var qtype_numericaljps_answer $ans */
        $ans = $this->get_matching_answer($value, $multiplier);

        $resp = $response['answer'];
        if ($this->has_separate_unit_field()) {
            $resp = $this->ap->add_unit($resp, $unit);
        }

        if ($value === null) {
            // Invalid response shown as no response (but show actual response).
            return array($this->id => new question_classified_response(null, $resp, 0));
        } else if (!$ans) {
            // Does not match any answer.
            return array($this->id => new question_classified_response(0, $resp, 0));
        }

        $unitisright = $this->is_unit_right($ans, $value, $multiplier);
        return [
            $this->id => new question_classified_response($ans->id, $resp, $this->apply_unit_penalty($ans->fraction, $unitisright))
        ];
    }

    public function check_file_access($qa, $options, $component, $filearea, $args,
            $forcedownload) {
        if ($component == 'question' && $filearea == 'answerfeedback') {
            $currentanswer = $qa->get_last_qt_var('answer');
            if ($this->has_separate_unit_field()) {
                $selectedunit = $qa->get_last_qt_var('unit');
            } else {
                $selectedunit = null;
            }
            list($value, $unit, $multiplier) = $this->ap->apply_units(
                    $currentanswer, $selectedunit);
            $answer = $this->get_matching_answer($value, $multiplier);
            $answerid = reset($args); // Itemid is answer id.
            return $options->feedback && $answer && $answerid == $answer->id;

        } else if ($component == 'question' && $filearea == 'hint') {
            return $this->check_hint_file_access($qa, $options, $args);

        } else {
            return parent::check_file_access($qa, $options, $component, $filearea,
                    $args, $forcedownload);
        }
    }

    /**
     * Return the question settings that define this question as structured data.
     *
     * @param question_attempt $qa the current attempt for which we are exporting the settings.
     * @param question_display_options $options the question display options which say which aspects of the question
     * should be visible.
     * @return mixed structure representing the question settings. In web services, this will be JSON-encoded.
     */
    public function get_question_definition_for_external_rendering(question_attempt $qa, question_display_options $options) {
        // This is a partial implementation, returning only the most relevant question settings for now,
        // ideally, we should return as much as settings as possible (depending on the state and display options).

        return [
            'unitgradingtype' => $this->unitgradingtype,
            'unitpenalty' => $this->unitpenalty,
            'unitdisplay' => $this->unitdisplay,
            'unitsleft' => $this->unitsleft,
        ];
    }
}


/**
 * Subclass of {@link question_answer} with the extra information required by
 * the numericaljps question type.
 *
 * @copyright  2009 The Open University
 * @license    http://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later
 */
class qtype_numericaljps_answer extends question_answer {
    /** @var float allowable margin of error. */
    public $tolerance;
    /** @var integer|string see {@link get_tolerance_interval()} for the meaning of this value. */
    public $tolerancetype = 2;

    public function __construct($id, $answer, $fraction, $feedback, $feedbackformat, $tolerance) {
        parent::__construct($id, $answer, $fraction, $feedback, $feedbackformat);
        $this->tolerance = abs((float)$tolerance);
    }

    public function get_tolerance_interval() {
        if ($this->answer === '*') {
            throw new coding_exception('Cannot work out tolerance interval for answer *.');
        }
        if (!is_numeric($this->answer)) {
            throw new coding_exception('Cannot work out tolerance interval for non-numeric answer ' . $this->answer);
        }
        // Smallest number that, when added to 1, is different from 1.
        $epsilon = pow(10, -1 * ini_get('precision'));

        // We need to add a tiny fraction depending on the set precision to make
        // the comparison work correctly, otherwise seemingly equal values can
        // yield false. See MDL-3225.
        $tolerance = abs($this->tolerance) + $epsilon;

        switch ($this->tolerancetype) {
            case 1: case 'relative':
                $range = abs($this->answer) * $tolerance;
                return array($this->answer - $range, $this->answer + $range);

            case 2: case 'nominal':
                $tolerance = $this->tolerance + $epsilon * max(abs($this->tolerance), abs($this->answer), $epsilon);
                return array($this->answer - $tolerance, $this->answer + $tolerance);

            case 3: case 'geometric':
                $quotient = 1 + abs($tolerance);
                if ($this->answer < 0) {
                    return array($this->answer * $quotient, $this->answer / $quotient);
                }
                return array($this->answer / $quotient, $this->answer * $quotient);

            default:
                throw new coding_exception('Unknown tolerance type ' . $this->tolerancetype);
        }
    }

    public function within_tolerance($value) {
        if ($this->answer === '*') {
            return true;
        }
        if (!is_numeric($this->answer) || !is_numeric($value)) {
            return false;
        }
        list($min, $max) = $this->get_tolerance_interval();
        return $min <= $value && $value <= $max;
    }
}
