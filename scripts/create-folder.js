#!/usr/bin/env node
const fs = require('fs');
const path = require('path');

const name = process.argv[2];
if(!name){
  console.error('Usage: node scripts/create-folder.js <folder-name>');
  process.exit(1);
}

const dir = path.join(process.cwd(), name);
if(fs.existsSync(dir)){
  console.error('Folder already exists:', dir);
  process.exit(1);
}

fs.mkdirSync(dir, {recursive:true});
fs.writeFileSync(path.join(dir, '.gitkeep'), '');
console.log('Created folder:', dir);
