<?php
// This file is part of Moodle - http://moodle.org/.

namespace qtype_numericaljps\task;

defined('MOODLE_INTERNAL') || die();

/** Daily removal of JPScript execution measurements beyond their retention period. */
final class purge_execution_logs extends \core\task\scheduled_task {
    public function get_name(): string {
        return get_string('taskpurgeexecutionlogs', 'qtype_numericaljps');
    }

    public function execute(): void {
        $deleted = \qtype_numericaljps\execution_statistics::purge_expired();
        mtrace(get_string('taskpurgeexecutionlogs_result', 'qtype_numericaljps', $deleted));
    }
}
