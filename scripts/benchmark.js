import {parseCsv,pdfLines,positionedPdfLines,mergePdfDescriptionContinuations,skipPdfPageHeaders,mapRows,fields} from '../src/model.js';

// Fictional inputs only: synthetic regression accuracy, not customer validation.
const item=(str,x,y,width)=>({str,width,transform:[1,0,0,1,x,y]});
const mapping={sku:0,description:1,price:2,unit:3};
const product=(sku,description,price,unit)=>({sku,description,price,unit});
const cases=[
 {name:'csv_two_products',run:()=>mapRows(parseCsv('RV-101,Water filter,19.95,each\nRV-102,Hose adapter,8.50,pack of 2'),mapping),
  reference:[product('RV-101','Water filter','19.95','each'),product('RV-102','Hose adapter','8.50','pack of 2')]},
 {name:'basic_pdf_four_columns',run:()=>mapRows(pdfLines([
  item('each',410,720,25),item('19.95',305,720,28),item('Water filter',145,720,60),item('RV-103',30,720,40)
 ],1),mapping),reference:[product('RV-103','Water filter','19.95','each')]},
 {name:'split_fragments_positioned',run:()=>mapRows(positionedPdfLines([
  item('RV-104',30,720,40),item('Heavy',150,720,32),item('duty',185,720,25),item('12.50',315,720,30),item('each',420,720,25),
  item('RV-105',30,695,40),item('Hose',150,695,25),item('adapter',178,695,35),item('5.00',315,695,25),item('pack',420,695,25)
 ],1,[0,120,280,380]),mapping),
 reference:[product('RV-104','Heavy duty','12.50','each'),product('RV-105','Hose adapter','5.00','pack')]},
 {name:'header_exclusion_two_pages',run:()=>mapRows(skipPdfPageHeaders([
  {source:'page 1',cells:['SKU','Description','Price','Unit']},
  {source:'page 1',cells:['RV-106','Valve','3.25','each']},
  {source:'page 2',cells:['SKU','Description','Price','Unit']},
  {source:'page 2',cells:['RV-107','Clip','1.10','pack']}
 ]),mapping),reference:[product('RV-106','Valve','3.25','each'),product('RV-107','Clip','1.10','pack')]},
 {name:'wrapped_description_positioned',run:()=>mapRows(mergePdfDescriptionContinuations(positionedPdfLines([
  item('RV-108',30,720,40),item('Heavy duty',150,720,65),item('12.50',315,720,30),item('each',420,720,25),
  item('water hose',150,705,65),
  item('RV-109',30,680,40),item('Filter',150,680,36),item('9.99',315,680,30),item('each',420,680,25)
 ],1,[0,120,280,380])),mapping),
 reference:[product('RV-108','Heavy duty water hose','12.50','each'),product('RV-109','Filter','9.99','each')]}
];
export function evaluateSyntheticFixtures(){
 const results=cases.map(({name,run,reference})=>{
  const actual=run(),mismatches=[];
  for(let i=0;i<Math.max(reference.length,actual.length);i++){
   for(const field of fields){
    const wanted=reference[i]?.[field]??null,found=actual[i]?.[field]??null;
    if(wanted!==found)mismatches.push({row:i+1,field,expected:wanted,actual:found});
   }
  }
  const correctFields=reference.reduce((sum,row,i)=>sum+fields.filter(f=>actual[i]?.[f]===row[f]).length,0);
  return {name,expectedRows:reference.length,actualRows:actual.length,
   exactRows:reference.filter((row,i)=>fields.every(f=>actual[i]?.[f]===row[f])).length,
   correctFields,totalFields:reference.length*fields.length,mismatches};
 });
 const totals=results.reduce((a,b)=>({expectedRows:a.expectedRows+b.expectedRows,actualRows:a.actualRows+b.actualRows,
  exactRows:a.exactRows+b.exactRows,correctFields:a.correctFields+b.correctFields,totalFields:a.totalFields+b.totalFields}),
  {expectedRows:0,actualRows:0,exactRows:0,correctFields:0,totalFields:0});
 return {classification:'synthetic_regression_only_not_real_supplier_validation',
  results,totals,fieldAccuracy:totals.correctFields/totals.totalFields,
  exactRowRate:totals.exactRows/totals.expectedRows};
}
if(process.argv[1]&&new URL('file://'+process.argv[1]).href===import.meta.url){
 const output=evaluateSyntheticFixtures();console.log(JSON.stringify(output,null,2));
 if(output.results.some(c=>c.mismatches.length||c.actualRows!==c.expectedRows))process.exitCode=1;
}
