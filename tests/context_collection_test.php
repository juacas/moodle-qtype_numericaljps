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
// along with Moodle.  If not, see <https://www.gnu.org/licenses/>.

namespace qtype_numericaljps;

use qtype_numericaljps\jpscript\Complex;

#[\PHPUnit\Framework\Attributes\CoversNothing]
/**
 *  Tests for JPScript context collection metadata.
 *
 * @copyright 2026 Juan Pablo de Castro
 *
 * @license http://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later
 *
 * @package qtype_numericaljps
 * @coversNothing
 */
final class context_collection_test extends \advanced_testcase {
    /**
     * Verify question form defines hidden context id for javascript.
     *
     * This test exercises context-manager services, ownership checks, plot initialization and usage metadata using the
     * concrete fixture values below.
     * Its assertions protect against AJAX operations exposing another owner’s data or returning stale context state.
     */
    public function test_question_form_defines_hidden_context_id_for_javascript(): void {
        global $CFG;
        $this->resetAfterTest();
        $this->setAdminUser();
        require_once(__DIR__ . '/../edit_numericaljps_form.php');
        $mform = new \MoodleQuickForm('numericaljpstest', 'post', new \moodle_url('/'));
        \qtype_numericaljps_edit_form::add_jpscontext_selector_form(null, $mform, \context_system::instance());
        $html = $mform->getElement('jpscontextid')->toHtml();
        $this->assertStringContainsString('type="hidden"', $html);
        $this->assertStringContainsString('name="jpscontextid"', $html);
        $this->assertStringContainsString('id="id_jpscontextid"', $html);
        $this->assertStringContainsString('value=""', $html);
    }

    /**
     * Verify description round trip and collection is owner scoped.
     *
     * This test exercises context-manager services, ownership checks, plot initialization and usage metadata using the
     * concrete fixture values below.
     * Its assertions protect against AJAX operations exposing another owner’s data or returning stale context state.
     */
    public function test_description_round_trip_and_collection_is_owner_scoped(): void {
        global $DB;
        $this->resetAfterTest();
        $owner = $this->getDataGenerator()->create_user();
        $other = $this->getDataGenerator()->create_user();
        $course = $this->getDataGenerator()->create_course();

        $context = new jpscontext();
        $context->name = 'Gráfica de prueba';
        $context->description = 'Descripción para búsqueda';
        $context->script = 'x = 1;';
        $context->outputvars = ['x' => 1];
        $context->plots = ['curve' => ['engine' => 'mathplot', 'definition' => ['samples' => []]]];
        $stored = jpscontextmanager::store_as_new_version($context, $owner, $course->id);
        $othercontext = new jpscontext();
        $othercontext->name = 'Privado';
        jpscontextmanager::store_as_new_version($othercontext, $other, $course->id);

        $this->assertSame(
            'Descripción para búsqueda',
            jpscontextmanager::get_context_by_id((int)$stored->id)->description
        );
        $collection = jpscontextmanager::get_user_collection((int)$owner->id);
        $this->assertCount(1, $collection);
        $this->assertSame('Descripción para búsqueda', $collection[0]['description']);
        $this->assertSame(6, $collection[0]['scriptsize']);
        $this->assertSame(1, $collection[0]['outputvars']);
        $this->assertSame(1, $collection[0]['outputplots']);

        $stored->description = 'Editada';
        jpscontextmanager::store_as_new_version($stored, $owner, $course->id);
        $this->assertSame(2, (int)$DB->get_field('qtype_numericaljps_context', 'version', ['id' => $stored->id]));
        $this->assertSame('Editada', jpscontextmanager::get_context_by_id((int)$stored->id)->description);
    }

    /**
     * Verify variable service rejects missing context with controlled error.
     *
     * This test exercises context-manager services, ownership checks, plot initialization and usage metadata using the
     * concrete fixture values below.
     * Its assertions protect against AJAX operations exposing another owner’s data or returning stale context state.
     */
    public function test_variable_service_rejects_missing_context_with_controlled_error(): void {
        $this->resetAfterTest();
        $this->setAdminUser();
        $course = $this->getDataGenerator()->create_course();

        $this->expectException(\moodle_exception::class);
        \qtype_numericaljps\external\controller_jps::get_output_varnames('0', (int)$course->id);
    }

    /**
     * Verify variable service reports current outputs and legacy plots.
     *
     * This test exercises context-manager services, ownership checks, plot initialization and usage metadata using the
     * concrete fixture values below.
     * Its assertions protect against AJAX operations exposing another owner’s data or returning stale context state.
     */
    public function test_variable_service_reports_current_outputs_and_legacy_plots(): void {
        $this->resetAfterTest();
        $this->setAdminUser();
        global $USER;
        $course = $this->getDataGenerator()->create_course();
        $ctx = new jpscontext();
        $ctx->name = 'Saved outputs';
        $ctx->script = 'answer = 42; second = [1, 2]; plotdefs = [{name: "curve", samples: []}];';
        $ctx->outputvars = [
            'answer' => 42,
            'second' => [1, 2],
            'plotdefs' => [['name' => 'curve', 'samples' => []]],
        ];
        $saved = jpscontextmanager::store_as_new_version($ctx, $USER, (int)$course->id);

        $metadata = jpscontextmanager::context_metadata($saved);
        $this->assertSame(3, $metadata['outputvars']);
        $this->assertSame(1, $metadata['outputplots']);
        $data = \qtype_numericaljps\external\controller_jps::get_output_varnames(
            (string)$saved->id,
            (int)$course->id
        );
        $names = array_column($data['vars'], 'name');
        $this->assertContains('answer', $names);
        $this->assertContains('second', $names);
        $this->assertContains('plotdefs', $names);
        $this->assertSame(['curve'], $data['plotdefs']);
    }

    /**
     * Verify plot service returns only real scalars used by mathplot functions.
     *
     * This test exercises context-manager services, ownership checks, plot initialization and usage metadata using the
     * concrete fixture values below.
     * Its assertions protect against AJAX operations exposing another owner’s data or returning stale context state.
     */
    public function test_plot_service_returns_only_real_scalars_used_by_mathplot_functions(): void {
        $this->resetAfterTest();
        $this->setAdminUser();
        global $USER;
        $course = $this->getDataGenerator()->create_course();
        $context = new jpscontext();
        $context->name = 'Plot function scope';
        $context->outputvars = [
            'amplitude' => 3,
            'frequency' => 20,
            'secret' => 999,
            'vector' => [1, 2],
            'complex' => '2+3i',
        ];
        $context->plots = [
            'signal' => [
                'engine' => 'mathplot',
                'definition' => [
                    'piecewiseFunctions' => [['expr' => 'amplitude * cos(2 * frequency * pi * x)']],
                ],
            ],
        ];
        $saved = jpscontextmanager::store_as_new_version($context, $USER, (int)$course->id);

        $result = json_decode(\qtype_numericaljps\external\controller_jps::get_jpscontext_plots(
            (int)$saved->id,
            (int)$course->id
        ), true, 512, JSON_THROW_ON_ERROR);

        $this->assertArrayHasKey('signal', $result['plots']);
        $this->assertSame(['amplitude' => 3, 'frequency' => 20], $result['functionvars']['signal']);
    }

    /**
     * Verify plot service initializes unexecuted context without saving it.
     *
     * This test exercises context-manager services, ownership checks, plot initialization and usage metadata using the
     * concrete fixture values below.
     * Its assertions protect against AJAX operations exposing another owner’s data or returning stale context state.
     */
    public function test_plot_service_initializes_unexecuted_context_without_saving_it(): void {
        $this->resetAfterTest();
        $this->setAdminUser();
        global $USER;
        $course = $this->getDataGenerator()->create_course();
        $context = new jpscontext();
        $context->name = 'Unexecuted plot';
        $context->script = 'amplitude = 4; xs = [1, 2];';
        $context->plots = ['signal' => ['engine' => 'mathplot', 'definition' => [
            'samples' => [['x_data' => ['ref' => 'xs'], 'y_data' => [1, 2]]],
            'piecewiseFunctions' => [['expr' => 'amplitude * x']],
        ]]];
        $saved = jpscontextmanager::store_as_new_version($context, $USER, (int)$course->id);
        $before = jpscontextmanager::get_context_by_id((int)$saved->id)->to_json();

        $result = json_decode(\qtype_numericaljps\external\controller_jps::get_jpscontext_plots(
            (int)$saved->id,
            (int)$course->id
        ), true, 512, JSON_THROW_ON_ERROR);

        $this->assertSame([1, 2], $result['plots']['signal']['samples'][0]['x_data']);
        $this->assertSame(['amplitude' => 4], $result['functionvars']['signal']);
        $this->assertSame($before, jpscontextmanager::get_context_by_id((int)$saved->id)->to_json());
    }

    /**
     * Verify plot service reports initialization errors.
     *
     * This test exercises context-manager services, ownership checks, plot initialization and usage metadata using the
     * concrete fixture values below.
     * Its assertions protect against AJAX operations exposing another owner’s data or returning stale context state.
     */
    public function test_plot_service_reports_initialization_errors(): void {
        $this->resetAfterTest();
        $this->setAdminUser();
        global $USER;
        $course = $this->getDataGenerator()->create_course();
        $context = new jpscontext();
        $context->script = 'visible = 1; global nombre;';
        $saved = jpscontextmanager::store_as_new_version($context, $USER, (int)$course->id);

        $this->expectException(\moodle_exception::class);
        $this->expectExceptionMessage(get_string('contextui_scriptneedsreview', 'qtype_numericaljps', ''));
        \qtype_numericaljps\external\controller_jps::get_jpscontext_plots((int)$saved->id, (int)$course->id);
    }

    /**
     * Verify variable service reports script error instead of partial variables.
     *
     * This test exercises context-manager services, ownership checks, plot initialization and usage metadata using the
     * concrete fixture values below.
     * Its assertions protect against AJAX operations exposing another owner’s data or returning stale context state.
     */
    public function test_variable_service_reports_script_error_instead_of_partial_variables(): void {
        $this->resetAfterTest();
        $this->setAdminUser();
        global $USER;
        $course = $this->getDataGenerator()->create_course();
        $ctx = new jpscontext();
        $ctx->name = 'Broken script';
        $ctx->script = 'visible = 1; global nombre;';
        $ctx->outputvars = ['previous' => 42];
        $saved = jpscontextmanager::store_as_new_version($ctx, $USER, (int)$course->id);

        $this->expectException(\moodle_exception::class);
        $this->expectExceptionMessage('needs review');
        \qtype_numericaljps\external\controller_jps::get_output_varnames(
            (string)$saved->id,
            (int)$course->id
        );
    }

    /**
     * Verify another user cannot replace a context by UUID.
     *
     * This test exercises context-manager services, ownership checks, plot initialization and usage metadata using the
     * concrete fixture values below.
     * Its assertions protect against AJAX operations exposing another owner’s data or returning stale context state.
     */
    public function test_another_user_cannot_replace_a_context_by_uuid(): void {
        $this->resetAfterTest();
        $owner = $this->getDataGenerator()->create_user();
        $other = $this->getDataGenerator()->create_user();
        $context = new jpscontext();
        $context->name = 'Owner';
        $saved = jpscontextmanager::store_as_new_version($context, $owner, SITEID);
        $copy = jpscontext::from_json($saved->to_json());
        $copy->name = 'Hijacked';
        $this->expectException(\moodle_exception::class);
        jpscontextmanager::store_as_new_version($copy, $other, SITEID);
    }

    /**
     * Verify deleting a referenced context is forbidden.
     *
     * This test exercises context-manager services, ownership checks, plot initialization and usage metadata using the
     * concrete fixture values below.
     * Its assertions protect against AJAX operations exposing another owner’s data or returning stale context state.
     */
    public function test_deleting_a_referenced_context_is_forbidden(): void {
        $this->resetAfterTest();
        $this->setAdminUser();
        global $USER, $DB;
        $ctx = new jpscontext();
        $ctx->name = 'Shared';
        $saved = jpscontextmanager::store_as_new_version($ctx, $USER, SITEID);
        $generator = $this->getDataGenerator()->get_plugin_generator('core_question');
        $category = $generator->create_question_category();
        $question = $generator->create_question('numericaljps', 'pi', ['category' => $category->id]);
        jpscontextmanager::map_question_to_jpscontext($question->id, (int)$saved->id);
        $DB->set_field(
            'qtype_numericaljps_options',
            'jpscontextid',
            $saved->id,
            ['questionid' => $question->id]
        );

        $usages = jpscontextmanager::get_context_usages((int)$saved->id);
        $this->assertCount(0, $usages);
        $this->assertSame(1, jpscontextmanager::get_user_collection((int)$USER->id)[0]['usecount']);
        try {
            jpscontextmanager::delete_context_by_id((int)$saved->id);
            $this->fail('A referenced context must not be deleted.');
        } catch (\moodle_exception $e) {
            $this->assertNotNull(jpscontextmanager::get_context_by_id((int)$saved->id));
        }
        $DB->set_field(
            'qtype_numericaljps_options',
            'jpscontextid',
            null,
            ['questionid' => $question->id]
        );
        jpscontextmanager::unmap_question_from_jpscontext($question->id);
        $this->assertTrue(jpscontextmanager::delete_context_by_id((int)$saved->id));
        $this->assertNull(jpscontextmanager::get_context_by_id((int)$saved->id));
    }

    /**
     * Verify collection services return metadata and update description.
     *
     * This test exercises context-manager services, ownership checks, plot initialization and usage metadata using the
     * concrete fixture values below.
     * Its assertions protect against AJAX operations exposing another owner’s data or returning stale context state.
     */
    public function test_collection_services_return_metadata_and_update_description(): void {
        $this->resetAfterTest();
        $this->setAdminUser();
        global $USER;
        $course = $this->getDataGenerator()->create_course();
        $ctx = new jpscontext();
        $ctx->name = 'Service context';
        $ctx->plots = ['plot' => ['engine' => 'mathplot', 'definition' => [
            'samples' => [],
            'piecewiseFunctions' => [['expr' => 'Ac * cos(2 * fc * pi * x)']],
        ]]];
        $ctx->outputvars = ['Ac' => Complex::create(5, 0), 'fc' => Complex::create(10, 0),
            'items' => [1, 2], 'text' => 'skip', 'imaginary' => Complex::create(1, 2)];
        $saved = jpscontextmanager::store_as_new_version($ctx, $USER, $course->id);

        $service = \qtype_numericaljps\external\controller_jps::class;
        $collection = json_decode($service::get_jpscontext_collection((int)$course->id), true);
        $this->assertSame('Service context', $collection[0]['name']);
        $plots = json_decode($service::get_jpscontext_plots((int)$saved->id, (int)$course->id), true);
        $this->assertArrayHasKey('plot', $plots['plots']);
        $this->assertSame(['Ac' => 5, 'fc' => 10], $plots['functionvars']['plot']);
        $this->assertSame([], json_decode($service::get_jpscontext_usages(
            (int)$saved->id,
            (int)$course->id
        ), true));

        $service::update_jpscontext_description(
            (int)$saved->id,
            (int)$course->id,
            'Desde gestor',
            'Contexto renombrado'
        );
        $updated = jpscontextmanager::get_context_by_id((int)$saved->id);
        $this->assertSame('Desde gestor', $updated->description);
        $this->assertSame('Contexto renombrado', $updated->name);
        $this->assertSame($saved->uuid, $updated->uuid);
        $this->assertSame(2, (int)$updated->version);
    }

    /**
     * Verify shared context can be saved and renamed with same UUID.
     *
     * This test exercises context-manager services, ownership checks, plot initialization and usage metadata using the
     * concrete fixture values below.
     * Its assertions protect against AJAX operations exposing another owner’s data or returning stale context state.
     */
    public function test_shared_context_can_be_saved_and_renamed_with_same_uuid(): void {
        $this->resetAfterTest();
        $this->setAdminUser();
        global $USER, $DB;
        $course = $this->getDataGenerator()->create_course();
        $ctx = new jpscontext();
        $ctx->name = 'Shared editable context';
        $saved = jpscontextmanager::store_as_new_version($ctx, $USER, $course->id);
        $generator = $this->getDataGenerator()->get_plugin_generator('core_question');
        $category = $generator->create_question_category();
        for ($i = 0; $i < 2; $i++) {
            $question = $generator->create_question('numericaljps', 'pi', ['category' => $category->id]);
            jpscontextmanager::map_question_to_jpscontext($question->id, (int)$saved->id);
            if ($i === 0) {
                // A definition present in both sources must only be counted once.
                $DB->set_field(
                    'qtype_numericaljps_options',
                    'jpscontextid',
                    $saved->id,
                    ['questionid' => $question->id]
                );
            }
        }
        $service = \qtype_numericaljps\external\controller_jps::class;
        $saved->script = 'value = 42;';
        $response = json_decode($service::save_jpscontext((int)$course->id, $saved->to_json()), true);
        $this->assertSame($saved->uuid, $response['uuid']);
        $this->assertSame((int)$saved->id, (int)$response['ctx_id']);
        $this->assertSame(2, $response['context_version']);
        $this->assertSame(2, $response['definitioncount']);
        $this->assertNotEmpty($response['sharedwarning']);
        $response = json_decode($service::update_jpscontext_description(
            (int)$saved->id,
            (int)$course->id,
            'Updated shared description',
            'Shared renamed'
        ), true);
        $this->assertSame($saved->uuid, $response['uuid']);
        $this->assertSame(3, $response['context_version']);
        $this->assertSame('Shared renamed', $response['name']);
        $this->assertSame('value = 42;', $response['script']);
        $this->assertCount(2, jpscontextmanager::get_context_definitions((int)$saved->id));
        $this->expectException(\moodle_exception::class);
        jpscontextmanager::delete_context_by_id((int)$saved->id);
    }

    /**
     * Verify shared warning requires multiple definitions or activity usages.
     *
     * This test exercises context-manager services, ownership checks, plot initialization and usage metadata using the
     * concrete fixture values below.
     * Its assertions protect against AJAX operations exposing another owner’s data or returning stale context state.
     */
    public function test_shared_warning_requires_multiple_definitions_or_activity_usages(): void {
        $ctx = new jpscontext();
        foreach ([[0, 0, false], [1, 0, false], [1, 1, false], [2, 0, true], [1, 2, true]] as $case) {
            [$ctx->definitioncount, $ctx->activitycount, $expected] = $case;
            $this->assertSame($expected, jpscontextmanager::shared_usage_warning($ctx) !== '');
        }
    }
}
