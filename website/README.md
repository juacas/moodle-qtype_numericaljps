# Numerical JPScript project website

This folder contains the static English website and its Spanish mirror in `es/`.
The pages are generated from the bilingual content in `build.py` and published
by `.github/workflows/pages.yml` to GitHub Pages.
The language reference function tables come from the English and Spanish help
catalogs beside each class in `JPScript/FunctionPackages/`.

To rebuild locally from the plugin root:

```sh
python3 website/build.py
python3 -m http.server --directory website 8000
```

The live MathPlot and Plotly demos load local copies of the plugin's D3, Math.js,
Plotly.js and MathPlotWidget bundles from `assets/vendor/` and `assets/amd/`.
Their third-party license references are in `assets/vendor/NOTICE.txt`.

The screenshots in `assets/images/screenshots/` were captured from the local
Moodle installation using the actual context manager, JPScript IDE, MathPlot
and Plotly editors, and a majpscript Cloze editor and question preview. Both language
versions link to the full-size images. The Moodle interface was set to English
for capture; some example context names, plot labels and question text are in
Spanish because they come from existing demonstration content. The administrator
sequence diagrams are rendered from Mermaid sources in `diagrams/`.

To refresh a screenshot, capture the corresponding interface without changing
or saving the example question, replace its PNG in that directory, and rebuild
the pages. Review each capture before publishing so session details and private
student data do not appear in the public website.
