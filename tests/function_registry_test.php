<?php
// This file is part of Moodle - https://moodle.org/.

namespace qtype_numericaljps;

defined('MOODLE_INTERNAL') || die();

global $CFG;
require_once($CFG->dirroot . '/question/type/numericaljps/JPScript/JPScripterAPI.php');

/** Registration and dispatch guarantees for modular JPScript packages. */
final class function_registry_test extends \advanced_testcase {
    /** @return \JPScriptFunctionPackage */
    private function fakepackage(string $id, string $name): \JPScriptFunctionPackage {
        return new class($id, $name) extends \JPScriptAbstractFunctionPackage {
            public function __construct(private string $packageid, private string $functionname) {
            }

            public function id(): string {
                return $this->packageid;
            }

            public function definitions(): array {
                return [$this->functionname => ['function' => 'strlen', 'extension' => 'core']];
            }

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

    public function test_a_package_can_be_installed_without_editing_the_interpreter(): void {
        $registry = new \JPScriptFunctionRegistry([$this->fakepackage('test', 'testLength')]);
        $runner = new \JPScripterInterpreter('n = testLength("abc");');
        $runner->functionRegistry = $registry;
        $result = $runner->runScript((object)['vars' => []]);

        $this->assertFalse($result->terminated, $result->error ?? '');
        $this->assertEquals(3, \JPScripter::toNumber($result->vars['n']));
        $this->assertSame(['testLength'], $registry->names());
    }

    public function test_duplicate_public_names_are_rejected(): void {
        $this->expectException(\LogicException::class);
        $this->expectExceptionMessage('duplicada');
        new \JPScriptFunctionRegistry([
            $this->fakepackage('first', 'sameName'),
            $this->fakepackage('second', 'sameName'),
        ]);
    }

    public function test_manifest_and_installed_package_counts_are_consistent(): void {
        global $CFG;
        $manifest = json_decode(file_get_contents($CFG->dirroot .
            '/question/type/numericaljps/JPScript/FunctionPackages/manifest.json'), true, 512, JSON_THROW_ON_ERROR);
        $registry = \JPScriptDefaultFunctionPackages::registry();
        $installed = $registry->packages();

        $this->assertSame(array_column($manifest, 'id'), array_column($installed, 'pack'));
        $this->assertSame(count($registry->names()), array_sum(array_column($installed, 'function_count')));
    }

    public function test_undocumented_public_names_are_rejected(): void {
        $package = new class extends \JPScriptAbstractFunctionPackage {
            public function id(): string {
                return 'undocumented';
            }

            public function definitions(): array {
                return ['probe' => ['function' => 'strlen', 'extension' => 'core']];
            }

            public function help(string $language): array {
                return [];
            }
        };
        $this->expectException(\LogicException::class);
        $this->expectExceptionMessage('documentar exactamente');
        new \JPScriptFunctionRegistry([$package]);
    }

    public function test_explicit_aliases_only_and_existing_special_functions_work(): void {
        $script = 'seedRandom(42); a = random(1, 100); seedRandom(42); b = random(1, 100); ' .
            'v = sample([1, 4], "sqrt"); s = vec.sum([1, 2, 3]); print("ready");';
        $result = (new \JPScripterInterpreter($script))->runScript((object)['vars' => []]);

        $this->assertFalse($result->terminated, $result->error ?? '');
        $this->assertEquals(\JPScripter::toNumber($result->vars['a']), \JPScripter::toNumber($result->vars['b']));
        $this->assertSame([1.0, 2.0], \JPScripter::toNumber($result->vars['v']));
        $this->assertEquals(6, \JPScripter::toNumber($result->vars['s']));
        $this->assertSame(['ready'], $result->output);

        $missing = (new \JPScripterInterpreter('x = math.srand(1);'))->runScript((object)['vars' => []]);
        $this->assertTrue($missing->terminated);
        $this->assertStringContainsString('no disponible', $missing->error);
    }

    public function test_sample_can_still_call_user_defined_functions(): void {
        $result = (new \JPScripterInterpreter(
            'func twice(x) { return x * 2; } result = sample([1, 2], "twice");'
        ))->runScript((object)['vars' => []]);

        $this->assertFalse($result->terminated, $result->error ?? '');
        $this->assertSame([2.0, 4.0], \JPScripter::toNumber($result->vars['result']));
    }
}
