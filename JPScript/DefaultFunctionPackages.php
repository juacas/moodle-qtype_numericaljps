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

// Standalone JPScript entry point; it is also loaded by CLI tools before Moodle bootstrap.
// phpcs:disable moodle.Files.MoodleInternal

require_once(__DIR__ . '/FunctionPackage.php');
require_once(__DIR__ . '/FunctionRegistry.php');

/**
 * Describes the jpscript default function packages.
 *
 * The default installation point; integrations may supply another registry.
 */
final class JPScriptDefaultFunctionPackages {
    /**
     * Handles registry.
     */
    public static function registry(): JPScriptFunctionRegistry {
        static $template = null;
        if ($template === null) {
            $manifest = json_decode(
                file_get_contents(__DIR__ . '/FunctionPackages/manifest.json'),
                true,
                512,
                JSON_THROW_ON_ERROR
            );
            $packages = [];
            foreach ($manifest as $entry) {
                if (basename($entry['file']) !== $entry['file']) {
                    throw new LogicException('Nombre de archivo de paquete inválido.');
                }
                require_once(__DIR__ . '/FunctionPackages/' . $entry['file']);
                $classname = __NAMESPACE__ . '\\' . $entry['class'];
                $package = new $classname();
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
