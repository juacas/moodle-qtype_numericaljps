<?php
/** Namespaced wrappers for PHP date functions. */
final class JPScriptDatePackage extends JPScriptAbstractFunctionPackage {
    public function id(): string {
        return 'date';
    }

    public function definitions(): array {
        return [
            'date.date' => ['function' => 'date', 'extension' => 'date'],
            'date.time' => ['function' => 'time', 'extension' => 'date'],
            'date.getdate' => ['function' => 'getdate', 'extension' => 'date'],
            'date.strtotime' => ['function' => 'strtotime', 'extension' => 'date'],
            'date.timestamp' => ['function' => 'time', 'extension' => 'date'],
        ];
    }
}
