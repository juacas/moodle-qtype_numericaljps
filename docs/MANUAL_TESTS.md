# Manual validation guide for Numerical JPScript

This guide is intended for functional evaluators before publishing a release.
Record the Moodle, PHP, database, browser and plugin versions, the tester, date,
result and evidence for every case.

## 1. Prepare the test site and fixtures

Complete this section before running any test case. Keep the names below so
that screenshots, database checks and reports can be compared between test
runs. Use a disposable site: several cases deliberately create errors, replace
contexts and test deletion.

### 1.1 Install the candidate plugins

1. Install the candidate `qtype_numericaljps` ZIP and complete the Moodle
   database upgrade.
2. For the MAJPScript cases, install a compatible candidate of
   `qtype_majpscript` as well.
3. In **Site administration > Development > Debugging**, select developer
   debugging and enable display of debug messages.
4. In **Site administration > Plugins > Question types > Numerical JPScript**,
   retain the default execution limits and enable execution statistics for the
   duration of the test.
5. Purge all Moodle caches.

Record the exact Moodle, PHP, database, browser and plugin versions before
continuing.

### 1.2 Create users, courses and question banks

Create these accounts:

1. Site administrator.
2. Manager.
3. Editing teacher in Course A who owns the test contexts.
4. Editing teacher in Course A who does not own them.
5. Editing teacher in Course B.
6. Student in Course A.

Create courses named **NJPS Test Course A** and **NJPS Test Course B**. Enrol the
owner, the second Course A teacher and the student in Course A with the roles
listed above. Enrol only the Course B teacher in Course B. Create a question
bank category named **NJPS Review** in each course.

### 1.3 Create the baseline JPScript context

As the Course A owner:

1. Start creating a **Numerical JPScript** question in the **NJPS Review**
   category.
2. Open **Choose script**, then use **Create new** in the context manager.
3. Set the context name to **Review context A** and its description to
   **Baseline context for the Numerical JPScript manual validation guide**.
4. Open the JPScript IDE and enter:

```jpscript
base = random(2, 9);
height = random(2, 9);
area = base * height;
perimeter = 2 * (base + height);
point_data = [
    {x: 0, y: 0, label: "origin"},
    {x: base, y: height, label: "corner"}
];
summary = {
    base: base,
    height: height,
    area: area,
    perimeter: perimeter
};
```

5. Run the script. Confirm that `base`, `height`, `area`, `perimeter`,
   `point_data` and `summary` appear as output variables without an error.
6. In **Plots**, add a MathPlot named **review-points**. Add one point series,
   select `point_data` as its point source, enable a legend and save the plot.
7. Save the context and return to the question form. Confirm that its card
   shows the same name and UUID. Record that UUID in the test report as
   `CONTEXT_A_UUID`.

### 1.4 Complete the baseline Numerical JPScript question

Use these values in the question form:

- **Question name:** `NJPS baseline area`
- **Question text:**

  ```text
  A rectangle has base [base] cm and height [height] cm.
  Calculate its area. [plot-review-points]
  ```

- **Default mark:** `1`
- **Correct answer:** `[area]`
- **Grade:** `100%`
- **Tolerance:** `0`
- **Unit:** `cm^2`, multiplier `1`

Enable **Allow expressions in answers** if that setting is present; individual
cases will toggle it. Save the question, preview it twice and verify that the
variables and plot marker are replaced. Record its question ID as
`QUESTION_A_ID`.

Create a second Numerical JPScript question named **NJPS shared context** and
select the existing **Review context A** card. Use question text
`Perimeter for base [base] and height [height]` and correct answer
`[perimeter]`. Save it as `QUESTION_SHARED_ID`. This provides the two definition
references required by the sharing and deletion cases.

### 1.5 Create the baseline quiz and attempts

1. In Course A, create a quiz named **NJPS Review Quiz A** with one allowed
   attempt and immediate feedback.
2. Add `NJPS baseline area` and `NJPS shared context` from the question bank.
3. As the Course A student, start an attempt, answer both questions, submit it
   and finish the review page.
4. As the teacher, open **Results > Grades** and confirm that the attempt is
   present. Record the quiz activity ID and attempt ID.
5. In Course B, create an empty quiz named **NJPS Review Quiz B**. It is used
   by the cross-course permission and import cases.

The context manager should now report two question definitions and at least one
real activity use for `CONTEXT_A_UUID`. Preview usages must not be counted as
activity uses.

### 1.6 Create the MAJPScript fixture

If `qtype_majpscript` is installed, create **MAJPS baseline coordinated** in the
Course A **NJPS Review** category. Select **Review context A**, add one numerical
subquestion whose answer is `[area]` and one short-text subquestion using a
literal output value. Insert the question in **NJPS Review Quiz A**, start a new
student attempt after allowing a second attempt, and verify that all
subquestions share the same saved JPScript values. Record its question ID as
`MAJPS_QUESTION_ID`.

### 1.7 Browser matrix

Use at least these browsers at desktop and mobile widths: Firefox, Chromium and
Safari/WebKit. Repeat keyboard-only cases without a mouse.

## 2. Installation, upgrade and removal

### INST-01 Clean installation

1. Install the release ZIP through Site administration.
2. Confirm its only top-level directory is `numericaljps`.
3. Complete the database upgrade.
4. Open the plugin settings.

Expected: no PHP warning, missing dependency, XMLDB warning or JavaScript error;
settings and the execution-statistics link are available.

### INST-02 Upgrade from 1.0.0

1. On a copy of a 1.0.0 site, create contexts, linked questions, attempts and
   execution logs.
2. Include two historical records with the same UUID if the old schema permits
   it.
3. Install the candidate version.

Expected: content remains readable; duplicate records receive different UUIDs;
question mappings still point to their original database records; no orphaned
mapping remains; the upgrade can be run a second time without changes.

### INST-03 Database portability

Repeat clean installation and upgrade on MariaDB/MySQL and PostgreSQL.

Expected: identical schema and functional results.

## 3. Permissions and ownership

### ACL-01 Owner workflow

As the Course A owner, open the context manager, create, edit, execute, export,
import and select a context.

Expected: every authorized action succeeds and the selected card updates.

### ACL-02 Non-owner isolation

As the other Course A teacher, try to load, update, replace, delete or export the
owner's context by modifying request IDs in browser developer tools.

Expected: access is denied and no data is disclosed or changed.

### ACL-03 Cross-course isolation

Repeat ACL-02 as the Course B teacher.

Expected: access is denied; Course A names, scripts, attachments and outputs do
not appear in responses.

### ACL-04 Student

As the student, attempt direct access to the IDE, manager AJAX calls and
statistics pages.

Expected: access is denied. The student can only see plots and substituted data
that belong to an attempt.

### ACL-05 Administrator reports

Open execution statistics and execution logs as administrator and as teacher.

Expected: administrator has access; teacher does not; breadcrumbs return to the
correct settings or reports origin.

## 4. Context manager and IDE

### CTX-01 Create and select

Create a named context with description, choose it in a Numerical JPScript
question and save the question.

Expected: the UUID card is identical in the form and manager, selection is
highlighted, definition count increments, and the context reopens by UUID.

### CTX-02 Shared update warning

Link the same UUID from two question definitions and one quiz activity. Edit and
save the script.

Expected: saving is allowed; the warning icon explains the affected definitions
and activity; both questions use the new version on new attempts; attempts
already started retain their snapshot.

### CTX-03 Delete protection

Try to delete the shared context, then unlink every question and delete it.

Expected: deletion is prohibited while either definition or activity references
exist and succeeds once both counts are zero.

### CTX-04 Import and replace

Export a context, change script, plots and attachments in another installation,
then import it using the per-card replace action.

Expected: the comparison dialog shows code, variables, plots and attachments;
the target UUID is retained after confirmation; cancellation changes nothing.

### CTX-05 Foreign UUID

Import JSON whose UUID belongs to another user.

Expected: the manager warns and offers import under a new UUID; choosing it
creates an owned copy and leaves the foreign context unchanged.

### IDE-01 Dirty-state dialog

Change name, description, input variables, script, attachment and plot in turn,
click the dirty indicator and then attempt to close.

Expected: each category is clickable in the diff; side-by-side is the default;
next/previous change navigation works; the indicator dialog has no exit actions;
the close dialog offers save, discard and cancel.

### IDE-02 Execution and console

Run valid code, a syntax error, a timeout, a step-limit error and commands in the
console.

Expected: diagnostics are localized, the console scrolls only when already at
the end, autocomplete and help stay within the viewport, and controlled errors
do not produce PHP warnings.

## 5. Security and hostile input

### SEC-01 Inspector escaping

Attach JSON containing property names such as `<img src=x onerror=alert(1)>`,
`&quot; onclick=&quot;alert(1)` and Unicode bidirectional controls. Use similarly
hostile plot titles and descriptions.

Expected: the manager and variable inspector display literal text; no script
executes; DOM attributes remain intact.

### SEC-02 External URL plots

Try `javascript:`, `data:`, `file:`, malformed and HTTP/HTTPS URLs.

Expected: only HTTP and HTTPS are accepted. The iframe remains sandboxed,
uses no referrer, and cannot navigate the parent page.

### SEC-03 Resource controls

Exercise infinite loops, deeply nested expressions, `range`, `str.repeat`, very
large generated data, oversized attachment count/size and malformed CSV/JSON.

Expected: configured step, time, generated-size and attachment limits stop the
operation with a controlled error and without exhausting the PHP worker.

## 6. Answer expressions and grading

### ANS-01 Disabled compatibility

With answer expressions disabled, submit ordinary numbers, localized decimals,
units and a value beginning with `=`.

Expected: legacy Numerical behavior is unchanged and the expression is rejected.

### ANS-02 Enabled numeric expressions

Enable expressions and submit `=2+3*4`, `=sqrt(9)`, a 250-character valid
expression and a 251-character expression.

Expected: precedence and functions are correct; the 250-character limit and
100-step limit are enforced; no context variable is accessible.

### ANS-03 Units

Submit direct and expression answers with optional, required and graded units,
including Moodle multipliers and percentage tolerances.

Expected: existing unit parsing and penalties remain unchanged after expression
evaluation.

### ANS-04 Forbidden functions and collections

Try control/system functions, random functions without answer permission,
arrays, objects, `range` and oversized string results.

Expected: forbidden functions explain the rejection; arrays and objects are
rejected; output limits are checked before allocation where possible.

## 7. Attachments

### DATA-01 JSON views

Create, upload, rename, edit, format, save, empty and delete a JSON attachment.

Expected: source and assisted Monaco views stay synchronized; standard JSON
validation, folding and line numbers work; paste infers JSON.

### DATA-02 CSV views

Repeat with CSV containing quoted separators, quotes and embedded newlines. Add
and remove rows and columns.

Expected: source and editable table remain rectangular and synchronized; paste
infers CSV; invalid row widths are reported.

### DATA-03 Runtime functions

Exercise `data.load`, `data.loadNumber`, `data.attribute`,
`data.loadAttribute` and `vec.select` over the fixtures.

Expected: matrices, vectors and object paths match the documented convention.

## 8. Plots

### PLOT-01 Lifecycle

Create MathPlot, Plotly and External URL plots from the Plots panel; rename,
edit source, edit visually and delete each.

Expected: IDs remain unique, changes mark the context dirty, scroll position is
preserved, and every rendered plot has edit, delete and fullscreen controls in
authorized views.

### PLOT-02 MathPlot data forms

Create point-object and X/Y-array series, including variable references. Switch
tabs with data already present and exercise Cancel, Transform and Ignore.

Expected: only the chosen representation is stored; references remain
references; inline values are not copied from the last selected variable.

### PLOT-03 MathPlot functions

Plot a function using scalar context variables and convertible JPScript helper
functions. Exercise automatic X/Y scale independently, initial framing, empty
limits, zoom, pan, wheel, Shift+wheel and two-finger gestures.

Expected: editor, IDE and final question produce the same curve and axes;
only referenced scalars/functions reach the client; 20,000-sample protection
works; labels, SI powers, legends and `\(...\)` text do not overlap.

### PLOT-04 Plotly

Create 2D and 3D traces with inline series and output-variable references.

Expected: Chart Editor selectors remain visible; inline choices preserve their
source; final plots use responsive mode, hide the logo, show ticks and fit their
container in normal and fullscreen modes.

### PLOT-05 External URL

Edit query parameters as key/value and object references, including nested
paths. Exercise aspect ratios and fullscreen in a question containing several
plots.

Expected: URL arguments round-trip through the form; default ratio is 16:9;
normal view uses all available width; fullscreen uses the viewport; restore
returns every button to its own plot.

### PLOT-06 TinyMCE inline placeholders

Insert inline plot placeholders before, between and at the end of paragraphs.
Resize, align, edit alt text, type after the last plot and press Enter.

Expected: the plot behaves like an image without becoming an image; resize has
live feedback and preserves ratio when requested; alignment works; properties
do not corrupt the marker; Enter creates a paragraph and never duplicates it.

## 9. Attempts, snapshots and MAJPScript

### ATT-01 Numerical attempt

Preview a question repeatedly and start a quiz attempt.

Expected: one execution snapshot is generated at attempt start, substitutions
and plots use it consistently, and refresh/regrade does not silently regenerate
values.

### ATT-02 MAJPScript coordinated questions

Create several MAJPScript subquestions sharing one Numerical JPScript UUID.

Expected: placeholders including nested object attributes work in Tiny Cloze;
the shared snapshot is reused; plot placeholders render through the Numerical
JPScript API; step-data field names remain within Moodle database limits.

### ATT-03 Moodle generation workflows

Test synchronous and asynchronous quiz-attempt generation supported by the
target Moodle versions.

Expected: scripts execute at the documented attempt-generation point; automatic
generation receives the configured time allowance; browser rendering performs
no server-side script execution.

## 10. Statistics, logs and scheduled task

### LOG-01 Successful and failed runs

Run from IDE, variable inspector, plot preview and question attempt, with both
success and controlled error.

Expected: every saved-context execution emits the Moodle event; optional
statistics rows follow the setting; errors include their description and red
points; Runs and Errors links open the correctly filtered paginated table.

### LOG-02 Chart and table

Sort every execution-statistics column, paginate, click chart series/points and
open a standard context card.

Expected: sorting and pagination are server-side; the horizontal boxplot shows
all points plus visible contexts; chart navigation selects the corresponding
row; owner and course links work without debugging warnings.

### LOG-03 Retention

Create old and recent records, run the scheduled purge task and disable the
optional statistics table.

Expected: only records older than retention are deleted; Moodle standard events
remain enabled independently.

## 11. Privacy API

Use Moodle's data privacy tools and the Privacy API test helpers.

### PRIV-01 Metadata and context discovery

Expected: preferences, saved context fields and execution-log fields are listed;
system and course contexts containing owned data are returned.

### PRIV-02 Export

Export the owner's data.

Expected: each context includes UUID, name, version, complete portable
definition, timestamps and execution measurements in the appropriate Moodle
context; another user's contexts are absent.

### PRIV-03 Erasure

Erase one user in selected contexts, then all users in a course context.

Expected: owned contexts and logs are deleted; options and maps are detached so
there are no broken foreign keys or hidden retained JSON; unrelated contexts and
questions remain unchanged.

## 12. Accessibility, localization and responsive layout

### A11Y-01 Keyboard and focus

Traverse forms, cards, tabs, dialogs, plot controls and autocomplete by keyboard.

Expected: visible focus, logical order, dialog focus trap/return, Escape close
where appropriate, usable labels and no keyboard trap.

### A11Y-02 Screen reader

Inspect names, roles, states and live announcements.

Expected: icon buttons have localized accessible names; tabs expose selection;
errors and loading states are announced once; plots have meaningful accessible
titles or alternatives.

### I18N-01 English and Spanish

Repeat main workflows with English and Spanish language packs.

Expected: no mixed-language visible strings, no `[[missingstring]]`, correct
number formatting and no hard-coded document language.

### UI-01 Responsive

Test 320, 768, 1280 and 1920 CSS-pixel widths at 200% zoom.

Expected: no clipped dialog action, horizontal page overflow or off-screen
autocomplete/help; plots and editors use the available viewport.

## 13. Release acceptance record

The candidate is accepted only when:

- every mandatory case above passes on each supported Moodle branch;
- PHP lint, Moodle PHPCS, ESLint, Stylelint, PHPUnit and XMLDB checks are green;
- PHPUnit reports no plugin failure, notice or deprecation;
- clean install and upgrade pass on MariaDB/MySQL and PostgreSQL;
- the ZIP contains `LICENSE`, `amd/src`, tests and third-party notices, and no
  `.vscode`, prototype page, source map or local PHPUnit configuration;
- developer debugging remains empty during all normal workflows;
- unresolved deviations are documented with an owner and release-blocking
  decision.
