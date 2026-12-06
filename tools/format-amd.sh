#!/usr/bin/env bash
set -euo pipefail

script_dir=$(CDPATH= cd -- "$(dirname -- "${BASH_SOURCE[0]}")" && pwd)
plugin_dir=$(CDPATH= cd -- "$script_dir/.." && pwd)
moodle_root=${MOODLE_ROOT:-$(CDPATH= cd -- "$plugin_dir/../../../.." && pwd)}
eslint="$moodle_root/node_modules/.bin/eslint"

if [[ ! -x "$eslint" ]]; then
    echo "Moodle ESLint was not found at $eslint. Install Moodle's Node dependencies first." >&2
    exit 1
fi

# Apply Moodle's safe fixes first, then normalize indentation and wrapping.
"$eslint" --fix "$plugin_dir/amd/src"
npx --yes prettier@3.10.1 --write --config "$plugin_dir/.prettierrc.json" "$plugin_dir/amd/src/**/*.js"
"$eslint" --max-warnings 0 "$plugin_dir/amd/src"
