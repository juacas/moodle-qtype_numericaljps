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
 * @package    qtype_numericaljps
 * @subpackage backup-moodle2
 * @copyright  2010 onwards Eloy Lafuente (stronk7) {@link http://stronk7.com}
 * @license    http://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later
 */

defined('MOODLE_INTERNAL') || die();

/**
 * Provides the information to backup numericaljps questions
 *
 * @copyright  2010 onwards Eloy Lafuente (stronk7) {@link http://stronk7.com}
 * @license    http://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later
 */
class backup_qtype_numericaljps_plugin extends backup_qtype_plugin {
    /**
     * Returns the qtype information to attach to question element
     */
    protected function define_question_plugin_structure() {

        // Define the virtual plugin element with the condition to fulfill.
        $plugin = $this->get_plugin_element(null, '../../qtype', 'numericaljps');

        // Create one standard named plugin element (the visible container).
        $pluginwrapper = new backup_nested_element($this->get_recommended_name());

        // Connect the visible container ASAP.
        $plugin->add_child($pluginwrapper);
        // This qtype uses standard question_answers, add them here
        // to the tree before any other information that will use them.
        $this->add_question_question_answers($pluginwrapper);
        // This qtype uses standard numerical units, add them here.
        $this->add_question_numerical_units($pluginwrapper);
        $this->add_question_numericaljps_options($pluginwrapper);

        // Now create the qtype own structures.
        // $numericaljpsrecords = new backup_nested_element('numericaljps_records');
        $numericaljpsrecord = new backup_nested_element('numericaljps_record', ['id'], [
            'answer', 'tolerance']);

        // Now the own qtype tree.
        $pluginwrapper->add_child($numericaljpsrecord);
        // $numericaljpsrecords->add_child($numericaljpsrecord);

        // Set source to populate the data.
        $numericaljpsrecord->set_source_table(
            'question_numericaljps_answer',
            ['question' => backup::VAR_PARENTID]
        );

        // Don't need to annotate ids nor files.

        return $plugin;
    }


    /**
     * Attach to $element (usually questions) the needed backup structures
     * for question_numerical_options for a given question
     * Used both by calculated and numerical qtypes
     */
    protected function add_question_numericaljps_options($element) {
        // Check $element is one nested_backup_element
        if (! $element instanceof backup_nested_element) {
            throw new backup_step_exception('question_numericaljps_options_bad_parent_element', $element);
        }

        // Define the elements
        $numericaljpsoption = new backup_nested_element(
            'numericaljps_option',
            ['id'],
            [
                'showunits',
                'unitsleft',
                'unitgradingtype',
                'unitpenalty',
                'jpscontextid',
                'allowanswerexpressions',
            ]
        );

        // Build the tree
        $element->add_child($numericaljpsoption);
        // Set the sources
        $numericaljpsoption->set_source_table(
            'question_numericaljps_options',
            ['questionid' => backup::VAR_PARENTID]
        );

        self::add_jpscontext_element($numericaljpsoption);
    }
    /**
     * Adds the jpscontext element to the question backup structure
     *
     * @param backup_nested_element $questionelement The question options element to add the jpscontext to
     */
    public static function add_jpscontext_element(backup_nested_element $questionelement) {
        // jpscontext con todos sus campos
        $jpscontext = new backup_nested_element(
            'jpscontext',
            ['id'],
            [
                'uuid',
                'userid',
                'courseid',
                'name',
                'contextjson',
                'version',
                'timecreated',
                'timemodified',
            ]
        );
        $questionelement->add_child($jpscontext);
        // jpscontext se obtiene de qtype_numericaljps_context
        $jpscontext->set_source_table(
            'qtype_numericaljps_context',
            ['id' => '../jpscontextid']
        );
        // Annotate para que el restore pueda mapear correctamente.
        $questionelement->annotate_ids('qtype_numericaljps_context', 'jpscontextid');
    }
}
