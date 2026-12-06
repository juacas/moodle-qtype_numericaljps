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

use qtype_numericaljps\output\jpseditor_page;

#[\PHPUnit\Framework\Attributes\CoversClass(\qtype_numericaljps\output\jpseditor_page::class)]
/**
 *  Tests the JSON payload embedded in the JPScript editor page.
 *
 * @copyright 2026 Juan Pablo de Castro
 *
 * @license http://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later
 *
 * @package qtype_numericaljps
 * @covers \qtype_numericaljps\output\jpseditor_page
 */
final class jpseditor_page_test extends \advanced_testcase {
    /**
     * Verify the standalone editor route registers styles before printing the page header and renders its IDE.
     *
     * Including the real route covers the ordering between PAGE requirements, the Moodle header, and the plugin
     * renderer. This catches late CSS registration and renderer bootstrap errors such as an undefined $CFG.
     */
    public function test_jpseditor_route_renders_editor_without_late_style_registration(): void {
        global $CFG, $PAGE, $OUTPUT;
        $this->resetAfterTest();
        $this->setAdminUser();

        $originalget = $_GET;
        $originalpost = $_POST;
        $originalrequest = $_REQUEST;
        $_GET['jpscontextid'] = 'new';
        $_GET['courseid'] = '0';
        $_REQUEST = array_merge($_GET, $_POST);

        ob_start();
        try {
            require($CFG->dirroot . '/question/type/numericaljps/jpseditor.php');
            $html = ob_get_contents();
        } finally {
            ob_end_clean();
            $_GET = $originalget;
            $_POST = $originalpost;
            $_REQUEST = $originalrequest;
        }

        // The embedded layout omits the surrounding document in PHPUnit, but still renders the route's editor body.
        // The route must complete without a late-CSS coding exception or a renderer bootstrap error.
        $this->assertStringContainsString('id="jpsEditorRoot"', (string)$html);
        $this->assertStringContainsString('id="app"', (string)$html);
        $this->assertStringContainsString('jps-editor-page', $PAGE->bodyclasses);
    }

    /**
     * Verify empty persistent collections remain JSON objects in editor payload.
     *
     * This test exercises serialization of a context into the JPScript IDE bootstrap payload using the concrete
     * fixture values below.
     * Its assertions protect against empty object-shaped collections being converted into arrays in the browser.
     */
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
