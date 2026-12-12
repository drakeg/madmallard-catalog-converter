export const BRAND_KEY='catalog-converter.brand.v1';
export const DEFAULT_BRAND=Object.freeze({name:'Catalog Converter',accent:'#99e8c4',logo:''});
const colors=/^#[0-9a-fA-F]{6}$/;
export function validateBranding(v){
 if(!v||typeof v!=='object'||typeof v.name!=='string'||!v.name.trim()||v.name.trim().length>64)throw Error('Business name must be 1–64 characters.');
 if(typeof v.accent!=='string'||!colors.test(v.accent))throw Error('Choose a six-digit hex accent color.');
 if(typeof v.logo!=='string'||(v.logo&&!/^data:image\/(?:png|jpeg|webp);base64,[A-Za-z0-9+/]+={0,2}$/.test(v.logo))||v.logo.length>410000)throw Error('Use a PNG, JPEG, or WebP logo under 300 KB.');
 return {name:v.name.trim(),accent:v.accent.toLowerCase(),logo:v.logo};
}
export function readBranding(store){
 try{
  const raw=store.getItem(BRAND_KEY);
  return raw?validateBranding(JSON.parse(raw)):{...DEFAULT_BRAND};
 }catch{return {...DEFAULT_BRAND};}
}
export function saveBranding(store,brand){
 const value=validateBranding(brand);
 store.setItem(BRAND_KEY,JSON.stringify(value));
 return value;
}
export function brandFilename(name,basename){
 // Preserve existing CSV filenames for default branding; branded names are safe.
 if(name===DEFAULT_BRAND.name)return basename;
 const prefix=name.toLowerCase().normalize('NFKD').replace(/[\u0300-\u036f]/g,'').replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'').slice(0,40);
 return prefix?prefix+'-'+basename:basename;
}
