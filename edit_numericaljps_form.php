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
 * Defines the editing form for the numericaljps question type.
 *
 * @package    qtype_numericaljps
 * @subpackage numericaljps
 * @copyright  2007 Jamie Pratt me@jamiep.org
 * @license    http://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later
 */


defined('MOODLE_INTERNAL') || die();

require_once($CFG->dirroot . '/question/type/edit_question_form.php');
require_once($CFG->dirroot . '/question/type/numericaljps/questiontype.php');

use qtype_numericaljps\jpscontext;
use qtype_numericaljps\local\jps_context_service;

/**
 * numericaljps editing form definition.
 *
 * @copyright  2007 Jamie Pratt me@jamiep.org
 * @license    http://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later
 */
class qtype_numericaljps_edit_form extends question_edit_form {
    /**
     * Defines the units_min_repeats value.
     *
     * @var int we always show at least this many sets of unit fields.
     */
    const UNITS_MIN_REPEATS = 1;
    /**
     * Defines the units_to_add value.
     *
     * @var int how many extra unit fields to add each time the user clicks 'add more'.
     */
    const UNITS_TO_ADD = 2;
    /** @var mixed ap */
    protected $ap = null;
    /**
     * Form definition inner.
     * @param moodleform $mform the form being built.
     */
    protected function definition_inner($mform) {
        global $DB;

        self::add_jpscontext_selector_form($this->question, $mform, $this->context);
        $mform->addElement(
            'advcheckbox',
            'allowanswerexpressions',
            get_string('allowanswerexpressions', 'qtype_numericaljps')
        );
        $mform->addHelpButton('allowanswerexpressions', 'allowanswerexpressions', 'qtype_numericaljps');
        $mform->setDefault('allowanswerexpressions', 0);
        // Respuestas y opciones estándar.
        $this->add_per_answer_fields(
            $mform,
            get_string('answerno', 'qtype_numericaljps', '{no}'),
            question_bank::fraction_options()
        );

        $this->add_unit_options($mform);
        $this->add_unit_fields($mform);
        $this->add_interactive_settings();
    }
    /**
     * Add a JPScript context selector to the form.
     * @param $question The question being edited.
     * @param HTML_QuickForm $mform The form being built.
     * @param context $context The context where the question is being edited.
     */
    public static function add_jpscontext_selector_form($question, $mform, $context) {
        global $OUTPUT;
         // Obtener courseid desde el contexto (si existe).
        $courseid = SITEID;
        if ($context instanceof \context_course) {
            $courseid = $context->instanceid;
        } else if ($parent = $context->get_course_context(false)) {
            $courseid = $parent->instanceid;
        }

        // Keep the selected ID as a form field while showing its details in a card.
        $currentjpscontextid = 0;
        if ($question && isset($question->options->jpscontextid)) {
            $currentjpscontextid = (int)$question->options->jpscontextid;
        } else if ($question && isset($question->jpscontextid)) {
            $currentjpscontextid = (int)$question->jpscontextid;
        }
        $selectedctx = $currentjpscontextid ? jps_context_service::load($currentjpscontextid, true) : null;
        if (!$selectedctx) {
            $currentjpscontextid = 0;
        }
        $mform->addElement('hidden', 'jpscontextid', $currentjpscontextid ?: '', ['id' => 'id_jpscontextid']);
        $mform->setType('jpscontextid', PARAM_INT);
        $cardhtml = '<article id="jps-selected-context-card" class="jps-context-card jps-context-current ' .
            'jps-selected-context-card"';
        if ($selectedctx) {
            $metadata = jps_context_service::metadata($selectedctx);
            $cardhtml .= ' data-context-meta="' . s(json_encode($metadata, JSON_UNESCAPED_UNICODE)) . '"';
        }
        $cardhtml .= '>';
        if ($selectedctx) {
            $cardhtml .= s($selectedctx->name);
        } else {
            $cardhtml .= '<span class="jps-selected-context-empty">' .
                get_string('contextui_noselected', 'qtype_numericaljps') . '</span>';
        }
        $cardhtml .= '</article>';
        $card = $mform->createElement('static', 'selectedjpscontextcard', '', $cardhtml);

        // URL for the launcher of the new JPS context editor.
        $editorurl = new \moodle_url(
            '/question/type/numericaljps/jpseditor.php',
            ['courseid' => $courseid]
        );
        $managebutton = $mform->createElement(
            'button',
            'managejpscontexts',
            get_string('contextui_manage', 'qtype_numericaljps'),
            ['class' => 'btn btn-secondary', 'type' => 'button',
            'data-editor-url' => $editorurl->out(false)]
        );

        $buttonsgroup = $mform->addGroup(
            [$card, $managebutton],
            'jpscontextgroup',
            get_string('jpscontext_select', 'qtype_numericaljps'),
            null,
            false
        );

        $mform->registerNoSubmitButton('managejpscontexts');
        $mform->registerNoSubmitButton('getvarsfromjpscontext');

        $mform->addHelpButton('jpscontextgroup', 'jpscontext_select', 'qtype_numericaljps');
        $buttonsgroup->_helpbutton = $OUTPUT->help_icon('jpscontext_openeditor', 'qtype_numericaljps');

        // JS AMD handles context selection and editor launch.
        global $PAGE;
        $PAGE->requires->css('/question/type/numericaljps/css/contextselector.css');
        $PAGE->requires->strings_for_js([
            'contextui_title',
            'contextui_close',
            'contextui_error',
            'contextui_loaderror',
            'contextui_search',
            'contextui_create',
            'contextui_export',
            'contextui_import',
            'contextui_replace',
            'contextui_importtarget',
            'contextui_importforeignuuid',
            'contextui_importreviewtitle',
            'contextui_scriptdiff',
            'contextui_difflinear',
            'contextui_diffcolumns',
            'contextui_diffprevious',
            'contextui_diffnext',
            'contextui_inlineplot',
            'contextui_currentscript',
            'contextui_importedscript',
            'contextui_attachments',
            'contextui_nochanges',
            'contextui_added',
            'contextui_removed',
            'contextui_changed',
            'contextui_cancel',
            'contextui_confirmimport',
            'contextui_diffunavailable',
            'contextui_imported',
            'contextui_importreplace',
            'contextui_invalidjson',
            'contextui_filereaderror',
            'contextui_viewgroup',
            'contextui_list',
            'contextui_cards',
            'contextui_popupblocked',
            'contextui_inuse_title',
            'contextui_inuse_message',
            'contextui_deleteconfirm',
            'contextui_editdetails',
            'contextui_editdetailsfor',
            'contextui_name',
            'contextui_description',
            'contextui_save',
            'contextui_idesavedtitle',
            'contextui_idesavedmessage',
            'contextui_namerequired',
            'contextui_usagesfor',
            'contextui_activityusagesfor',
            'contextui_activityuses',
            'contextui_definitions',
            'contextui_definitionsfor',
            'contextui_sharedwarning',
            'contextui_plotsfor',
            'contextui_loading',
            'contextui_nousages',
            'contextui_noactivityusages',
            'contextui_nodefinitions',
            'contextui_noresults',
            'contextui_question',
            'contextui_version',
            'contextui_category',
            'contextui_questionbank',
            'contextui_usage',
            'contextui_activity',
            'contextui_activitytitle',
            'contextui_noattempt',
            'contextui_noplots',
            'contextui_select',
            'contextui_edit',
            'contextui_delete',
            'contextui_viewusages',
            'contextui_viewdefinitions',
            'contextui_viewactivityuses',
            'contextui_viewplots',
            'contextui_selected',
            'contextui_nodescription',
            'contextui_noresults',
            'contextui_created',
            'contextui_modified',
            'contextui_script',
            'contextui_outputvars',
            'contextui_variablesfor',
            'contextui_uses',
            'contextui_plots',
            'contextui_actions',
            'contextui_noselected',
            'contextui_context',
            'contextui_choosecontextforvars',
            'contextui_variableloaderror',
            'contextui_variables',
            'contextui_showhidevariables',
            'contextui_refreshvariables',
            'contextui_manage',
            'contextui_missingfield',
            'contextui_insertvariable',
            'contextui_variablesfor',
            'contextui_viewvariables',
            'contextui_novariables',
            'inlineplot_properties',
            'inlineplot_alt',
            'inlineplot_width',
            'inlineplot_height',
            'inlineplot_keepratio',
            'inlineplot_cancel',
            'inlineplot_save',
            'inlineplot_invalidsize',
        ], 'qtype_numericaljps');
        $cmid = $PAGE->has_set_url() ? (int)($PAGE->url->get_param('cmid') ?? 0) : 0;
        $PAGE->requires->js_call_amd('qtype_numericaljps/contextselector', 'init', [
            'selectid' => 'id_jpscontextid',
            'managebtnid' => 'id_managejpscontexts',
            'courseid' => $courseid,
            'cmid' => $cmid,
        ]);
        $PAGE->requires->js_call_amd('qtype_numericaljps/inlineplots', 'init', [$courseid]);

        // Add variables inspectors automatically to all editor fields in the form.
        $PAGE->requires->js_call_amd(
            'qtype_numericaljps/contextselector',
            'addVarInspectorsToAllEditors'
        );
    }

    /**
     * Summary of get_per_answer_fields
     * @param mixed $mform
     * @param mixed $label
     * @param mixed $gradeoptions
     * @param mixed $repeatedoptions
     * @param mixed $answersoption
     * @return array
     */
    protected function get_per_answer_fields(
        $mform,
        $label,
        $gradeoptions,
        &$repeatedoptions,
        &$answersoption
    ) {
        $repeated = parent::get_per_answer_fields(
            $mform,
            $label,
            $gradeoptions,
            $repeatedoptions,
            $answersoption
        );

        $tolerance = $mform->createElement(
            'text',
            'tolerance',
            get_string('answererror', 'qtype_numericaljps'),
            ['size' => 3]
        );
        $repeatedoptions['tolerance']['default'] = 0;
        $repeatedoptions['tolerance']['type'] = PARAM_RAW_TRIMMED;
        $elements = $repeated[0]->getElements();
        $elements[0]->setSize(15);
        array_splice($elements, 1, 0, [$tolerance]);
        $repeated[0]->setElements($elements);

        return $repeated;
    }

    /**
     * Gets more choices string.
     */
    protected function get_more_choices_string() {
        return get_string('addmoreanswerblanks', 'qtype_numericaljps');
    }

    /**
     * Add the unit handling options to the form.
     * @param object $mform the form being built.
     */
    protected function add_unit_options($mform) {

        $mform->addElement(
            'header',
            'unithandling',
            get_string('unithandling', 'qtype_numericaljps')
        );

        $unitoptions = [
            qtype_numericaljps::UNITNONE     => get_string('onlynumericaljps', 'qtype_numericaljps'),
            qtype_numericaljps::UNITOPTIONAL => get_string('manynumericaljps', 'qtype_numericaljps'),
            qtype_numericaljps::UNITGRADED   => get_string('unitgraded', 'qtype_numericaljps'),
        ];
        $mform->addElement(
            'select',
            'unitrole',
            get_string('unithandling', 'qtype_numericaljps'),
            $unitoptions
        );
        $mform->setDefault('unitrole', $this->get_default_value('unitrole', qtype_numericaljps::UNITNONE));

        $penaltygrp = [];
        $penaltygrp[] = $mform->createElement(
            'float',
            'unitpenalty',
            get_string('unitpenalty', 'qtype_numericaljps'),
            ['size' => 6]
        );
        $mform->setDefault('unitpenalty', $this->get_default_value('unitpenalty', 0.1000000));

        $unitgradingtypes = [
            qtype_numericaljps::UNITGRADEDOUTOFMARK =>
                    get_string('decfractionofresponsegrade', 'qtype_numericaljps'),
            qtype_numericaljps::UNITGRADEDOUTOFMAX =>
                    get_string('decfractionofquestiongrade', 'qtype_numericaljps'),
        ];
        $penaltygrp[] = $mform->createElement('select', 'unitgradingtypes', '', $unitgradingtypes);
        $mform->setDefault(
            'unitgradingtypes',
            $this->get_default_value('unitgradingtypes', qtype_numericaljps::UNITGRADEDOUTOFMARK)
        );

        $mform->addGroup(
            $penaltygrp,
            'penaltygrp',
            get_string('unitpenalty', 'qtype_numericaljps'),
            ' ',
            false
        );
        $mform->addHelpButton('penaltygrp', 'unitpenalty', 'qtype_numericaljps');

        $unitinputoptions = [
            qtype_numericaljps::UNITINPUT => get_string('editableunittext', 'qtype_numericaljps'),
            qtype_numericaljps::UNITRADIO => get_string('unitchoice', 'qtype_numericaljps'),
            qtype_numericaljps::UNITSELECT => get_string('unitselect', 'qtype_numericaljps'),
        ];
        $mform->addElement(
            'select',
            'multichoicedisplay',
            get_string('studentunitanswer', 'qtype_numericaljps'),
            $unitinputoptions
        );
        $mform->setDefault(
            'multichoicedisplay',
            $this->get_default_value('multichoicedisplay', qtype_numericaljps::UNITINPUT)
        );

        $unitsleftoptions = [
            0 => get_string('rightexample', 'qtype_numericaljps'),
            1 => get_string('leftexample', 'qtype_numericaljps'),
        ];
        $mform->addElement(
            'select',
            'unitsleft',
            get_string('unitposition', 'qtype_numericaljps'),
            $unitsleftoptions
        );
        $mform->setDefault('unitsleft', $this->get_default_value('unitsleft', 0));

        $mform->disabledIf('penaltygrp', 'unitrole', 'eq', qtype_numericaljps::UNITNONE);
        $mform->disabledIf('penaltygrp', 'unitrole', 'eq', qtype_numericaljps::UNITOPTIONAL);

        $mform->disabledIf('unitsleft', 'unitrole', 'eq', qtype_numericaljps::UNITNONE);

        $mform->disabledIf('multichoicedisplay', 'unitrole', 'eq', qtype_numericaljps::UNITNONE);
        $mform->disabledIf('multichoicedisplay', 'unitrole', 'eq', qtype_numericaljps::UNITOPTIONAL);
    }

    /**
     * Add the input areas for each unit.
     * @param object $mform the form being built.
     */
    protected function add_unit_fields($mform) {
        $mform->addElement(
            'header',
            'unithdr',
            get_string('units', 'qtype_numericaljps'),
            ''
        );

        $unitfields = [$mform->createElement(
            'group',
            'units',
            get_string('unitx', 'qtype_numericaljps'),
            $this->unit_group($mform),
            null,
            false
        )];

        $repeatedoptions['unit']['disabledif'] = ['unitrole', 'eq', qtype_numericaljps::UNITNONE];
        $repeatedoptions['unit']['type'] = PARAM_NOTAGS;
        $repeatedoptions['multiplier']['disabledif'] = ['unitrole', 'eq', qtype_numericaljps::UNITNONE];

        $mform->disabledIf('addunits', 'unitrole', 'eq', qtype_numericaljps::UNITNONE);

        if (isset($this->question->options->units)) {
            $repeatsatstart = max(count($this->question->options->units), self::UNITS_MIN_REPEATS);
        } else {
            $repeatsatstart = self::UNITS_MIN_REPEATS;
        }

        $this->repeat_elements(
            $unitfields,
            $repeatsatstart,
            $repeatedoptions,
            'nounits',
            'addunits',
            self::UNITS_TO_ADD,
            get_string('addmoreunitblanks', 'qtype_numericaljps', '{no}'),
            true
        );

        // The following strange-looking if statement is to do with when the
        // form is used to move questions between categories. See MDL-15159.
        if ($mform->elementExists('units[0]')) {
            $firstunit = $mform->getElement('units[0]');
            $elements = $firstunit->getElements();
            foreach ($elements as $element) {
                if ($element->getName() != 'multiplier[0]') {
                    continue;
                }
                $element->freeze();
                $element->setValue('1.0');
                $element->setPersistantFreeze(true);
            }
            $mform->addHelpButton('units[0]', 'numericaljpsmultiplier', 'qtype_numericaljps');
        }
    }

    /**
     * Get the form fields needed to edit one unit.
     * @param MoodleQuickForm $mform the form being built.
     * @return array of form fields.
     */
    protected function unit_group($mform) {
        $grouparray = [];
        $grouparray[] = $mform->createElement('text', 'unit', get_string('unit', 'qtype_numericaljps'), ['size' => 10]);
        $grouparray[] = $mform->createElement(
            'float',
            'multiplier',
            get_string('multiplier', 'qtype_numericaljps'),
            ['size' => 10]
        );

        return $grouparray;
    }
    /**
     * Preprocess question data.
     * @param mixed $question
     * @return object
     */
    protected function data_preprocessing($question) {
        $question = parent::data_preprocessing($question);
        $question = $this->data_preprocessing_answers($question);
        $question = $this->data_preprocessing_hints($question);
        $question = $this->data_preprocessing_units($question);
        $question = $this->data_preprocessing_unit_options($question);
        return $question;
    }
    /**
     * Preprocess answer data
     * @param mixed $question
     * @param mixed $withanswerfiles
     * @return object
     */
    protected function data_preprocessing_answers($question, $withanswerfiles = false) {
        $question = parent::data_preprocessing_answers($question, $withanswerfiles);
        if (empty($question->options->answers)) {
            return $question;
        }

        $key = 0;
        foreach ($question->options->answers as $answer) {
            // See comment in the parent method about this hack.
            unset($this->_form->_defaultValues["tolerance[{$key}]"]);

            $question->tolerance[$key] = $answer->tolerance;

            if (is_numeric($question->answer[$key])) {
                $question->answer[$key] = format_float($question->answer[$key], -1);
            }

            $key++;
        }

        return $question;
    }

    /**
     * Perform the necessary preprocessing for the fields added by
     * {@link add_unit_fields()}.
     * @param object $question the data being passed to the form.
     * @return object $question the modified data.
     */
    protected function data_preprocessing_units($question) {
        if (empty($question->options->units)) {
            return $question;
        }

        foreach ($question->options->units as $key => $unit) {
            $question->unit[$key] = $unit->unit;
            $question->multiplier[$key] = $unit->multiplier;
        }

        return $question;
    }

    /**
     * Perform the necessary preprocessing for the fields added by
     * {@link add_unit_options()}.
     * @param object $question the data being passed to the form.
     * @return object $question the modified data.
     */
    protected function data_preprocessing_unit_options($question) {
        if (empty($question->options)) {
            return $question;
        }

        $question->unitpenalty = $question->options->unitpenalty;
        $question->unitsleft = $question->options->unitsleft;

        if ($question->options->unitgradingtype) {
            $question->unitgradingtypes = $question->options->unitgradingtype;
            $question->multichoicedisplay = $question->options->showunits;
            $question->unitrole = qtype_numericaljps::UNITGRADED;
        } else {
            $question->unitrole = $question->options->showunits;
        }

        return $question;
    }
    /**
     * Validate form data.
     * @param mixed $data
     * @param mixed $files
     * @return array
     */
    public function validation($data, $files) {
        $errors = parent::validation($data, $files);
        $errors = $this->validate_answers($data, $errors);
        $errors = $this->validate_numericaljps_options($data, $errors);
        return $errors;
    }

    /**
     * Validate the answers.
     * @param array $data the submitted data.
     * @param array $errors the errors array to add to.
     * @return array the updated errors array.
     */
    protected function validate_answers($data, $errors) {
        // Check the answers.
        $answercount = 0;
        $maxgrade = false;
        $answers = $data['answer'];
        foreach ($answers as $key => $answer) {
            $trimmedanswer = trim($answer);
            if ($trimmedanswer != '') {
                $answercount++;
                if (!$this->is_valid_answer($trimmedanswer, $data)) {
                    $errors['answeroptions[' . $key . ']'] = $this->valid_answer_message($trimmedanswer);
                }
                if ($data['fraction'][$key] == 1) {
                    $maxgrade = true;
                }
                // JPC: Add tolerance format validation: number followed by optional % or g.
                if ($answer !== '*' && $data['tolerance'][$key] === false) {
                    $errors['answeroptions[' . $key . ']'] =
                            get_string(
                                'xmustbenumeric',
                                'qtype_numericaljps',
                                get_string('acceptederror', 'qtype_numericaljps')
                            );
                }
            } else if (
                $data['fraction'][$key] != 0 ||
                    !html_is_blank($data['feedback'][$key]['text'])
            ) {
                $errors['answeroptions[' . $key . ']'] = $this->valid_answer_message($trimmedanswer);
                $answercount++;
            }
        }
        if ($answercount == 0) {
            $errors['answeroptions[0]'] = get_string('notenoughanswers', 'qtype_numericaljps');
        }
        if ($maxgrade == false) {
            $errors['answeroptions[0]'] = get_string('fractionsnomax', 'question');
        }

        return $errors;
    }

    /**
     * Validate a particular answer.
     * @param string $answer an answer to validate. Known to be non-blank and already trimmed.
     * @param array $data the submitted data.
     * @return bool whether this is a valid answer.
     */
    protected function is_valid_answer($answer, $data) {
        return $answer == '*' || qtype_numericaljps::is_valid_number($answer);
    }

    /**
     * Get the message to show when an invalid answer is found.
     * @return string error describing what an answer should be.
     */
    protected function valid_answer_message($answer) {
        return get_string('answermustbenumberorstar', 'qtype_numericaljps', $answer);
    }

    /**
     * Validate the answers.
     * @param array $data the submitted data.
     * @param array $errors the errors array to add to.
     * @return array the updated errors array.
     */
    protected function validate_numericaljps_options($data, $errors) {
        if ($data['unitrole'] != qtype_numericaljps::UNITNONE && trim($data['unit'][0]) == '') {
            $errors['units[0]'] = get_string('unitonerequired', 'qtype_numericaljps');
        }

        if (empty($data['unit']) || $data['unitrole'] == qtype_numericaljps::UNITNONE) {
            return $errors;
        }

        // Basic unit validation.
        foreach ($data['unit'] as $key => $unit) {
            if (is_numeric($unit)) {
                $errors['units[' . $key . ']'] =
                        get_string(
                            'xmustnotbenumeric',
                            'qtype_numericaljps',
                            get_string('unit', 'qtype_numericaljps')
                        );
            }

            $trimmedunit = trim($unit);
            if (empty($trimmedunit)) {
                continue;
            }

            $trimmedmultiplier = trim($data['multiplier'][$key]);
            if (empty($trimmedmultiplier)) {
                $errors['units[' . $key . ']'] =
                        get_string('youmustenteramultiplierhere', 'qtype_numericaljps');
            } else if ($trimmedmultiplier === false) {
                $errors['units[' . $key . ']'] =
                        get_string(
                            'xmustbenumeric',
                            'qtype_numericaljps',
                            get_string('multiplier', 'qtype_numericaljps')
                        );
            }
        }

        // Check for repeated units.
        $alreadyseenunits = [];
        foreach ($data['unit'] as $key => $unit) {
            $trimmedunit = trim($unit);
            if ($trimmedunit == '') {
                continue;
            }

            if (in_array($trimmedunit, $alreadyseenunits)) {
                $errors['units[' . $key . ']'] =
                        get_string('errorrepeatedunit', 'qtype_numericaljps');
            } else {
                $alreadyseenunits[] = $trimmedunit;
            }
        }
        // Check jpscontextid is valid.
        if (!isset($data['jpscontextid']) || !is_numeric($data['jpscontextid']) || (int)$data['jpscontextid'] <= 0) {
            $errors['jpscontextgroup'] = get_string('errorjpscontext', 'qtype_numericaljps');
        }
        return $errors;
    }
    /**
     * Return the question type name.
     * @return string question type name.
     */
    public function qtype() {
        return 'numericaljps';
    }
}
