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
 * Privacy Subsystem implementation for qtype_numericaljps.
 *
 * @package    qtype_numericaljps
 * @copyright  2018 Andrew Nicols <andrew@nicols.co.uk>
 * @license    http://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later
 */

namespace qtype_numericaljps\privacy;

use core_privacy\local\metadata\collection;
use core_privacy\local\request\approved_contextlist;
use core_privacy\local\request\approved_userlist;
use core_privacy\local\request\contextlist;
use core_privacy\local\request\transform;
use core_privacy\local\request\user_preference_provider;
use core_privacy\local\request\userlist;
use core_privacy\local\request\writer;


/**
 * Privacy Subsystem for qtype_numericaljps implementing user_preference_provider.
 *
 * @copyright  2018 Andrew Nicols <andrew@nicols.co.uk>
 * @license    http://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later
 */
class provider implements
        // This component has data.
        // We need to return default options that have been set a user preferences.
    \core_privacy\local\metadata\provider,
    \core_privacy\local\request\core_userlist_provider,
    \core_privacy\local\request\plugin\provider,
    \core_privacy\local\request\user_preference_provider {
    /**
     * Returns meta data about this system.
     *
     * @param   collection     $collection The initialised collection to add items to.
     * @return  collection     A listing of user data stored through this system.
     */
    public static function get_metadata(collection $collection): collection {
        $collection->add_database_table('qtype_numericaljps_context', [
            'userid' => 'privacy:metadata:context:userid',
            'courseid' => 'privacy:metadata:context:courseid',
            'name' => 'privacy:metadata:context:name',
            'contextjson' => 'privacy:metadata:context:contextjson',
            'timecreated' => 'privacy:metadata:context:timecreated',
            'timemodified' => 'privacy:metadata:context:timemodified',
        ], 'privacy:metadata:context');
        $collection->add_database_table('qtype_numericaljps_run', [
            'contextid' => 'privacy:metadata:run:contextid',
            'durationus' => 'privacy:metadata:run:durationus',
            'steps' => 'privacy:metadata:run:steps',
            'failed' => 'privacy:metadata:run:failed',
            'errormessage' => 'privacy:metadata:run:errormessage',
            'timecreated' => 'privacy:metadata:run:timecreated',
        ], 'privacy:metadata:run');
        $collection->add_user_preference('qtype_numericaljps_defaultmark', 'privacy:preference:defaultmark');
        $collection->add_user_preference('qtype_numericaljps_penalty', 'privacy:preference:penalty');
        $collection->add_user_preference('qtype_numericaljps_unitrole', 'privacy:preference:unitrole');
        $collection->add_user_preference('qtype_numericaljps_unitpenalty', 'privacy:preference:unitpenalty');
        $collection->add_user_preference('qtype_numericaljps_unitgradingtypes', 'privacy:preference:unitgradingtypes');
        $collection->add_user_preference('qtype_numericaljps_multichoicedisplay', 'privacy:preference:multichoicedisplay');
        $collection->add_user_preference('qtype_numericaljps_unitsleft', 'privacy:preference:unitsleft');
        return $collection;
    }

    /**
     * Export all user preferences for the plugin.
     *
     * @param int $userid The userid of the user whose data is to be exported.
     */
    public static function export_user_preferences(int $userid) {
        $preference = get_user_preferences('qtype_numericaljps_defaultmark', null, $userid);
        if (null !== $preference) {
            $desc = get_string('privacy:preference:defaultmark', 'qtype_numericaljps');
            writer::export_user_preference('qtype_numericaljps', 'defaultmark', $preference, $desc);
        }

        $preference = get_user_preferences('qtype_numericaljps_penalty', null, $userid);
        if (null !== $preference) {
            $desc = get_string('privacy:preference:penalty', 'qtype_numericaljps');
            writer::export_user_preference('qtype_numericaljps', 'penalty', transform::percentage($preference), $desc);
        }

        $preference = get_user_preferences('qtype_numericaljps_unitrole', null, $userid);
        if (null !== $preference) {
            if ($preference == \qtype_numericaljps::UNITNONE) {
                $stringvalue = get_string('onlynumericaljps', 'qtype_numericaljps');
            } else if ($preference == \qtype_numericaljps::UNITOPTIONAL) {
                $stringvalue = get_string('manynumericaljps', 'qtype_numericaljps');
            } else if ($preference == \qtype_numericaljps::UNITGRADED) {
                $stringvalue = get_string('unitgraded', 'qtype_numericaljps');
            }
            $desc = get_string('privacy:preference:unitrole', 'qtype_numericaljps');
            writer::export_user_preference('qtype_numericaljps', 'unitrole', $stringvalue, $desc);
        }

        $preference = get_user_preferences('qtype_numericaljps_unitpenalty', null, $userid);
        if (null !== $preference) {
            $desc = get_string('privacy:preference:unitpenalty', 'qtype_numericaljps');
            writer::export_user_preference('qtype_numericaljps', 'unitpenalty', $preference, $desc);
        }

        $preference = get_user_preferences('qtype_numericaljps_unitgradingtypes', null, $userid);
        if (null !== $preference) {
            if ($preference == \qtype_numericaljps::UNITGRADEDOUTOFMARK) {
                $stringvalue = get_string('decfractionofresponsegrade', 'qtype_numericaljps');
            } else if ($preference == \qtype_numericaljps::UNITGRADEDOUTOFMAX) {
                $stringvalue = get_string('decfractionofquestiongrade', 'qtype_numericaljps');
            }
            $desc = get_string('privacy:preference:unitgradingtypes', 'qtype_numericaljps');
            writer::export_user_preference('qtype_numericaljps', 'unitgradingtypes', $stringvalue, $desc);
        }

        $preference = get_user_preferences('qtype_numericaljps_multichoicedisplay', null, $userid);
        if (null !== $preference) {
            if ($preference == \qtype_numericaljps::UNITINPUT) {
                $stringvalue = get_string('editableunittext', 'qtype_numericaljps');
            } else if ($preference == \qtype_numericaljps::UNITRADIO) {
                $stringvalue = get_string('unitchoice', 'qtype_numericaljps');
            } else if ($preference == \qtype_numericaljps::UNITSELECT) {
                $stringvalue = get_string('unitselect', 'qtype_numericaljps');
            }
            $desc = get_string('privacy:preference:multichoicedisplay', 'qtype_numericaljps');
            writer::export_user_preference('qtype_numericaljps', 'multichoicedisplay', $stringvalue, $desc);
        }

        $preference = get_user_preferences('qtype_numericaljps_unitsleft', null, $userid);
        if (null !== $preference) {
            if ($preference) {
                $stringvalue = get_string('leftexample', 'qtype_numericaljps');
            } else {
                $stringvalue = get_string('rightexample', 'qtype_numericaljps');
            }
            $desc = get_string('privacy:preference:unitsleft', 'qtype_numericaljps');
            writer::export_user_preference('qtype_numericaljps', 'unitsleft', $stringvalue, $desc);
        }
    }

    /**
     * Get Moodle contexts containing JPScript contexts owned by a user.
     *
     * @param int $userid User ID.
     * @return contextlist Contexts containing personal data.
     */
    public static function get_contexts_for_userid(int $userid): contextlist {
        $contextlist = new contextlist();
        $sql = "SELECT ctx.id
                  FROM {context} ctx
                  JOIN {qtype_numericaljps_context} jps ON ctx.instanceid = jps.courseid
                 WHERE ctx.contextlevel = :courselevel AND jps.userid = :useridcourse
                 UNION
                SELECT ctx.id
                  FROM {context} ctx
                  JOIN {qtype_numericaljps_context} jps ON jps.courseid IS NULL
                 WHERE ctx.contextlevel = :systemlevel AND jps.userid = :useridsystem";
        $contextlist->add_from_sql($sql, [
            'courselevel' => CONTEXT_COURSE,
            'systemlevel' => CONTEXT_SYSTEM,
            'useridcourse' => $userid,
            'useridsystem' => $userid,
        ]);
        return $contextlist;
    }

    /**
     * Add owners of JPScript contexts to a privacy user list.
     *
     * @param userlist $userlist Approved context and destination user list.
     */
    public static function get_users_in_context(userlist $userlist): void {
        $context = $userlist->get_context();
        if ($context instanceof \context_course) {
            $userlist->add_from_sql(
                'userid',
                'SELECT userid FROM {qtype_numericaljps_context} WHERE courseid = :courseid',
                ['courseid' => $context->instanceid]
            );
        } else if ($context instanceof \context_system) {
            $userlist->add_from_sql(
                'userid',
                'SELECT userid FROM {qtype_numericaljps_context} WHERE courseid IS NULL',
                []
            );
        }
    }

    /**
     * Export owned contexts and their execution measurements.
     *
     * @param approved_contextlist $contextlist Approved user and contexts.
     */
    public static function export_user_data(approved_contextlist $contextlist): void {
        global $DB;
        if (!$contextlist->count()) {
            return;
        }
        $approved = array_fill_keys($contextlist->get_contextids(), true);
        $records = $DB->get_records(
            'qtype_numericaljps_context',
            ['userid' => $contextlist->get_user()->id],
            'id ASC'
        );
        foreach ($records as $record) {
            $context = $record->courseid ? \context_course::instance($record->courseid, IGNORE_MISSING) :
                \context_system::instance();
            if (!$context || !isset($approved[$context->id])) {
                continue;
            }
            $runs = array_values($DB->get_records(
                'qtype_numericaljps_run',
                ['contextid' => $record->id],
                'timecreated ASC'
            ));
            $data = (object)[
                'uuid' => $record->uuid,
                'name' => $record->name,
                'version' => (int)$record->version,
                'definition' => json_decode($record->contextjson, false, 512, JSON_THROW_ON_ERROR),
                'timecreated' => transform::datetime($record->timecreated),
                'timemodified' => transform::datetime($record->timemodified),
                'executions' => $runs,
            ];
            writer::with_context($context)->export_data([
                get_string('privacy:pathcontexts', 'qtype_numericaljps'),
                clean_param($record->name, PARAM_FILE) . '-' . $record->uuid,
            ], $data);
        }
    }

    /**
     * Delete every owned context stored in a Moodle context.
     *
     * @param \context $context Moodle context being erased.
     */
    public static function delete_data_for_all_users_in_context(\context $context): void {
        global $DB;
        if ($context instanceof \context_course) {
            $ids = $DB->get_fieldset_select(
                'qtype_numericaljps_context',
                'id',
                'courseid = :courseid',
                ['courseid' => $context->instanceid]
            );
        } else if ($context instanceof \context_system) {
            $ids = $DB->get_fieldset_select('qtype_numericaljps_context', 'id', 'courseid IS NULL', []);
        } else {
            return;
        }
        self::delete_context_records(array_map('intval', $ids));
    }

    /**
     * Delete one user's data in approved contexts.
     *
     * @param approved_contextlist $contextlist Approved user and contexts.
     */
    public static function delete_data_for_user(approved_contextlist $contextlist): void {
        global $DB;
        if (!$contextlist->count()) {
            return;
        }
        $approved = array_fill_keys($contextlist->get_contextids(), true);
        $ids = [];
        $records = $DB->get_records(
            'qtype_numericaljps_context',
            ['userid' => $contextlist->get_user()->id],
            '',
            'id,courseid'
        );
        foreach ($records as $record) {
            $context = $record->courseid ? \context_course::instance($record->courseid, IGNORE_MISSING) :
                \context_system::instance();
            if ($context && isset($approved[$context->id])) {
                $ids[] = (int)$record->id;
            }
        }
        self::delete_context_records($ids);
    }

    /**
     * Delete data for an approved set of users in one context.
     *
     * @param approved_userlist $userlist Approved context and user IDs.
     */
    public static function delete_data_for_users(approved_userlist $userlist): void {
        global $DB;
        $userids = $userlist->get_userids();
        if (!$userids) {
            return;
        }
        [$usersql, $params] = $DB->get_in_or_equal($userids, SQL_PARAMS_NAMED, 'privacyuser');
        $context = $userlist->get_context();
        if ($context instanceof \context_course) {
            $select = "userid $usersql AND courseid = :courseid";
            $params['courseid'] = $context->instanceid;
        } else if ($context instanceof \context_system) {
            $select = "userid $usersql AND courseid IS NULL";
        } else {
            return;
        }
        $ids = $DB->get_fieldset_select('qtype_numericaljps_context', 'id', $select, $params);
        self::delete_context_records(array_map('intval', $ids));
    }

    /**
     * Remove contexts and every reference which would otherwise retain them.
     *
     * Privacy erasure is deliberately explicit: linked questions lose their
     * context selection instead of retaining a hidden copy of user-authored data.
     *
     * @param int[] $contextids Context IDs to remove.
     */
    private static function delete_context_records(array $contextids): void {
        global $DB;
        if (!$contextids) {
            return;
        }
        $transaction = $DB->start_delegated_transaction();
        foreach ($contextids as $contextid) {
            $DB->set_field(
                'question_numericaljps_options',
                'jpscontextid',
                null,
                ['jpscontextid' => $contextid]
            );
            $DB->delete_records('qtype_numericaljps_context_map', ['contextid' => $contextid]);
            $DB->delete_records('qtype_numericaljps_run', ['contextid' => $contextid]);
            $DB->delete_records('qtype_numericaljps_context', ['id' => $contextid]);
        }
        $transaction->allow_commit();
    }
}
