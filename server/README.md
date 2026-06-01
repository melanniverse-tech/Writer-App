Writer-App server

This is a minimal Express + SQLite server used for optional remote persistence of app state, backups, and imported files.

Install

```
npm install
```

Run

```
npm run server
```

API
- `GET /api/state` — returns stored app state (JSON) or null
- `POST /api/state` — accepts JSON body with app state, stores/replaces it
- `GET /api/backups` — returns list of backups
- `POST /api/backups` — accepts `{timestamp, state}` to store a backup
- `GET /api/imported` — returns list of imported files
- `POST /api/imported` — accepts `{filename,title,content}` to store an imported file
