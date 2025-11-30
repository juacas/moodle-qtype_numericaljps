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
 * @package    qtype
 * @subpackage numericaljps
 * @copyright  2011 David Mudrak <david@moodle.com>
 * @license    http://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later
 */

defined('MOODLE_INTERNAL') || die();

/**
 * Multichoice question type conversion handler
 */
class moodle1_qtype_numericaljps_handler extends moodle1_qtype_handler {

    /**
     * @return array
     */
    public function get_question_subpaths() {
        return array(
            'ANSWERS/ANSWER',
            'numericaljps',
            'numericaljps/numericaljps_UNITS/numericaljps_UNIT',
        );
    }

    /**
     * Appends the numericaljps specific information to the question
     */
    public function process_question(array $data, array $raw) {

        // Convert and write the answers first.
        if (isset($data['answers'])) {
            $this->write_answers($data['answers'], $this->pluginname);
        }

        // Convert and write the numericaljps units and numericaljps options.
        if (isset($data['numericaljps'][0]['numericaljps_units'])) {
            $numericaljpsunits = $data['numericaljps'][0]['numericaljps_units'];
        } else {
            $numericaljpsunits = array();
        }
        $numericaljpsoptions = $this->get_default_numericaljps_options(
                $data['oldquestiontextformat'], $numericaljpsunits);

        $this->write_numericaljps_units($numericaljpsunits);
        $this->write_numericaljps_options($numericaljpsoptions);

        // And finally numericaljps_records.
        $this->xmlwriter->begin_tag('numericaljps_records');
        foreach ($data['numericaljps'] as $numericaljpsrecord) {
            // We do not use write_xml() here because $numericaljpsrecords contains more than we want.
            $this->xmlwriter->begin_tag('numericaljps_record', array('id' => $this->converter->get_nextid()));
            $this->xmlwriter->full_tag('answer', $numericaljpsrecord['answer']);
            $this->xmlwriter->full_tag('tolerance', $numericaljpsrecord['tolerance']);
            $this->xmlwriter->end_tag('numericaljps_record');
        }
        $this->xmlwriter->end_tag('numericaljps_records');
    }
}
