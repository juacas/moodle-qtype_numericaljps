<?php
// This file is part of Moodle - https://moodle.org/
//
// Moodle is free software: you can redistribute it and/or modify
// it under the terms of the GNU General Public License as published by
// the Free Software Foundation, either version 3 of the License, or
// (at your option) any later version.

namespace qtype_numericaljps;

defined('MOODLE_INTERNAL') || die();

/** JSON transfer uses the context API without executing scripts or expanding references. */
final class context_transfer_test extends \advanced_testcase {
    private function context(): jpscontext {
        $ctx = new jpscontext();
        $ctx->id = '98765';
        $ctx->uuid = jpscontext::uuidv4();
        $ctx->name = 'Contexto completo';
        $ctx->description = 'Descripción';
        $ctx->script = 'result = input * 2;';
        $ctx->inputvars = ['input' => 3];
        $ctx->outputvars = ['result' => 6];
        $ctx->files = ['data.csv' => ['format' => 'csv', 'content' => "x,y\n1,2\n"]];
        $ctx->plots = ['chart' => ['engine' => 'iframe', 'definition' => [
            'url' => 'https://example.org/chart', 'params' => ['value' => ['ref' => 'result']],
        ]]];
        $ctx->outputconsole = ['6'];
        $ctx->runtimeinfo = (object)['steps' => 3, 'terminated' => true, 'error' => null];
        $ctx->version = 4;
        $ctx->lastrun = 100;
        $ctx->timecreated = 50;
        $ctx->timemodified = 75;
        return $ctx;
    }

    public function test_complete_json_round_trip_preserves_execution_data_and_plot_refs(): void {
        $ctx = $this->context();
        $json = $ctx->to_json();
        $restored = jpscontext::from_json($json);
        $this->assertSame(json_decode($json, true), json_decode($restored->to_json(), true));
        $imported = jpscontext::from_import_json("\xEF\xBB\xBF" . $json);
        $this->assertNull($imported->id);
        $this->assertSame($ctx->uuid, $imported->uuid);
        $this->assertSame($ctx->files, $imported->files);
        $this->assertSame($ctx->plots, $imported->plots);
        $this->assertSame($ctx->outputconsole, $imported->outputconsole);
        $this->assertSame(['steps' => 3, 'terminated' => true, 'error' => null], $imported->runtimeinfo);
        $ctx->plots['123'] = $ctx->plots['chart'];
        $this->assertSame($ctx->plots, jpscontext::from_import_json($ctx->to_json())->plots);
    }

    public function test_import_rejects_invalid_contexts_and_attachment_data(): void {
        $invalid = [
            'not JSON', '[]', '{}', '{"name":"x","script":[]}',
            '{"name":"x","script":"","uuid":"not-a-uuid"}',
            '{"name":"x","script":"","plots":{"p":{"engine":"invalid","definition":{}}}}',
            '{"name":"x","script":"","output_console":{}}',
            '{"name":"x","script":"","files":{"bad.json":{"format":"json","content":"invalid"}}}',
        ];
        foreach ($invalid as $json) {
            try {
                jpscontext::from_import_json($json);
                $this->fail('Invalid context accepted: ' . $json);
            } catch (\moodle_exception | \InvalidArgumentException | \JsonException $e) {
                $this->assertNotEmpty($e->getMessage());
            }
        }
    }

    public function test_transfer_services_keep_uuid_and_use_local_ids_and_versions(): void {
        $this->resetAfterTest();
        $this->setAdminUser();
        global $USER;
        $ctx = $this->context();
        $service = \qtype_numericaljps\external\controller_jps::class;
        $first = json_decode($service::save_jpscontext(SITEID, $ctx->to_json(), true), true);
        $this->assertNotSame(98765, (int)$first['ctx_id']);
        $this->assertSame($ctx->uuid, $first['uuid']);
        $this->assertSame(1, $first['context_version']);
        $export = $service::load_jpscontext((string)$first['ctx_id'], SITEID);
        $this->assertSame($export, \core_external\external_api::clean_returnvalue(
            $service::load_jpscontext_returns(), $export));
        $decoded = json_decode($export, true);
        $this->assertSame($ctx->files, $decoded['files']);
        $this->assertSame($ctx->plots, $decoded['plots']);
        $this->assertSame(3, $decoded['runtimeinfo']['steps']);
        $second = json_decode($service::save_jpscontext(SITEID, $export, true), true);
        $this->assertSame($first['ctx_id'], $second['ctx_id']);
        $this->assertSame(2, $second['context_version']);
        $this->assertCount(1, jpscontextmanager::get_user_collection((int)$USER->id));
    }

    public function test_import_cannot_replace_another_users_context(): void {
        $this->resetAfterTest();
        $this->setAdminUser();
        $other = $this->getDataGenerator()->create_user();
        $ctx = jpscontextmanager::store_as_new_version($this->context(), $other, SITEID);
        $this->expectException(\moodle_exception::class);
        \qtype_numericaljps\external\controller_jps::save_jpscontext(SITEID, $ctx->to_json(), true);
    }
}
