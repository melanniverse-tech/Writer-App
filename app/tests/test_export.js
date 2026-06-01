const assert = require('assert');
const utils = require('../utils.js');

function exportMarkdown(editorContent, title, mode){
  const pf = utils.parseFrontmatter(editorContent);
  if(mode === 'merge'){
    const existing = pf ? pf.obj : {};
    existing.title = title || existing.title || 'Untitled';
    existing.updated = (new Date()).toISOString();
    const fm = utils.buildFrontmatter(existing);
    if(pf){
      return fm + editorContent.slice(pf.end);
    } else {
      return fm + '\n' + editorContent;
    }
  } else {
    const fm = utils.buildFrontmatter({title: title || 'Untitled', updated: (new Date()).toISOString()});
    if(pf){
      return fm + editorContent.slice(pf.end);
    } else {
      return fm + '\n' + editorContent;
    }
  }
}

function testMergePreservesKeys(){
  const orig = '---\ntitle: "Old"\ntags: "x,y"\n---\n# Hello\nBody';
  const out = exportMarkdown(orig, 'New Title', 'merge');
  const pf = utils.parseFrontmatter(out);
  assert(pf, 'Frontmatter present');
  assert.strictEqual(pf.obj.title, 'New Title');
  assert.strictEqual(pf.obj.tags, 'x,y');
  assert(pf.obj.updated, 'updated present');
}

function testReplaceRemovesOtherKeys(){
  const orig = '---\ntitle: "Old"\ntags: "x,y"\n---\n# Hello\nBody';
  const out = exportMarkdown(orig, 'Replaced', 'replace');
  const pf = utils.parseFrontmatter(out);
  assert(pf, 'Frontmatter present');
  assert.strictEqual(pf.obj.title, 'Replaced');
  assert(!pf.obj.tags, 'tags removed');
  assert(pf.obj.updated, 'updated present');
}

function testMergeCreatesWhenMissing(){
  const orig = '# No frontmatter\nContent';
  const out = exportMarkdown(orig, 'NewDoc', 'merge');
  const pf = utils.parseFrontmatter(out);
  assert(pf, 'Frontmatter created');
  assert.strictEqual(pf.obj.title, 'NewDoc');
}

function run(){
  testMergePreservesKeys();
  testReplaceRemovesOtherKeys();
  testMergeCreatesWhenMissing();
  console.log('OK - export tests passed');
}

run();
