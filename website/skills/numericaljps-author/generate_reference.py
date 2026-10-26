#!/usr/bin/env python3
"""Generate the AI reference pack from the project README and function catalogs."""
import json
import re
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
AI = ROOT / "docs" / "ai"
PACKAGES = ROOT / "JPScript" / "FunctionPackages"


def language_reference():
    readme = (ROOT / "README.es.md").read_text(encoding="utf-8")
    match = re.search(r"(?ms)^## Referencia de JPScript\s*$(.*?)^## Código relevante\s*$", readme)
    if not match:
        raise SystemExit("Could not locate the JPScript reference section in README.es.md")
    section = "## Referencia del lenguaje JPScript\n\n> Generado desde la sección de referencia de [README.es.md](https://github.com/juacas/moodle-qtype_numericaljps/blob/main/README.es.md). Actualiza README.es.md y ejecuta `python3 docs/ai/generate_reference.py` para regenerarlo.\n" + match.group(1).strip() + "\n"
    section = section.replace("](JPScript/JPScripter.php)", "](https://github.com/juacas/moodle-qtype_numericaljps/blob/main/JPScript/JPScripter.php)")
    section = section.replace("](docs/mathplotWidget.md)", "](https://github.com/juacas/moodle-qtype_numericaljps/blob/main/docs/mathplotWidget.md)")
    section = section.replace("El anexo al final del README detalla los parámetros y aporta un ejemplo de cada función registrada.", "El [catálogo builtin generado](functions.es.md) detalla firmas, parámetros, descripciones, ejemplos y salidas.")
    return section


def function_reference(language):
    spanish = language == "es"
    title = "Funciones builtin de JPScript" if spanish else "JPScript built-in function catalogue"
    intro = (
        "Este catálogo se genera desde los archivos `help.es.json` de los paquetes instalados. "
        "La firma, explicación, ejemplo y salida proceden de esos catálogos; consulta el plugin de la versión instalada."
        if spanish else
        "This catalogue is generated from the installed packages' `help.en.json` files. Signatures, descriptions, examples and outputs come from those catalogs; check the installed plugin version."
    )
    sections = [f"# {title}\n\n> Generado con `python3 docs/ai/generate_reference.py`. Los catálogos de ayuda de los paquetes son la fuente de verdad.\n\n{intro}\n"]
    for package in json.loads((PACKAGES / "manifest.json").read_text(encoding="utf-8")):
        catalog = json.loads((PACKAGES / package["id"] / f"help.{language}.json").read_text(encoding="utf-8"))
        sections.append(f"\n## {package['title'][language]}\n")
        for name, entry in catalog.items():
            sections.append(f"\n### `{name}`\n\n**{entry['signature']}**\n\n{entry['description']}\n\n")
            sections.append(f"```jps\n{entry['example']}\n```\n\n")
            sections.append(f"**{'Resultado' if spanish else 'Output'}:** `{entry['output']}`\n")
    return "".join(sections)


def main():
    refdir = AI / "reference"
    refdir.mkdir(parents=True, exist_ok=True)
    (refdir / "language.es.md").write_text(language_reference(), encoding="utf-8")
    for language in ("en", "es"):
        (refdir / f"functions.{language}.md").write_text(function_reference(language), encoding="utf-8")


if __name__ == "__main__":
    main()
