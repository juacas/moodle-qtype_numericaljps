<?php
namespace qtype_numericaljps;

use qtype_numericaljps\output\jpseditor_page;

defined('MOODLE_INTERNAL') || die();

/** Tests the JSON payload embedded in the JPScript editor page. */
final class jpseditor_page_test extends \advanced_testcase {
    public function test_empty_persistent_collections_remain_json_objects_in_editor_payload(): void {
        $this->resetAfterTest();
        $this->setAdminUser();

        $page = new jpseditor_page(SITEID, 'new');
        $renderer = $this->getMockBuilder(\renderer_base::class)
            ->disableOriginalConstructor()
            ->getMock();
        $template = $page->export_for_template($renderer);
        $json = rawurldecode($template['jpscontextjsonenc']);
        $context = json_decode($json);

        $this->assertInstanceOf(\stdClass::class, $context->plots);
        $this->assertInstanceOf(\stdClass::class, $context->files);
        $this->assertInstanceOf(\stdClass::class, $context->input_vars);
    }
}
