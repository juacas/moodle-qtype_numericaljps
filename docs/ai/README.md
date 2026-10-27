# Numerical JPScript AI reference pack

**JPScript — JavaScript for Problem Scripting.** A JavaScript-like scripting language interpreted securely in PHP for generating parametric Moodle questions.

This Markdown pack is the explicit, versionable reference set for AI systems that author Numerical JPScript and majpscript activities. Each file is readable on its own and links to its source or companion material.

## Source of truth

- [JPScript language reference in Spanish](reference/language.es.md) is generated from the language section of the plugin's [README.es.md](https://github.com/juacas/moodle-qtype_numericaljps/blob/main/README.es.md). Regenerate it with `python3 docs/ai/generate_reference.py`.
- [Built-in functions in English](reference/functions.en.md) and [Spanish](reference/functions.es.md) are generated from `JPScript/FunctionPackages/manifest.json` and each installed package's `help.en.json` / `help.es.json`. Regenerate them with the same command.
- [The authoring skill](SKILL.md) describes the workflow and its required response format. It links to each specific reference file with full repository URLs.
- [Examples](examples/) provide the complete scripts, plot definitions, data attachments and question text needed to reproduce the demonstrated activities.
- The root README in [English](https://github.com/juacas/moodle-qtype_numericaljps/blob/main/README.md) and [Spanish](https://github.com/juacas/moodle-qtype_numericaljps/blob/main/README.es.md), [MathPlot reference](https://github.com/juacas/moodle-qtype_numericaljps/blob/main/docs/mathplotWidget.md), [Plotly notes](https://github.com/juacas/moodle-qtype_numericaljps/blob/main/docs/plotly.md), and the [majpscript guide](https://juacas.github.io/moodle-qtype_numericaljps/majpscript.html) add broader language, renderer and Cloze details.

When working from a checkout, use that branch's files. Public links in `SKILL.md` target `main` and are intended for users who do not have the repository locally. Function signatures and outputs must match the installed plugin's catalogs.

## Complete examples

- [Coordinated RLC quiz with majpscript](examples/coordinated-rlc-quiz.md): one reproducible context shared by three progressive questions, with analytical MathPlot functions.
- [CSV signal analysis](examples/csv-signal.md): attachment, JPScript loading, MathPlot definition and question text in one self-contained tutorial.

The website builder copies this directory into its downloadable skill bundle. Edit these source files here, not the generated website copy.
