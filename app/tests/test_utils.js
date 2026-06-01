const assert = require('assert');
const path = require('path');
const utils = require('../utils.js');

function testParseAndBuild(){
  const md = '---\ntitle: "Hello"\ndate: "2026-06-01"\n---\n# Body\nContent here';
  const pf = utils.parseFrontmatter(md);
  assert(pf, 'Frontmatter should parse');
  assert.strictEqual(pf.obj.title, 'Hello');
  assert.strictEqual(pf.obj.date, '2026-06-01');

  const built = utils.buildFrontmatter({title:'X', updated:'2026-06-01'});
  assert(built.includes('title: "X"'));
  assert(built.includes('updated: "2026-06-01"'));
}

function testExtractTitle(){
  const md1 = '---\ntitle: "T1"\n---\nContent';
  assert.strictEqual(utils.extractTitleFromMarkdown(md1,'file.md'),'T1');

  const md2 = '# Heading\nbody';
  assert.strictEqual(utils.extractTitleFromMarkdown(md2,'file.md'),'Heading');

  const md3 = 'no title here';
  assert.strictEqual(utils.extractTitleFromMarkdown(md3,'example.md'),'example');
}

function run(){
  testParseAndBuild();
  testExtractTitle();
  console.log('OK - tests passed');
}

run();
