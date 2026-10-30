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
 * Strings for component 'qtype_numericaljps', language 'en', branch 'MOODLE_20_STABLE'
 *
 * @package    qtype_numericaljps
 * @subpackage numericaljps
 * @copyright  1999 onwards Martin Dougiamas  {@link http://moodle.com}
 * @license    http://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later
 */

$string['acceptederror'] = 'Accepted error';
$string['attemptscriptfailed'] = 'This question attempt could not start because its JPScript did not complete successfully: {$a}. No attempt was saved. You can try starting again after the timeout or script problem is resolved.';
$string['executionlimit'] = 'JPScript execution limit';
$string['settingsarchitecture'] = 'Architecture and resource control';
$string['settingsarchitecture_desc'] = 'JPScript (JavaScript-like in PHP Scripting) is parsed and executed by a dedicated PHP interpreter. Questions reference reusable contexts containing source code, attachments and plot definitions; selected final values are saved with each attempt and plots are rendered in the browser. The independent limits for interpreter steps, elapsed time and generated data size work together to fully bound the resources consumed by a script execution. Execution statistics let administrators verify those limits against real platform workloads. {$a}';
$string['settingsarchitecture_more'] = 'Read the administrator guide';
$string['executionlimit_desc'] = 'Enter a maximum number of steps (for example, 10000) or a maximum time measured from the first step (for example, 500ms or 2s). Time limits use this value in the JPScript editor and twice this value during automatic question-attempt generation. Step limits are unchanged.';
$string['executionmaxsteps'] = 'Maximum execution steps';
$string['executionmaxsteps_desc'] = 'Maximum interpreter steps per execution. Set to 0 to disable this limit. At least this limit or the time limit must be enabled.';
$string['executionmaxgeneratedsize'] = 'Maximum generated data size';
$string['executionmaxgeneratedsize_desc'] = 'Maximum characters in a generated string or total elements in a generated collection. Functions validate predictable allocations before executing. Default: 20000. Answer expressions always use 250.';
$string['allowanswerexpressions'] = 'Allow expressions in answers';
$string['allowanswerexpressions_help'] = 'Students may prefix a numerical or short-text answer with = to evaluate one context-free JPScript expression. Expressions are limited to 250 characters, 100 steps and scalar results.';
$string['invalidanswerexpression'] = 'Invalid answer expression: {$a}';
$string['executionmaxtimems'] = 'Maximum execution time (ms)';
$string['executionmaxtimems_desc'] = 'Maximum elapsed time in milliseconds, measured from the first interpreter step. Set to 0 to disable this limit. Automatic question-attempt generation receives twice this time to tolerate temporary server load. The step limit is not increased.';
$string['executionlimitsrequired'] = 'Enable at least one execution limit by entering a value greater than zero for steps or time.';
$string['executionstats_title'] = 'JPScript execution statistics';
$string['executionstats_intro'] = 'Measurements begin after this feature is installed. Times include script parsing and execution. Controlled script failures are included.';
$string['executionstats_overview'] = 'Platform overview';
$string['executionstats_slowestaverage'] = 'Highest average execution time';
$string['executionstats_slowestmaximum'] = 'Highest maximum execution time';
$string['executionstats_context'] = 'Context';
$string['executionstats_owner'] = 'Owner';
$string['executionstats_courses'] = 'Courses using this JPScript';
$string['executionstats_open'] = 'View execution statistics';
$string['executionstats_runs'] = 'Runs';
$string['executionstats_failures'] = 'Failures';
$string['executionstats_mintime'] = 'Minimum time';
$string['executionstats_avgtime'] = 'Average time';
$string['executionstats_maxtime'] = 'Maximum time';
$string['executionstats_minsteps'] = 'Minimum steps';
$string['executionstats_avgsteps'] = 'Average steps';
$string['executionstats_maxsteps'] = 'Maximum steps';
$string['executionstats_nodata'] = 'No saved context executions have been measured yet.';
$string['executionstats_viewcontext'] = 'View context card';
$string['executionstats_allpoints'] = 'All points';
$string['executionstats_charttitle'] = 'JPScript execution times';
$string['executionstats_chartaxis'] = 'Execution time (ms)';
$string['executionerrors_title'] = 'Execution errors for {$a}';
$string['executionerrors_intro'] = 'Controlled JPScript failures recorded for this context.';
$string['executionerrors_none'] = 'No recorded execution errors exist for this context.';
$string['executionerrors_id'] = 'Log ID';
$string['executionerrors_time'] = 'Date and time';
$string['executionerrors_version'] = 'Version';
$string['executionerrors_duration'] = 'Duration';
$string['executionerrors_steps'] = 'Steps';
$string['executionerrors_reason'] = 'Error description';
$string['executionerror_unknown'] = 'The interpreter stopped without an error description.';
$string['executionstats_viewerrors'] = 'View recorded execution errors';
$string['executionstats_viewruns'] = 'View all recorded executions';
$string['executionlogs_title'] = 'Execution logs for {$a}';
$string['executionlogs_intro'] = 'All recorded JPScript executions for this context, including successful runs and failures.';
$string['executionlogs_none'] = 'No execution logs exist for this context.';
$string['executionlogs_status'] = 'Result';
$string['executionlogs_success'] = 'Success';
$string['executionlogs_failed'] = 'Error';
$string['executionlogs_showall'] = 'All executions';
$string['executionlogs_showerrors'] = 'Errors only';
$string['executionlogenabled'] = 'Record JPScript execution statistics';
$string['executionlogenabled_desc'] = 'Store execution time, interpreter steps and controlled failures in the Numerical JPScript statistics table. Standard Moodle log events are always generated and are not controlled by this setting.';
$string['executionlogretention'] = 'Execution log retention';
$string['executionlogretention_desc'] = 'Measurements in the Numerical JPScript statistics table older than this period are deleted by a daily scheduled task. Standard Moodle log retention is configured separately in Moodle. Set to zero to retain these measurements indefinitely.';
$string['taskpurgeexecutionlogs'] = 'Delete expired JPScript execution logs';
$string['taskpurgeexecutionlogs_result'] = 'Deleted {$a} expired JPScript execution log record(s).';
$string['event_context_executed'] = 'JPScript context executed';
$string['event_context_completed'] = 'completed';
$string['event_context_failed'] = 'failed';
$string['event_context_executed_description'] = 'JPScript context {$a->contextid} (version {$a->version}) {$a->status} in {$a->milliseconds} ms using {$a->steps} steps.';
$string['event_context_error'] = 'JPScript context errored';
$string['event_context_error_description'] = 'JPScript context {$a->contextid} (version {$a->version}) stopped with an error in {$a->milliseconds} ms after {$a->steps} steps. Error: {$a->error}';
$string['addmoreanswerblanks'] = 'Blanks for {no} more answers';
$string['addmoreunitblanks'] = 'Blanks for {no} more units';
$string['answercolon'] = 'Answer:';
$string['answererror'] = 'Error';
$string['answermustbenumberorstar'] = 'The answer must be a variable reference or a number, for example [varname], -1.234, 3e8, or \'*\'.';
$string['answerno'] = 'Answer {$a}';
$string['decfractionofquestiongrade'] = 'as a fraction (0-1) of the question grade';
$string['decfractionofresponsegrade'] = 'as a fraction (0-1) of the response grade';
$string['decimalformat'] = 'decimals';
$string['duplicated_name'] = 'You already have a context with name "{$a}" already exists in this course. Please choose another name.';
$string['editableunittext'] = 'the text input element';
$string['errorcontextinuse'] = 'Cannot delete this context: {$a->definitions} question definition(s) reference it and {$a->activities} activity usage(s) exist.';
$string['errorjpscontext'] = 'You must select a valid JPScript context.';
$string['errornomultiplier'] = 'You must specify a multiplier for this unit.';
$string['errorrepeatedunit'] = 'You cannot have two units with the same name.';
$string['geometric'] = 'Geometric';
$string['invalidnumber'] = 'You must enter a valid number.';
$string['invalidnumbernounit'] = 'You must enter a valid number. Do not include a unit in your response.';
$string['invalidnumericanswer'] = 'One of the answers you entered was not a valid number.';
$string['invalidnumerictolerance'] = 'One of the tolerances you entered was not a valid number.';
$string['jpscontext_editor_instructions'] = 'Edit the script and close/save in the editor window to return its data.';
$string['jpscontext_editor_title'] = 'JPScript context editor';
$string['jpscontext_getvariables'] = 'Variables';
$string['jpscontext_getvariables_help'] = 'This area shows the variable names produced by the selected JPScript context. You can then use these variable names in your question answers by enclosing them in square brackets, for example [varname].';
$string['jpscontext_new'] = 'New...';
$string['jpscontext_openeditor'] = 'Open context editor';
$string['jpscontext_openeditor_help'] = 'The question needs to be associated to a script, please select one.' .
        'You may have in mind that: <ul>' .
        '<li>Each script has an unique id in the system and can be shared by different questions.</li>' .
        '<li>Changing the name will not create a new script, but rename the existing one.</li>' .
        '<li>Open the JPScript context editor in a new window to create or edit the script associated with this question.</li>' .
        '<li>After saving and closing the editor window, you can load the variable names defined in the script by clicking the "Variables" button.</li>' .
        '<li>A script can\'t be deleted if it is used by any question or any old version of a question.</li>' .
        '<li>The questions use ALWAYS the last saved version of the script.</li></ul>';
$string['jpscontext_select'] = 'JPScript context';
$string['jpscontext_select_help'] = 'Select an existing JPScript context or choose "New..." to create one.';
$string['jpscontextid'] = 'JP Script context ID';
$string['jpscontextid_help'] = 'Select the personal JP Script context to associate with this question.';
$string['leftexample'] = 'on the left, for example $1.00 or £1.00';
$string['loading_jpscript_editor'] = 'Loading JPScript editor...';
$string['manynumericaljps'] = 'Units are optional. If a unit is entered, it is used to convert the response to Unit 1 before grading.';
$string['multiplier'] = 'Multiplier';
$string['nominal'] = 'Nominal';
$string['noneditableunittext'] = 'NON editable text of Unit No1';
$string['nonvalidcharactersinnumber'] = 'NON valid characters in number';
$string['notenoughanswers'] = 'You must enter at least one answer.';
$string['nounitdisplay'] = 'No unit grading';
$string['numericaljps:editjpscripts'] = 'Edit JP Script contexts';
$string['numericaljps:execjpscripts'] = 'Execute JPScripts';
$string['numericaljps:managecontexts'] = 'Manage JP Script contexts';
$string['numericaljpsmultiplier'] = 'Multiplier';
$string['numericaljpsmultiplier_help'] = 'The multiplier is the factor by which the correct numericaljps response will be multiplied.

The first unit (Unit 1) has a default multiplier of 1. Thus if the correct numericaljps response is 5500 and you set W as unit at Unit 1 which has 1 as default multiplier, the correct response is 5500 W.

If you add the unit kW with a multiplier of 0.001, this will add a correct response of 5.5 kW. This means that the answers 5500W or 5.5kW would be marked correct.

Note that the accepted error is also multiplied, so an allowed error of 100W would become an error of 0.1kW.';
$string['oneunitshown'] = 'Unit 1 is automatically displayed beside the answer box.';
$string['onlynumericaljps'] = 'Units are not used at all. Only the numericaljps value is graded.';
$string['pleaseenterananswer'] = 'Please enter an answer.';
$string['pleaseenteranswerwithoutthousandssep'] = 'Please enter your answer without using the thousand separator ({$a}).';
$string['pluginname'] = 'Numerical JP Script';
$string['pluginname_help'] = 'From the student perspective, a numericaljps question looks just like a short-answer question. The difference is that numericaljps answers are allowed to have an accepted error. This allows a fixed range of answers to be evaluated as one answer. For example, if the answer is 10 with an accepted error of 2, then any number between 8 and 12 will be accepted as correct. ';
$string['pluginname_link'] = 'https://juacas.github.io/moodle-qtype_numericaljps/teachers.html';
$string['pluginnameadding'] = 'Adding a numericaljps question';
$string['pluginnameediting'] = 'Editing a numericaljps question';
$string['pluginnamesummary'] = 'Allows a numericaljps response, possibly with units, that is graded by comparing against various model answers, possibly with tolerances.';
$string['privacy:metadata'] = 'This plugin stores user-defined JP Script contexts and execution logs.';
$string['privacy:preference:defaultmark'] = 'The default mark set for a given question.';
$string['privacy:preference:multichoicedisplay'] = 'Whether units are displayed as the text input element, multiple choice selection or a drop-down menu.';
$string['privacy:preference:penalty'] = 'The penalty for each incorrect try when questions are run using the \'Interactive with multiple tries\' or \'Adaptive mode\' behaviour.';
$string['privacy:preference:unitgradingtypes'] = 'Whether unit penalty applies as a fraction (0-1) of the response grade or the question grade.';
$string['privacy:preference:unitpenalty'] = 'What fraction (0-1) of the response grade or the question grade should apply?';
$string['privacy:preference:unitrole'] = 'Whether the unit is essential, optional or not expected.';
$string['privacy:preference:unitsleft'] = 'Whether unit displays on the left (eg. $, £) or on the right (eg. kg, km, cm).';
$string['qtype_numericaljps:execjpscripts'] = 'Execute JP Scripts via web service';
$string['qtype_numericaljps:managecontexts'] = 'Manage JP Script contexts';
$string['relative'] = 'Relative';
$string['rightexample'] = 'on the right, for example 1.00cm or 1.00km';
$string['selectjpscriptcontext'] = 'Select or create JPScript context';
$string['selectunit'] = 'Select one unit';
$string['selectunits'] = 'Select units';
$string['studentunitanswer'] = 'Units are input using';
$string['tolerancetype'] = 'Tolerance type';
$string['unit'] = 'Unit';
$string['unitappliedpenalty'] = 'These marks include a penalty of {$a} for bad unit.';
$string['unitchoice'] = 'a multiple choice selection';
$string['unitedit'] = 'Edit unit';
$string['unitgraded'] = 'The unit must be given, and will be graded.';
$string['unithandling'] = 'Unit handling';
$string['unitincorrect'] = 'You did not give the correct unit.';
$string['unitmandatory'] = 'Mandatory';
$string['unitmandatory_help'] = '

* The response will be graded using the unit written.

* The unit penalty will be applied if the unit field is empty

';
$string['unitnotselected'] = 'You must select a unit.';
$string['unitonerequired'] = 'You must enter at least one unit';
$string['unitoptional'] = 'Optional unit';
$string['unitoptional_help'] = '
* If the unit field is not empty, the response will be graded using this unit.

* If the unit is badly written or unknown, the response will be considered as non valid.
';
$string['unitpenalty'] = 'Unit penalty';
$string['unitpenalty_help'] = 'The penalty is applied if

* the wrong unit name is entered into the unit input, or
* a unit is entered into the value input box';
$string['unitposition'] = 'Units go';
$string['units'] = 'Units';
$string['unitselect'] = 'a drop-down menu';
$string['unitx'] = 'Unit {no} ';
$string['xmustbenumeric'] = '{$a} must be a number.';
$string['xmustnotbenumeric'] = '{$a} cannot be a number.';
$string['youmustenteramultiplierhere'] = 'You must enter a multiplier here.';
$string['contextui_title'] = 'JPScript contexts';
$string['contextui_close'] = 'Close';
$string['contextui_error'] = 'Error';
$string['contextui_loaderror'] = 'Could not load the context collection.';
$string['contextui_search'] = 'Search by name or description';
$string['contextui_create'] = 'Create new';
$string['contextui_export'] = 'Download context JSON';
$string['contextui_import'] = 'Upload context JSON';
$string['contextui_replace'] = 'Upload JSON to replace this context while retaining its UUID';
$string['contextui_importtarget'] = 'Replace all contents of context "{$a}" with the JSON file? Its UUID will be retained and its version incremented. Linked questions will use the imported contents.';
$string['contextui_foreignuuid'] = 'The UUID in the file is already associated with another user.';
$string['contextui_importforeignuuid'] = 'The UUID in the file is already associated with another user. Import this context into your collection with a new UUID of your own?';
$string['contextui_importreviewtitle'] = 'Review context import';
$string['contextui_scriptdiff'] = 'JPScript changes';
$string['contextui_difflinear'] = 'Inline diff';
$string['contextui_diffcolumns'] = 'Two columns';
$string['contextui_diffprevious'] = 'Previous change';
$string['contextui_diffnext'] = 'Next change';
$string['contextui_inlineplot'] = 'Inline: {$a}';
$string['inlineplot_properties'] = 'Image properties';
$string['inlineplot_alt'] = 'Alternative description';
$string['inlineplot_width'] = 'Width (px)';
$string['inlineplot_height'] = 'Height (px)';
$string['inlineplot_keepratio'] = 'Keep aspect ratio';
$string['inlineplot_cancel'] = 'Cancel';
$string['inlineplot_save'] = 'Save';
$string['inlineplot_invalidsize'] = 'Width and height must be whole numbers between 120 and 2400 pixels.';
$string['contextui_currentscript'] = 'Current code';
$string['contextui_importedscript'] = 'Code in file';
$string['contextui_attachments'] = 'Attachments';
$string['contextui_nochanges'] = 'No changes';
$string['contextui_added'] = 'Added';
$string['contextui_removed'] = 'Removed';
$string['contextui_renamed'] = 'Renamed';
$string['contextui_changed'] = 'Modified';
$string['contextui_cancel'] = 'Cancel';
$string['contextui_confirmimport'] = 'Confirm import';
$string['contextui_unsavedtitle'] = 'Unsaved context changes';
$string['contextui_unsavedmessage'] = 'This context has changes that have not been saved. Review the detected changes before leaving the editor.';
$string['contextui_unsavedscript'] = 'Unsaved code';
$string['contextui_saveandexit'] = 'Save and exit';
$string['contextui_discardexit'] = 'Exit without saving';
$string['contextui_contextdetails'] = 'JPScript';
$string['contextui_name_label'] = 'Name:';
$string['contextui_description_label'] = 'Description:';
$string['contextui_nameplaceholder'] = 'Context name';
$string['contextui_descriptionplaceholder'] = 'Optional description';
$string['contextui_inputvariables'] = 'Input variables';
$string['contextui_diffunavailable'] = 'The code comparison could not be loaded.';
$string['contextui_imported'] = 'Context "{$a}" imported.';
$string['contextui_importreplace'] = 'A context named "{$a}" already has this UUID. Update it from the JSON file? Linked questions will use the new version.';
$string['contextui_invalidjson'] = 'The file does not contain valid JSON.';
$string['contextui_invalidcontextfield'] = 'The JSON is not a valid JPScript context. Check the "{$a}" field.';
$string['contextui_filereaderror'] = 'Could not read the JSON file.';
$string['contextui_viewgroup'] = 'Context view';
$string['contextui_list'] = 'List';
$string['contextui_cards'] = 'Cards';
$string['contextui_popupblocked'] = 'The browser blocked the editor window.';
$string['contextui_inuse_title'] = 'Context in use';
$string['contextui_inuse_message'] = 'Cannot delete this context: {$a->definitions} question definition(s) reference it and {$a->activities} activity usage(s) exist.';
$string['contextui_deleteconfirm'] = 'Delete this context? This cannot be undone.';
$string['contextui_editdetails'] = 'Edit description';
$string['contextui_editdetailsfor'] = 'Edit {$a}';
$string['contextui_name'] = 'Name';
$string['contextui_description'] = 'Description';
$string['contextui_save'] = 'Save';
$string['contextui_idesavedtitle'] = 'JPScript context saved';
$string['contextui_idesavedmessage'] = 'Saved changes to the script, attachments or plots will apply to all questions using this UUID. If you only changed the context, you do not need to save a new version of the question and can leave without saving it. If you also changed the selected context or other question fields, save the question to keep those changes.';
$string['contextui_namerequired'] = 'Enter a context name.';
$string['contextui_usagesfor'] = 'Usages of {$a}';
$string['contextui_definitionsfor'] = 'Question definitions using {$a}';
$string['contextui_activityusagesfor'] = 'Activity usages of {$a}';
$string['contextui_plotsfor'] = 'Plots of {$a}';
$string['contextui_loading'] = 'Loading…';
$string['contextui_nousages'] = 'This context is not linked to any questions.';
$string['contextui_nodefinitions'] = 'No question definitions reference this context.';
$string['contextui_noactivityusages'] = 'These questions have no recorded activity usages.';
$string['contextui_question'] = 'Question';
$string['contextui_version'] = 'Version';
$string['contextui_category'] = 'Category';
$string['contextui_questionbank'] = 'Question bank';
$string['contextui_usage'] = 'Usage';
$string['contextui_activity'] = 'Activity';
$string['contextui_activitytitle'] = 'Activity title';
$string['contextui_noattempt'] = 'No attempt';
$string['contextui_noplots'] = 'No plots saved.';
$string['contextui_select'] = 'Select';
$string['contextui_edit'] = 'Edit';
$string['contextui_delete'] = 'Delete context';
$string['contextui_viewusages'] = 'View questions and activities';
$string['contextui_viewdefinitions'] = 'View question definitions that reference this context';
$string['contextui_viewactivityuses'] = 'View activity usages of these questions';
$string['contextui_sharedwarning'] = 'Shared context: {$a->definitions} question definition(s) and {$a->activities} activity usage(s). Saving updates this UUID for all linked questions and activities. Attempts already started retain their saved values.';
$string['contextui_sharedwarningicon'] = 'Context change alert. Open the change viewer.';
$string['contextui_dirtyindicator'] = 'Unsaved JPScript changes. Click to review the differences.';
$string['contextui_changeviewtitle'] = 'JPScript context changes';
$string['contextui_changeviewmessage'] = 'Review the differences between the saved context and the current editor contents.';
$string['contextui_viewplots'] = 'View plots';
$string['contextui_selected'] = 'Selected';
$string['contextui_nodescription'] = 'No description';
$string['contextui_noresults'] = 'No contexts found.';
$string['contextui_created'] = 'Created';
$string['contextui_modified'] = 'Modified';
$string['contextui_script'] = 'Script';
$string['contextui_outputvars'] = 'Output variables';
$string['contextui_uses'] = 'Usages';
$string['contextui_definitions'] = 'Question definitions';
$string['contextui_activityuses'] = 'Activity uses';
$string['contextui_plots'] = 'Plots';
$string['contextui_actions'] = 'Actions';
$string['contextui_noselected'] = 'No context selected';
$string['contextui_context'] = 'Context';
$string['contextui_choosecontextforvars'] = 'Select a context to view its variables.';
$string['contextui_variableloaderror'] = 'Could not load variables.';
$string['contextui_scriptneedsreview'] = 'The script could not run and needs review: {$a}';
$string['contextui_variables'] = 'Variables';
$string['contextui_showhidevariables'] = 'Show or hide variables';
$string['contextui_refreshvariables'] = 'Refresh variables';
$string['contextui_manage'] = 'Choose script';
$string['contextui_missingfield'] = 'The form does not contain the JPScript context ID field.';
$string['contextui_insertvariable'] = 'Insert {$a}';
$string['contextui_variablesfor'] = 'Output variables of {$a}';
$string['contextui_viewvariables'] = 'View output variables';
$string['contextui_novariables'] = 'No output variables.';
require_once(__DIR__ . '/../../JPScript/FunctionPackages/LanguageStrings.php');
jpscript_add_function_help_strings($string, 'en');

$string['jpside_save'] = 'Save';
$string['jpside_savecopy'] = 'Save as copy';
$string['jpside_exit'] = 'Exit';
$string['jpside_inputvars'] = 'Input variables';
$string['jpside_outputvars'] = 'Output variables';
$string['jpside_console'] = 'Console (print)';
$string['jpside_preserveconsole'] = 'Preserve console';
$string['jpside_name'] = 'Name';
$string['jpside_type'] = 'Type';
$string['jpside_value'] = 'Value';
$string['jpside_delete'] = 'Delete';
$string['jpside_edit'] = 'Edit';
$string['jpside_paste'] = 'Paste';
$string['jpside_refresh'] = 'Refresh visualizations';
$string['jpside_addplot'] = 'Add plot';
$string['jpside_managelinks'] = 'Manage attachments';
$string['jpside_run'] = 'Run script';
$string['jpside_continue'] = 'Continue to next breakpoint';
$string['jpside_stop'] = 'Stop debugging';
$string['jpside_addvar'] = 'Add variable';
$string['jpside_clearvars'] = 'Clear all variables';
$string['jpside_clearconsole'] = 'Clear console';
$string['jpside_runcommand'] = 'Execute command';
$string['jpside_exec'] = 'Run';
$string['jpside_commandplaceholder'] = 'Command (e.g. inc(); counter = counter + 1; print(counter);)';
$string['jpside_changetheme'] = 'Toggle light/dark theme';
$string['jpside_migrate'] = 'Migrate';
$string['jpside_migratetitle'] = 'Migrate plotdefs from script';
$string['jpside_plotrename'] = 'Rename plot';
$string['jpside_plotedit'] = 'Edit this plot';
$string['jpside_ploteditsource'] = 'Edit this plot’s source code';
$string['jpside_plotdelete'] = 'Delete plot';
$string['jpside_plotdoubleclick'] = 'Double-click to rename the identifier';
$string['jpside_ploturlfix'] = 'Fix the URL or its parameters';
$string['jpside_plotrefsfix'] = 'Fix the references in the source code';
$string['jpside_formatlabel'] = 'Format';
$string['jpside_attachmentrename'] = 'Rename attachment';
$string['jpside_attachmentedit'] = 'Edit attachment';
$string['jpside_attachmentdelete'] = 'Delete attachment';
$string['jpside_uuidpending'] = 'A UUID will be assigned when first saved.';
$string['jpside_savedisconnected'] = 'Cannot save: the IDE is disconnected from the parent page.';
$string['jpside_savecopydisconnected'] = 'Cannot save a copy: the IDE is disconnected from the parent page.';
$string['jpside_savechanges'] = 'Save changes';
$string['jpside_savecopytitle'] = 'Save the current script as a new copy';
$string['jpside_nochanges'] = 'No changes to save';
$string['jpside_attachments'] = 'Data attachments';
$string['jpside_close'] = 'Close';
$string['jpside_load'] = 'Load';
$string['jpside_create'] = 'Create new';
$string['jpside_formatted'] = 'Formatted view';
$string['jpside_source'] = 'Source code';
$string['jpside_attachmentsource'] = 'Selected attachment source code';
$string['jpside_attachmentplaceholder'] = 'Paste or type CSV or JSON. The format is detected automatically.';
$string['jpside_addrow'] = 'Add row';
$string['jpside_addcolumn'] = 'Add column';
$string['jpside_previous'] = 'Previous';
$string['jpside_next'] = 'Next';
$string['jpside_fileempty'] = 'Enter or paste CSV or JSON before saving.';
$string['jpside_filenamerequired'] = 'Enter an attachment name.';
$string['jpside_fileduplicate'] = 'An attachment with that name already exists.';
$string['jpside_filelimits'] = 'The limit of 20 files, 256 KiB per file or 1 MiB total is exceeded.';
$string['jpside_filemax'] = 'At most 20 attachments are allowed.';
$string['jpside_filetoolarge'] = 'The file exceeds 256 KiB.';
$string['jpside_clipboarddenied'] = 'The browser does not allow reading the clipboard.';
$string['jpside_clipboardempty'] = 'The clipboard is empty.';
$string['jpside_filename'] = 'Attachment name:';
$string['jpside_filerenameprompt'] = 'New attachment name:';
$string['jpside_filecontentschanged'] = 'Content changed. Select Save to apply it.';
$string['jpside_filenamemodified'] = 'Name changed. Select Save to apply it.';
$string['jpside_filedeleted'] = 'Attachment deleted. Save the context to keep the change.';
$string['jpside_filecreated'] = 'Enter a name and paste or type the content.';
$string['jpside_fileloaded'] = 'File loaded. Review the content and select Save.';
$string['jpside_filecreatedlabel'] = 'New attachment';
$string['jpside_filechoose'] = 'Select; double-click to rename';
$string['jpside_fileinitial'] = 'Paste CSV or JSON in Source code to get started.';
$string['jpside_jsonunavailable'] = 'The JSON editor is unavailable.';
$string['jpside_fileinvalid'] = 'Correct the source to recognize CSV or JSON.';
$string['jpside_csverrorafterquote'] = 'CSV: text follows a closing quote.';
$string['jpside_csverrorunclosed'] = 'CSV: missing closing quote.';
$string['jpside_csverrorwidth'] = 'CSV: rows must have equal numbers of columns separated by commas or semicolons.';
$string['jpside_csverrorseparator'] = 'CSV: no comma- or semicolon-separated columns found.';
$string['jpside_csvmaxrows'] = 'CSV supports up to 10000 rows.';
$string['jpside_csvmaxcols'] = 'CSV supports up to 256 columns.';
$string['jpside_csvminrow'] = 'At least one row must remain.';
$string['jpside_csvmincol'] = 'At least one column must remain.';
$string['jpside_plotname'] = 'Plot name';
$string['jpside_plotnameprompt'] = 'Plot name:';
$string['jpside_plotrenameprompt'] = 'New plot identifier:';
$string['jpside_plotunique'] = 'The name must be valid, unique and nonempty.';
$string['jpside_plotidunique'] = 'The identifier must be unique and nonempty.';
$string['jpside_plotpaste'] = 'Paste plot definition';
$string['jpside_cancel'] = 'Cancel';
$string['jpside_apply'] = 'Apply';
$string['jpside_addmathplot'] = 'Add Mathplot';
$string['jpside_addplotly'] = 'Add Plotly';
$string['jpside_addexternal'] = 'Add external URL';
$string['jpside_plotmigratefirst'] = 'First migrate existing plotdefs using the Migrate button in the Plots panel.';
$string['jpside_plotjsonobject'] = 'The plot must be a JSON object.';
$string['jpside_plotjsondefinition'] = 'definition must be a JSON object.';
$string['jpside_plotjsonengine'] = 'engine must be "mathplot", "plotly" or "iframe".';
$string['jpside_plotjsonnames'] = 'name and engine must be outside definition.';
$string['jpside_plotjsonfigure'] = 'A Plotly plot requires figure.data to be an array.';
$string['jpside_plotjsonsamples'] = 'samples must be an array.';
$string['jpside_plotjsonurl'] = 'The iframe requires a literal URL or an output variable reference.';
$string['jpside_plotjsonparams'] = 'params must be an object of URL parameters.';

$string['jpside_plotlabelrename'] = 'Rename plot';
$string['jpside_filenamearia'] = 'Attachment name';
$string['jpside_filenewlabel'] = 'new attachment';
$string['jpside_filesaved'] = '{$a} saved. Save the context to keep the change.';
$string['jpside_fileadded'] = '{$a} added. Save the context to keep the change.';
$string['jpside_fileextension'] = 'The name must end in .{$a} and not contain paths.';
$string['jpside_delrow'] = 'Delete row {$a}';
$string['jpside_delcolumn'] = 'Delete column {$a}';
$string['jpside_cell'] = 'Row {$a->row}, column {$a->column}';
$string['jpside_pagerows'] = 'Rows {$a->start}–{$a->end} of {$a->total}';
$string['jpside_deleteitem'] = 'Delete {$a}';
$string['jpside_deleteplotconfirm'] = 'Delete plot "{$a}"?';
$string['jpside_deletefileconfirm'] = 'Delete attachment "{$a}"?';
$string['jpside_plotmissing'] = 'Plot "{$a}" does not exist.';
$string['jpside_plotrenamewarning'] = 'Review [plot-{$a->old}] placeholders and change them to [plot-{$a->new}].';
$string['jpside_plotpasteerror'] = 'Could not paste the definition: {$a}';
$string['jpside_plotjsonheading'] = 'JSON definition — {$a}';
$string['jpside_plotmigrateconfirm'] = 'Migrate {$a} plots and remove their definitions from the script?';
$string['jpside_plotmigratenone'] = 'There are no legacy definitions to migrate.';
$string['jpside_plotmigrateinvalid'] = 'The plotdefs assignment is not an isolated literal array or object. Review it before migration.';
$string['jpside_plotmigrateisolate'] = 'Could not isolate the legacy plotdefs assignment.';
$string['jpside_plotmissingvars'] = 'Unavailable variables: {$a}';
$string['jpside_console_summary'] = '--- Run summary ---';
$string['jpside_console_stopped'] = 'Stopped. Reason: {$a}';
$string['jpside_console_lastvalue'] = 'Last value: {$a}';
$string['jpside_console_plots'] = 'Plots available: {$a}';
$string['jpside_console_debugstop'] = '--- Debug session stopped ---';
$string['jpside_console_stepsreset'] = 'Steps reset to 0';
$string['jpside_console_debugstart'] = '--- Debug mode activated ---';
$string['jpside_console_validation'] = 'Fix validation errors before running.';
$string['jpside_console_varnames'] = 'Fill all variable names before running.';
$string['jpside_console_running'] = '--- Running script ---';
$string['jpside_console_continuing'] = '--- Continuing to next breakpoint ---';
$string['jpside_console_paused'] = '⏸ Paused at breakpoint. Click ⏭ to continue or ⏹ to stop.';
$string['jpside_console_complete'] = '✓ Script completed';
$string['jpside_console_runtimeerror'] = 'Runtime error: {$a}';
$string['jpside_console_addvarerror'] = 'Cannot add variable: fill the empty name first.';
$string['jpside_console_empty'] = 'Empty command.';
$string['jpside_console_error'] = 'Console error: {$a}';
$string['jpside_console_theme'] = 'Theme: {$a}';
$string['jpside_console_example'] = 'Example';
$string['jpside_console_output'] = 'Output';
$string['jpside_console_function'] = 'Function';
$string['jpside_console_scriptfunction'] = 'Script function';
$string['jpside_console_breakpoint'] = 'Breakpoint on line {$a->line}: {$a->state}';
$string['jpside_console_breakpoints'] = 'Breakpoints active at lines: {$a}';
$string['jpside_console_preserved'] = 'Preserve console: {$a}';
$string['jpside_console_lineinfo'] = ' Line: {$a->line} Col: {$a->col} Steps: {$a->steps} Server time: {$a->server} ms Parse time: {$a->parse} ms';
$string['jpside_console_on'] = 'ON';
$string['jpside_console_off'] = 'OFF';

$string['jpside_variable'] = 'Variable';
$string['jpside_property'] = 'Property';
$string['jpside_migrateconstant'] = '{$a->path}: "{$a->expression}" evaluates to {$a->constant}, but the last run saved {$a->value}. Run JPScript again.';
$string['jpside_migraterefadvice'] = 'The reference does not match the final value of the variable. Run JPScript again; if it changed after defining the plot, decide whether to use its final value or an inline value.';
$string['jpside_migrateexpradvice'] = 'Calculate the expression in a final variable outside plotdefs, use that variable here and run JPScript again.';
$string['jpside_migratestructure'] = '{$a}: the structure changed since the last run. Run JPScript again.';
$string['jpside_migratevalue'] = '{$a}: the value changed since the last run. Run JPScript again.';
$string['jpside_migratemismatch'] = 'Plot "{$a}" does not match the last run. Run JPScript again.';
$string['jpside_migratenoname'] = 'Plot #{$a} has no literal name attribute. Add name: "unique-id" and run JPScript again.';
$string['jpside_migrateinvalidid'] = 'The identifier "{$a->name}" of plot #{$a->index} is invalid. Avoid brackets and control characters.';
$string['jpside_migrateduplicate'] = 'The identifier "{$a}" is duplicated. Change one of the name attributes.';
$string['jpside_migrateerror'] = 'Cannot migrate plot "{$a->name}". {$a->error}';
