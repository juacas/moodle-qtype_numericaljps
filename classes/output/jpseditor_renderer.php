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

namespace qtype_numericaljps\output;
use plugin_renderer_base;

/**
 * Class jpseditor_renderer
 *
 * @package    qtype_numericaljps
 * @copyright  2025 Juan Pablo de Castro <juan.pablo.de.castro@gmail.com>
 * @license    http://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later
 */
class jpseditor_renderer extends plugin_renderer_base {
    /**
     * Render the JPScript editor page.
     *
     * @param jpseditor_page $page
     * @return string
     */
    public function render_jpseditor_page(jpseditor_page $page): string {
        global $CFG;
        $data = $page->export_for_template($this);
        // Load the plugin CSS via PAGE requires (keeps it out of the template).
        $this->page->requires->css(new \moodle_url($CFG->wwwroot . '/question/type/numericaljps/css/styles.css'));
        $this->page->requires->css(new \moodle_url($CFG->wwwroot . '/question/type/numericaljps/css/contextselector.css'));
        $this->page->requires->strings_for_js([
            'contextui_close',
            'contextui_scriptdiff',
            'contextui_difflinear',
            'contextui_diffcolumns',
            'contextui_diffprevious',
            'contextui_diffnext',
            'contextui_currentscript',
            'contextui_loading',
            'contextui_nochanges',
            'contextui_added',
            'contextui_removed',
            'contextui_changed',
            'contextui_renamed',
            'contextui_cancel',
            'contextui_attachments',
            'contextui_plots',
            'contextui_inlineplot',
            'contextui_unsavedtitle',
            'contextui_unsavedmessage',
            'contextui_unsavedscript',
            'contextui_changeviewtitle',
            'contextui_changeviewmessage',
            'contextui_name',
            'contextui_description',
            'contextui_saveandexit',
            'contextui_discardexit',
            'contextui_contextdetails',
            'contextui_inputvariables',
        ], 'qtype_numericaljps');
        // Require Monaco editor .
        // IMPORTANT: Do NOT load Monaco's vs/loader.js to avoid overriding Moodle's RequireJS.
        // $this->page->requies->js(new \moodle_url('/question/type/numericaljps/amd/build/lib/monaco/vs/loader.js'), true);.

        // Configure paths for Monaco using Moodle's RequireJS, then require the editor main.
        $this->page->requires->js_init_code("
            (function() {
                if (typeof requirejs !== 'function' || !requirejs.config) {
                    console.error('RequireJS not available on this page.');
                    return;
                }
                // Point 'vs' to the Monaco distribution under your plugin.
                requirejs.config({
                    paths: {
                        vs: '{$CFG->wwwroot}/question/type/numericaljps/javascript/monaco/vs',
                        d3: '{$CFG->wwwroot}/question/type/numericaljps/javascript/d3.min',
                        math: '{$CFG->wwwroot}/question/type/numericaljps/javascript/math.min'
                    }
                });
                 // Force workers to load locally.
                // Adjust worker filenames if your build uses different names.
                // This avoids any default CDN resolution.
                window.MonacoEnvironment = {
                    getWorkerUrl: function(moduleId, label) {
                        var base = '{$CFG->wwwroot}/question/type/numericaljps/javascript/monaco/vs';
                        if (label === 'json') {
                            return base + '/base/worker/workerMain.js';
                        }
                        if (label === 'css') {
                            return base + '/base/worker/workerMain.js';
                        }
                        if (label === 'html') {
                            return base + '/base/worker/workerMain.js';
                        }
                        if (label === 'typescript' || label === 'javascript') {
                            return base + '/base/worker/workerMain.js';
                        }
                        // Default editor worker.
                        return base + '/base/worker/workerMain.js';
                    }
                };
                // Load Monaco editor (populates window.monaco).
                requirejs(['vs/editor/editor.main'], function() {
                    window.__monaco_ready__ = true;
                });
            })();
        ");
        // URL for the controller AJAX calls.
        $controllerurl = new \moodle_url(
            '/question/type/numericaljps/jpseditorcontroller.php',
            [
             'jpscontextid' => $data['jpscontext']->id,
             'courseid' => $data['courseid'],
            ]
        );

        // Call the appMain.js. Context is passed as data in editor div.
        // <div id="app" data-jpscontext='{{jpscontextjson}}'>
        $this->page->requires->js_call_amd(
            'qtype_numericaljps/jpseditor_launcher',
            'init',
            [
                'dataholderid' => "app",
                'controllerurl' => $controllerurl->out(false),
                'courseid' => $data['courseid'],
            ]
        );
        return $this->render_from_template('qtype_numericaljps/jpseditor', $data);
    }
}
