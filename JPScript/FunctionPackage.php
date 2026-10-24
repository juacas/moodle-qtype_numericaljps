<?php
/**
 * Contract for a separately installable group of JPScript functions.
 *
 * A declaration key is the exact public JPScript name. PHP callable names never
 * become implicit aliases. A declaration contains either a PHP function name,
 * a static method, or `special` for a function needing execution context.
 */
interface JPScriptFunctionPackage {
    public function id(): string;

    /** @return array<string, array{function?:string, method?:string, extension?:string, special?:bool}> */
    public function definitions(): array;

    /** @return array<string, array<string, mixed>> */
    public function help(string $language): array;

    /** @param mixed[] $args @return mixed */
    public function invokeSpecial(string $name, array $args, JPScriptFunctionContext $context);
}

/** Shared loader for the documentation owned by each package. */
abstract class JPScriptAbstractFunctionPackage implements JPScriptFunctionPackage {
    /** @var array<string, array<string, array<string, mixed>>> */
    private array $helpCache = [];
    /** @var array<string, array<string, array<string, mixed>>> */
    private array $localizedHelpCache = [];

    public function help(string $language): array {
        $language = strtolower(str_replace('-', '_', $language));
        if (!preg_match('/^[a-z]{2,3}(?:_[a-z0-9]+)*$/D', $language)) {
            $language = 'en';
        }
        if (isset($this->localizedHelpCache[$language])) {
            return $this->localizedHelpCache[$language];
        }
        if (!isset($this->helpCache[$language])) {
            $directory = dirname((new ReflectionClass($this))->getFileName()) . '/' . $this->id();
            $candidates = array_unique([$language, explode('_', $language, 2)[0], 'en']);
            foreach ($candidates as $candidate) {
                $path = $directory . '/help.' . $candidate . '.json';
                if (is_file($path)) {
                    $this->helpCache[$language] = json_decode(file_get_contents($path), true, 512, JSON_THROW_ON_ERROR);
                    break;
                }
            }
            if (!isset($this->helpCache[$language])) {
                throw new LogicException("Falta un catálogo de ayuda en {$directory}.");
            }
        }
        $help = $this->helpCache[$language];
        if (function_exists('get_string_manager')) {
            $manager = get_string_manager();
            // PHPUnit and some sites install only English; retain the package
            // translation when Moodle cannot load the requested language pack.
            if (array_key_exists($language, $manager->get_list_of_translations(true))) {
                foreach ($help as $name => &$entry) {
                    $prefix = 'jpshelp_' . str_replace('.', '_', $name) . '_';
                    foreach (['signature', 'description', 'example', 'output'] as $field) {
                        $identifier = $prefix . $field;
                        // Language caches can lag behind newly added package catalog entries.
                        // Keep the package catalog value until Moodle knows the generated key.
                        if ($manager->string_exists($identifier, 'qtype_numericaljps')) {
                            $entry[$field] = $manager->get_string($identifier, 'qtype_numericaljps', null, $language);
                        }
                    }
                }
                unset($entry);
            }
        }
        return $this->localizedHelpCache[$language] = $help;
    }

    public function invokeSpecial(string $name, array $args, JPScriptFunctionContext $context) {
        throw new LogicException("El paquete {$this->id()} no implementa {$name}.");
    }
}

/** Capabilities available to functions that need interpreter state. */
interface JPScriptFunctionContext {
    /** @return array<string, array{format:string,content:string}> */
    public function getFunctionDataFiles(): array;

    public function appendFunctionOutput(string $value): void;

    /** @return array<string,mixed>|string|null */
    public function getMetadata(string $section = ''): array|string|null;

    /** @param mixed[] $args @return mixed */
    public function callFunction(string $name, array $args);

    public function getStepCount(): int;
}
