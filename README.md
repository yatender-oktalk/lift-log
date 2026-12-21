# Lift Log

Offline-first workout tracker (Push / Pull / Legs / Upper) built as a Progressive Web App.
Vanilla HTML/CSS/JS, no build step, no backend. Data lives in `localStorage` on your phone.

## Publish on GitHub Pages

1. Create an **empty public repo** on GitHub (e.g. `lift-log`), without a README.
2. In a terminal, from this folder:
   ```bash
   git init
   git add .
   git commit -m "Lift Log PWA"
   git branch -M main
   git remote add origin https://github.com/<your-username>/lift-log.git
   git push -u origin main
   ```
3. On GitHub: **Settings → Pages → Build and deployment**. Set *Source* to **Deploy from a branch**, branch **main**, folder **/ (root)**, then **Save**.
4. After about a minute the site is live at `https://<your-username>.github.io/lift-log/`.

All paths are relative, so it works under the `/lift-log/` sub-path without changes.

## Install on iPhone

1. Open the URL in **Safari** (it must be Safari).
2. Tap **Share → Add to Home Screen → Add**.
3. Launch it once from the Home Screen **while online**. That caches everything, and from then on it works fully offline.

## Good to know

- **Backups:** the Home Screen app and Safari have separate storage, so use the installed app from the start. Open **Settings → Export Backup** regularly and choose *Save to Files*. Restore with **Import Backup**.
- **Updating the app:** after you push changes, bump `CACHE_VERSION` in `service-worker.js` (`v1` → `v2`). The new version loads the second time you open the app.
- **Timer sound:** iOS ignores web vibration, and the beep is muted by the silent switch. Switch silent mode off to hear it. The timer is time-based, so it stays accurate if you lock the phone.
- **Screen stays on** during a workout (iOS 16.4+).
- **Weights** are stored in kg internally, so switching kg ⇄ lbs never loses precision.
- **Estimated 1RM** uses the Epley formula: `weight × (1 + reps / 30)`.

## Test locally

```bash
python3 -m http.server 8000
# open http://localhost:8000
```

## Regenerate icons

```bash
python3 tools/make_icons.py   # standard library only
```

## Files

| File | Purpose |
|---|---|
| `index.html` | App shell and iOS meta tags |
| `styles.css` | Dark theme, safe-area padding |
| `app.js` | All app logic |
| `manifest.json` | PWA manifest (standalone, icons, theme) |
| `service-worker.js` | Offline cache |
| `icons/` | 192, 512 and 180 (apple-touch) PNG icons |
