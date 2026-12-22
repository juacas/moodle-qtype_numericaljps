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
 * numericaljps question type upgrade code.
 *
 * @package    qtype_numericaljps
 * @copyright  1999 onwards Martin Dougiamas {@link http://moodle.com}
 * @license    http://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later
 */

/**
 * Upgrade code for the numericaljps question type.
 * @param int $oldversion the version we are upgrading from.
 */
function xmldb_qtype_numericaljps_upgrade($oldversion) {
    global $DB;

    if ($oldversion < 2026102501) {
        $dbman = $DB->get_manager();
        $table = new xmldb_table('qtype_numericaljps_run');
        $table->add_field('id', XMLDB_TYPE_INTEGER, '10', null, XMLDB_NOTNULL, XMLDB_SEQUENCE);
        $table->add_field('contextid', XMLDB_TYPE_INTEGER, '10', null, XMLDB_NOTNULL);
        $table->add_field('contextversion', XMLDB_TYPE_INTEGER, '10', null, XMLDB_NOTNULL);
        $table->add_field('durationus', XMLDB_TYPE_INTEGER, '20', null, XMLDB_NOTNULL);
        $table->add_field('steps', XMLDB_TYPE_INTEGER, '10', null, XMLDB_NOTNULL);
        $table->add_field('failed', XMLDB_TYPE_INTEGER, '1', null, XMLDB_NOTNULL, null, '0');
        $table->add_field('timecreated', XMLDB_TYPE_INTEGER, '10', null, XMLDB_NOTNULL);
        $table->add_key('primary', XMLDB_KEY_PRIMARY, ['id']);
        $table->add_key('contextfk', XMLDB_KEY_FOREIGN, ['contextid'], 'qtype_numericaljps_context', ['id']);
        $table->add_index('contexttimeidx', XMLDB_INDEX_NOTUNIQUE, ['contextid', 'timecreated']);
        if (!$dbman->table_exists($table)) {
            $dbman->create_table($table);
        }
        upgrade_plugin_savepoint(true, 2026102501, 'qtype', 'numericaljps');
    }
    if ($oldversion < 2026102600) {
        if (get_config('qtype_numericaljps', 'executionlogenabled') === false) {
            set_config('executionlogenabled', 1, 'qtype_numericaljps');
        }
        if (get_config('qtype_numericaljps', 'executionlogretention') === false) {
            set_config('executionlogretention', 180 * DAYSECS, 'qtype_numericaljps');
        }
        upgrade_plugin_savepoint(true, 2026102600, 'qtype', 'numericaljps');
    }
    if ($oldversion < 2026102601) {
        $legacy = get_config('qtype_numericaljps', 'executionlimit');
        $maxsteps = 10000;
        $maxtimems = 0;
        if (is_string($legacy) && preg_match('/^[1-9][0-9]*$/D', trim($legacy))) {
            $maxsteps = (int)$legacy;
        } else if (
            is_string($legacy)
                && preg_match('/^([0-9]+(?:\.[0-9]+)?)(ms|s)$/D', trim($legacy), $matches)
        ) {
            $maxsteps = 0;
            $maxtimems = (int)ceil((float)$matches[1] * ($matches[2] === 's' ? 1000 : 1));
        }
        if (get_config('qtype_numericaljps', 'executionmaxsteps') === false) {
            set_config('executionmaxsteps', $maxsteps, 'qtype_numericaljps');
        }
        if (get_config('qtype_numericaljps', 'executionmaxtimems') === false) {
            set_config('executionmaxtimems', $maxtimems, 'qtype_numericaljps');
        }
        upgrade_plugin_savepoint(true, 2026102601, 'qtype', 'numericaljps');
    }
    if ($oldversion < 2026102602) {
        // Render snapshots are a code-level API change; no database migration is required.
        upgrade_plugin_savepoint(true, 2026102602, 'qtype', 'numericaljps');
    }
    if ($oldversion < 2026102603) {
        $dbman = $DB->get_manager();
        $table = new xmldb_table('qtype_numericaljps_run');
        $field = new xmldb_field('errormessage', XMLDB_TYPE_TEXT, null, null, null, null, null, 'failed');
        if (!$dbman->field_exists($table, $field)) {
            $dbman->add_field($table, $field);
        }
        upgrade_plugin_savepoint(true, 2026102603, 'qtype', 'numericaljps');
    }
    if ($oldversion < 2026102700) {
        $dbman = $DB->get_manager();
        $table = new xmldb_table('question_numericaljps_options');
        $field = new xmldb_field(
            'allowanswerexpressions',
            XMLDB_TYPE_INTEGER,
            '1',
            null,
            XMLDB_NOTNULL,
            null,
            '0',
            'jpscontextid'
        );
        if (!$dbman->field_exists($table, $field)) {
            $dbman->add_field($table, $field);
        }
        if (get_config('qtype_numericaljps', 'executionmaxgeneratedsize') === false) {
            set_config('executionmaxgeneratedsize', 20000, 'qtype_numericaljps');
        }
        upgrade_plugin_savepoint(true, 2026102700, 'qtype', 'numericaljps');
    }
    if ($oldversion < 2026111800) {
        $dbman = $DB->get_manager();
        $contexttable = new xmldb_table('qtype_numericaljps_context');

        // UUIDs are the portable identity. Preserve existing records while
        // assigning a fresh identity to any historical duplicate.
        $seen = [];
        $records = $DB->get_records('qtype_numericaljps_context', [], 'id ASC', 'id,uuid');
        foreach ($records as $record) {
            if (isset($seen[$record->uuid])) {
                $DB->set_field(
                    'qtype_numericaljps_context',
                    'uuid',
                    \qtype_numericaljps\jpscontext::uuidv4(),
                    ['id' => $record->id]
                );
            } else {
                $seen[$record->uuid] = true;
            }
        }
        $uuidindex = new xmldb_index('uuid_uq', XMLDB_INDEX_UNIQUE, ['uuid']);
        if (!$dbman->index_exists($contexttable, $uuidindex)) {
            $dbman->add_index($contexttable, $uuidindex);
        }
        $userkey = new xmldb_key('userfk', XMLDB_KEY_FOREIGN, ['userid'], 'user', ['id']);
        if (!$dbman->find_key_name($contexttable, $userkey)) {
            $dbman->add_key($contexttable, $userkey);
        }

        $maptable = new xmldb_table('qtype_numericaljps_context_map');
        $DB->delete_records_select(
            'qtype_numericaljps_context_map',
            'contextid NOT IN (SELECT id FROM {qtype_numericaljps_context})'
        );
        $DB->delete_records_select(
            'qtype_numericaljps_context_map',
            'questionid NOT IN (SELECT id FROM {question})'
        );
        $mapcontextkey = new xmldb_key(
            'contextfk',
            XMLDB_KEY_FOREIGN,
            ['contextid'],
            'qtype_numericaljps_context',
            ['id']
        );
        if (!$dbman->find_key_name($maptable, $mapcontextkey)) {
            $dbman->add_key($maptable, $mapcontextkey);
        }
        $mapquestionkey = new xmldb_key(
            'questionfk',
            XMLDB_KEY_FOREIGN,
            ['questionid'],
            'question',
            ['id']
        );
        if (!$dbman->find_key_name($maptable, $mapquestionkey)) {
            $dbman->add_key($maptable, $mapquestionkey);
        }
        upgrade_plugin_savepoint(true, 2026111800, 'qtype', 'numericaljps');
    }
    if ($oldversion < 2026111801) {
        $dbman = $DB->get_manager();

        // Existing installations predate the foreign-key indexes declared in
        // install.xml. Add them explicitly so upgraded and clean schemas match.
        $optionstable = new xmldb_table('question_numericaljps_options');
        $questionindex = new xmldb_index('questionfk', XMLDB_INDEX_NOTUNIQUE, ['questionid']);
        if (!$dbman->index_exists($optionstable, $questionindex)) {
            $dbman->add_index($optionstable, $questionindex);
        }
        $contextindex = new xmldb_index('jpscontextfk', XMLDB_INDEX_NOTUNIQUE, ['jpscontextid']);
        if (!$dbman->index_exists($optionstable, $contextindex)) {
            $dbman->add_index($optionstable, $contextindex);
        }

        $maptable = new xmldb_table('qtype_numericaljps_context_map');
        $seenmappings = [];
        $mappings = $DB->get_records(
            'qtype_numericaljps_context_map',
            [],
            'id ASC',
            'id,questionid,contextid'
        );
        foreach ($mappings as $mapping) {
            $mappingkey = $mapping->questionid . ':' . $mapping->contextid;
            if (isset($seenmappings[$mappingkey])) {
                $DB->delete_records('qtype_numericaljps_context_map', ['id' => $mapping->id]);
                continue;
            }
            $seenmappings[$mappingkey] = true;
        }
        $mapuniqueindex = new xmldb_index(
            'questionid_contextid',
            XMLDB_INDEX_UNIQUE,
            ['questionid', 'contextid']
        );
        if (!$dbman->index_exists($maptable, $mapuniqueindex)) {
            $dbman->add_index($maptable, $mapuniqueindex);
        }

        upgrade_plugin_savepoint(true, 2026111801, 'qtype', 'numericaljps');
    }
    if ($oldversion < 2026122100) {
        $dbman = $DB->get_manager();
        $renames = [
            'question_numericaljps_answer' => 'qtype_numericaljps_answers',
            'question_numericaljps_options' => 'qtype_numericaljps_options',
            'question_numericaljps_units' => 'qtype_numericaljps_units',
        ];
        foreach ($renames as $oldname => $newname) {
            $oldtable = new xmldb_table($oldname);
            if ($dbman->table_exists($oldtable)) {
                $dbman->rename_table($oldtable, $newname);
            }
        }
        upgrade_plugin_savepoint(true, 2026122100, 'qtype', 'numericaljps');
    }
    // Automatically generated Moodle v4.1.0 release upgrade line.
    // Put any upgrade step following this.

    // Automatically generated Moodle v4.2.0 release upgrade line.
    // Put any upgrade step following this.

    // Automatically generated Moodle v4.3.0 release upgrade line.
    // Put any upgrade step following this.

    // Automatically generated Moodle v4.4.0 release upgrade line.
    // Put any upgrade step following this.

    // Automatically generated Moodle v4.5.0 release upgrade line.
    // Put any upgrade step following this.

    return true;
}
