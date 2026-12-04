# Family Recipes

A responsive recipe book for `https://markirwin.com/recipes/`. The frontend is hosted by GitHub Pages. Recipe records are stored as individual JSON files in a private/shared Google Drive folder using Google Apps Script.

## Included files
- `index.html` — responsive recipe browser, search, category filters, recipe add/view/edit
- `Code.gs` — Apps Script backend for Drive storage
- `README.md` — setup guide

## Important privacy note
This repository is public. Never commit family recipe data, your Drive folder ID, credentials, or Apps Script deployment secrets here. The Drive folder remains the data store and permission boundary. Share `family_recipes` with each intended user in Google Drive. Only people with access to the folder should be authorized to use the backend. The first version stores text recipes and optional links to existing Drive attachments; direct photo/PDF upload is not implemented yet.

## 1. Add the files to GitHub
Upload these three files into a new `recipes` folder at the root of `irwin8675309/markirwin.com`, preserving the filenames. Do not replace any existing site files.

## 2. Prepare Google Drive
1. Open your `family_recipes` Drive folder.
2. Share it with each family member who should use the app. Give recipe editors Editor access; read-only users Viewer access.
3. Copy the folder ID from the URL: the value after `/folders/`. Keep it private.

## 3. Create the Apps Script backend
1. Sign in to the Google account that has edit access to `family_recipes`.
2. Visit https://script.google.com and create a project named `Family Recipes Backend`.
3. Replace the starter code in `Code.gs` with the contents of this package's `Code.gs`.
4. Replace `PASTE_FAMILY_RECIPES_FOLDER_ID_HERE` with the folder ID from Drive. Do not put that ID in GitHub.
5. Save, select `setupCheck`, and run it. Approve Google Drive access. This creates the `Recipes` subfolder under `family_recipes`.

## 4. Deploy
1. Select Deploy → New deployment → Web app.
2. For a simple family deployment, set **Execute as** to the account that owns/maintains the shared folder. This ensures the script uses that account's Drive access; therefore, anyone who can reach the web app may be able to read/write the recipe store. Do not deploy this way until you are comfortable with the access model and have restricted access to the intended family members.
3. Set access to the narrowest option that includes the intended family Google accounts. If Apps Script offers only a broad public access option, stop and review the access design rather than publishing it publicly.
4. Deploy and copy the URL ending in `/exec`.

**Security caveat:** this MVP is not a production-grade multi-user authorization system. Apps Script web-app identity and Drive permissions are subtle; do not assume that sharing the Drive folder alone authenticates a visitor to the web app. Before inviting the wider family or putting sensitive/private recipes in it, validate the deployment access with a second test Google account and consider adding explicit server-side email allowlisting and role checks.

## 5. Open and connect
1. Wait for GitHub Pages to publish, then open https://markirwin.com/recipes/.
2. Select **Connect library**, paste the Apps Script `/exec` URL, and save.
3. Repeat on each browser/device. The URL is stored in that browser's local storage.

## Current MVP limits
- Text recipe fields and categories; search by name/ingredients/notes/source.
- Add, edit, view recipes; recipe data stored in Drive JSON files.
- Optional link to an attachment already in Drive.
- No direct photo/PDF upload, OCR/import, family roles UI, offline sync, or robust multi-user authorization yet.
- GitHub Pages and Apps Script/Drive have quotas and policies; there is no required paid hosting plan for this basic setup, but quotas apply.
