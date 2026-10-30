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
            'jpside_variable',
            'jpside_property',
            'jpside_migrateconstant',
            'jpside_migraterefadvice',
            'jpside_migrateexpradvice',
            'jpside_migratestructure',
            'jpside_migratevalue',
            'jpside_migratemismatch',
            'jpside_migratenoname',
            'jpside_migrateinvalidid',
            'jpside_migrateduplicate',
            'jpside_migrateerror',
        ], 'qtype_numericaljps');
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
            'contextui_dirtyindicator',
            'contextui_sharedwarningicon',
        ], 'qtype_numericaljps');
        $this->page->requires->strings_for_js([
            'jpside_save',
            'jpside_savecopy',
            'jpside_exit',
            'jpside_inputvars',
            'jpside_outputvars',
            'jpside_console',
            'jpside_preserveconsole',
            'jpside_name',
            'jpside_type',
            'jpside_value',
            'jpside_delete',
            'jpside_edit',
            'jpside_paste',
            'jpside_refresh',
            'jpside_addplot',
            'jpside_managelinks',
            'jpside_run',
            'jpside_continue',
            'jpside_stop',
            'jpside_addvar',
            'jpside_clearvars',
            'jpside_clearconsole',
            'jpside_runcommand',
            'jpside_exec',
            'jpside_commandplaceholder',
            'jpside_changetheme',
            'jpside_migrate',
            'jpside_migratetitle',
            'jpside_plotrename',
            'jpside_plotedit',
            'jpside_ploteditsource',
            'jpside_plotdelete',
            'jpside_plotdoubleclick',
            'jpside_ploturlfix',
            'jpside_plotrefsfix',
            'jpside_formatlabel',
            'jpside_attachmentrename',
            'jpside_attachmentedit',
            'jpside_attachmentdelete',
            'jpside_uuidpending',
            'jpside_savedisconnected',
            'jpside_savecopydisconnected',
            'jpside_savechanges',
            'jpside_savecopytitle',
            'jpside_nochanges',
            'jpside_attachments',
            'jpside_close',
            'jpside_load',
            'jpside_create',
            'jpside_formatted',
            'jpside_source',
            'jpside_attachmentsource',
            'jpside_attachmentplaceholder',
            'jpside_addrow',
            'jpside_addcolumn',
            'jpside_previous',
            'jpside_next',
            'jpside_fileempty',
            'jpside_filenamerequired',
            'jpside_fileduplicate',
            'jpside_filelimits',
            'jpside_filemax',
            'jpside_filetoolarge',
            'jpside_clipboarddenied',
            'jpside_clipboardempty',
            'jpside_filename',
            'jpside_filerenameprompt',
            'jpside_filecontentschanged',
            'jpside_filenamemodified',
            'jpside_filedeleted',
            'jpside_filecreated',
            'jpside_fileloaded',
            'jpside_filecreatedlabel',
            'jpside_filechoose',
            'jpside_fileinitial',
            'jpside_jsonunavailable',
            'jpside_fileinvalid',
            'jpside_csverrorafterquote',
            'jpside_csverrorunclosed',
            'jpside_csverrorwidth',
            'jpside_csverrorseparator',
            'jpside_csvmaxrows',
            'jpside_csvmaxcols',
            'jpside_csvminrow',
            'jpside_csvmincol',
            'jpside_plotname',
            'jpside_plotnameprompt',
            'jpside_plotrenameprompt',
            'jpside_plotunique',
            'jpside_plotidunique',
            'jpside_plotpaste',
            'jpside_cancel',
            'jpside_apply',
            'jpside_addmathplot',
            'jpside_addplotly',
            'jpside_addexternal',
            'jpside_plotmigratefirst',
            'jpside_plotjsonobject',
            'jpside_plotjsondefinition',
            'jpside_plotjsonengine',
            'jpside_plotjsonnames',
            'jpside_plotjsonfigure',
            'jpside_plotjsonsamples',
            'jpside_plotjsonurl',
            'jpside_plotjsonparams'
        ], 'qtype_numericaljps');
        $this->page->requires->strings_for_js([
            'jpside_plotlabelrename',
            'jpside_filenamearia',
            'jpside_filenewlabel',
            'jpside_filesaved',
            'jpside_fileadded',
            'jpside_fileextension',
            'jpside_delrow',
            'jpside_delcolumn',
            'jpside_cell',
            'jpside_pagerows',
            'jpside_deleteitem',
            'jpside_deleteplotconfirm',
            'jpside_deletefileconfirm',
            'jpside_plotmissing',
            'jpside_plotrenamewarning',
            'jpside_plotpasteerror',
            'jpside_plotjsonheading',
            'jpside_plotmigrateconfirm',
            'jpside_plotmigratenone',
            'jpside_plotmigrateinvalid',
            'jpside_plotmigrateisolate',
            'jpside_plotmissingvars',
            'jpside_console_summary',
            'jpside_console_stopped',
            'jpside_console_lastvalue',
            'jpside_console_plots',
            'jpside_console_debugstop',
            'jpside_console_stepsreset',
            'jpside_console_debugstart',
            'jpside_console_validation',
            'jpside_console_varnames',
            'jpside_console_running',
            'jpside_console_continuing',
            'jpside_console_paused',
            'jpside_console_complete',
            'jpside_console_runtimeerror',
            'jpside_console_addvarerror',
            'jpside_console_empty',
            'jpside_console_error',
            'jpside_console_theme',
            'jpside_console_example',
            'jpside_console_output',
            'jpside_console_function',
            'jpside_console_scriptfunction',
            'jpside_console_breakpoint',
            'jpside_console_breakpoints',
            'jpside_console_preserved',
            'jpside_console_lineinfo',
            'jpside_console_on',
            'jpside_console_off'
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
