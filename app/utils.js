(function(){
  function parseFrontmatter(text){
    const m = text.match(/^---\s*\n([\s\S]*?)\n---\s*\n?/);
    if(!m) return null;
    const raw = m[1];
    const start = m.index;
    const end = start + m[0].length;
    const lines = raw.split(/\n/);
    const obj = {};
    lines.forEach(line=>{
      const kv = line.match(/^\s*([^:]+)\s*:\s*(.*)$/);
      if(kv){
        let key = kv[1].trim();
        let val = kv[2].trim();
        if((val.startsWith('"') && val.endsWith('"')) || (val.startsWith("'") && val.endsWith("'"))){
          val = val.slice(1,-1);
        }
        obj[key] = val;
      }
    });
    return {obj, start, end, raw};
  }

  function buildFrontmatter(obj){
    const lines = ['---'];
    for(const k in obj){
      const v = String(obj[k]).replace(/"/g,'\\"');
      lines.push(`${k}: "${v}"`);
    }
    lines.push('---','');
    return lines.join('\n');
  }

  function extractTitleFromMarkdown(text, filename){
    const pf = parseFrontmatter(text);
    if(pf && pf.obj && pf.obj.title) return pf.obj.title;
    const h1 = text.match(/^#\s+(.+)$/m);
    if(h1) return h1[1].trim();
    if(filename) return filename.replace(/\.[^.]+$/,'');
    return 'Untitled';
  }

  if(typeof module !== 'undefined' && module.exports){
    module.exports = {parseFrontmatter, buildFrontmatter, extractTitleFromMarkdown};
  }
  if(typeof globalThis !== 'undefined'){
    globalThis.Utils = globalThis.Utils || {};
    Object.assign(globalThis.Utils, {parseFrontmatter, buildFrontmatter, extractTitleFromMarkdown});
  }
})();
