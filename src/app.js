import * as pdfjs from 'pdfjs-dist';
import worker from 'pdfjs-dist/build/pdf.worker.min.mjs?url';
import {fields,parseCsv,pdfLines,mapRows,warnings,exportCsv,exportExceptions,skipPdfPageHeaders,prepareExceptionImport,PROFILE_STORAGE_KEY,validateMappingProfile,parseMappingProfiles,validatePdfPositions,positionedPdfLines,mergePdfDescriptionContinuations} from './model.js';
import {BRAND_KEY,DEFAULT_BRAND,readBranding,saveBranding,brandFilename} from './branding.js';
import './style.css';
pdfjs.GlobalWorkerOptions.workerSrc=worker;
const $=id=>document.getElementById(id);let raw=[],rows=[],busy=false,generation=0,sourceIsPdf=false,workspaceId='',pendingCorrections=[],previewPdf=null,previewTask=null,previewRender=null,previewRequest=0,pdfTextPages=[];
let activeBrand=readBranding(localStorage);
function applyBranding(brand){
 activeBrand=brand;
 document.title=brand.name;
 $('brand-name').textContent=brand.name;
 $('brand-input-name').value=brand.name;
 $('brand-input-color').value=brand.accent;
 document.documentElement.style.setProperty('--customer-accent',brand.accent);
 const logo=$('brand-logo');logo.hidden=!brand.logo;
 if(brand.logo)logo.src=brand.logo;else logo.removeAttribute('src');
 // SVG icon uses only validated color and static markup; no uploaded SVGs.
 const svg='<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><rect width="64" height="64" rx="12" fill="'+brand.accent+'"/><text x="32" y="45" text-anchor="middle" font-family="sans-serif" font-size="40" fill="#101c2b">'+brand.name.slice(0,1).replace(/[<&"'\\]/g,'')+'</text></svg>';
 $('brand-favicon').href='data:image/svg+xml,'+encodeURIComponent(svg);
}
applyBranding(activeBrand);
$('brand-save').onclick=async()=>{
 try{
  const input=$('brand-input-logo'),file=input.files[0];
  let logo=activeBrand.logo;
  if(file){
   if(file.size>300*1024||!['image/png','image/jpeg','image/webp'].includes(file.type))throw Error('Logo must be PNG, JPEG, or WebP and at most 300 KB.');
   const bytes=new Uint8Array(await file.arrayBuffer());
   // Check file signature, not merely the browser-provided MIME type.
   const png=bytes.length>=8&&[137,80,78,71,13,10,26,10].every((b,i)=>bytes[i]===b);
   const jpg=bytes.length>=3&&bytes[0]===255&&bytes[1]===216&&bytes[2]===255;
   const webp=bytes.length>=12&&String.fromCharCode(...bytes.slice(0,4))==='RIFF'&&String.fromCharCode(...bytes.slice(8,12))==='WEBP';
   if(!(file.type==='image/png'&&png||file.type==='image/jpeg'&&jpg||file.type==='image/webp'&&webp))throw Error('Logo file contents do not match its image type.');
   const data=Array.from(bytes,byte=>String.fromCharCode(byte)).join('');
   logo='data:'+file.type+';base64,'+btoa(data);
  }
  const next=saveBranding(localStorage,{name:$('brand-input-name').value,accent:$('brand-input-color').value,logo});
  applyBranding(next);input.value='';
  $('brand-status').textContent='Branding saved on this browser. No supplier files or product data were stored.';
 }catch(e){$('brand-status').textContent='Branding not saved: '+e.message;}
};
$('brand-reset').onclick=()=>{
 try{localStorage.removeItem(BRAND_KEY);applyBranding({...DEFAULT_BRAND});$('brand-input-logo').value='';$('brand-status').textContent='Default branding restored on this browser.';}
 catch(e){$('brand-status').textContent='Could not reset branding: '+e.message;}
};
function tell(s){$('status').textContent=s;}

function sourceFormat(){return sourceIsPdf?'pdf':'csv';}
function currentColumns(){return Math.max(4,...raw.map(r=>r.cells.length));}
function readPositions(){return validatePdfPositions(['pdf-start-sku','pdf-start-description','pdf-start-price','pdf-start-unit'].map(id=>Number($(id).value))); }
function usePositionedColumns(){return sourceIsPdf&&$('pdf-position-mode').checked;}
function rebuildPdfRows(){
 if(!sourceIsPdf)return;
 raw=pdfTextPages.flatMap(({items,page})=>{
  const extracted=usePositionedColumns()?positionedPdfLines(items,page,readPositions()):pdfLines(items,page);
  return usePositionedColumns()&&$('merge-descriptions').checked?mergePdfDescriptionContinuations(extracted):extracted;
 });
 if(raw.length>501)throw Error('Too many extracted rows.');
 const count=Math.max(4,...raw.map(r=>r.cells.length));
 for(const field of fields){
  const select=$('map-'+field),previous=Number(select.value);select.replaceChildren();
  for(let i=0;i<count;i++){
   const opt=document.createElement('option');opt.value=String(i);opt.textContent='Column '+(i+1)+' — '+(raw[0]?.cells[i]||'empty').slice(0,35);select.append(opt);
  }
  select.value=String(Math.min(previous,count-1));
 }
}
function currentMapping(){return Object.fromEntries(fields.map(f=>[f,Number($('map-'+f).value)]));}
function listProfiles(){
 try{return parseMappingProfiles(localStorage.getItem(PROFILE_STORAGE_KEY));}
 catch(e){$('profile-status').textContent='Saved profiles could not be read: '+e.message;return null;}
}
function refreshProfiles(){
 const select=$('profile-select');select.replaceChildren();
 const blank=document.createElement('option');blank.value='';blank.textContent='Choose a saved profile';select.append(blank);
 const profiles=listProfiles();if(!profiles)return;
 for(const profile of profiles){
  const option=document.createElement('option');option.value=profile.name;option.textContent=profile.name+' ('+profile.format.toUpperCase()+')';
  option.disabled=profile.format!==sourceFormat();select.append(option);
 }
}
function storeProfiles(profiles){
 try{localStorage.setItem(PROFILE_STORAGE_KEY,JSON.stringify(profiles));refreshProfiles();return true;}
 catch(e){$('profile-status').textContent='Could not save profiles on this device: '+e.message;return false;}
}

function clearPending(){pendingCorrections=[];$('correction-preview').hidden=true;$('correction-file').value='';$('correction-status').textContent='';}

function resetPdfPreview(){previewRequest++;if(previewRender){previewRender.cancel();previewRender=null;}if(previewTask){previewTask.destroy().catch(()=>{});previewTask=null;}previewPdf=null;$('pdf-preview').hidden=true;$('pdf-canvas').width=0;$('pdf-canvas').height=0;$('pdf-page').textContent='';}
async function renderSourcePage(pageNumber){if(!previewPdf)return;const n=Math.max(1,Math.min(previewPdf.numPages,Number(pageNumber)||1));const request=++previewRequest;if(previewRender){previewRender.cancel();previewRender=null;}$('pdf-page').textContent='Loading page '+n+' of '+previewPdf.numPages+'…';try{const page=await previewPdf.getPage(n);if(request!==previewRequest)return;const viewport=page.getViewport({scale:1});const maxWidth=Math.max(240,Math.min(680,$('pdf-canvas').parentElement.clientWidth-16));const scale=Math.min(1.7,maxWidth/viewport.width);const finalViewport=page.getViewport({scale});const canvas=$('pdf-canvas');canvas.width=Math.ceil(finalViewport.width);canvas.height=Math.ceil(finalViewport.height);previewRender=page.render({canvasContext:canvas.getContext('2d'),viewport:finalViewport});await previewRender.promise;if(request!==previewRequest)return;$('pdf-page').textContent='Page '+n+' of '+previewPdf.numPages;$('pdf-prev').disabled=n===1;$('pdf-next').disabled=n===previewPdf.numPages;$('pdf-preview').dataset.page=String(n);}catch(e){if(e?.name!=='RenderingCancelledException'&&request===previewRequest)$('pdf-page').textContent='Could not display page '+n;}finally{if(request===previewRequest)previewRender=null;}}
function clear(){resetPdfPreview();$('profile-controls').hidden=true;$('profile-status').textContent='';clearPending();workspaceId='';generation++;raw=[];rows=[];pdfTextPages=[];sourceIsPdf=false;$('merge-descriptions').checked=false;$('pdf-position-mode').checked=false;$('pdf-position-controls').hidden=true;$('skip-headers').checked=false;$('header-control').hidden=true;$('review').hidden=true;$('rows').replaceChildren();$('mapping').replaceChildren();$('file').value='';tell('Workspace cleared. No data was stored.');}
function load(data){workspaceId=crypto.randomUUID();clearPending();if(data.length>501)throw Error('Maximum 500 rows plus a header.');raw=data;const n=Math.max(4,...data.map(r=>r.cells.length));$('mapping').replaceChildren();fields.forEach((f,i)=>{const label=document.createElement('label');label.textContent=f;const select=document.createElement('select');select.id='map-'+f;for(let j=0;j<n;j++){const opt=document.createElement('option');opt.value=j;opt.textContent='Column '+(j+1)+' — '+(data[0]?.cells[j]||'empty').slice(0,35);select.append(opt);}select.value=i;label.append(select);$('mapping').append(label);});$('review').hidden=false;$('profile-controls').hidden=false;refreshProfiles();apply();}
function apply(){
 try{
  if(sourceIsPdf)rebuildPdfRows();
 }catch(e){$('pdf-position-status').textContent='PDF positions not applied: '+e.message;return;}
 $('pdf-position-status').textContent=usePositionedColumns()?'Using PDF X-coordinate boundaries; verify every extracted product.':'';
 clearPending();workspaceId=crypto.randomUUID();const selected=sourceIsPdf&&$('skip-headers').checked?skipPdfPageHeaders(raw):raw;rows=mapRows(selected,Object.fromEntries(fields.map(f=>[f,Number($('map-'+f).value)])));render();tell('Rows loaded below. Check column mapping, review SKUs and prices, verify products, then download reviewed CSV.');}
function summary(){const good=rows.filter(r=>r.verified&&!warnings(r,rows).length).length;$('summary').textContent=rows.length+' extracted rows · '+good+' verified and valid · '+(rows.length-good)+' needing attention';$('download').disabled=!good;}
function render(){const tbody=$('rows');tbody.replaceChildren();for(const row of rows){const tr=document.createElement('tr');const td=document.createElement('td');const check=document.createElement('input');check.type='checkbox';check.checked=row.verified;check.setAttribute('aria-label','Verify '+row.source+' '+row.id);check.onchange=()=>{clearPending();row.verified=check.checked;summary();};td.append(check);tr.append(td);for(const f of fields){const cell=document.createElement('td');const input=document.createElement('input');input.value=row[f];input.setAttribute('aria-label',f+' '+row.id);input.onchange=()=>{clearPending();row[f]=input.value;row.verified=false;render();};cell.append(input);tr.append(cell);}const source=document.createElement('td');source.textContent=row.source;if(previewPdf&&/^page \d+$/.test(row.source)){const go=document.createElement('button');go.type='button';go.className='source-link';go.textContent='View page';go.setAttribute('aria-label','View source '+row.source+' for row '+row.id);go.onclick=()=>renderSourcePage(Number(row.source.slice(5)));source.append(go);}tr.append(source);const warning=document.createElement('td');warning.textContent=warnings(row,rows).join('; ');tr.append(warning);const removeCell=document.createElement('td');const remove=document.createElement('button');remove.textContent='Remove';remove.setAttribute('aria-label','Remove row '+row.id);remove.onclick=()=>{clearPending();rows=rows.filter(r=>r.id!==row.id);render();};removeCell.append(remove);tr.append(removeCell);tbody.append(tr);}summary();}
async function choose(file){if(!file||busy)return;resetPdfPreview();clearPending();busy=true;const run=++generation;$('review').hidden=true;rows=[];raw=[];tell('Reading locally…');let pdf,loadingTask;try{if(file.size>10*1024*1024)throw Error('File exceeds 10 MB.');let data;if(file.name.toLowerCase().endsWith('.csv')){data=parseCsv(await file.text());}else if(file.name.toLowerCase().endsWith('.pdf')){loadingTask=pdfjs.getDocument({data:new Uint8Array(await file.arrayBuffer()),isEvalSupported:false});pdf=await loadingTask.promise;if(pdf.numPages>20)throw Error('PDF exceeds the 20-page pilot limit.');data=[];pdfTextPages=[];for(let n=1;n<=pdf.numPages;n++){if(run!==generation)return;const page=await pdf.getPage(n);const items=(await page.getTextContent()).items;pdfTextPages.push({items,page:n});data.push(...pdfLines(items,n));if(data.length>501)throw Error('Too many extracted rows. Choose a smaller PDF.');}if(!data.length)throw Error('No readable text found. Scanned PDFs need OCR and are not supported.');}else throw Error('Choose a .pdf or .csv file.');if(run===generation){sourceIsPdf=file.name.toLowerCase().endsWith('.pdf');$('pdf-position-controls').hidden=!sourceIsPdf;$('header-control').hidden=!sourceIsPdf;if(sourceIsPdf){previewPdf=pdf;previewTask=loadingTask;loadingTask=null;$('pdf-preview').hidden=false;$('pdf-prev').disabled=true;$('pdf-next').disabled=pdf.numPages===1;renderSourcePage(1);}load(data);}}catch(e){if(run===generation)tell('Unable to load: '+e.message);}finally{if(loadingTask)await loadingTask.destroy();busy=false;}}
function download(data,name,exceptions=false){const blob=new Blob([exceptions?exportExceptions(data,rows,workspaceId):exportCsv(data)],{type:'text/csv;charset=utf-8'});const url=URL.createObjectURL(blob);const a=document.createElement('a');a.href=url;a.download=brandFilename(activeBrand.name,name);a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);tell(name+' downloaded. Open it in a spreadsheet editor and match its columns to your inventory import format. This converter does not update inventory.');}
$('file').onchange=()=>choose($('file').files[0]);$('clear').onclick=clear;$('apply').onclick=apply;$('skip-headers').onchange=apply;
$('sample').onclick=()=>{if(busy)return;clear();load(parseCsv('RV-001,Water filter,19.95,each\nRV-002,Hose adapter,8.50,pack of 2'));tell('Two fictional sample products loaded below. Verify their values, check Verified?, then download reviewed CSV.');$('review').scrollIntoView({behavior:'smooth',block:'start'});};
$('download').onclick=()=>download(rows.filter(r=>r.verified&&!warnings(r,rows).length),'reviewed-catalog.csv');
$('exceptions').onclick=()=>download(rows.filter(r=>!r.verified||warnings(r,rows).length),'needs-review.csv',true);

$('correction-file').onchange=async()=>{
 const file=$('correction-file').files[0];
 clearPending();
 if(!file)return;
 try{
  if(file.size>10*1024*1024)throw Error('Corrections CSV exceeds 10 MB.');
  const changes=prepareExceptionImport(await file.text(),rows,workspaceId);
  if(!changes.length){$('correction-status').textContent='No product changes found. Edit SKU, description, price, or unit in the exceptions CSV, save it, then choose the file again.';return;}
  pendingCorrections=changes;
  const body=$('correction-changes');body.replaceChildren();
  for(const change of changes){
   for(const diff of change.modified){
    const tr=document.createElement('tr');
    for(const value of [String(change.id),change.source,diff.field,diff.before,diff.after]){
     const td=document.createElement('td');td.textContent=value;tr.append(td);
    }
    body.append(tr);
   }
  }
  $('correction-preview').hidden=false;
  $('correction-status').textContent=changes.length+' matching product row(s) will be updated. Review the changes, then select Apply corrections. Nothing has changed yet.';
 }catch(e){$('correction-status').textContent='Corrections not applied: '+e.message;}
};
$('apply-corrections').onclick=()=>{
 if(!pendingCorrections.length)return;
 const changes=pendingCorrections;
 const lookup=new Map(rows.map(r=>[r.id,r]));
 for(const change of changes){
  const row=lookup.get(change.id);
  if(!row)throw Error('Review workspace changed. Export a fresh exceptions file.');
  Object.assign(row,change.next,{verified:false});
 }
 clearPending();render();
 $('correction-status').textContent=changes.length+' row(s) updated. Verification was reset for every changed product. Check warnings and compare corrected SKUs/prices with the source before approving export.';
};
$('cancel-corrections').onclick=()=>{clearPending();$('correction-status').textContent='Correction preview discarded. No products were changed.';};


$('save-profile').onclick=()=>{
 if(!raw.length)return;
 const name=$('profile-name').value.trim();
 try{
  const profile=validateMappingProfile({version:1,name,format:sourceFormat(),mapping:currentMapping(),skipHeaders:sourceIsPdf&&$('skip-headers').checked,...(usePositionedColumns()?{positions:readPositions(),mergeDescriptions:$('merge-descriptions').checked}:{})},currentColumns());
  const profiles=listProfiles();if(!profiles)return;
  if(profiles.some(p=>p.name.toLocaleLowerCase()===profile.name.toLocaleLowerCase()))throw Error('That profile name already exists. Choose another name or delete the old profile.');
  if(profiles.length>=20)throw Error('Maximum 20 profiles. Delete an old profile first.');
  if(storeProfiles([...profiles,profile])){$('profile-select').value=profile.name;$('profile-status').textContent='Saved locally on this device. No catalog contents were stored.';}
 }catch(e){$('profile-status').textContent='Profile not saved: '+e.message;}
};
$('load-profile').onclick=()=>{
 const name=$('profile-select').value;if(!name||!raw.length)return;
 try{
  const profile=listProfiles()?.find(p=>p.name===name);if(!profile)throw Error('Select a saved profile.');
  if(profile.format!==sourceFormat())throw Error('This profile belongs to another file type.');
  const valid=validateMappingProfile(profile,currentColumns());
  $('pdf-position-mode').checked=sourceIsPdf&&Boolean(valid.positions);
  $('merge-descriptions').checked=sourceIsPdf&&Boolean(valid.positions)&&Boolean(valid.mergeDescriptions);
  if(sourceIsPdf&&valid.positions){
   ['pdf-start-sku','pdf-start-description','pdf-start-price','pdf-start-unit'].forEach((id,i)=>$(id).value=String(valid.positions[i]));
  }
  for(const f of fields)$('map-'+f).value=String(valid.mapping[f]);
  $('skip-headers').checked=sourceIsPdf&&valid.skipHeaders;
  apply();
  $('profile-status').textContent='Applied '+valid.name+'. All rows require fresh verification. Review the supplier source before exporting.';
 }catch(e){$('profile-status').textContent='Profile not applied: '+e.message;}
};
$('delete-profile').onclick=()=>{
 const name=$('profile-select').value;if(!name)return;
 const profiles=listProfiles();if(!profiles)return;
 if(storeProfiles(profiles.filter(p=>p.name!==name)))$('profile-status').textContent='Deleted saved profile '+name+'. Catalog rows were not changed.';
};

$('pdf-prev').onclick=()=>renderSourcePage(Number($('pdf-preview').dataset.page||1)-1);
$('pdf-next').onclick=()=>renderSourcePage(Number($('pdf-preview').dataset.page||1)+1);

$('pdf-position-mode').onchange=()=>{if(sourceIsPdf)apply();};
$('apply-positions').onclick=()=>{if(sourceIsPdf){$('pdf-position-mode').checked=true;apply();}};

$('merge-descriptions').onchange=()=>{if(sourceIsPdf&&usePositionedColumns())apply();};
