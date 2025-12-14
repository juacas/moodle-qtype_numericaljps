<?php
/* =======================
 *  ENVIRONMENT (scopes)
 * ======================= */

class Environment {
    /** @var array<int,array<string,mixed>> */
    private array $scopes = [];

    public function __construct(array $globals = []) {
        $this->scopes[] = $globals; // scope 0 = global
    }

    public function pushScope(array $initial = []): void {
        $this->scopes[] = $initial;
    }

    public function popScope(): void {
        array_pop($this->scopes);
    }

    public function get(string $name) {
        for ($i = count($this->scopes) - 1; $i >= 0; $i--) {
            if (array_key_exists($name, $this->scopes[$i])) {
                return $this->scopes[$i][$name];
            }
        }
        return null;
    }

    public function setLocal(string $name, $value): void {
        $idx = count($this->scopes) - 1;
        $this->scopes[$idx][$name] = $value;
    }

    public function setInCurrent(string $name, $value): void {
        $this->setLocal($name, $value);
    }

    public function setGlobal(string $name, $value): void {
        $this->scopes[0][$name] = $value;
    }

    public function unsetGlobal(string $name): void {
        unset($this->scopes[0][$name]);
    }

    public function getGlobal(string $name) {
        return $this->scopes[0][$name] ?? null;
    }

    public function allGlobals(): array {
        return $this->scopes[0];
    }

    public function dump(): array {
        return ['scopes' => $this->scopes];
    }
}
