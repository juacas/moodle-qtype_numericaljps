<?php
// This file is part of Moodle - https://moodle.org/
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
use ReflectionFunction;
use ReflectionFunctionAbstract;
use ReflectionMethod;

/**
 * Resolves only explicitly declared JPScript names and owns function metadata.
 */
final class JPScriptFunctionRegistry {
    /** @var array<string, array{package:JPScriptFunctionPackage,reflection:?ReflectionFunctionAbstract,special:bool}> */
    private array $functions = [];
    /** @var array<string, int> */
    private array $packagecounts = [];
    /** @var array<string, bool> Names claimed even by an unavailable optional extension. */
    private array $declarednames = [];

    /**
     * Handles construct.
     *
     * @param iterable<JPScriptFunctionPackage> $packages
     */
    public function __construct(iterable $packages) {
        foreach ($packages as $package) {
            $this->register($package);
        }
    }

    /**
     * Handles register.
     */
    public function register(JPScriptFunctionPackage $package): void {
        $id = $package->id();
        if (array_key_exists($id, $this->packagecounts)) {
            throw new LogicException("Paquete de funciones duplicado: {$id}");
        }
        $declarations = $package->definitions();
        $help = $package->help('en');
        if (array_diff_key($declarations, $help) || array_diff_key($help, $declarations)) {
            throw new LogicException("El paquete {$id} debe documentar exactamente las funciones declaradas.");
        }
        $spanishhelp = $package->help('es');
        if (array_diff_key($declarations, $spanishhelp) || array_diff_key($spanishhelp, $declarations)) {
            throw new LogicException("El paquete {$id} debe documentar exactamente las funciones declaradas en español.");
        }
        $pending = [];
        foreach ($declarations as $name => $definition) {
            if (isset($this->declarednames[$name])) {
                throw new LogicException("Función JPScript duplicada: {$name}");
            }
            if (!preg_match('/^[A-Za-z_][A-Za-z0-9_]*(?:\.[A-Za-z_][A-Za-z0-9_]*)*$/D', $name)) {
                throw new LogicException("Nombre de función JPScript inválido: {$name}");
            }
            $targets = (int)!empty($definition['special']) + (int)isset($definition['method']) +
                (int)isset($definition['function']);
            if ($targets !== 1) {
                throw new LogicException("{$name} debe tener exactamente un ejecutor.");
            }
            foreach ([$help[$name], $spanishhelp[$name]] as $entry) {
                foreach (['signature', 'description', 'example', 'output'] as $field) {
                    if (!isset($entry[$field]) || !is_string($entry[$field]) || trim($entry[$field]) === '') {
                        throw new LogicException("Falta {$field} en la ayuda de {$name}.");
                    }
                }
                if (!str_starts_with($entry['signature'], $name . '(')) {
                    throw new LogicException("La firma de {$name} no coincide con su nombre público.");
                }
            }
            $special = $definition['special'] ?? false;
            $reflection = $special ? null : $this->resolve($definition);
            if (!$special && $reflection === null) {
                // Preserve the old behavior for unavailable optional PHP extensions.
                continue;
            }
            $allowed = $definition['allowedinanswerexpression'] ?? true;
            $reason = $definition['answerexpressionreason'] ?? '';
            if (!$allowed && (!is_string($reason) || trim($reason) === '')) {
                throw new LogicException("{$name} debe explicar por qué no se permite en respuestas.");
            }
            $pending[$name] = ['package' => $package, 'reflection' => $reflection, 'special' => $special,
                'allowedinanswerexpression' => (bool)$allowed, 'answerexpressionreason' => (string)$reason];
        }
        foreach ($declarations as $name => $unused) {
            $this->declarednames[$name] = true;
        }
        foreach ($pending as $name => $entry) {
            $this->functions[$name] = $entry;
        }
        $this->packagecounts[$id] = count($pending);
    }

    /**
     * Handles get.
     *
     * @return array{package:JPScriptFunctionPackage,reflection:?ReflectionFunctionAbstract,special:bool}|null
     */
    public function get(string $name): ?array {
        return $this->functions[$name] ?? null;
    }

    /**
     * Handles names.
     *
     * @return string[]
     */
    public function names(): array {
        return array_keys($this->functions);
    }

    /**
     * Checks whether allowed in answer expression.
     */
    public function isallowedinanswerexpression(string $name): bool {
        return isset($this->functions[$name]) && $this->functions[$name]['allowedinanswerexpression'];
    }

    /**
     * Handles answer expression reason.
     */
    public function answerexpressionreason(string $name): string {
        return (string)($this->functions[$name]['answerexpressionreason'] ?? '');
    }

    /**
     * Handles packages.
     *
     * @return array<int, array{pack:string,function_count:int}>
     */
    public function packages(): array {
        $result = [];
        foreach ($this->packagecounts as $id => $count) {
            $result[] = ['pack' => $id, 'function_count' => $count];
        }
        return $result;
    }

    /**
     * Handles help.
     *
     * @return array<string, array<string, mixed>>
     */
    public function help(string $language): array {
        $help = [];
        foreach ($this->functions as $name => $entry) {
            $local = $entry['package']->help($language);
            if (!isset($local[$name])) {
                throw new LogicException("Falta ayuda de {$name} para {$language}.");
            }
            $help[$name] = $local[$name];
        }
        return $help;
    }

    /**
     * Handles resolve.
     *
     * @param array<string, mixed> $definition
     */
    private function resolve(array $definition): ?ReflectionFunctionAbstract {
        if (isset($definition['method'])) {
            $parts = explode('::', $definition['method'], 2);
            if (count($parts) !== 2) {
                throw new LogicException("El método {$definition['method']} debe tener el formato Clase::método.");
            }
            $classname = __NAMESPACE__ . '\\' . $parts[0];
            $reflection = new ReflectionMethod($classname, $parts[1]);
            if (!$reflection->isStatic() || !$reflection->isPublic()) {
                throw new LogicException("El método {$definition['method']} debe ser público y estático.");
            }
            return $reflection;
        }
        $function = $definition['function'] ?? null;
        if ($function === null) {
            return null;
        }
        if (!function_exists($function)) {
            $extension = $definition['extension'] ?? null;
            if ($extension === null || extension_loaded($extension)) {
                throw new LogicException("La función PHP {$function} no existe.");
            }
            return null;
        }
        $reflection = new ReflectionFunction($function);
        if (!$reflection->isInternal()) {
            throw new LogicException("{$function} no es una función interna de PHP.");
        }
        $expected = $definition['extension'] ?? null;
        if ($expected !== null && strcasecmp((string)$reflection->getExtensionName(), $expected) !== 0) {
            throw new LogicException("{$function} no pertenece a la extensión PHP {$expected}.");
        }
        return $reflection;
    }
}
