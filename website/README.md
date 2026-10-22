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

Interface illustrations are SVG diagrams authored for this guide. They use
English labels on both language versions, as requested.
