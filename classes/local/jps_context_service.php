<?php
<?php
namespace qtype_numericaljps\local;

defined('MOODLE_INTERNAL') || die();

class jps_context_service {
    public static function get_user_contexts(int $userid): array {
        global $DB;
        return $DB->get_records('qtype_numericaljps_context', ['userid' => $userid], 'timemodified DESC');
    }

    public static function get_context(int $contextid): ?\stdClass {
        global $DB;
        return $DB->get_record('qtype_numericaljps_context', ['id' => $contextid]);
    }

    public static function map_context_to_question(int $contextid, int $questionid): void {
        global $DB;
        if (!$DB->record_exists('qtype_numericaljps_context_map', ['contextid' => $contextid, 'questionid' => $questionid])) {
            $DB->insert_record('qtype_numericaljps_context_map', (object)[
                'contextid' => $contextid,
                'questionid' => $questionid,
            ]);
        }
    }

    public static function get_mapped_contextid(int $questionid): ?int {
        global $DB;
        $rec = $DB->get_record('qtype_numericaljps_context_map', ['questionid' => $questionid]);
        return $rec ? (int)$rec->contextid : null;
    }

    public static function get_attempt_cached(int $questionusageid, int $contextid, int $version): ?\stdClass {
        global $DB;
        return $DB->get_record('qtype_jps_attempt_cache', [
            'questionusageid' => $questionusageid,
            'contextid' => $contextid,
            'contextversion' => $version
        ]);
    }

    public static function set_attempt_cached(int $questionusageid, int $contextid, int $version, string $resultjson): void {
        global $DB;
        $DB->insert_record('qtype_jps_attempt_cache', (object)[
            'questionusageid' => $questionusageid,
            'contextid' => $contextid,
            'contextversion' => $version,
            'resultjson' => $resultjson,
            'timecreated' => time(),
        ]);
    }
}