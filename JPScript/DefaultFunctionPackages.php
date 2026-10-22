<?php
require_once __DIR__ . '/FunctionPackage.php';
require_once __DIR__ . '/FunctionRegistry.php';

/** The default installation point; integrations may supply another registry. */
final class JPScriptDefaultFunctionPackages {
    public static function registry(): JPScriptFunctionRegistry {
        static $template = null;
        if ($template === null) {
            $manifest = json_decode(file_get_contents(__DIR__ . '/FunctionPackages/manifest.json'), true,
                512, JSON_THROW_ON_ERROR);
            $packages = [];
            foreach ($manifest as $entry) {
                if (basename($entry['file']) !== $entry['file']) {
                    throw new LogicException('Nombre de archivo de paquete inválido.');
                }
                require_once __DIR__ . '/FunctionPackages/' . $entry['file'];
                $package = new $entry['class']();
                if (!$package instanceof JPScriptFunctionPackage || $package->id() !== $entry['id']) {
                    throw new LogicException('La declaración del paquete no coincide con su clase.');
                }
                $packages[] = $package;
            }
            $template = new JPScriptFunctionRegistry($packages);
        }
        // Registration remains instance-local when an integration extends the defaults.
        return clone $template;
    }
}
