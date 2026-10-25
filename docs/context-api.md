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
    foreach (jps_context_service::attempt_state($result) as $key => $value) {
        $step->set_qt_var($key, $value);
    }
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
