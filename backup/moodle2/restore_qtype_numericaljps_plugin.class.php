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

use qtype_numericaljps\jpscontext;
use qtype_numericaljps\jpscontextmanager;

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

        // Backups created before 2025-12-14 wrapped these records in
        // numericaljps_records and used the old table name. The XML format
        // is part of the backup API, so keep accepting those files too.
        $elename = 'numericaljps_record_legacy';
        $elepath = $this->get_pathfor('/numericaljps_records/numericaljps_record');
        $paths[] = new restore_path_element($elename, $elepath);

        // Add numericaljps_option path.
        $elename = 'numericaljps_option';
        $elepath = $this->get_pathfor('/numericaljps_option');
        $paths[] = new restore_path_element($elename, $elepath);

        // Old backups used numericaljps_options/numericaljps_option.
        $elename = 'numericaljps_option_legacy';
        $elepath = $this->get_pathfor('/numericaljps_options/numericaljps_option');
        $paths[] = new restore_path_element($elename, $elepath);

        // Add jpscontext path (child of numericaljps_option).
        $elename = 'jpscontext';
        $elepath = $this->get_pathfor('/numericaljps_option/jpscontext');
        $paths[] = new restore_path_element($elename, $elepath);

        // The first context backup format stored this node next to the
        // options node, under jpscontext_map_entry.
        $elename = 'jpscontext_legacy';
        $elepath = $this->get_pathfor('/jpscontext_map_entry/jpscontext');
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
        // question_numericaljps_answer too.
        if ($questioncreated) {
            // Adjust some columns.
            $data->question = $newquestionid;
            $data->answer = $this->get_mappingid('question_answer', $data->answer);
            // Insert record.
            $DB->insert_record('question_numericaljps_answer', $data);
        }
    }

    /**
     * Process a record from the pre-2025 backup format.
     *
     * @param array|object $data Element data.
     */
    public function process_numericaljps_record_legacy($data) {
        $this->process_numericaljps_record($data);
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
     * Process an option from the pre-2025 backup format.
     *
     * @param array|object $data Element data.
     */
    public function process_numericaljps_option_legacy($data) {
        $this->process_numericaljps_option($data);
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
        $uuid = trim((string)($data->uuid ?? ''));

        // Detect if the question is created or mapped.
        $oldquestionid   = $this->get_old_parentid('question');
        $newquestionid   = $this->get_new_parentid('question');
        $questioncreated = (bool)$this->get_mappingid('question_created', $oldquestionid);

        if (!$questioncreated) {
            return;
        }
        // Get userid mapping.
        $userid = !empty($data->userid) ? $this->get_mappingid('user', $data->userid) : false;
        $user = $userid ? core_user::get_user($userid) : $USER;

        // Contextjson is the canonical representation. Some older backups.
        // did not include uuid as a separate field, so never overwrite a
        // valid UUID from the JSON with an empty XML field.
        $contextjson = trim((string)($data->contextjson ?? ''));
        if ($contextjson === '') {
            return;
        }
        try {
            $jpscontext = jpscontext::from_json($contextjson);
        } catch (\JsonException $exception) {
            throw new restore_step_exception(
                'restore_qtype_numericaljps_invalid_context',
                $exception->getMessage()
            );
        }
        if ($uuid !== '' && $jpscontext->uuid !== $uuid) {
            // Ensure the UUID is the one from backup.
            debugging('UUID mismatch in jpscontext during restore.', DEBUG_DEVELOPER);
            $jpscontext->uuid = $uuid;
        }
        if (empty($jpscontext->uuid)) {
            $jpscontext->uuid = $uuid ?: jpscontext::uuidv4();
        }
        // The scalar fields are included for compatibility with backups
        // whose JSON was produced by an older plugin version.
        if (isset($data->name)) {
            $jpscontext->name = $data->name;
        }
        if (isset($data->version)) {
            $jpscontext->version = (int)$data->version;
        }
        // Check for existing context with same UUID.
        // Store jpscontext.
        $jpscontext = jpscontextmanager::get_or_store_context(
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
     * Process a context from the first backup format.
     *
     * @param array|object $data Element data.
     */
    public function process_jpscontext_legacy($data) {
        $this->process_jpscontext($data);
    }

    /**
     * Update the numericaljps_option record with the correct jpscontextid.
     *
     * @param int $questionid The new question ID.
     * @param int $contextid The new context ID.
     */
    protected function update_option_jpscontextid(
        int $questionid,
        int $contextid,
        string $table = 'question_numericaljps_options',
        string $questionfield = 'questionid'
    ): void {
        global $DB;

        $option = $DB->get_record($table, [$questionfield => $questionid]);
        if (!$option) {
            if ($table !== 'question_numericaljps_options') {
                return;
            }
            // Very old backups did not contain the options node. Create the
            // same defaults used by qtype_numericaljps for such questions.
            $DB->insert_record('question_numericaljps_options', (object)[
                'questionid' => $questionid,
                'showunits' => 0,
                'unitsleft' => 0,
                'unitgradingtype' => 0,
                'unitpenalty' => 0.1,
                'jpscontextid' => $contextid,
            ]);
        } else if ((int)$option->jpscontextid === 0) {
            $option->jpscontextid = $contextid;
            $DB->update_record($table, $option);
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
        $pluginname = 'plugin_qtype_numericaljps_question';
        $plugindata = $backupdata[$pluginname] ?? [];

        // The current format stores the option directly. Older backups used
        // a numericaljps_options wrapper. Add the option to the same shape
        // expected by restore_qtype_plugin before converting the rest.
        if (!isset($plugindata['numericaljps']) && isset($plugindata['numericaljps_option'])) {
            $option = self::first_backup_record($plugindata['numericaljps_option']);
            if ($option !== null) {
                $plugindata['numericaljps'] = [$option];
                $backupdata[$pluginname] = $plugindata;
            }
        } else if (!isset($plugindata['numericaljps']) && isset($plugindata['numericaljps_options'])) {
            $options = $plugindata['numericaljps_options']['numericaljps_option'] ?? null;
            $option = self::first_backup_record($options);
            if ($option !== null) {
                $plugindata['numericaljps'] = [$option];
                $backupdata[$pluginname] = $plugindata;
            }
        }

        $questiondata = parent::convert_backup_to_questiondata($backupdata);

        // Keep the option fields for the identity hash and for the question
        // data used by qtype_numericaljps when restoring across sites.
        $option = null;
        if (isset($plugindata['numericaljps_option'])) {
            $option = self::first_backup_record($plugindata['numericaljps_option']);
        } else if (isset($plugindata['numericaljps_options']['numericaljps_option'])) {
            $option = self::first_backup_record($plugindata['numericaljps_options']['numericaljps_option']);
        }
        if ($option !== null) {
            $questiondata->options = (object)array_merge(
                (array)$questiondata->options,
                $option
            );
        }

        // Process numericaljps_record data.
        $records = $plugindata['numericaljps_record'] ?? null;
        if ($records === null && isset($plugindata['numericaljps_records']['numericaljps_record'])) {
            $records = $plugindata['numericaljps_records']['numericaljps_record'];
        }
        foreach (self::backup_records($records) as $record) {
            if (!isset($questiondata->options->answers)) {
                break;
            }
            foreach ($questiondata->options->answers as &$answer) {
                if (isset($record['answer']) && $answer->id == $record['answer']) {
                    $answer->tolerance = $record['tolerance'] ?? 0;
                    continue 2;
                }
            }
        }

        // Backups produced without qtype-specific answer records are valid;
        // use the same default as the core numerical question type.
        foreach ($questiondata->options->answers ?? [] as &$answer) {
            if (!isset($answer->tolerance)) {
                $answer->tolerance = 0;
            }
        }

        return $questiondata;
    }

    /**
     * Return one backup record from either the single-record or list shape.
     *
     * @param mixed $records Backup records.
     * @return array|null
     */
    private static function first_backup_record($records): ?array {
        $records = self::backup_records($records);
        return $records[0] ?? null;
    }

    /**
     * Normalise Moodle's XML parser output for repeated elements.
     *
     * @param mixed $records Backup records.
     * @return array<int, array>
     */
    private static function backup_records($records): array {
        if (!is_array($records) || $records === []) {
            return [];
        }
        if (
            array_key_exists('id', $records) || array_key_exists('answer', $records)
                || array_key_exists('questionid', $records)
        ) {
            return [$records];
        }
        return array_values(array_filter($records, 'is_array'));
    }

    /**
     * Exclude database-only IDs from cross-site question identity matching.
     *
     * @return array<string>
     */
    protected function define_excluded_identity_hash_fields(): array {
        return [
            '/options/id',
            '/options/questionid',
            '/options/jpscontextid',
        ];
    }
}
