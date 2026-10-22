<?php
/**
 * Expose package-owned help through Moodle's language string manager.
 *
 * The catalogs remain the source of truth. Moodle language packs can override
 * individual `jpshelp_*` keys while CLI execution reads the catalogs directly.
 *
 * @param array<string, string> $strings Language strings being loaded by Moodle.
 * @param string $language Language code for the package catalogs.
 */
function jpscript_add_function_help_strings(array &$strings, string $language): void {
    $root = __DIR__;
    $manifest = json_decode(file_get_contents($root . '/manifest.json'), true, 512, JSON_THROW_ON_ERROR);
    foreach ($manifest as $package) {
        $catalog = json_decode(file_get_contents($root . '/' . $package['id'] . '/help.' . $language . '.json'),
            true, 512, JSON_THROW_ON_ERROR);
        foreach ($catalog as $name => $entry) {
            $prefix = 'jpshelp_' . str_replace('.', '_', $name) . '_';
            foreach (['signature', 'description', 'example', 'output'] as $field) {
                $strings[$prefix . $field] = $entry[$field];
            }
        }
    }
}
