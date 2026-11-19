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

namespace qtype_numericaljps;

/**
 * Describes the plotbindings.
 *
 * Bind plot values to output variables without persisting duplicate series.
 */
final class plotbindings {
    /**
     * Defines the ref value.
     */
    public const REF = 'ref';
    /**
     * Defines the legacyref value.
     */
    private const LEGACYREF = '$jpsref';

    /**
     * Compact references found in the final top-level plotdefs assignment.
     * An expression is replaced only if its value still equals the final output variable.
     * This preserves the result when a variable was changed after defining a plot.
     *
     * @param array $vars Output variables.
     * @param array $ast Parsed JPScript program.
     * @return array Output variables with compact plot definitions.
     */
    public static function compact(array $vars, array $ast): array {
        if (!isset($vars['plotdefs']) || !is_array($vars['plotdefs'])) {
            return $vars;
        }
        $expression = null;
        foreach ($ast as $statement) {
            if (
                ($statement['type'] ?? '') === 'assign' &&
                    ($statement['target']['type'] ?? '') === 'var' &&
                    ($statement['target']['name'] ?? '') === 'plotdefs'
            ) {
                $expression = $statement['expr'];
            }
        }
        if ($expression !== null && in_array($expression['type'] ?? '', ['arrayLiteral', 'objectLiteral'], true)) {
            $vars['plotdefs'] = self::compactvalue($vars['plotdefs'], $expression, $vars);
        }
        return $vars;
    }

    /**
     * Handles compactvalue.
     *
     * @return mixed
     */
    private static function compactvalue($value, array $node, array $vars) {
        $path = self::referencepath($node);
        if ($path !== null && $path[0] !== 'plotdefs') {
            $found = false;
            $referenced = self::lookup($vars, $path, $found);
            if ($found && $referenced === $value) {
                return [self::REF => implode('.', $path)];
            }
        }
        if (!is_array($value)) {
            return $value;
        }
        if (($node['type'] ?? '') === 'arrayLiteral') {
            foreach ($node['elements'] as $index => $child) {
                if (array_key_exists($index, $value)) {
                    $value[$index] = self::compactvalue($value[$index], $child, $vars);
                }
            }
        } else if (($node['type'] ?? '') === 'objectLiteral') {
            foreach ($node['members'] as $member) {
                $key = $member['key'];
                if (array_key_exists($key, $value)) {
                    $value[$key] = self::compactvalue($value[$key], $member['value'], $vars);
                }
            }
        }
        return $value;
    }

    /**
     * Handles referencepath.
     *
     * @return array|null
     */
    private static function referencepath(array $node): ?array {
        if (($node['type'] ?? '') === 'var') {
            return [$node['name']];
        }
        if (($node['type'] ?? '') === 'prop') {
            $path = self::referencepath($node['object']);
            if ($path !== null) {
                $path[] = $node['name'];
                return $path;
            }
        }
        return null;
    }

    /**
     * Handles lookup.
     *
     * @return mixed
     */
    private static function lookup(array $vars, array $path, ?bool &$found = null) {
        $value = $vars;
        foreach ($path as $segment) {
            if (is_object($value)) {
                $value = (array)$value;
            }
            if (!is_array($value) || !array_key_exists($segment, $value)) {
                $found = false;
                return null;
            }
            $value = $value[$segment];
        }
        $found = true;
        return $value;
    }

    /**
     * Handles materialize.
     *
     * Resolve references immediately before a plot is embedded in a page.
     */
    public static function materialize($value, array $vars) {
        if (
            is_array($value) && count($value) === 1 &&
                (isset($value[self::REF]) || isset($value[self::LEGACYREF]))
        ) {
            $reference = $value[self::REF] ?? $value[self::LEGACYREF];
            if (!is_string($reference)) {
                return $value;
            }
            $path = explode('.', $reference);
            $found = false;
            $resolved = self::lookup($vars, $path, $found);
            return $found ? $resolved : null;
        }
        if (is_array($value)) {
            foreach ($value as $key => $child) {
                $value[$key] = self::materialize($child, $vars);
            }
        }
        return $value;
    }

    /**
     * Handles missingrefs.
     *
     * List unresolved references in a stored plot definition.
     */
    public static function missingrefs($value, array $vars): array {
        if (is_array($value) && count($value) === 1 && isset($value[self::REF]) && is_string($value[self::REF])) {
            $found = false;
            self::lookup($vars, explode('.', $value[self::REF]), $found);
            return $found ? [] : [$value[self::REF]];
        }
        $missing = [];
        if (is_array($value)) {
            foreach ($value as $child) {
                $missing = array_merge($missing, self::missingrefs($child, $vars));
            }
        }
        return array_values(array_unique($missing));
    }
}
