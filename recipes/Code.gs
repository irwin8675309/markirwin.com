/**
 * Family Recipes Google Apps Script backend.
 * Set ROOT_FOLDER_ID to the ID of the shared family_recipes Drive folder.
 * Deploy as a Web app. See README.md before deployment.
 */
const ROOT_FOLDER_ID = 'PASTE_FAMILY_RECIPES_FOLDER_ID_HERE';
const RECIPES_FOLDER_NAME = 'Recipes';

function doGet(e) {
  try {
    const action = (e.parameter.action || 'list').toLowerCase();
    const result = action === 'ping'
      ? {ok:true, message:'Family Recipes backend is ready'}
      : action === 'list' ? {ok:true, recipes:listRecipes_()} : {ok:false,error:'Unsupported action'};
    return output_(result, e.parameter.callback);
  } catch (err) {
    return output_({ok:false,error:err.message}, e.parameter.callback);
  }
}

function doPost(e) {
  try {
    const p = JSON.parse(e.parameter.payload || '{}');
    if (p.action === 'save') saveRecipe_(p.recipe);
    else if (p.action === 'delete') deleteRecipe_(p.id);
    else throw new Error('Unsupported action');
    return HtmlService.createHtmlOutput('Saved.').setXFrameOptionsMode(HtmlService.XFrameOptionsMode.ALLOWALL);
  } catch (err) {
    return HtmlService.createHtmlOutput('Save failed: ' + err.message).setXFrameOptionsMode(HtmlService.XFrameOptionsMode.ALLOWALL);
  }
}

function listRecipes_() {
  const files = recipesFolder_().getFiles(), rows = [];
  while (files.hasNext()) {
    const f = files.next();
    if (f.getName().toLowerCase().endsWith('.json')) {
      try { rows.push(JSON.parse(f.getBlob().getDataAsString())); } catch (ignored) {}
    }
  }
  return rows.sort((a,b)=>String(a.name||'').localeCompare(String(b.name||'')));
}
function saveRecipe_(r) {
  if (!r || !String(r.name||'').trim() || !r.ingredients || !r.directions) throw new Error('Name, ingredients, and directions are required.');
  const id = r.id || Utilities.getUuid(); r.id = id; r.updatedAt = new Date().toISOString();
  const folder = recipesFolder_(), name = id + '.json', files = folder.getFilesByName(name), body = JSON.stringify(r,null,2);
  if (files.hasNext()) files.next().setContent(body); else folder.createFile(name,body,MimeType.PLAIN_TEXT);
}
function deleteRecipe_(id) {
  if (!id || !/^[a-zA-Z0-9-]+$/.test(id)) throw new Error('Invalid recipe ID.');
  const files = recipesFolder_().getFilesByName(id+'.json'); if(files.hasNext()) files.next().setTrashed(true);
}
function recipesFolder_() {
  if (ROOT_FOLDER_ID.indexOf('PASTE_')===0) throw new Error('Set ROOT_FOLDER_ID in Code.gs first.');
  const root = DriveApp.getFolderById(ROOT_FOLDER_ID), found = root.getFoldersByName(RECIPES_FOLDER_NAME);
  return found.hasNext()?found.next():root.createFolder(RECIPES_FOLDER_NAME);
}
function output_(obj, callback) {
  const json = JSON.stringify(obj);
  if (callback && /^[a-zA-Z_$][0-9a-zA-Z_$]*$/.test(callback))
    return ContentService.createTextOutput(callback+'('+json+');').setMimeType(ContentService.MimeType.JAVASCRIPT);
  return ContentService.createTextOutput(json).setMimeType(ContentService.MimeType.JSON);
}
function setupCheck() {
  const f = recipesFolder_(); Logger.log('Ready: '+f.getName()+' / '+f.getId());
}