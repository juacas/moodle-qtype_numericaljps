Third-party JavaScript distributed by qtype_numericaljps
========================================================

The authoritative inventory is ../thirdpartylibs.xml. Files in this directory
are unmodified production distributions unless stated below. They are loaded at
runtime and are not installed through Composer or npm on a Moodle site.

Monaco Editor
-------------
Source: https://github.com/microsoft/monaco-editor
Build: upstream AMD distribution, copied into javascript/monaco.
Version: 0.57.0, the latest stable release available on 18 November 2026.
Local security patch: the bundled DOMPurify implementation is removed from
editor-BdtEMBbM.js and Monaco is wired to the shared DOMPurify 3.4.18 build in
javascript/dompurify. monacoLoader loads and verifies that version before
loading Monaco. This keeps the stable Monaco release while using the fixed
sanitizer; do not restore the sanitizer copy bundled in Monaco 0.57.0.
License: MIT; see monaco/LICENSE and monaco/ThirdPartyNotices.txt.

DOMPurify
---------
Source: https://github.com/cure53/DOMPurify
File: javascript/dompurify/purify.min.js, official 3.4.18 browser distribution.
Local change: AMD registration is disabled so the UMD distribution exposes
window.DOMPurify for Monaco's patched AMD bundle.
License: Apache 2.0 and MPL 2.0; see javascript/dompurify/LICENSE*.

React Chart Editor
------------------
Source: https://github.com/plotly/react-chart-editor
Build: the browser bundle is produced by the source project in charteditor.
Local changes: integration adapters live in amd/src and are not part of the
third-party bundle.
License notices: plotly-chart-editor.bundle.js.LICENSE.txt.

D3.js
-----
Source: https://github.com/d3/d3/releases/tag/v7.9.0
File: d3.min.js, official minified distribution.
License: ISC; see d3.min.js.LICENSE.txt.

Math.js
-------
Source: https://github.com/josdejong/mathjs
File: math.min.js, official browser distribution.
License: Apache License 2.0; see math.js.LICENSE.txt.

Plotly.js
---------
Source: https://github.com/plotly/plotly.js/releases/tag/v2.27.0
File: plotly-2.27.0.min.js, official minified distribution.
License: MIT; see plotly-2.27.0.min.js.LICENSE.txt.

To update a library, update the file, version and repository in
thirdpartylibs.xml, preserve its license notices, run Moodle JavaScript checks,
and exercise the plot/editor manual tests documented in docs/MANUAL_TESTS.md.
