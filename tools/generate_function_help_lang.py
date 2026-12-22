#!/usr/bin/env python3
# This file is part of Moodle - https://moodle.org/.
#
# Moodle is free software: you can redistribute it and/or modify
# it under the terms of the GNU General Public License as published by
# the Free Software Foundation, either version 3 of the License, or
# (at your option) any later version.
#
# Moodle is distributed in the hope that it will be useful,
# but WITHOUT ANY WARRANTY; without even the implied warranty of
# MERCHANTABILITY or FITNESS FOR A PARTICULAR PURPOSE. See the
# GNU General Public License for more details.
#
# You should have received a copy of the GNU General Public License
# along with Moodle. If not, see <https://www.gnu.org/licenses/>.
#
# @copyright 2026 Juan Pablo de Castro <juan.pablo.de.castro@gmail.com>
# @license http://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later
"""Generate static Moodle language strings from the JPScript function help catalogs."""

import json
import re
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
CATALOGS = ROOT / "JPScript" / "FunctionPackages"


def php_literal(value):
    """Quote a catalog value as one PHP single-quoted string literal."""
    value = re.sub(r"`([^`]+)`", r"<code>\1</code>", value)
    return "'" + value.replace("\\", "\\\\").replace("'", "\\'") + "'"


def language_strings(language):
    """Build all four help fields for every registered function."""
    output = {}
    manifest = json.loads((CATALOGS / "manifest.json").read_text())
    for package in manifest:
        catalog = json.loads((CATALOGS / package["id"] / ("help." + language + ".json")).read_text())
        for name, entry in catalog.items():
            prefix = "jpshelp_" + name.replace(".", "_") + "_"
            for field in ("signature", "description", "example", "output"):
                output[prefix + field] = entry[field]
    return output


def update_language_file(language):
    """Replace the generated block while leaving all hand-maintained strings intact."""
    path = ROOT / "lang" / language / "qtype_numericaljps.php"
    content = path.read_text()
    # Remove the prior generated block if the script is run more than once.
    firsthelp = content.find("$string['jpshelp_")
    insertion = content.find("$string['jpside_addcolumn'] =")
    if firsthelp >= 0 and insertion > firsthelp:
        content = content[:firsthelp] + content[insertion:]
    content = content.replace(
        "// Generated JPScript function help strings. Run tools/generate_function_help_lang.py to update.\n", ""
    ).replace("// End generated JPScript function help strings.\n", "")
    content = content.replace(
        "require_once(__DIR__ . '/../../JPScript/FunctionPackages/LanguageStrings.php');\n"
        "\\qtype_numericaljps\\jpscript\\qtype_numericaljps_add_function_help_strings($string, '"
        + language + "'); // phpcs:ignore moodle.Files.LangFilesOrdering.UnexpectedSyntax -- Adds shared interpreter help strings to Moodle's language array.\n",
        "",
    )
    entries = language_strings(language)
    generated = "".join(
        "$string[" + php_literal(name) + "] = " + php_literal(entries[name]) + ";\n"
        for name in sorted(entries)
    )
    insertion = "$string['jpside_addcolumn'] ="
    if insertion not in content:
        raise ValueError(f"Cannot find insertion point in {path}")
    content = content.replace(insertion, generated + insertion, 1)
    path.write_text(content)


for language in ("en", "es"):
    update_language_file(language)
