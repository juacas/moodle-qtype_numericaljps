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
 * Restore plugin for qtype_numericaljps.
 *
 * @package    qtype_numericaljps
 * @subpackage backup-moodle2
 * @copyright  2025 onwards Juan Pablo de Castro
 * @license    http://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later
 */
use core\check\performance\debugging;
use qtype_numericaljps\jpscontext;
use qtype_numericaljps\jpscontextmanager;

defined('MOODLE_INTERNAL') || die();

/**
 * Restore plugin class that provides the necessary information
 * needed to restore one numericaljps qtype plugin.
 *
 * @copyright  2025 onwards Juan Pablo de Castro
 * @license    http://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later
 */
class restore_qtype_numericaljps_plugin extends restore_qtype_plugin {

    /**
     * Returns the paths to be handled by the plugin at question level.
     *
     * @return array Array of restore_path_element objects.
     */
    protected function define_question_plugin_structure() {
        $paths = [];

        // This qtype uses question_answers, add them.
        $this->add_question_question_answers($paths);

        // This qtype uses question_numerical_units, add them.
        $this->add_question_numerical_units($paths);

        // Add own qtype stuff (numericaljps_record).
        $elename = 'numericaljps_record';
        $elepath = $this->get_pathfor('/numericaljps_record');
        $paths[] = new restore_path_element($elename, $elepath);

        // Add numericaljps_option path.
        $elename = 'numericaljps_option';
        $elepath = $this->get_pathfor('/numericaljps_option');
        $paths[] = new restore_path_element($elename, $elepath);

        // Add jpscontext path (child of numericaljps_option).
        $elename = 'jpscontext';
        $elepath = $this->get_pathfor('/numericaljps_option/jpscontext');
        $paths[] = new restore_path_element($elename, $elepath);

        return $paths;
    }

    /**
     * Process the qtype/numericaljps_record element.
     *
     * @param array|object $data Element data.
     */
    public function process_numericaljps_record($data) {
        global $DB;

        $data = (object)$data;

        // Detect if the question is created or mapped.
        $oldquestionid   = $this->get_old_parentid('question');
        $newquestionid   = $this->get_new_parentid('question');
        $questioncreated = (bool)$this->get_mappingid('question_created', $oldquestionid);

        // If the question has been created by restore, we need to create its
        // question_numericaljps too.
        if ($questioncreated) {
            // Adjust some columns.
            $data->question = $newquestionid;
            $data->answer = $this->get_mappingid('question_answer', $data->answer);
            // Insert record.
            $DB->insert_record('question_numericaljps', $data);
        }
    }

    /**
     * Process the numericaljps_option element.
     *
     * @param array|object $data Element data.
     */
    public function process_numericaljps_option($data) {
        global $DB;

        $data = (object)$data;
        $oldid = $data->id ?? 0;
        $oldjpscontextid = $data->jpscontextid ?? null;

        // Detect if the question is created or mapped.
        $oldquestionid   = $this->get_old_parentid('question');
        $newquestionid   = $this->get_new_parentid('question');
        $questioncreated = (bool)$this->get_mappingid('question_created', $oldquestionid);

        // If the question has been created by restore, we need to create its options too.
        if ($questioncreated) {
            // Adjust columns.
            $data->questionid = $newquestionid;

            // Remove old id.
            unset($data->id);

            // Store jpscontextid temporarily and set to 0.
            // Will be updated when jpscontext is processed.
            $data->jpscontextid = 0;

            // Insert record.
            $newitemid = $DB->insert_record('question_numericaljps_options', $data);

            // Create mapping for the option.
            $this->set_mapping('numericaljps_option', $oldid, $newitemid);

            // Store the old jpscontextid for later use when processing jpscontext.
            if ($oldjpscontextid) {
                $this->set_mapping('numericaljps_option_jpscontextid', $oldid, $oldjpscontextid, false);
            }
        }
    }

    /**
     * Process the jpscontext element.
     * Handles deduplication by UUID - if a context with the same UUID exists, reuse it.
     *
     * @param array|object $data Element data.
     */
    public function process_jpscontext($data) {
        global $DB, $USER;

        $data = (object)$data;
        $oldid = $data->id ?? 0;
        $uuid = $data->uuid ?? '';

        // Detect if the question is created or mapped.
        $oldquestionid   = $this->get_old_parentid('question');
        $newquestionid   = $this->get_new_parentid('question');
        $questioncreated = (bool)$this->get_mappingid('question_created', $oldquestionid);

        if (!$questioncreated) {
            return;
        }
        // Get userid mapping.
        $userid = $this->get_mappingid('user', $data->userid);
        if ($userid) {
            $user = core_user::get_user($userid);
        } else {
            $user = $USER;
        }
        // Create jpscontext from data.
        $jpscontext = jpscontext::from_json($data->contextjson);
        if ($jpscontext->uuid !== $uuid) {
            // Ensure the UUID is the one from backup.
            debugging('UUID mismatch in jpscontext during restore.', DEBUG_DEVELOPER);
            $jpscontext->uuid = $uuid;
        }
        // Check for existing context with same UUID.
        // Store jpscontext.
        $jpscontext = jpscontextmanager::store_context(
            $jpscontext,
            $user,
            $this->task->get_courseid()
        );
        jpscontextmanager::map_question_to_jpscontext(
            $newquestionid,
            $jpscontext->id
        );
        // Update the numericaljps_option with the new jpscontextid.
        $this->update_option_jpscontextid($newquestionid, $jpscontext->id);
    }

    /**
     * Update the numericaljps_option record with the correct jpscontextid.
     *
     * @param int $questionid The new question ID.
     * @param int $contextid The new context ID.
     */
    private function update_option_jpscontextid(int $questionid, int $contextid): void {
        global $DB;

        $option = $DB->get_record('question_numericaljps_options', ['questionid' => $questionid]);
        if ($option && (int)$option->jpscontextid === 0) {
            $option->jpscontextid = $contextid;
            $DB->update_record('question_numericaljps_options', $option);
        }
    }

    /**
     * Given one question_states record, return the answer
     * recoded pointing to all the restored stuff.
     *
     * @param object $state Question state data.
     * @return string Recoded answer.
     */
    public function recode_legacy_state_answer($state) {
        $answer = $state->answer;
        $result = '';
        // Numerical may have optional (non-fixed) parsing of unit.
        if (strpos($answer, '|||||') !== false) {
            $ans = explode('|||||', $answer);
            $result = $ans[0] . '|||||';
            if (isset($ans[1])) {
                $result .= $this->get_mappingid('question_answer', $ans[1]);
            }
        } else if (strpos($answer, '-') !== false) {
            $ans = explode('-', $answer);
            $result = $this->get_mappingid('question_answer', $ans[0]) . '-';
            if (isset($ans[1])) {
                $result .= $ans[1];
            }
        } else {
            $result = $this->get_mappingid('question_answer', $answer);
        }
        return $result;
    }

    /**
     * Convert backup data to question data format.
     *
     * @param array $backupdata The backup data.
     * @return stdClass The question data.
     */
    public static function convert_backup_to_questiondata(array $backupdata): \stdClass {
        $questiondata = parent::convert_backup_to_questiondata($backupdata);

        // Process numericaljps_record data.
        if (isset($backupdata['plugin_qtype_numericaljps_question']['numericaljps_record'])) {
            $records = $backupdata['plugin_qtype_numericaljps_question']['numericaljps_record'];
            // Handle both single record and multiple records.
            if (isset($records['answer'])) {
                $records = [$records];
            }
            foreach ($records as $record) {
                foreach ($questiondata->options->answers as &$answer) {
                    if ($answer->id == $record['answer']) {
                        $answer->tolerance = $record['tolerance'];
                        continue 2;
                    }
                }
            }
        }

        return $questiondata;
    }
}
