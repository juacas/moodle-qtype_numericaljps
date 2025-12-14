/**
 * JPScript Monaco Editor Module.
 * Provides a configured Monaco editor instance for JPScript language.
 *
 */
/* global monaco */
define('jpscriptEditor', function(){
  'use strict';
  const JPSCRIPT_KEYWORDS = ['func','function','global','return','if','else','while','for','foreach','print','halt', 'unset'];
  /**
   * Create and configure a Monaco editor instance for JPScript.
   * @param {string} containerId - The ID of the container element.
   * @param {string} initialCode - The initial code to load into the editor.
   * @param {Function} onBreakpointToggle - Callback when a breakpoint is toggled.
   * @param {Array} functionList - List of functions for autocomplete (optional).
   * @returns {*} - The created Monaco editor instance.
   */
  function createEditor(containerId, initialCode, onBreakpointToggle, functionList=[]){
    if(!monaco || !monaco.editor){
      //console.error('Monaco not ready');
      return null;
    }

    // Register language
    monaco.languages.register({ id:'jpscript' });

    // Tokenizer
    monaco.languages.setMonarchTokensProvider('jpscript',{
      keywords: JPSCRIPT_KEYWORDS,
      operators:['=','+','-','*','/','%','==','!=','<','<=','>','>=','&&','||','!'],
      tokenizer:{
        root:[
          [/\b(?:func|function|global|return|if|else|while|for|foreach|print|halt|unset)\b/,'keyword'],
          [/[{}()\[\]]/,'@brackets'],
          [/[:]/,'delimiter'],
          [/[a-zA-Z_][a-zA-Z0-9_]*/,'identifier'],
          [/"/,'string','string_d'],
          [/'/,'string','string_s'],
          [/\d*\.\d+(?:[eE][+\-]?\d+)?|\d+\.\d*(?:[eE][+\-]?\d+)?|\d+(?:[eE][+\-]?\d+)?/,'number'],
          [/\/\/.*$/,'comment'],
          [/#.*$/,'comment'],
          [/!=|==|<=|>=|&&|\|\||[=+\-*\/%<>!]/,'operator'],
          [/,|;|\./,'delimiter']
        ],
        string_d:[ [/[^"\\]+/,'string'], [/\\./,'string.escape'], [/"/,'string','@pop'] ],
        string_s:[ [/[^'\\]+/,'string'], [/\\./,'string.escape'], [/'/,'string','@pop'] ]
      }
    });

    // Themes
    monaco.editor.defineTheme('jpscript-dark',{
      base:'vs-dark',
      inherit:true,
      rules:[
        { token:'keyword', foreground:'4FC1FF', fontStyle:'bold' }
      ],
      colors:{ 'editor.background':'#1e1e1e' }
    });

    monaco.editor.defineTheme('jpscript-light',{
      base:'vs',
      inherit:true,
      rules:[
        { token:'keyword', foreground:'0d65b5', fontStyle:'bold' }
      ],
      colors:{ 'editor.background':'#ffffff' }
    });

    // Apply stored theme
    const stored = localStorage.getItem('jpsTheme') || 'dark';
    monaco.editor.setTheme(stored==='light'?'jpscript-light':'jpscript-dark');
    if(stored==='light') {document.body.classList.add('light'); }

    // Create editor instance
    const editor = monaco.editor.create(document.getElementById(containerId),{
      value: initialCode,
      language:'jpscript',
      automaticLayout:true,
      minimap:{enabled:true},
      fontSize:13,
      lineNumbers:'on',
      glyphMargin: false
    });

    // Keyboard shortcut: Ctrl/Cmd + Alt + P inserts π
    const KeyP = (monaco.KeyCode && (monaco.KeyCode.KeyP ?? monaco.KeyCode.KEY_P)) || 0x19; // fallback if needed
    /**
     * Create a keybinding for Ctrl/Cmd + Alt + P.
     * @returns
     */
    function combineKeys() {
      // eslint-disable-next-line no-bitwise
      return monaco.KeyMod.CtrlCmd | monaco.KeyMod.Alt | KeyP;
    }
    const piKeybinding = combineKeys();
    editor.addAction({
      id: 'insert-pi',
      label: 'Insert π',
      keybindings: [ piKeybinding ],
      contextMenuGroupId: 'navigation',
      run: (ed) => {
        const sel = ed.getSelection();
        ed.executeEdits('insert-pi', [{ range: sel, text: 'π', forceMoveMarkers: true }]);
        ed.focus();
      }
    });

    // Click on line numbers for breakpoint toggle
    editor.onMouseDown(e => {
      const target = e.target;
      if (target.type === monaco.editor.MouseTargetType.GUTTER_LINE_NUMBERS) {
        const lineNumber = target.position.lineNumber;
        if(onBreakpointToggle) { onBreakpointToggle(lineNumber); }
      }
    });

    // Autocomplete provider
    setupAutoComplete(functionList);

    return editor;
  }
  /**
   * Configure autocomplete for the editor.
   * @param {Array} functionList - List of functions for autocomplete (optional).
   */
  function setupAutoComplete(functionList = []){
    /**
     * Build symbol index from source code.
     * @param {*} source
     * @returns
     */
    function buildSymbolIndex(source){
      const identifiers = new Set();
      const functions   = new Set();
      const objAttrs    = new Map();

      const idRegex   = /\b[A-Za-z_][.A-Za-z0-9_]*\b/g;
      const funcRegex = /\b(?:func|function)\s+([A-Za-z_][A-Za-z0-9_]*)/g;
      let m;

      while((m = idRegex.exec(source))){
        const id = m[0];
        if(!JPSCRIPT_KEYWORDS.includes(id)) { identifiers.add(id); }
      }

      while((m = funcRegex.exec(source))){
        functions.add(m[1]);
      }

      const chainRegex = /\b([A-Za-z_]\w*(?:\.[A-Za-z_]\w*)*)\s*\.\s*([A-Za-z_]\w*)(?=\s|;|,|\)|$)/g;
      while((m = chainRegex.exec(source))){
        const parentPath = m[1];
        const attr       = m[2];

        if(JPSCRIPT_KEYWORDS.includes(attr)) { continue; }

        const matchStart = m.index;
        const matchEnd = chainRegex.lastIndex;
        const matchText = source.slice(matchStart, matchEnd);
        if(matchText.includes('\n')) { continue; }

        if(!objAttrs.has(parentPath)) { objAttrs.set(parentPath, new Set()); }
        objAttrs.get(parentPath).add(attr);

        const parts = parentPath.split('.');
        if(parts.length === 1){
          const topObj = parts[0];
          if(!JPSCRIPT_KEYWORDS.includes(attr)){
            if(!objAttrs.has(topObj)) { objAttrs.set(topObj, new Set()); }
            objAttrs.get(topObj).add(attr);
          }
        } else if(parts.length > 1){
          for(let i = 0; i < parts.length - 1; i++){
            const parentKey = parts.slice(0, i + 1).join('.');
            const childKey = parts[i + 1];
            if(!JPSCRIPT_KEYWORDS.includes(childKey)){
              if(!objAttrs.has(parentKey)) { objAttrs.set(parentKey, new Set()); }
              objAttrs.get(parentKey).add(childKey);
            }
          }
        }
      }

      const assignRegex = /\b([A-Za-z_]\w*)\s*=\s*\{/g;
      while((m = assignRegex.exec(source))){
        const rootName = m[1];
        const startPos = assignRegex.lastIndex - 1;
        const endPos   = findMatchingBrace(source, startPos);
        if(endPos === -1) {continue;}
        parseObjectBody(source.slice(startPos+1, endPos), rootName, objAttrs);
      }

      return { identifiers, functions, objAttrs };
    }

    /**
     * Find the matching closing brace for an opening brace in the source code.
     * @param {*} src
     * @param {*} openIndex
     * @returns
     */
    function findMatchingBrace(src, openIndex){
      let depth=0;
      for(let i=openIndex; i<src.length; i++){
        const ch = src[i];
        if(ch === '{') { depth++; }
        else if(ch === '}'){
          depth--;
          if(depth===0) {return i;}
        }
      }
      return -1;
    }
    /**
     *
     * @param {*} body
     * @param {*} currentPath
     * @param {*} objAttrs
     */
    function parseObjectBody(body, currentPath, objAttrs){
      const keyRegex = /([A-Za-z_]\w*)\s*:/g;
      let m;
      while((m = keyRegex.exec(body))){
        const key = m[1];
        if(JPSCRIPT_KEYWORDS.includes(key)) { continue; }

        if(!objAttrs.has(currentPath)) { objAttrs.set(currentPath, new Set()); }
        objAttrs.get(currentPath).add(key);

        let idx = keyRegex.lastIndex;
        while(idx < body.length && /\s/.test(body[idx])) { idx++; }
        if(body[idx] === '{'){
          const subStart = idx;
          const subEnd = findMatchingBrace(body, subStart);
          if(subEnd !== -1){
            const inner = body.slice(subStart+1, subEnd);
            parseObjectBody(inner, currentPath + '.' + key, objAttrs);
          }
        }
      }
    }

    monaco.languages.registerCompletionItemProvider('jpscript',{
      triggerCharacters:['.'],
      provideCompletionItems:(model, position)=>{
        const source = model.getValue();
        const { identifiers, functions, objAttrs } = buildSymbolIndex(source);
        // Add tunctions from functionList.
        functionList.forEach(fn=>{
          identifiers.add(fn);
          functions.add(fn);
        });
        const lineText = model.getLineContent(position.lineNumber);
        const left = lineText.slice(0, position.column - 1);

        const chainMatch = /([A-Za-z_]\w*(?:\.[A-Za-z_]\w*)*)\.$/.exec(left);
        let objectPath = null;
        if(chainMatch){
          objectPath = chainMatch[1];
        }

        const suggestions = [];

        if(objectPath){
          if(objAttrs.has(objectPath)){
            objAttrs.get(objectPath).forEach(attr=>{
              suggestions.push({
                label: attr,
                kind: monaco.languages.CompletionItemKind.Property,
                insertText: attr,
                detail: `prop of ${objectPath}`
              });
            });
            return { suggestions };
          } else {
            return { suggestions: [] };
          }
        }

        identifiers.forEach(id=>{
          suggestions.push({
            label:id,
            kind: functions.has(id) ? monaco.languages.CompletionItemKind.Function : monaco.languages.CompletionItemKind.Variable,
            insertText:id
          });
        });
        return { suggestions };
      }
    });

    // Autocomplete for π when typing "pi"
    monaco.languages.registerCompletionItemProvider('jpscript',{
      triggerCharacters:['p','P','π'],
      provideCompletionItems:(model, position)=>{
        const word = model.getWordUntilPosition(position);
        const text = word.word || '';
        const range = new monaco.Range(position.lineNumber, word.startColumn, position.lineNumber, word.endColumn);

        // Offer π if prefix looks like "p" or "pi" (case-insensitive), or directly suggest π.
        if (/^p(i)?$/i.test(text) || text === '' || text === 'π') {
          return {
            suggestions: [{
              label: 'π',
              kind: monaco.languages.CompletionItemKind.Constant,
              insertText: 'π',
              range,
              detail: 'Pi constant (π). Type "pi" or use Ctrl/Cmd+Alt+P.',
              filterText: 'pi',
              sortText: '0000π'
            }]
          };
        }
        return { suggestions: [] };
      }
    });
  }
  /**
   * Configure the editor theme dark/light.
   * @param {*} themeName
   */
  function setTheme(themeName){
    const isLight = themeName === 'light';
    monaco.editor.setTheme(isLight ? 'jpscript-light' : 'jpscript-dark');
    document.body.classList.toggle('light', isLight);
    localStorage.setItem('jpsTheme', themeName);
  }

  return {
    createEditor,
    setTheme,
    KEYWORDS: JPSCRIPT_KEYWORDS
  };
});