# JPScript function packages

Each `*Package.php` class owns the exact public names and PHP targets of one
function group. The matching directory (`core/`, `vec/`, etc.) owns localized
`help.<language>.json` files. `JPScriptFunctionRegistry` is the sole source for
dispatch, `info("functions")`, `info("extensions")` and `info("functionHelp")`.

To add a package:

1. Implement `JPScriptFunctionPackage`, or extend
   `JPScriptAbstractFunctionPackage` for JSON help catalogs.
2. Return explicit JPScript names from `definitions()`. Use `function` for an
   internal PHP function, `method` for a public static method, or `special` for
   a function implemented with `invokeSpecial()` and `JPScriptFunctionContext`.
3. Add complete `help.en.json` and `help.es.json` catalogs beside the class in
   a directory named after its `id()`. Every declared name needs `signature`,
   `description`, `example` and `output`; optional `deprecated` is supported.
   Other language catalogs may be added; missing locales fall back to their
   base language and then English.
   Moodle exposes the catalog entries as `jpshelp_*` language strings, so a
   language pack can override individual fields. Outside Moodle, the JSON
   catalogs provide the same help without a Moodle bootstrap.
4. Add its class, identifier and translated website section titles to
   `manifest.json`. The default runtime and website builder both use this list.
   Alternatively, pass a custom `JPScriptFunctionRegistry` to
   `JPScripter`/`JPScripterInterpreter` for an installation outside the default
   catalogue.

Only declaration keys become callable names. The PHP target does not create
an alias. The registry rejects duplicate names and undocumented functions.
The interpreter converts PHP numeric arguments and results at its shared call
boundary, so package implementations follow the existing `Complex` convention.
