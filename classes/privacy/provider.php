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

use \core_privacy\local\metadata\collection;
use \core_privacy\local\request\transform;
use \core_privacy\local\request\user_preference_provider;
use \core_privacy\local\request\writer;

defined('MOODLE_INTERNAL') || die();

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
        \core_privacy\local\request\user_preference_provider
{

    /**
     * Returns meta data about this system.
     *
     * @param   collection     $collection The initialised collection to add items to.
     * @return  collection     A listing of user data stored through this system.
     */
    public static function get_metadata(collection $collection): collection {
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
}
