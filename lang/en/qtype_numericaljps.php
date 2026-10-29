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
