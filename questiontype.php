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
 * Question type class for the numericaljps question type.
 *
 * @package    qtype_numericaljps
 * @copyright  1999 onwards Martin Dougiamas {@link http://moodle.com}
 * @license    http://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later
 */

use qtype_numericaljps\local\jps_context_service;

defined('MOODLE_INTERNAL') || die();

require_once($CFG->libdir . '/questionlib.php');
require_once($CFG->dirroot . '/question/type/numericaljps/question.php');
require_once($CFG->dirroot . '/question/type/numericaljps/JPScript/Complex.php');


/**
 * The numericaljps question type class.
 *
 * This class contains some special features in order to make the
 * question type embeddable within a multianswer (cloze) question
 *
 * @copyright  1999 onwards Martin Dougiamas {@link http://moodle.com}
 * @license    http://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later
 */
class qtype_numericaljps extends question_type {
    /**
     * Defines the unitinput value.
     */
    const UNITINPUT = 0;
    /**
     * Defines the unitradio value.
     */
    const UNITRADIO = 1;
    /**
     * Defines the unitselect value.
     */
    const UNITSELECT = 2;

    /**
     * Defines the unitnone value.
     */
    const UNITNONE = 3;
    /**
     * Defines the unitgraded value.
     */
    const UNITGRADED = 1;
    /**
     * Defines the unitoptional value.
     */
    const UNITOPTIONAL = 0;

    /**
     * Defines the unitgradedoutofmark value.
     */
    const UNITGRADEDOUTOFMARK = 1;
    /**
     * Defines the unitgradedoutofmax value.
     */
    const UNITGRADEDOUTOFMAX = 2;


    /**
     * Validate that a string is a number formatted correctly for the current locale.
     * @param string $x a string
     * @return bool whether $x is a number that the numericaljps question type can interpret.
     */
    public static function is_valid_number(string $x): bool {
        $ap = new qtype_numericaljps_answer_processor([]);
        [$value, $unit] = $ap->apply_units($x);
        return !is_null($value) && !$unit;
    }

    /**
     * Gets question options.
     */
    public function get_question_options($question) {
        global $CFG, $DB, $OUTPUT;
        parent::get_question_options($question);
        // Get the question answers and their respective tolerances
        // Note: question_numericaljps is an extension of the answer table rather than
        // the question table as is usually the case for qtype
        // specific tables.
        if (
            !$question->options->answers = $DB->get_records_sql(
                "SELECT a.*, n.tolerance " .
                                "FROM {question_answers} a, " .
                                "     {question_numericaljps_answer} n " .
                                "WHERE a.question = ? " .
                                "    AND   a.id = n.answer " .
                "ORDER BY a.id ASC",
                [$question->id]
            )
        ) {
            echo $OUTPUT->notification(get_string('missingquestionanswer', 'qtype_numericaljps', $question->id));
            return false;
        }

        $question->hints = $DB->get_records(
            'question_hints',
            ['questionid' => $question->id],
            'id ASC'
        );

        $this->get_numericaljps_units($question);
        // Get_numericaljps_options() need to know if there are units
        // to set correctly default values.
        $this->get_numericaljps_options($question);

        // If units are defined we strip off the default unit from the answer, if
        // it is present. (Required for compatibility with the old code and DB).
        if ($defaultunit = $this->get_default_numericaljps_unit($question)) {
            foreach ($question->options->answers as $key => $val) {
                $answer = trim($val->answer);
                $length = strlen($defaultunit->unit);
                if ($length && substr($answer, -$length) == $defaultunit->unit) {
                    $question->options->answers[$key]->answer =
                            substr($answer, 0, strlen($answer) - $length);
                }
            }
        }

        return true;
    }

    /**
     * Gets numericaljps units.
     */
    public function get_numericaljps_units(&$question) {
        global $DB;

        if (
            $units = $DB->get_records(
                'question_numericaljps_units',
                ['question' => $question->id],
                'id ASC'
            )
        ) {
            $units = array_values($units);
        } else {
            $units = [];
        }
        foreach ($units as $key => $unit) {
            $units[$key]->multiplier = clean_param($unit->multiplier, PARAM_FLOAT);
        }
        $question->options->units = $units;
        return true;
    }

    /**
     * Gets default numericaljps unit.
     */
    public function get_default_numericaljps_unit($question) {
        if (isset($question->options->units[0])) {
            foreach ($question->options->units as $unit) {
                if (abs($unit->multiplier - 1.0) < '1.0e-' . ini_get('precision')) {
                    return $unit;
                }
            }
        }
        return false;
    }
    /**
     * Esta función está implementada por quesstiontypebase por medio de extra_question_fields
     * @deprecated
     * @param mixed $question
     * @return bool
     */
    public function get_numericaljps_options($question) {
        global $DB;
        if (!$options = $DB->get_record('question_numericaljps_options', ['questionid' => $question->id])) {
            // Old question, set defaults.
            $question->options->unitgradingtype = 0;
            $question->options->unitpenalty = 0.1;
            if ($defaultunit = $this->get_default_numericaljps_unit($question)) {
                $question->options->showunits = self::UNITINPUT;
            } else {
                $question->options->showunits = self::UNITNONE;
            }
            $question->options->unitsleft = 0;
            $question->options->allowanswerexpressions = 0;
        } else {
            $question->options->unitgradingtype = $options->unitgradingtype;
            $question->options->unitpenalty = $options->unitpenalty;
            $question->options->showunits = $options->showunits;
            $question->options->unitsleft = $options->unitsleft;
            $question->options->jpscontextid = $options->jpscontextid;
            $question->options->allowanswerexpressions = (int)($options->allowanswerexpressions ?? 0);
        }

        return true;
    }

    /**
     * Saves defaults for new questions.
     */
    public function save_defaults_for_new_questions(stdClass $fromform): void {
        parent::save_defaults_for_new_questions($fromform);
        $this->set_default_value('unitrole', $fromform->unitrole);
        $this->set_default_value('unitpenalty', $fromform->unitpenalty);
        $this->set_default_value('unitgradingtypes', $fromform->unitgradingtypes);
        $this->set_default_value('multichoicedisplay', $fromform->multichoicedisplay);
        $this->set_default_value('unitsleft', $fromform->unitsleft);
    }

    /**
     * Save the units and the answers associated with this question.
     */
    public function save_question_options($question) {
        global $DB;
        $context = $question->context;

        // Get old versions of the objects.
        $oldanswers = $DB->get_records(
            'question_answers',
            ['question' => $question->id],
            'id ASC'
        );
        $oldoptions = $DB->get_records(
            'question_numericaljps_answer',
            ['question' => $question->id],
            'answer ASC'
        );

        // Save the units.
        $result = $this->save_units($question);
        if (isset($result->error)) {
            return $result;
        } else {
            $units = $result->units;
        }

        // Insert all the new answers.
        foreach ($question->answer as $key => $answerdata) {
            // Check for, and ingore, completely blank answer from the form.
            if (
                trim($answerdata) == '' && $question->fraction[$key] == 0 &&
                    html_is_blank($question->feedback[$key]['text'])
            ) {
                continue;
            }

            // Update an existing answer if possible.
            $answer = array_shift($oldanswers);
            if (!$answer) {
                $answer = new stdClass();
                $answer->question = $question->id;
                $answer->answer = '';
                $answer->feedback = '';
                $answer->id = $DB->insert_record('question_answers', $answer);
            }

            if (trim($answerdata) === '*') {
                $answer->answer = '*';
            } else {
                $answer->answer = $this->apply_unit(
                    $answerdata,
                    $units,
                    !empty($question->unitsleft)
                );
                if ($answer->answer === false) {
                    $result->notice = get_string('invalidnumericanswer', 'qtype_numericaljps');
                }
            }
            $answer->fraction = $question->fraction[$key];
            $answer->feedback = $this->import_or_save_files(
                $question->feedback[$key],
                $context,
                'question',
                'answerfeedback',
                $answer->id
            );
            $answer->feedbackformat = $question->feedback[$key]['format'];
            $DB->update_record('question_answers', $answer);

            // Set up the options object.
            if (!$options = array_shift($oldoptions)) {
                $options = new stdClass();
            }
            $options->question = $question->id;
            $options->answer   = $answer->id;
            if (trim($question->tolerance[$key]) == '') {
                $options->tolerance = '';
            } else {
                // Validate the tolerance.
                $tolerancespec = $question->tolerance[$key];
                if (str_ends_with($tolerancespec, '%')) {
                    $tolerancespec = rtrim($tolerancespec, '%');
                } else if (str_ends_with($tolerancespec, 'g')) {
                    $tolerancespec = rtrim($tolerancespec, 'g');
                }
                $tolerancespec = $this->apply_unit(
                    $tolerancespec,
                    $units,
                    !empty($question->unitsleft)
                );
                if ($tolerancespec === false) {
                    $result->notice = get_string('invalidnumerictolerance', 'qtype_numericaljps');
                }
                $options->tolerance = (string)$question->tolerance[$key];
            }
            if (isset($options->id)) {
                $DB->update_record('question_numericaljps_answer', $options);
            } else {
                $DB->insert_record('question_numericaljps_answer', $options);
            }
        }

        // Delete any left over old answer records.
        $fs = get_file_storage();
        foreach ($oldanswers as $oldanswer) {
            $fs->delete_area_files($context->id, 'question', 'answerfeedback', $oldanswer->id);
            $DB->delete_records('question_answers', ['id' => $oldanswer->id]);
        }
        foreach ($oldoptions as $oldoption) {
            $DB->delete_records('question_numericaljps_answer', ['id' => $oldoption->id]);
        }

        $result = $this->save_numericaljps_options($question);
        if (!empty($result->error) || !empty($result->notice)) {
            return $result;
        }

        $this->save_hints($question);

        return true;
    }

    /**
     * The numericaljps options control the display and the grading of the unit
     * part of the numericaljps question and related types (calculateds)
     * Questions previous to 2.0 do not have this table as multianswer questions
     * in all versions including 2.0. The default values are set to give the same grade
     * as old question.
     *
     */
    public function save_numericaljps_options($question) {
        global $DB;
        $result = new stdClass();

        // Questions created through the form or imported from Moodle XML do
        // not necessarily have a JPS context. Keep the database value
        // explicit instead of reading an undefined property.
        $jpscontextid = (int)($question->jpscontextid ?? 0);

        $update = true;
        $options = $DB->get_record(
            'question_numericaljps_options',
            conditions: ['questionid' => $question->id]
        );
        if (!$options) {
            $options = new stdClass();
            $options->questionid = $question->id;
            $options->jpscontextid = $jpscontextid;
            $options->id = $DB->insert_record('question_numericaljps_options', $options);
        }

        if (isset($question->unitpenalty)) {
            $options->unitpenalty = $question->unitpenalty;
        } else {
            // Either an old question or a close question type.
            $options->unitpenalty = 1;
        }
        $options->jpscontextid = $jpscontextid;
        $options->allowanswerexpressions = !empty($question->allowanswerexpressions) ? 1 : 0;
        $options->unitgradingtype = 0;
        if (isset($question->unitrole)) {
            // Saving the editing form.
            $options->showunits = $question->unitrole;
            if ($question->unitrole == self::UNITGRADED) {
                $options->unitgradingtype = $question->unitgradingtypes;
                $options->showunits = $question->multichoicedisplay;
            }
        } else if (isset($question->showunits)) {
            // Updated import, e.g. Moodle XML.
            $options->showunits = $question->showunits;
            if (isset($question->unitgradingtype)) {
                $options->unitgradingtype = $question->unitgradingtype;
            }
        } else {
            // Legacy import.
            if ($defaultunit = $this->get_default_numericaljps_unit($question)) {
                $options->showunits = self::UNITINPUT;
            } else {
                $options->showunits = self::UNITNONE;
            }
        }

        $options->unitsleft = !empty($question->unitsleft);

        $DB->update_record('question_numericaljps_options', $options);

        // Report any problems.
        if (!empty($result->notice)) {
            return $result;
        }
        // Save jpscontextid in qtype_numericaljps_context_map if needed.
        if ($jpscontextid > 0) {
            jps_context_service::map_question($question->id, $jpscontextid);
        } else {
            jps_context_service::unmap_question($question->id);
        }
        return true;
    }
    /**
     * Export the jpscontextid to xml.
     */
    public function export_to_xml($question, qformat_xml $format, $extra = null) {
        $data = parent::export_to_xml($question, $format, $extra);
        $jpscontext = jps_context_service::load((int)$question->options->jpscontextid);
        $data .= '<jpscontext>';
        $data .= $format->xml_escape($jpscontext ? $jpscontext->to_json() : '');
        $data .= '</jpscontext>';
        $data .= '<allowanswerexpressions>' . (!empty($question->options->allowanswerexpressions) ? '1' : '0') .
            '</allowanswerexpressions>';
        return $data;
    }
    /**
     * Import the jpscontextid from xml.
     * @param mixed $data The XML tree.
     * @param mixed $question The question object being imported to or null if parsing.
     * @param qformat_xml $format The format being used for the import.
     * @param mixed $extra Any extra information passed in by the format.
     * @return mixed The question object with the jpscontextid set, or null if parsing.
     */
    public function import_from_xml($data, $question, qformat_xml $format, $extra = null) {
        global $USER;
        $qo = $format->import_numerical($data);
        $qo->qtype = 'numericaljps';
        $qo->allowanswerexpressions = (int)$format->getpath(
            $data,
            ['#', 'allowanswerexpressions', 0, '#'],
            0
        );

        $jpscontextdata = $format->getpath($data, ['#', 'jpscontext', '0', '#'], false);
        if ($jpscontextdata) {
            $jpscontextobj = jps_context_service::from_json($jpscontextdata);
            if ($jpscontextobj) {
                $jpscontextobj = jps_context_service::get_or_store($jpscontextobj, $USER, null);
                $qo->jpscontextid = $jpscontextobj->id;
            }
        }
        return $qo;
    }

    /**
     * TODO: Think on reusing question_numerical_units.
     * @param mixed $question
     * @return stdClass
     */
    public function save_units($question) {
        global $DB;
        $result = new stdClass();

        // Delete the units previously saved for this question.
        $DB->delete_records('question_numericaljps_units', ['question' => $question->id]);

        // Nothing to do.
        if (!isset($question->multiplier)) {
            $result->units = [];
            return $result;
        }

        // Save the new units.
        $units = [];
        $unitalreadyinsert = [];
        foreach ($question->multiplier as $i => $multiplier) {
            // Discard any unit which doesn't specify the unit or the multiplier.
            if (
                !empty($question->multiplier[$i]) && !empty($question->unit[$i]) &&
                    !array_key_exists($question->unit[$i], $unitalreadyinsert)
            ) {
                $unitalreadyinsert[$question->unit[$i]] = 1;
                $units[$i] = new stdClass();
                $units[$i]->question = $question->id;
                $units[$i]->multiplier = $this->apply_unit(
                    $question->multiplier[$i],
                    [],
                    false
                );
                $units[$i]->unit = $question->unit[$i];
                $DB->insert_record('question_numericaljps_units', $units[$i]);
            }
        }
        unset($question->multiplier, $question->unit);

        $result->units = &$units;
        return $result;
    }

    /**
     * Initialises question instance.
     */
    protected function initialise_question_instance(question_definition $question, $questiondata) {
        parent::initialise_question_instance($question, $questiondata);
        $this->initialise_numericaljps_answers($question, $questiondata);
        $question->unitdisplay = $questiondata->options->showunits;
        $question->unitgradingtype = $questiondata->options->unitgradingtype;
        $question->unitpenalty = $questiondata->options->unitpenalty;
        $question->unitsleft = $questiondata->options->unitsleft;
        $question->ap = $this->make_answer_processor($questiondata->options->units, $questiondata->options->unitsleft);
        // Load JPScript context.
        $question->jpscontextid = $questiondata->options->jpscontextid;
        $question->allowanswerexpressions = !empty($questiondata->options->allowanswerexpressions);
    }

    /**
     * Initialises numericaljps answers.
     */
    public function initialise_numericaljps_answers(question_definition $question, $questiondata) {
        $question->answers = [];
        if (empty($questiondata->options->answers)) {
            return;
        }
        foreach ($questiondata->options->answers as $a) {
            $question->answers[$a->id] = new qtype_numericaljps_answer(
                $a->id,
                $a->answer,
                $a->fraction,
                $a->feedback,
                $a->feedbackformat,
                $a->tolerance
            );
        }
    }

    /**
     * Creates answer processor.
     */
    public function make_answer_processor($units, $unitsleft) {
        // Config in questionoptions.
        $decseparator = '.';
        $thousandseparator = '';
        if (empty($units)) {
            return new qtype_numericaljps_answer_processor([], false, $decseparator, $thousandseparator);
        }

        $cleanedunits = [];
        foreach ($units as $unit) {
            $cleanedunits[$unit->unit] = $unit->multiplier;
        }

        return new qtype_numericaljps_answer_processor(
            $cleanedunits,
            $unitsleft,
            $decseparator,
            $thousandseparator
        );
    }

    /**
     * Deletes question.
     */
    public function delete_question($questionid, $contextid) {
        global $DB;
        $DB->delete_records('question_numericaljps_answer', ['question' => $questionid]);
        $DB->delete_records('question_numericaljps_options', ['questionid' => $questionid]);
        $DB->delete_records('question_numericaljps_units', ['question' => $questionid]);
        jps_context_service::unmap_question($questionid);
        parent::delete_question($questionid, $contextid);
    }

    /**
     * Gets random guess score.
     */
    public function get_random_guess_score($questiondata) {
        foreach ($questiondata->options->answers as $aid => $answer) {
            if ('*' == trim($answer->answer)) {
                return max($answer->fraction - $questiondata->options->unitpenalty, 0);
            }
        }
        return 0;
    }

    /**
     * Add a unit to a response for display.
     * @param object $questiondata the data defining the quetsion.
     * @param string $answer a response.
     * @param object $unit a unit. If null, {@link get_default_numericaljps_unit()}
     * is used.
     */
    public function add_unit($questiondata, $answer, $unit = null) {
        if (is_null($unit)) {
            $unit = $this->get_default_numericaljps_unit($questiondata);
        }

        if (!$unit) {
            return $answer;
        }

        if (!empty($questiondata->options->unitsleft)) {
            return $unit->unit . ' ' . $answer;
        } else {
            return $answer . ' ' . $unit->unit;
        }
    }

    /**
     * Gets possible responses.
     */
    public function get_possible_responses($questiondata) {
        $responses = [];

        $unit = $this->get_default_numericaljps_unit($questiondata);

        $starfound = false;
        foreach ($questiondata->options->answers as $aid => $answer) {
            $responseclass = $answer->answer;

            if ($responseclass === '*') {
                $starfound = true;
            } else {
                $responseclass = $this->add_unit($questiondata, $responseclass, $unit);

                $ans = new qtype_numericaljps_answer(
                    $answer->id,
                    $answer->answer,
                    $answer->fraction,
                    $answer->feedback,
                    $answer->feedbackformat,
                    $answer->tolerance
                );
                [$min, $max] = $ans->get_tolerance_interval();
                $responseclass .= " ({$min}..{$max})";
            }

            $responses[$aid] = new question_possible_response(
                $responseclass,
                $answer->fraction
            );
        }

        if (!$starfound) {
            $responses[0] = new question_possible_response(
                get_string('didnotmatchanyanswer', 'question'),
                0
            );
        }

        $responses[null] = question_possible_response::no_response();

        return [$questiondata->id => $responses];
    }

    /**
     * Checks if the $rawresponse has a unit and applys it if appropriate.
     *
     * @param string $rawresponse  The response string to be converted to a float.
     * @param array $units         An array with the defined units, where the
     *                             unit is the key and the multiplier the value.
     * @return float               The rawresponse with the unit taken into
     *                             account as a float.
     */
    public function apply_unit($rawresponse, $units, $unitsleft) {
        $ap = $this->make_answer_processor($units, $unitsleft);
        [$value, $unit, $multiplier] = $ap->apply_units($rawresponse);
        if (!is_null($multiplier)) {
            $value *= $multiplier;
        }
        return $value;
    }

    /**
     * Handles move files.
     */
    public function move_files($questionid, $oldcontextid, $newcontextid) {
        $fs = get_file_storage();

        parent::move_files($questionid, $oldcontextid, $newcontextid);
        $this->move_files_in_answers($questionid, $oldcontextid, $newcontextid);
        $this->move_files_in_hints($questionid, $oldcontextid, $newcontextid);
    }

    /**
     * Deletes files.
     */
    protected function delete_files($questionid, $contextid) {
        $fs = get_file_storage();

        parent::delete_files($questionid, $contextid);
        $this->delete_files_in_answers($questionid, $contextid);
        $this->delete_files_in_hints($questionid, $contextid);
    }
    /**
     * If your question type has a table that extends the question table, and
     * you want the base class to automatically save, backup and restore the extra fields,
     * override this method to return an array wherer the first element is the table name,
     * and the subsequent entries are the column names (apart from id and questionid).
     *
     * @return mixed array as above, or null to tell the base class to do nothing.
     */
    public function extra_question_fields() {
        return [
            'question_numericaljps_options',
            'unitgradingtype',
            'unitpenalty',
            'showunits',
            'unitsleft',
            'jpscontextid',
            'allowanswerexpressions',
        ];
    }
}


// Moodle co-locates related API declarations for the question-type loader.
// phpcs:disable PSR1.Classes.ClassDeclaration.MultipleClasses
/**
 * This class processes numbers with units.
 *
 * @copyright 2010 The Open University
 * @license http://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later
 */
class qtype_numericaljps_answer_processor {
// phpcs:enable PSR1.Classes.ClassDeclaration.MultipleClasses
    /** @var array unit name => multiplier. */
    protected $units;
    /** @var string character used as decimal point. */
    protected $decsep;
    /** @var string character used as thousands separator. */
    protected $thousandssep;
    /** @var bool whether the units come before or after the number. */
    protected $unitsbefore;

    /** @var string|null Cached response regular expression. */
    protected $regex = null;

    /**
     * Handles construct.
     */
    public function __construct(
        $units,
        $unitsbefore = false,
        $decsep = null,
        $thousandssep = null
    ) {
        if (is_null($decsep)) {
            $decsep = get_string('decsep', 'langconfig');
        }
        $this->decsep = $decsep;

        if (is_null($thousandssep)) {
            $thousandssep = get_string('thousandssep', 'langconfig');
        }
        $this->thousandssep = $thousandssep;

        $this->units = $units;
        $this->unitsbefore = $unitsbefore;
    }

    /**
     * Set the decimal point and thousands separator character that should be used.
     * @param string $decsep
     * @param string $thousandssep
     */
    public function set_characters($decsep, $thousandssep) {
        $this->decsep = $decsep;
        $this->thousandssep = $thousandssep;
        $this->regex = null;
    }

    /**
     * Gets point.
     *
     * @return string the decimal point character used.
     */
    public function get_point() {
        return $this->decsep;
    }

    /**
     * Gets separator.
     *
     * @return string the thousands separator character used.
     */
    public function get_separator() {
        return $this->thousandssep;
    }

    /**
     * Handles contains thousands seaparator.
     * @return bool If the student's response contains a '.' or a ',' that
     * matches the thousands separator in the current locale. In this case, the
     * parsing in apply_unit can give a result that the student did not expect.
     */
    public function contains_thousands_seaparator($value) {
        // Function argument commas in an answer expression are not locale thousands separators.
        if (str_starts_with(ltrim((string)$value), '=')) {
            return false;
        }
        if (!in_array($this->thousandssep, ['.', ','])) {
            return false;
        }

        return strpos($value, $this->thousandssep) !== false;
    }

    /**
     * Create the regular expression that {@link parse_response()} requires.
     * @return string
     */
    protected function build_regex() {
        if (!is_null($this->regex)) {
            return $this->regex;
        }

        $decsep = preg_quote($this->decsep, '/');
        $thousandssep = preg_quote($this->thousandssep, '/');
        $beforepointre = '([+-]?[' . $thousandssep . '\d]*)';
        $decimalsre = $decsep . '(\d*)';
        $exponentre = '(?:e|E|(?:x|\*|×)10(?:\^|\*\*))([+-]?\d+)';

        $numberbit = "{$beforepointre}(?:{$decimalsre})?(?:{$exponentre})?";

        if ($this->unitsbefore) {
            $this->regex = "/{$numberbit}$/";
        } else {
            $this->regex = "/^{$numberbit}/";
        }
        return $this->regex;
    }

    /**
     * This method can be used for more locale-strict parsing of repsonses. At the
     * moment we don't use it, and instead use the more lax parsing in apply_units.
     * This is just a note that this funciton was used in the past, so if you are
     * intersted, look through version control history.
     *
     * Take a string which is a number with or without a decimal point and exponent,
     * and possibly followed by one of the units, and split it into bits.
     * @param string $response a value, optionally with a unit.
     * @return array four strings (some of which may be blank) the digits before
     * and after the decimal point, the exponent, and the unit. All four will be
     * null if the response cannot be parsed.
     */
    protected function parse_response($response) {
        if (!preg_match($this->build_regex(), $response, $matches)) {
            return [null, null, null, null];
        }

        $matches += ['', '', '', '']; // Fill in any missing matches.
        [$matchedpart, $beforepoint, $decimals, $exponent] = $matches;

        // Strip out thousands separators.
        $beforepoint = str_replace($this->thousandssep, '', $beforepoint);

        // Must be either something before, or something after the decimal point.
        // (The only way to do this in the regex would make it much more complicated.).
        if ($beforepoint === '' && $decimals === '') {
            return [null, null, null, null];
        }

        if ($this->unitsbefore) {
            $unit = substr($response, 0, -strlen($matchedpart));
        } else {
            $unit = substr($response, strlen($matchedpart));
        }
        $unit = trim($unit);

        return [$beforepoint, $decimals, $exponent, $unit];
    }

    /**
     * Takes a number in almost any localised form, and possibly with a unit
     * after it. It separates off the unit, if present, and converts to the
     * default unit, by using the given unit multiplier.
     *
     * @param string $response a value, optionally with a unit.
     * @return array(numeric|string, string, multiplier) the value with the unit stripped, and normalised
     *      by the unit multiplier, if any, and the unit string, for reference.
     */
    public function apply_units($response, $separateunit = null): array {
        if ($response === null || trim($response) === '') {
            return [null, null, null];
        }

        // Strip spaces (which may be thousands separators).
        $response = str_replace(' ', '', $response);
        // Recognise placeholders before normalising numeric notation, to preserve
        // case-sensitive names such as [param.E3].
        $placeholder = $this->get_placeholder($response);
        if ($placeholder) {
            $numberstring = $placeholder;
        } else {
            $response = preg_replace('~(?:e|E|(?:x|\*|×)10(?:\^|\*\*))([+-]?\d+)~', 'e$1', $response);

            // If a . is present or there are multiple , (i.e. 2,456,789) assume ,
            // is a thousands separator; otherwise interpret a single , as a decimal separator.
            if (strpos($response, '.') !== false || substr_count($response, ',') > 1) {
                $response = str_replace(',', '', $response);
            } else {
                $response = str_replace([$this->thousandssep, $this->decsep, ','], ['', '.', '.'], $response);
            }
            // Parse real and complex values. Keep the public return shape used by
            // Moodle's numerical answer processor (three values); callers that
            // need the Complex object can parse the first value themselves.
            $realpart = '(?:\d+(?:\\.\d*)?|\\.\d+)(?:e[+-]?\d+)?';
            $complexregex = '[+-]?(?:(?:' . $realpart . ')(?:[+-](?:' . $realpart . ')?i)?|(?:' . $realpart . ')?i)';
            $regex = $complexregex;
            if ($this->unitsbefore) {
                $regex = "/{$regex}$/";
            } else {
                $regex = "/^{$regex}/";
            }
            if (!preg_match($regex, $response, $matches)) {
                return [null, null, null];
            }
            $numberstring = $matches[0];
        }

        if ($this->unitsbefore) {
            // Substr returns false when it means '', so cast back to string.
            $unit = (string) substr($response, 0, -strlen($numberstring));
        } else {
            $unit = (string) substr($response, strlen($numberstring));
        }

        if (!is_null($separateunit)) {
            $unit = $separateunit;
        }

        if ($this->is_known_unit($unit)) {
            $multiplier = 1 / $this->units[$unit];
        } else {
            $multiplier = null;
        }
        // Convert real values to numbers for compatibility with the core
        // numerical question type. Complex values remain strings so their
        // imaginary component is not silently discarded.
        $complexvalue = Complex::parse($numberstring, false);
        if ($complexvalue instanceof Complex && $complexvalue->getim() == 0.0) {
            $numberstring = $complexvalue->getreal();
        }
        return [$numberstring, $unit, $multiplier];
    }

    /**
     * Handles split answer expression.
     *
     * Separate a configured inline unit without interpreting the expression itself.
     */
    public function split_answer_expression(string $response, ?string $separateunit = null): array {
        $response = trim($response);
        if ($separateunit !== null) {
            return [$response, ''];
        }
        $body = ltrim(substr(ltrim($response), 1));
        $units = array_keys($this->units);
        usort($units, static fn(string $a, string $b): int => strlen($b) <=> strlen($a));
        foreach ($units as $unit) {
            if ($unit === '') {
                continue;
            }
            if ($this->unitsbefore && str_starts_with($body, $unit)) {
                return ['=' . ltrim(substr($body, strlen($unit))), $unit];
            }
            if (!$this->unitsbefore && str_ends_with(rtrim($body), $unit)) {
                return ['=' . rtrim(substr(rtrim($body), 0, -strlen($unit))), $unit];
            }
        }
        return ['=' . $body, ''];
    }

    /**
     * Gets default unit.
     * @return string the default unit.
     */
    public function get_default_unit() {
        reset($this->units);
        return key($this->units);
    }

    /**
     * Adds unit.
     * @param string $answer a response.
     * @param string $unit a unit.
     */
    public function add_unit($answer, $unit = null) {
        if (is_null($unit)) {
            $unit = $this->get_default_unit();
        }

        if (!$unit) {
            return $answer;
        }

        if ($this->unitsbefore) {
            return $unit . ' ' . $answer;
        } else {
            return $answer . ' ' . $unit;
        }
    }

    /**
     * Is this unit recognised.
     * @param string $unit the unit
     * @return bool whether this is a unit we recognise.
     */
    public function is_known_unit($unit) {
        return array_key_exists($unit, $this->units);
    }

    /**
     * Whether the units go before or after the number.
     * @return true = before, false = after.
     */
    public function are_units_before() {
        return $this->unitsbefore;
    }

    /**
     * Get the units as an array suitably for passing to html_writer::select.
     * @return array of unit choices.
     */
    public function get_unit_options() {
        $options = [];
        foreach ($this->units as $unit => $notused) {
            $options[$unit] = $unit;
        }
        return $options;
    }
    /**
     * Check if a placeholder variable name is valid and extract it.
     * @param string $text the text to check.
     * @return bool whether it is valid.
     */
    public function get_placeholder($text): string|false {
        // Dot-separated attributes and numeric array indices match jpscontext::plain_vars().
        preg_match('/^(\[[a-zA-Z0-9_]+(?:\.[a-zA-Z0-9_]+)*\])\s*(.?)$/', $text, $matches);
        if (empty($matches)) {
            return false;
        }
        $placeholder = $matches[1];
        return $placeholder;
    }
}
