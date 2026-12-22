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
// along with Moodle.  If not, see <https://www.gnu.org/licenses/>.

/**
 * Numerical JPScript component implementation.
 *
 * @package    qtype_numericaljps
 * @copyright  2025 Juan Pablo de Castro <juan.pablo.de.castro@gmail.com>
 * @license    http://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later
 */

namespace qtype_numericaljps\jpscript;

use LogicException;
use ReflectionClass;

/**
 * Contract for a separately installable group of JPScript functions.
 *
 * A declaration key is the exact public JPScript name. PHP callable names never
 * become implicit aliases. A declaration contains either a PHP function name,
 * a static method, or `special` for a function needing execution context.
 */
// Standalone JPScript entry point; it is also loaded by CLI tools before Moodle bootstrap.
// phpcs:disable moodle.Files.MoodleInternal

/**
 * Contract for a separately installable group of JPScript functions.
 */
interface JPScriptFunctionPackage {
    /**
     * Handles id.
     */
    public function id(): string;

    /**
     * Handles definitions.
     *
     * @return array<string, array{function?:string, method?:string, extension?:string, special?:bool}>
     */
    public function definitions(): array;

    /**
     * Handles help.
     *
     * @return array<string, array<string, mixed>>
     */
    public function help(string $language): array;

    /**
     * Handles invoke special.
     *
     * @param mixed[] $args @return mixed
     */
    public function invokespecial(string $name, array $args, JPScriptFunctionContext $context);
}

// Moodle co-locates related API declarations for the question-type loader.
// phpcs:disable PSR1.Classes.ClassDeclaration.MultipleClasses
/**
 * Describes the jpscript abstract function package.
 *
 * Shared loader for the documentation owned by each package.
 */
abstract class JPScriptAbstractFunctionPackage implements JPScriptFunctionPackage {
// phpcs:enable PSR1.Classes.ClassDeclaration.MultipleClasses
    /** @var array<string, array<string, array<string, mixed>>> */
    private array $helpcache = [];
    /** @var array<string, array<string, array<string, mixed>>> */
    private array $localizedhelpcache = [];

    /**
     * Handles help.
     */
    public function help(string $language): array {
        $language = strtolower(str_replace('-', '_', $language));
        if (!preg_match('/^[a-z]{2,3}(?:_[a-z0-9]+)*$/D', $language)) {
            $language = 'en';
        }
        if (isset($this->localizedhelpcache[$language])) {
            return $this->localizedhelpcache[$language];
        }
        if (!isset($this->helpcache[$language])) {
            $directory = dirname((new ReflectionClass($this))->getFileName()) . '/' . $this->id();
            $candidates = array_unique([$language, explode('_', $language, 2)[0], 'en']);
            foreach ($candidates as $candidate) {
                $path = $directory . '/help.' . $candidate . '.json';
                if (is_file($path)) {
                    $this->helpcache[$language] = json_decode(file_get_contents($path), true, 512, JSON_THROW_ON_ERROR);
                    break;
                }
            }
            if (!isset($this->helpcache[$language])) {
                throw new LogicException("Falta un catálogo de ayuda en {$directory}.");
            }
        }
        $help = $this->helpcache[$language];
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
        return $this->localizedhelpcache[$language] = $help;
    }

    /**
     * Handles invoke special.
     */
    public function invokespecial(string $name, array $args, JPScriptFunctionContext $context) {
        throw new LogicException("El paquete {$this->id()} no implementa {$name}.");
    }
}

// Moodle co-locates related API declarations for the question-type loader.
// phpcs:disable PSR1.Classes.ClassDeclaration.MultipleClasses
/**
 * Describes the jpscript function context.
 *
 * Capabilities available to functions that need interpreter state.
 */
interface JPScriptFunctionContext {
// phpcs:enable PSR1.Classes.ClassDeclaration.MultipleClasses
    /**
     * Gets function data files.
     *
     * @return array<string, array{format:string,content:string}>
     */
    public function getfunctiondatafiles(): array;

    /**
     * Handles append function output.
     */
    public function appendfunctionoutput(string $value): void;

    /**
     * Gets metadata.
     *
     * @return array<string,mixed>|string|null
     */
    public function getmetadata(string $section = ''): array|string|null;

    /**
     * Handles call function.
     *
     * @param mixed[] $args @return mixed
     */
    public function callfunction(string $name, array $args);

    /**
     * Gets step count.
     */
    public function getstepcount(): int;
}
