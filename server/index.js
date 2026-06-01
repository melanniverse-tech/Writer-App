const express = require('express');
const path = require('path');
const fs = require('fs');
const sqlite3 = require('sqlite3').verbose();
const cors = require('cors');

const DB_PATH = path.join(__dirname, 'writer.db');
const app = express();
app.use(cors());
app.use(express.json({limit:'5mb'}));

const db = new sqlite3.Database(DB_PATH);
db.serialize(() => {
  db.run('CREATE TABLE IF NOT EXISTS state(k TEXT PRIMARY KEY, v TEXT)');
  db.run('CREATE TABLE IF NOT EXISTS backups(id INTEGER PRIMARY KEY AUTOINCREMENT, timestamp TEXT, state TEXT)');
  db.run('CREATE TABLE IF NOT EXISTS imported(id INTEGER PRIMARY KEY AUTOINCREMENT, filename TEXT, title TEXT, content TEXT)');
});

app.get('/api/state', (req, res) => {
  db.get('SELECT v FROM state WHERE k = ?', ['state'], (err,row) => {
    if(err) return res.status(500).json({error:err.message});
    if(!row) return res.json(null);
    try { return res.json(JSON.parse(row.v)); } catch(e){ return res.json(null); }
  });
});

app.post('/api/state', (req, res) => {
  const state = req.body;
  const txt = JSON.stringify(state);
  db.run('INSERT OR REPLACE INTO state(k,v) VALUES(?,?)', ['state', txt], function(err){
    if(err) return res.status(500).json({error:err.message});
    res.json({ok:true});
  });
});

app.get('/api/backups', (req, res) => {
  db.all('SELECT id,timestamp,state FROM backups ORDER BY id DESC LIMIT 50', [], (err,rows) => {
    if(err) return res.status(500).json({error:err.message});
    const out = rows.map(r => ({id:r.id,timestamp:r.timestamp,state: JSON.parse(r.state)}));
    res.json(out);
  });
});

app.post('/api/backups', (req, res) => {
  const {timestamp,state} = req.body;
  db.run('INSERT INTO backups(timestamp,state) VALUES(?,?)', [timestamp, JSON.stringify(state)], function(err){
    if(err) return res.status(500).json({error:err.message});
    res.json({ok:true,id:this.lastID});
  });
});

app.get('/api/imported', (req, res) => {
  db.all('SELECT id,filename,title,content FROM imported ORDER BY id DESC', [], (err,rows) => {
    if(err) return res.status(500).json({error:err.message});
    res.json(rows.map(r => ({id:r.id,filename:r.filename,title:r.title,content:r.content}))); 
  });
});

app.post('/api/imported', (req, res) => {
  const {filename,title,content} = req.body;
  db.run('INSERT INTO imported(filename,title,content) VALUES(?,?,?)', [filename,title,content], function(err){
    if(err) return res.status(500).json({error:err.message});
    res.json({ok:true,id:this.lastID});
  });
});

const port = process.env.PORT || 4000;
app.listen(port, () => console.log(`Writer-App server listening on http://localhost:${port}`));
