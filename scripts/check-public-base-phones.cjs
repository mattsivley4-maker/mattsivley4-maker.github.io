// Public map payloads must never contain base telephone fields.
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');
const assert=require('node:assert/strict');
const root=path.resolve(__dirname,'..','assets','gmr-map');
function check(value,at){
  if(Array.isArray(value))return value.forEach((v,i)=>check(v,`${at}[${i}]`));
  if(value&&typeof value==='object')for(const [key,v] of Object.entries(value)){
    assert(!/phone/i.test(key),`Private base phone field in ${at}.${key}`);
    check(v,`${at}.${key}`);
  }
}
for(const file of ['data.js','map-only-data.js','regional-data.js','base-audit.json','regional-audit.json','regional-sites.json','oklahoma-public-evidence.json','new-mexico-public-evidence.json','arkansas-public-evidence.json','kansas-public-evidence.json','louisiana-public-evidence.json','tennessee-public-evidence.json','mississippi-public-evidence.json','alabama-public-evidence.json','colorado-public-evidence.json','wyoming-public-evidence.json','south-dakota-public-evidence.json','north-dakota-public-evidence.json','minnesota-public-evidence.json','wisconsin-public-evidence.json','michigan-public-evidence.json','ohio-public-evidence.json','pennsylvania-public-evidence.json','georgia-public-evidence.json','florida-public-evidence.json','south-carolina-public-evidence.json','north-carolina-public-evidence.json','virginia-public-evidence.json','west-virginia-public-evidence.json','kentucky-public-evidence.json','indiana-public-evidence.json','illinois-public-evidence.json','missouri-public-evidence.json','iowa-public-evidence.json','nebraska-public-evidence.json','montana-public-evidence.json','idaho-public-evidence.json','utah-public-evidence.json','arizona-public-evidence.json','nevada-public-evidence.json','california-public-evidence.json','oregon-public-evidence.json','washington-public-evidence.json','alaska-public-evidence.json','maryland-public-evidence.json','delaware-public-evidence.json','new-jersey-public-evidence.json','new-york-public-evidence.json','connecticut-public-evidence.json','rhode-island-public-evidence.json','massachusetts-public-evidence.json','vermont-public-evidence.json','new-hampshire-public-evidence.json','maine-public-evidence.json','hawaii-public-evidence.json']){
  const source=fs.readFileSync(path.join(root,file),'utf8');
  if(file.endsWith('.js')){
    const context={window:{}};vm.runInNewContext(source,context);check(context.window,file);
  }else check(JSON.parse(source),file);
}
for(const file of ['bases.csv','regional-bases.csv'])assert(!/phone/i.test(fs.readFileSync(path.join(root,file),'utf8').split('\n')[0]),file);
assert(!/tel:|phoneDetail|phoneText|base-phone/.test(fs.readFileSync(path.join(root,'map.js'),'utf8')));
console.log('Public base payloads and map UI contain no phone fields or telephone links.');
