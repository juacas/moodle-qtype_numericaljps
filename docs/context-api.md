# Shared JPScript context API

Question types and Moodle components that use JPScript contexts should call
`qtype_numericaljps\local\jps_context_service`. It is the supported integration
boundary for context storage, question mapping, attempt execution, and rendering.
The service owns access to the context manager and question rendering helpers, so
consumers do not need to depend on their implementation classes or database tables.

```php
use qtype_numericaljps\local\jps_context_service;

$context = jps_context_service::load($contextid, false, $userid);
$saved = jps_context_service::store($context, $user, $courseid);
jps_context_service::map_question($questionid, (int)$saved->id);

$result = jps_context_service::run_for_attempt($question, $step, $variant);
if ($result !== null) {
    $snapshot = jps_context_service::snapshot_from_context($result);
    jps_context_service::write_attempt_snapshot($step, $snapshot);
    jps_context_service::render_snapshot_question($question, $snapshot);
}
```

Other available operations include importing serialized contexts, loading a
question's context, listing collection metadata and references, deleting only
unused contexts, resolving plot data saved with an attempt, and applying context
placeholders to question text. `add_question_context_selector()` and
`require_runtime_resources()` expose the shared editing control and browser
runtime for other question types.

The `jpscontext` object returned by the service is the shared context data model.
Consumers should use service operations for persistence, execution, reference
mapping, and rendering; they should not read or write the numericaljps tables.

For the attempt snapshot introduced in commit
`e4792005e64fab5d8d73055a53c1604128c96b2c`, including the complete field
contract, majpscript lifecycle, compatibility recovery, and remaining coupling,
see [JPScript context and attempt rendering contract](attempt-snapshot-architecture.md).
