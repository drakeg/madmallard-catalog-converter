import {test,expect} from '@playwright/test';
import {PDFDocument,StandardFonts} from 'pdf-lib';
test('CSV upload, corrections, verification gate and export',async({page})=>{
 await page.goto('/');await page.locator('#file').setInputFiles({name:'supplier.csv',mimeType:'text/csv',buffer:Buffer.from('RV-1,Filter,12.50,each\nRV-2,Hose,7.00,each')});
 await expect(page.locator('#rows tr')).toHaveCount(2);await expect(page.locator('#download')).toBeDisabled();
 await page.getByLabel('Verify row 1 0',{exact:true}).check();await expect(page.locator('#download')).toBeEnabled();
 await page.getByLabel('price 0',{exact:true}).fill('13.00');await page.getByLabel('price 0',{exact:true}).press('Tab');await expect(page.locator('#download')).toBeDisabled();
 await page.getByLabel('Verify row 1 0',{exact:true}).check();const download=page.waitForEvent('download');await page.locator('#download').click();expect((await download).suggestedFilename()).toBe('reviewed-catalog.csv');
 await page.locator('#clear').click();await expect(page.locator('#review')).toBeHidden();
});
test('text PDF upload extracts positioned cells with source page',async({page})=>{
 const errors=[];page.on('pageerror',e=>errors.push(e.message));
 const pdf=await PDFDocument.create();const p=pdf.addPage();const font=await pdf.embedFont(StandardFonts.Helvetica);
 for(const [text,x]of [['RV-9',30],['Filter',150],['19.95',300],['each',400]])p.drawText(text,{x,y:700,size:12,font});
 await page.goto('/');await page.locator('#file').setInputFiles({name:'supplier.pdf',mimeType:'application/pdf',buffer:Buffer.from(await pdf.save())});
 await expect(page.locator('#rows tr')).toHaveCount(1);await expect(page.getByLabel('sku 0',{exact:true})).toHaveValue('RV-9');await expect(page.getByLabel('price 0',{exact:true})).toHaveValue('19.95');await expect(page.locator('#rows')).toContainText('page 1');await page.locator('#clear').click();await page.locator('#sample').click();await expect(page.locator('#rows tr')).toHaveCount(2);expect(errors).toEqual([]);
});

test('PDF header skipping is opt-in and re-applying requires verification',async({page})=>{
 const pdf=await PDFDocument.create();const p=pdf.addPage();const font=await pdf.embedFont(StandardFonts.Helvetica);
 for(const [text,x,y] of [['SKU',30,740],['Description',150,740],['Price',300,740],['Unit',400,740],['RV-10',30,700],['Hose',150,700],['8.50',300,700],['each',400,700]])p.drawText(text,{x,y,size:12,font});
 await page.goto('/');await page.locator('#file').setInputFiles({name:'supplier.pdf',mimeType:'application/pdf',buffer:Buffer.from(await pdf.save())});
 await expect(page.locator('#rows tr')).toHaveCount(2);
 await page.locator('#skip-headers').check();await expect(page.locator('#rows tr')).toHaveCount(1);
 await expect(page.getByLabel('sku 0',{exact:true})).toHaveValue('RV-10');
 await page.getByLabel('Verify page 1 0',{exact:true}).check();await expect(page.locator('#download')).toBeEnabled();
 await page.locator('#skip-headers').uncheck();await expect(page.locator('#rows tr')).toHaveCount(2);
 await expect(page.locator('#download')).toBeDisabled();
 await page.locator('#clear').click();await expect(page.locator('#header-control')).toBeHidden();
});

test('guided sample is loaded in place, with actionable export instructions',async({page})=>{
 await page.goto('/');
 await expect(page.getByRole('heading',{name:'How to use this converter'})).toBeVisible();
 await page.getByRole('button',{name:'Try sample data (opens here)'}).click();
 await expect(page.locator('#rows tr')).toHaveCount(2);
 await expect(page.locator('#status')).toContainText('Two fictional sample products');
 await expect(page.locator('#download')).toBeDisabled();
 await page.locator('.export-help summary').click();
 await expect(page.getByText('only verified and valid products',{exact:false})).toBeVisible();
 await page.getByLabel('Verify row 1 0',{exact:true}).check();
 const d=page.waitForEvent('download');await page.locator('#download').click();
 expect((await d).suggestedFilename()).toBe('reviewed-catalog.csv');
 await expect(page.locator('#status')).toContainText('does not update inventory');
});

test('exception CSV is corrected, previewed and safely re-imported',async({page})=>{
 await page.goto('/');
 await page.locator('#sample').click();
 const first=page.locator('#rows tr').first();
 await first.getByLabel('price 0',{exact:true}).fill('bad');
 await first.getByLabel('price 0',{exact:true}).press('Tab');
 const downloadPromise=page.waitForEvent('download');
 await page.locator('#exceptions').click();
 const download=await downloadPromise;
 const stream=await download.createReadStream();
 const chunks=[];for await(const chunk of stream)chunks.push(chunk);
 let csv=Buffer.concat(chunks).toString('utf8');
 expect(csv).toContain('workspace_id,row_id');
 csv=csv.replace('bad','29.95');
 await page.locator('#correction-file').setInputFiles({name:'needs-review.csv',mimeType:'text/csv',buffer:Buffer.from(csv)});
 await expect(page.locator('#correction-preview')).toBeVisible();
 await expect(page.locator('#correction-changes')).toContainText('29.95');
 await expect(first.getByLabel('price 0',{exact:true})).toHaveValue('bad');
 await page.locator('#apply-corrections').click();
 await expect(first.getByLabel('price 0',{exact:true})).toHaveValue('29.95');
 await expect(page.locator('#correction-status')).toContainText('Verification was reset');
 await expect(page.locator('#download')).toBeDisabled();
});

test('PDF source preview renders pages and row navigation stays browser-local',async({page})=>{
 const errors=[];page.on('pageerror',e=>errors.push(e.message));
 const pdf=await PDFDocument.create();const font=await pdf.embedFont(StandardFonts.Helvetica);
 for(const [sku,price]of [['RV-100','12.50'],['RV-200','25.00']]){
  const p=pdf.addPage();for(const [text,x]of [[sku,30],['Filter',150],[price,300],['each',400]])p.drawText(text,{x,y:700,size:12,font});
 }
 await page.goto('/');await expect(page.locator('#pdf-preview')).toBeHidden();
 await page.locator('#file').setInputFiles({name:'supplier.pdf',mimeType:'application/pdf',buffer:Buffer.from(await pdf.save())});
 await expect(page.locator('#pdf-preview')).toBeVisible();
 await expect(page.locator('#pdf-page')).toHaveText('Page 1 of 2');
 await expect.poll(()=>page.locator('#pdf-canvas').evaluate(el=>el.width)).toBeGreaterThan(100);
 await page.getByRole('button',{name:'Next page'}).click();await expect(page.locator('#pdf-page')).toHaveText('Page 2 of 2');
 await page.getByRole('button',{name:'View source page 1 for row 0'}).click();await expect(page.locator('#pdf-page')).toHaveText('Page 1 of 2');
 await page.locator('#clear').click();await expect(page.locator('#pdf-preview')).toBeHidden();
 await page.locator('#sample').click();await expect(page.locator('#pdf-preview')).toBeHidden();expect(errors).toEqual([]);
});

test('supplier profile is explicitly saved, restored and deleted without storing catalog content',async({page})=>{
 await page.goto('/');
 await page.locator('#sample').click();
 await page.locator('#profile-name').fill('RV Supplier A');
 await page.locator('#save-profile').click();
 await expect(page.locator('#profile-status')).toContainText('Saved locally');
 const stored=await page.evaluate(()=>localStorage.getItem('madmallard.catalog.mapping-profiles.v1'));
 expect(stored).toContain('RV Supplier A');expect(stored).not.toContain('Water filter');
 await page.locator('#map-sku').selectOption('1');
 await page.locator('#apply').click();
 await expect(page.getByLabel('sku 0',{exact:true})).toHaveValue('Water filter');
 await page.locator('#profile-select').selectOption('RV Supplier A');
 await page.locator('#load-profile').click();
 await expect(page.getByLabel('sku 0',{exact:true})).toHaveValue('RV-001');
 await expect(page.locator('#download')).toBeDisabled();
 await page.reload();await page.locator('#sample').click();
 await expect(page.locator('#profile-select')).toContainText('RV Supplier A');
 await page.locator('#profile-select').selectOption('RV Supplier A');
 await page.locator('#delete-profile').click();
 await expect(page.locator('#profile-select')).not.toContainText('RV Supplier A');
});

test('PDF column-position template can reassemble split supplier fields and save a profile',async({page})=>{
 const pdf=await PDFDocument.create();const p=pdf.addPage();const font=await pdf.embedFont(StandardFonts.Helvetica);
 for(const [text,x]of [['RV-77',30],['Blue',150],['filter',190],['14.95',320],['each',430]])p.drawText(text,{x,y:700,size:12,font});
 await page.goto('/');
 await page.locator('#file').setInputFiles({name:'positioned.pdf',mimeType:'application/pdf',buffer:Buffer.from(await pdf.save())});
 await expect(page.locator('#pdf-position-controls')).toBeVisible();
 await page.locator('#apply-positions').click();
 await expect(page.getByLabel('description 0',{exact:true})).toHaveValue('Blue filter');
 await expect(page.getByLabel('price 0',{exact:true})).toHaveValue('14.95');
 await page.locator('#profile-name').fill('Positioned supplier');
 await page.locator('#save-profile').click();
 const saved=await page.evaluate(()=>localStorage.getItem('madmallard.catalog.mapping-profiles.v1'));
 expect(JSON.parse(saved)[0].positions).toEqual([0,120,280,380]);
 await page.locator('#pdf-start-price').fill('50');
 await page.locator('#apply-positions').click();
 await expect(page.locator('#pdf-position-status')).toContainText('must increase');
 await page.locator('#profile-select').selectOption('Positioned supplier');
 await page.locator('#load-profile').click();
 await expect(page.getByLabel('price 0',{exact:true})).toHaveValue('14.95');
 await expect(page.locator('#download')).toBeDisabled();
});

test('opt-in continuation parsing joins wrapped description but leaves unrelated products',async({page})=>{
 const pdf=await PDFDocument.create();const p=pdf.addPage();const font=await pdf.embedFont(StandardFonts.Helvetica);
 for(const [text,x,y]of [['RV-44',30,720],['Heavy duty',150,720],['12.50',320,720],['each',430,720],['water hose',150,705],['RV-45',30,680],['Adapter',150,680],['8.00',320,680],['each',430,680]])p.drawText(text,{x,y,size:12,font});
 await page.goto('/');
 await page.locator('#file').setInputFiles({name:'wrapped.pdf',mimeType:'application/pdf',buffer:Buffer.from(await pdf.save())});
 await page.locator('#apply-positions').click();
 await expect(page.locator('#rows tr')).toHaveCount(3);
 await page.locator('#merge-descriptions').check();
 await expect(page.locator('#rows tr')).toHaveCount(2);
 await expect(page.getByLabel('description 0',{exact:true})).toHaveValue('Heavy duty water hose');
 await expect(page.getByLabel('sku 1',{exact:true})).toHaveValue('RV-45');
 await page.locator('#profile-name').fill('Wrapped supplier');
 await page.locator('#save-profile').click();
 const data=await page.evaluate(()=>JSON.parse(localStorage.getItem('madmallard.catalog.mapping-profiles.v1')));
 expect(data[0].mergeDescriptions).toBe(true);
 await page.locator('#merge-descriptions').uncheck();
 await expect(page.locator('#rows tr')).toHaveCount(3);
 await page.locator('#profile-select').selectOption('Wrapped supplier');
 await page.locator('#load-profile').click();
 await expect(page.locator('#rows tr')).toHaveCount(2);
 await expect(page.locator('#download')).toBeDisabled();
});

test('branding settings persist only on save, reload correctly, and preserve licenses',async({page})=>{
 await page.goto('/');
 await expect(page.locator('#brand-name')).toHaveText('Catalog Converter');
 await page.locator('#branding-settings summary').click();
 await page.locator('#brand-input-name').fill('Smith RV Parts');
 await page.locator('#brand-input-color').fill('#ffcc00');
 await expect(page.locator('#brand-name')).toHaveText('Catalog Converter');
 expect(await page.evaluate(()=>localStorage.getItem('catalog-converter.brand.v1'))).toBeNull();
 await page.locator('#brand-save').click();
 await expect(page.locator('#brand-name')).toHaveText('Smith RV Parts');
 await expect(page).toHaveTitle('Smith RV Parts');
 await expect(page.locator('#brand-status')).toContainText('saved on this browser');
 const stored=await page.evaluate(()=>localStorage.getItem('catalog-converter.brand.v1'));
 expect(stored).toContain('Smith RV Parts');
 expect(stored).not.toContain('Water filter');
 await page.reload();
 await expect(page.locator('#brand-name')).toHaveText('Smith RV Parts');
 await page.locator('#sample').click();
 await page.getByLabel('Verify row 1 0',{exact:true}).check();
 const download=page.waitForEvent('download');
 await page.locator('#download').click();
 expect((await download).suggestedFilename()).toBe('smith-rv-parts-reviewed-catalog.csv');
 await page.locator('#open-source-notices summary').click();
 await expect(page.getByRole('link',{name:'Bundled dependency license notices'})).toBeVisible();
 await page.locator('#branding-settings summary').click();
 await page.locator('#brand-reset').click();
 await expect(page.locator('#brand-name')).toHaveText('Catalog Converter');
 expect(await page.evaluate(()=>localStorage.getItem('catalog-converter.brand.v1'))).toBeNull();
});
test('branding rejects invalid logo while leaving current branding untouched',async({page})=>{
 await page.goto('/');
 await page.locator('#branding-settings summary').click();
 await page.locator('#brand-input-name').fill('Customer Catalog');
 await page.locator('#brand-input-logo').setInputFiles({name:'fake.png',mimeType:'image/png',buffer:Buffer.from('not a real png')});
 await page.locator('#brand-save').click();
 await expect(page.locator('#brand-status')).toContainText('file contents do not match');
 await expect(page.locator('#brand-name')).toHaveText('Catalog Converter');
});
