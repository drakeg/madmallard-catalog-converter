import {test} from 'node:test';import assert from 'node:assert/strict';import {parseCsv,mapRows,warnings,exportCsv,exportExceptions,pdfLines,skipPdfPageHeaders,prepareExceptionImport,validateMappingProfile,parseMappingProfiles,validatePdfPositions,positionedPdfLines,mergePdfDescriptionContinuations} from '../src/model.js';
test('quoted CSV and duplicate/invalid prices are surfaced',()=>{const raw=parseCsv('sku,description,price,unit\nA,"Filter, blue",12.50,each\nA,Other,free,each');const rows=mapRows(raw.slice(1),{sku:0,description:1,price:2,unit:3});assert.equal(rows[0].description,'Filter, blue');assert.ok(warnings(rows[1],rows).length>=2);});
test('CSV output neutralizes formula cells',()=>{assert.match(exportCsv([{sku:'=SUM(A1)',description:'x',price:'1',unit:'each',source:'page 1'}]),/'=SUM/);});
test('PDF text lines retain page reference and x order',()=>{const rows=pdfLines([{str:'19.95',transform:[1,0,0,1,300,100]},{str:'RV-1',transform:[1,0,0,1,20,100]}],2);assert.deepEqual(rows,[{cells:['RV-1','19.95'],source:'page 2'}]);});

test('exceptions retain reasons and verification status',()=>{const csv=exportExceptions([{sku:'',description:'x',price:'bad',unit:'each',source:'page 1',verified:false}]);assert.match(csv,/review_status/);assert.match(csv,/Missing SKU/);assert.match(csv,/unverified/);});

test('PDF split text runs in one cell are reconstructed without merging columns',()=>{
 const item=(str,x,width,y=100)=>({str,width,transform:[1,0,0,1,x,y]});
 const result=pdfLines([item('Filter',120,30),item('blue',154,22),item('RV-3',20,30),item('19.95',300,30)],1);
 assert.deepEqual(result,[{cells:['RV-3','Filter blue','19.95'],source:'page 1'}]);
});
test('PDF fragments lacking measured widths remain separate rather than guessing',()=>{
 const item=(str,x)=>({str,transform:[1,0,0,1,x,100]});
 assert.deepEqual(pdfLines([item('A',10),item('B',13)],1)[0].cells,['A','B']);
});
test('PDF page ordering and separate adjacent rows remain stable',()=>{
 const item=(str,x,y,width)=>({str,width,transform:[1,0,0,1,x,y]});
 const result=pdfLines([item('Bottom',10,60,36),item('Top',10,100,20),item('Part',33,100,25)],2);
 assert.deepEqual(result,[{cells:['Top Part'],source:'page 2'},{cells:['Bottom'],source:'page 2'}]);
});

test('PDF page header opt-in skips only the first extracted line of each page',()=>{
 const raw=[
  {source:'page 1',cells:['SKU','Price']},
  {source:'page 1',cells:['A','1.00']},
  {source:'page 2',cells:['SKU','Price']},
  {source:'page 2',cells:['B','2.00']},
  {source:'row 1',cells:['CSV','3.00']}
 ];
 assert.deepEqual(skipPdfPageHeaders(raw).map(r=>r.cells[0]),['A','B','CSV']);
 assert.equal(raw.length,5,'source rows must not be mutated');
});
test('header control never drops the only row from unrelated CSV input',()=>{
 assert.deepEqual(skipPdfPageHeaders([{source:'row 1',cells:['SKU']}]),[{source:'row 1',cells:['SKU']}]);
});

test('corrected exceptions match workspace and ID even when SKU changes',()=>{
 const rows=[{id:9,source:'page 2',sku:'BAD',description:'Filter',price:'oops',unit:'each',verified:false}];
 const csv=exportExceptions(rows,rows,'w-1');
 const edited=csv.replace('BAD','FIXED').replace('oops','19.99');
 const changes=prepareExceptionImport(edited,rows,'w-1');
 assert.equal(changes.length,1);assert.equal(changes[0].id,9);
 assert.equal(changes[0].next.sku,'FIXED');assert.equal(changes[0].next.price,'19.99');
 assert.equal(rows[0].sku,'BAD','preview must never mutate products');
});
test('wrong workspace, duplicate IDs and missing row IDs abort import',()=>{
 const rows=[{id:1,source:'row 1',sku:'SKU',description:'Item',price:'1.00',unit:'each',verified:false}];
 const csv=exportExceptions(rows,rows,'workspace');
 assert.throws(()=>prepareExceptionImport(csv,rows,'other'),/do not match/);
 assert.throws(()=>prepareExceptionImport(csv.replace('row 1','row 2'),rows,'workspace'),/do not match/);
 assert.throws(()=>prepareExceptionImport(csv.trimEnd()+'\r\n'+csv.trimEnd().split('\r\n')[1]+'\r\n',rows,'workspace'),/repeated row ID/);
 assert.throws(()=>prepareExceptionImport('sku,price\nA,1',rows,'workspace'),/Not a supported/);
});

test('mapping profiles validate types, column limits and names',()=>{
 const p={version:1,name:' Supplier A ',format:'pdf',skipHeaders:true,mapping:{sku:0,description:1,price:2,unit:3}};
 assert.equal(validateMappingProfile(p,4).name,'Supplier A');
 assert.throws(()=>validateMappingProfile(p,3),/columns not present/);
 assert.throws(()=>validateMappingProfile({...p,format:'csv'},4),/cannot skip/);
 assert.throws(()=>validateMappingProfile({...p,mapping:{...p.mapping,price:-1}},4),/columns not present/);
 assert.deepEqual(parseMappingProfiles(JSON.stringify([p]))[0].mapping,p.mapping);
 assert.throws(()=>parseMappingProfiles(JSON.stringify([p,{...p,name:'supplier a'}])),/Duplicate/);
});

test('PDF position template groups split fragments into semantic columns',()=>{
 const item=(str,x,y=100,width=20)=>({str,width,transform:[1,0,0,1,x,y]});
 const result=positionedPdfLines([item('19.95',310),item('blue',184),item('Filter',140),item('RV-10',20),item('each',420)],2,[0,120,280,380]);
 assert.deepEqual(result,[{cells:['RV-10','Filter blue','19.95','each'],source:'page 2'}]);
 assert.deepEqual(positionedPdfLines([item('RV-20',20,80)],1,[0,120,280,380])[0].cells,['RV-20','','','']);
});
test('PDF templates reject overlapping, missing and invalid positions',()=>{
 assert.throws(()=>validatePdfPositions([0,120,120,380]),/increase/);
 assert.throws(()=>validatePdfPositions([0,120,280]),/four/);
 assert.throws(()=>validatePdfPositions([0,120,-1,380]),/between/);
 const profile={version:1,name:'Supplier',format:'pdf',skipHeaders:false,positions:[0,120,280,380],mapping:{sku:0,description:1,price:2,unit:3}};
 assert.deepEqual(validateMappingProfile(profile,4).positions,profile.positions);
 assert.throws(()=>validateMappingProfile({...profile,format:'csv'},4),/CSV profiles cannot use/);
});

test('wrapped PDF descriptions merge only adjacent description-only lines on the same page',()=>{
 const rows=[
  {source:'page 1',cells:['RV-1','Heavy duty','12.50','each']},
  {source:'page 1',cells:['','water hose','','']},
  {source:'page 1',cells:['','with brass fittings','','']},
  {source:'page 1',cells:['RV-2','Filter','7.00','each']},
  {source:'page 2',cells:['','This is another page','','']}
 ];
 const merged=mergePdfDescriptionContinuations(rows);
 assert.equal(merged.length,3);
 assert.equal(merged[0].cells[1],'Heavy duty water hose with brass fittings');
 assert.equal(merged[1].cells[0],'RV-2');
 assert.equal(merged[2].cells[1],'This is another page');
 assert.equal(rows[0].cells[1],'Heavy duty','source rows cannot be mutated');
});
test('continuations do not consume missing-price products or rows with SKU or price',()=>{
 const rows=[
  {source:'page 1',cells:['RV-1','Filter','','each']},
  {source:'page 1',cells:['','separate line','','']},
  {source:'page 1',cells:['RV-2','Other','2.50','each']},
  {source:'page 1',cells:['','additional','3.00','']},
  {source:'page 1',cells:['RV-3','New','4.00','each']}
 ];
 assert.equal(mergePdfDescriptionContinuations(rows).length,5);
});
test('mapping profiles support optional continuation mode only with PDF positions',()=>{
 const p={version:1,name:'Wrapped',format:'pdf',skipHeaders:false,mapping:{sku:0,description:1,price:2,unit:3},positions:[0,120,280,380],mergeDescriptions:true};
 assert.equal(validateMappingProfile(p,4).mergeDescriptions,true);
 assert.throws(()=>validateMappingProfile({...p,positions:undefined},4),/require PDF/);
 assert.throws(()=>validateMappingProfile({...p,mergeDescriptions:'yes'},4),/Invalid wrapped/);
});
