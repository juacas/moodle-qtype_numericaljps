<?php
// This file is part of Moodle - https://moodle.org/.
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

namespace qtype_numericaljps;

use qtype_numericaljps\jpscript\JPScriptAbstractFunctionPackage;
use qtype_numericaljps\jpscript\JPScriptDefaultFunctionPackages;
use qtype_numericaljps\jpscript\JPScriptFunctionPackage;
use qtype_numericaljps\jpscript\JPScriptFunctionRegistry;
use qtype_numericaljps\jpscript\JPScripter;
use qtype_numericaljps\jpscript\JPScripterInterpreter;
use qtype_numericaljps\jpscript\Lexer;

defined('MOODLE_INTERNAL') || die();

global $CFG;
require_once($CFG->dirroot . '/question/type/numericaljps/JPScript/JPScripterAPI.php');

#[\PHPUnit\Framework\Attributes\CoversClass(JPScriptFunctionRegistry::class)]
/**
 *  Registration and dispatch guarantees for modular JPScript packages.
 *
 * @copyright 2026 Juan Pablo de Castro
 *
 * @license http://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later
 *
 * @package qtype_numericaljps
 * @covers \qtype_numericaljps\jpscript\JPScriptFunctionRegistry
 */
final class function_registry_test extends \advanced_testcase {
    /**
     * Create a test package with one documented string function.
     */
    private function fakepackage(string $id, string $name): JPScriptFunctionPackage {
        return new class ($id, $name) extends JPScriptAbstractFunctionPackage {
            /**
             * Package identifier used by the registry fixture.
             * @var string
             */
            private string $packageid;

            /**
             * Public function name exposed by the registry fixture.
             * @var string
             */
            private string $functionname;

            /**
             * Initialise the package identifier and function name.
             */
            public function __construct(string $packageid, string $functionname) {
                $this->packageid = $packageid;
                $this->functionname = $functionname;
            }

            /**
             * Return the package identifier.
             */
            public function id(): string {
                return $this->packageid;
            }

            /**
             * Return the function metadata registered by this package.
             */
            public function definitions(): array {
                return [$this->functionname => ['function' => 'strlen', 'extension' => 'core']];
            }

            /**
             * Return completion help for the registered function.
             */
            public function help(string $language): array {
                return [$this->functionname => [
                    'signature' => $this->functionname . '(text)',
                    'description' => 'Text length.',
                    'example' => 'n = ' . $this->functionname . '("abc");',
                    'output' => 'n = 3',
                ]];
            }
        };
    }

    /**
     * Verify a package can be installed without editing the interpreter.
     *
     * This test exercises package registration, aliases, help metadata and user-defined function dispatch using the
     * concrete fixture values below.
     * Its assertions protect against new built-ins colliding, becoming undocumented or requiring interpreter edits.
     */
    public function test_a_package_can_be_installed_without_editing_the_interpreter(): void {
        $registry = new JPScriptFunctionRegistry([$this->fakepackage('test', 'testLength')]);
        $runner = new JPScripterInterpreter('n = testLength("abc");');
        $runner->functionregistry = $registry;
        $result = $runner->runscript((object)['vars' => []]);

        $this->assertFalse($result->terminated, $result->error ?? '');
        $this->assertEquals(3, JPScripter::tonumber($result->vars['n']));
        $this->assertSame(['testLength'], $registry->names());
    }

    /**
     * Verify duplicate public names are rejected.
     *
     * This test exercises package registration, aliases, help metadata and user-defined function dispatch using the
     * concrete fixture values below.
     * Its assertions protect against new built-ins colliding, becoming undocumented or requiring interpreter edits.
     */
    public function test_duplicate_public_names_are_rejected(): void {
        $this->expectException(\LogicException::class);
        $this->expectExceptionMessage('duplicada');
        new JPScriptFunctionRegistry([
            $this->fakepackage('first', 'sameName'),
            $this->fakepackage('second', 'sameName'),
        ]);
    }

    /**
     * Verify manifest and installed package counts are consistent.
     *
     * This test exercises package registration, aliases, help metadata and user-defined function dispatch using the
     * concrete fixture values below.
     * Its assertions protect against new built-ins colliding, becoming undocumented or requiring interpreter edits.
     */
    public function test_manifest_and_installed_package_counts_are_consistent(): void {
        global $CFG;
        $manifest = json_decode(file_get_contents($CFG->dirroot .
            '/question/type/numericaljps/JPScript/FunctionPackages/manifest.json'), true, 512, JSON_THROW_ON_ERROR);
        $registry = JPScriptDefaultFunctionPackages::registry();
        $installed = $registry->packages();

        $this->assertSame(array_column($manifest, 'id'), array_column($installed, 'pack'));
        $this->assertSame(count($registry->names()), array_sum(array_column($installed, 'function_count')));
    }

    /**
     * Verify undocumented public names are rejected.
     *
     * This test exercises package registration, aliases, help metadata and user-defined function dispatch using the
     * concrete fixture values below.
     * Its assertions protect against new built-ins colliding, becoming undocumented or requiring interpreter edits.
     */
    public function test_undocumented_public_names_are_rejected(): void {
        $package = new class extends JPScriptAbstractFunctionPackage {
            /**
             * Return the package identifier.
             */
            public function id(): string {
                return 'undocumented';
            }

            /**
             * Describe the intentionally undocumented function.
             */
            public function definitions(): array {
                return ['probe' => ['function' => 'strlen', 'extension' => 'core']];
            }

            /**
             * Return no help to exercise registry validation.
             */
            public function help(string $language): array {
                return [];
            }
        };
        $this->expectException(\LogicException::class);
        $this->expectExceptionMessage('documentar exactamente');
        new JPScriptFunctionRegistry([$package]);
    }

    /**
     * Verify explicit aliases only and existing special functions work.
     *
     * This test exercises package registration, aliases, help metadata and user-defined function dispatch using the
     * concrete fixture values below.
     * Its assertions protect against new built-ins colliding, becoming undocumented or requiring interpreter edits.
     */
    public function test_explicit_aliases_only_and_existing_special_functions_work(): void {
        $script = 'seedRandom(42); a = random(1, 100); seedRandom(42); b = random(1, 100); ' .
            'v = sample([1, 4], "sqrt"); s = vec.sum([1, 2, 3]); print("ready");';
        $result = (new JPScripterInterpreter($script))->runscript((object)['vars' => []]);

        $this->assertFalse($result->terminated, $result->error ?? '');
        $this->assertEquals(JPScripter::tonumber($result->vars['a']), JPScripter::tonumber($result->vars['b']));
        $this->assertSame([1.0, 2.0], JPScripter::tonumber($result->vars['v']));
        $this->assertEquals(6, JPScripter::tonumber($result->vars['s']));
        $this->assertSame(['ready'], $result->output);

        $missing = (new JPScripterInterpreter('x = math.srand(1);'))->runscript((object)['vars' => []]);
        $this->assertTrue($missing->terminated);
        $this->assertStringContainsString('no disponible', $missing->error);
    }

    /**
     * Verify sample can still call user defined functions.
     *
     * This test exercises package registration, aliases, help metadata and user-defined function dispatch using the
     * concrete fixture values below.
     * Its assertions protect against new built-ins colliding, becoming undocumented or requiring interpreter edits.
     */
    public function test_sample_can_still_call_user_defined_functions(): void {
        $result = (new JPScripterInterpreter(
            'func twice(x) { return x * 2; } result = sample([1, 2], "twice");'
        ))->runscript((object)['vars' => []]);

        $this->assertFalse($result->terminated, $result->error ?? '');
        $this->assertSame([2.0, 4.0], JPScripter::tonumber($result->vars['result']));
    }

    /**
     * The interpreter and Moodle core can load their distinct lexer classes in either request.
     */
    public function test_interpreter_lexer_does_not_shadow_moodle_lexer(): void {
        global $CFG;

        require_once($CFG->libdir . '/lexer.php');
        $this->assertTrue(class_exists('Lexer', false));
        $this->assertTrue(class_exists(Lexer::class, false));

        $lexer = new Lexer('value = 1;');
        $this->assertSame('IDENT', $lexer->nexttoken()->type);
    }
}
