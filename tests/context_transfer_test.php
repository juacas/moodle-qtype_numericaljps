<?php
// This file is part of Moodle - https://moodle.org/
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
// along with Moodle.  If not, see <https://www.gnu.org/licenses/>.

namespace qtype_numericaljps;

#[\PHPUnit\Framework\Attributes\CoversNothing]
/**
 *  JSON transfer uses the context API without executing scripts or expanding references.
 *
 * @copyright 2026 Juan Pablo de Castro
 *
 * @license http://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later
 *
 * @package qtype_numericaljps
 * @coversNothing
 */
final class context_transfer_test extends \advanced_testcase {
    /**
     * Build a context with a script, attachment and plot for transfer checks.
     */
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

    /**
     * Verify complete JSON round trip preserves execution data and plot refs.
     *
     * This test exercises context JSON import, export, replacement, identity and versioning using the concrete fixture
     * values below.
     * Its assertions protect against portable UUIDs or persistent plots being overwritten or transferred across owners
     * incorrectly.
     */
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

    /**
     * Verify import rejects invalid contexts and attachment data.
     *
     * This test exercises context JSON import, export, replacement, identity and versioning using the concrete fixture
     * values below.
     * Its assertions protect against portable UUIDs or persistent plots being overwritten or transferred across owners
     * incorrectly.
     */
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

    /**
     * Verify transfer services keep UUID and use local ids and versions.
     *
     * This test exercises context JSON import, export, replacement, identity and versioning using the concrete fixture
     * values below.
     * Its assertions protect against portable UUIDs or persistent plots being overwritten or transferred across owners
     * incorrectly.
     */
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
            $service::load_jpscontext_returns(),
            $export
        ));
        $decoded = json_decode($export, true);
        $this->assertSame($ctx->files, $decoded['files']);
        $this->assertSame($ctx->plots, $decoded['plots']);
        $this->assertSame(3, $decoded['runtimeinfo']['steps']);
        $second = json_decode($service::save_jpscontext(SITEID, $export, true), true);
        $this->assertSame($first['ctx_id'], $second['ctx_id']);
        $this->assertSame(2, $second['context_version']);
        $this->assertCount(1, jpscontextmanager::get_user_collection((int)$USER->id));
    }

    /**
     * Verify regular save preserves persistent plot definitions.
     *
     * This test exercises context JSON import, export, replacement, identity and versioning using the concrete fixture
     * values below.
     * Its assertions protect against portable UUIDs or persistent plots being overwritten or transferred across owners
     * incorrectly.
     */
    public function test_regular_save_preserves_persistent_plot_definitions(): void {
        $this->resetAfterTest();
        $this->setAdminUser();
        $context = $this->context();
        $saved = json_decode(\qtype_numericaljps\external\controller_jps::save_jpscontext(
            SITEID,
            $context->to_json()
        ), true, 512, JSON_THROW_ON_ERROR);

        $this->assertSame(json_decode($context->to_json(), true)['plots'], $saved['plots']);
        $reloaded = jpscontextmanager::get_context_by_id((int)$saved['ctx_id']);
        $this->assertSame($context->plots, $reloaded->plots);
    }

    /**
     * Verify each saved context content change increments version.
     *
     * This test exercises context JSON import, export, replacement, identity and versioning using the concrete fixture
     * values below.
     * Its assertions protect against portable UUIDs or persistent plots being overwritten or transferred across owners
     * incorrectly.
     */
    public function test_each_saved_context_content_change_increments_version(): void {
        $this->resetAfterTest();
        $this->setAdminUser();
        $service = \qtype_numericaljps\external\controller_jps::class;
        $context = new jpscontext();
        $context->name = 'Versioned context';
        $context->script = 'answer = 42;';
        $saved = json_decode($service::save_jpscontext(SITEID, $context->to_json()), true, 512, JSON_THROW_ON_ERROR);
        $this->assertSame(1, $saved['context_version']);
        $id = (int)$saved['ctx_id'];

        $changes = [
            'files' => ['data.csv' => ['format' => 'csv', 'content' => "x,y\n1,2\n"]],
            'plots' => ['chart' => ['engine' => 'mathplot', 'definition' => ['samples' => []]]],
            'input_vars' => ['input' => 3],
            'script' => 'answer = 43;',
            'description' => 'Updated description',
        ];
        $version = 1;
        foreach ($changes as $field => $value) {
            $saved[$field] = $value;
            $saved = json_decode(
                $service::save_jpscontext(SITEID, json_encode($saved, JSON_THROW_ON_ERROR)),
                true,
                512,
                JSON_THROW_ON_ERROR
            );
            $version++;
            $this->assertSame($version, $saved['context_version'], $field);
            $reloaded = json_decode($service::load_jpscontext((string)$id, SITEID), true, 512, JSON_THROW_ON_ERROR);
            $this->assertSame($version, $reloaded['context_version'], $field);
            $this->assertSame($value, $reloaded[$field], $field);
        }
    }

    /**
     * Verify save and run keep empty named collections as JSON objects.
     *
     * This test exercises context JSON import, export, replacement, identity and versioning using the concrete fixture
     * values below.
     * Its assertions protect against portable UUIDs or persistent plots being overwritten or transferred across owners
     * incorrectly.
     */
    public function test_save_and_run_keep_empty_named_collections_as_json_objects(): void {
        $this->resetAfterTest();
        $this->setAdminUser();
        $context = new jpscontext();
        $context->name = 'Empty collections';
        $context->script = 'answer = 42;';
        $service = \qtype_numericaljps\external\controller_jps::class;
        $saved = json_decode($service::save_jpscontext(SITEID, $context->to_json()), false, 512, JSON_THROW_ON_ERROR);
        $run = json_decode($service::run_jpscontext($context->to_json(), SITEID), false, 512, JSON_THROW_ON_ERROR);
        foreach ([$saved, $run] as $response) {
            $this->assertInstanceOf(\stdClass::class, $response->files);
            $this->assertInstanceOf(\stdClass::class, $response->plots);
        }
    }

    /**
     * Verify import cannot replace another users context.
     *
     * This test exercises context JSON import, export, replacement, identity and versioning using the concrete fixture
     * values below.
     * Its assertions protect against portable UUIDs or persistent plots being overwritten or transferred across owners
     * incorrectly.
     */
    public function test_import_cannot_replace_another_users_context(): void {
        $this->resetAfterTest();
        $this->setAdminUser();
        $other = $this->getDataGenerator()->create_user();
        $ctx = jpscontextmanager::store_as_new_version($this->context(), $other, SITEID);
        $this->expectException(\moodle_exception::class);
        \qtype_numericaljps\external\controller_jps::save_jpscontext(SITEID, $ctx->to_json(), true);
    }

    /**
     * Verify targeted import replaces all contents and preserves target UUID.
     *
     * This test exercises context JSON import, export, replacement, identity and versioning using the concrete fixture
     * values below.
     * Its assertions protect against portable UUIDs or persistent plots being overwritten or transferred across owners
     * incorrectly.
     */
    public function test_targeted_import_replaces_all_contents_and_preserves_target_uuid(): void {
        $this->resetAfterTest();
        $this->setAdminUser();
        global $USER;
        $target = new jpscontext();
        $target->name = 'Original';
        $target->script = 'obsolete = 0;';
        $target->outputvars = ['obsolete' => 0];
        $target->plots = ['obsolete' => ['engine' => 'mathplot', 'definition' => []]];
        $target = jpscontextmanager::store_as_new_version($target, $USER, SITEID);
        $other = $this->getDataGenerator()->create_user();
        $source = jpscontextmanager::store_as_new_version($this->context(), $other, SITEID);
        $source = jpscontextmanager::get_context_by_id((int)$source->id);
        $sourcejson = $source->to_json();
        $service = \qtype_numericaljps\external\controller_jps::class;
        $saved = json_decode($service::save_jpscontext(SITEID, $sourcejson, true, (int)$target->id), true);
        $this->assertSame((int)$target->id, (int)$saved['ctx_id']);
        $this->assertSame($target->uuid, $saved['uuid']);
        $this->assertSame(2, $saved['context_version']);
        $this->assertSame($target->timecreated, $saved['timecreated']);
        $reloaded = json_decode($service::load_jpscontext((string)$target->id, SITEID), true);
        $expected = json_decode($sourcejson, true);
        $cases = [
            'name', 'description', 'script', 'input_vars', 'output_vars', 'files', 'plots',
            'output_console', 'output_plots', 'runtimeinfo', 'last_run',
        ];
        foreach ($cases as $field) {
            $this->assertSame($expected[$field], $reloaded[$field], $field);
        }
        $this->assertSame($sourcejson, jpscontextmanager::get_context_by_id((int)$source->id)->to_json());
    }

    /**
     * Verify foreign UUID can be imported as a separate owned context.
     *
     * This test exercises context JSON import, export, replacement, identity and versioning using the concrete fixture
     * values below.
     * Its assertions protect against portable UUIDs or persistent plots being overwritten or transferred across owners
     * incorrectly.
     */
    public function test_foreign_uuid_can_be_imported_as_a_separate_owned_context(): void {
        $this->resetAfterTest();
        $this->setAdminUser();
        global $DB, $USER;
        $other = $this->getDataGenerator()->create_user();
        $source = jpscontextmanager::store_as_new_version($this->context(), $other, SITEID);
        $service = \qtype_numericaljps\external\controller_jps::class;
        try {
            $service::save_jpscontext(SITEID, $source->to_json(), true);
            $this->fail('A foreign UUID must require an explicit new-UUID choice.');
        } catch (\moodle_exception $e) {
            $this->assertSame('contextui_foreignuuid', $e->errorcode);
        }
        $copy = json_decode($service::save_jpscontext(SITEID, $source->to_json(), true, 0, true), true);
        $this->assertNotSame($source->uuid, $copy['uuid']);
        $this->assertNotSame((int)$source->id, (int)$copy['ctx_id']);
        $this->assertSame(1, $copy['context_version']);
        $this->assertSame((int)$USER->id, (int)$DB->get_field(
            'qtype_numericaljps_context',
            'userid',
            ['id' => $copy['ctx_id']]
        ));
        $this->assertSame($source->files, $copy['files']);
        $this->assertSame($source->plots, $copy['plots']);
        $this->assertSame(1, jpscontextmanager::get_context_by_id((int)$source->id)->version);
    }

    /**
     * Verify targeted import cannot replace another users context.
     *
     * This test exercises context JSON import, export, replacement, identity and versioning using the concrete fixture
     * values below.
     * Its assertions protect against portable UUIDs or persistent plots being overwritten or transferred across owners
     * incorrectly.
     */
    public function test_targeted_import_cannot_replace_another_users_context(): void {
        $this->resetAfterTest();
        $this->setAdminUser();
        $other = $this->getDataGenerator()->create_user();
        $target = jpscontextmanager::store_as_new_version($this->context(), $other, SITEID);
        $this->expectException(\moodle_exception::class);
        \qtype_numericaljps\external\controller_jps::save_jpscontext(
            SITEID,
            $this->context()->to_json(),
            true,
            (int)$target->id
        );
    }

    /**
     * Verify import identity options cannot be mixed or used for normal saves.
     *
     * This test exercises context JSON import, export, replacement, identity and versioning using the concrete fixture
     * values below.
     * Its assertions protect against portable UUIDs or persistent plots being overwritten or transferred across owners
     * incorrectly.
     */
    public function test_import_identity_options_cannot_be_mixed_or_used_for_normal_saves(): void {
        $this->resetAfterTest();
        $this->setAdminUser();
        $service = \qtype_numericaljps\external\controller_jps::class;
        foreach ([[true, 1, true], [false, 1, false], [false, 0, true], [true, -1, false]] as $options) {
            try {
                $service::save_jpscontext(SITEID, $this->context()->to_json(), ...$options);
                $this->fail('Invalid identity options accepted');
            } catch (\invalid_parameter_exception $e) {
                $this->assertNotEmpty($e->getMessage());
            }
        }
    }
}
