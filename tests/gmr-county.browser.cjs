const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const {pathToFileURL}=require('node:url');
const root=path.resolve(__dirname,'..');
(async()=>{
  const browser=await chromium.launch({channel:'msedge',headless:true});
  try{
    const page=await browser.newPage({viewport:{width:1440,height:900}}),errors=[];
    page.on('pageerror',e=>errors.push(e.message));
    await page.goto(process.argv[2]||pathToFileURL(path.join(root,'texas-gmr-air-medical-map-only.html')).href);
    await page.waitForSelector('.base-marker');
    const rows=await page.evaluate(()=>window.GMR_COUNTY_COVERAGE.counties);
    const bases=await page.evaluate(()=>window.GMR_MAP_ONLY_DATA.bases);
    const excluded=new Set(bases.filter(b=>/fixed/i.test(b.mode)&&!/rotor/i.test(b.mode)).map(b=>b.id));
    const baseScope=process.env.COUNTY_TEST_BASE;
    const scopeIds=new Set(bases.filter(base=>base.id===baseScope||base.state===baseScope).map(base=>base.id));
    const baseContactCounties=new Set(rows.filter(row=>row.matches.some(match=>scopeIds.has(match.id))).map(row=>row.id));
    for(const row of rows)row.matches=row.matches.filter(m=>!excluded.has(m.id));
    // Use the state view for an actual pointer hit: regional expansion can make
    // small counties narrower than nearby base markers at the default extent.
    await page.locator('#state-view').selectOption('TX');
    const bexar=page.locator('[data-county="Bexar"]');
    const hit=await bexar.evaluate(el=>{const box=el.getBoundingClientRect();for(let y=box.top+3;y<box.bottom;y+=3)for(let x=box.left+3;x<box.right;x+=3)if(document.elementFromPoint(x,y)===el)return {x,y};});
    assert(hit,'County must have a clickable area outside base markers');
    await page.mouse.move(hit.x,hit.y);assert.equal(await page.locator('#selection').isVisible(),false);
    // Real pointer click, not hover, opens the panel.
    await page.mouse.click(hit.x,hit.y);assert((await page.locator('#selection h2').innerText()).includes('Bexar'));
    await page.keyboard.press('Escape');
    // A state scope is used only after independent preservation checks for
    // all prior base, geometry and coverage records. Default still checks all.
    const stateScope=process.env.COUNTY_TEST_STATE;
    if(baseScope)assert(scopeIds.size,'Requested coverage base must exist');
    const checkedRows=stateScope?rows.filter(r=>r.state===stateScope||baseContactCounties.has(r.id)):rows;
    assert(checkedRows.length,'Requested county-test state must exist');
    const akTitles=await page.evaluate(()=>Object.fromEntries(window.GMR_MAP_ONLY_DATA.counties.features.filter(f=>f.properties.geoid?.startsWith('02')).map(f=>[f.properties.geoid,f.properties.name])));
    if(['HI','AK'].includes(stateScope))await page.locator('#state-view').selectOption(stateScope);
    for(const row of checkedRows){
      await page.locator(`[data-geoid="${row.id}"]`).dispatchEvent('click');
      assert.equal(await page.locator('.county-selected').getAttribute('data-geoid'),row.id);
      assert.equal(await page.locator('#selection h2').innerText(),row.state==='AK'?akTitles[row.id]+', AK':`${row.name} ${((row.state==='VA'&&Number(row.id.slice(2))>=500)||row.id==='29510'||row.id==='32510'||row.id==='24510')?'City':row.state==='CT'?'Planning Region':row.state==='LA'?'Parish':'County'}, ${row.state}`);
      assert.equal(await page.locator('.radius.active').count(),row.matches.length,row.name);
      assert.equal(await page.locator('.radius.county-muted').count(),bases.length-row.matches.length);
      const list=await page.locator('.county-base-list li').evaluateAll(items=>items.map(el=>el.dataset.baseId));
      assert.deepEqual(list,row.matches.map(m=>m.id),row.name);
      assert((await page.locator('.county-base-list a').count())<=row.matches.length);
      assert.equal(await page.locator('.radius.active').evaluateAll(nodes=>nodes.filter(el=>/fixed/i.test(el.__data__.mode)&&!/rotor/i.test(el.__data__.mode)).length),0);
      if(!row.matches.length)assert((await page.locator('#selection').innerText()).includes('No eligible mapped base radius'));
    }
    await page.locator('#state-view').selectOption('HI');
    for(const [id,expected] of Object.entries({'15001':[46,48],'15003':[87,88,48],'15005':[48,87],'15007':[88],'15009':[48,87,46]})){
      await page.locator('[data-geoid="'+id+'"]').dispatchEvent('click');
      assert.deepEqual(await page.locator('.county-base-list li').evaluateAll(items=>items.map(el=>el.dataset.baseId)),expected.map(n=>'reach-hi-'+n));
      assert.equal(await page.locator('.radius.active:visible').count(),expected.length);
    }
    assert.deepEqual(rows.filter(r=>r.state==='AK'&&r.matches.length).map(r=>r.id).sort(),['02020','02050','02063','02122','02164','02170']);
    await page.locator('#state-view').selectOption('AK');
    await page.locator('[data-geoid="02122"]').dispatchEvent('click');
    assert.equal(await page.locator('#selection h2').innerText(),'Kenai Peninsula Borough, AK');
    assert.equal(await page.locator('.county-base-list [data-base-id="gf-ak-227"]').count(),1);
    assert.equal(await page.locator('.radius.active').count(),1);
    await page.locator('#state-view').selectOption('WA');
    for(const id of ['53011','53015','53039','53041','53049','53059','53067','53069','53077']){
      await page.locator('[data-geoid="'+id+'"]').dispatchEvent('click');
      assert.equal(await page.locator('.county-base-list [data-base-id="reach-or-503"]').count(),1);
      assert.equal(await page.locator('.radius.active').count(),1);
    }
    await page.locator('[data-geoid="53033"]').dispatchEvent('click');
    assert.equal(await page.locator('.radius.active').count(),0);
    assert.equal(await page.locator('.county-base-list li').count(),0);
    await page.locator('#state-view').selectOption('OR');
    for(const [county,rotor] of [['41017','mt-or-227'],['41035','mt-or-247'],['41015','reach-or-19'],['41019','reach-or-8'],['41067','reach-or-503']]){
      await page.locator('[data-geoid="'+county+'"]').dispatchEvent('click');
      assert((await page.locator('.county-base-list [data-base-id="'+rotor+'"]').innerText()).includes('0 NM'));
      for(const airplane of ['mt-or-228','mt-or-248','reach-or-53']){
        assert.equal(await page.locator('.county-base-list [data-base-id="'+airplane+'"]').count(),0);
      }
    }
    await page.locator('#state-view').selectOption('CA');
    await page.locator('[data-geoid="06015"]').dispatchEvent('click');
    const oregonOverlap=await page.locator('.county-base-list li').evaluateAll(items=>items.map(item=>item.dataset.baseId).filter(id=>id.includes('-or-')));
    assert.deepEqual(oregonOverlap,['reach-or-19','reach-or-8']);
    for(const [county,rotor] of [['06089','reach-ca-5'],['06055','reach-ca-3'],['06073','reach-ca-21'],['06071','reach-ca-43'],['06107','reach-ca-82']]){
      await page.locator('[data-geoid="'+county+'"]').dispatchEvent('click');
      assert((await page.locator('.county-base-list [data-base-id="'+rotor+'"]').innerText()).includes('0 NM'));
      assert.equal(await page.locator('.county-base-list [data-base-id="reach-ca-50"]').count(),0);
    }
    await page.locator('#state-view').selectOption('NV');
    for(const [county,rotor] of [['32007','reach-nv-23'],['32015','reach-nv-90'],['32031','reach-nv-85']]){
      await page.locator('[data-geoid="'+county+'"]').dispatchEvent('click');
      assert((await page.locator('.county-base-list [data-base-id="'+rotor+'"]').innerText()).includes('0 NM'));
    }
    const carson=page.locator('[data-geoid="32510"]');
    assert((await carson.getAttribute('aria-label')).startsWith('Carson City, NV'));
    await carson.dispatchEvent('click');
    assert.equal(await page.locator('#selection h2').innerText(),'Carson City, NV');
    await page.locator('#state-view').selectOption('AZ');
    for(const [county,include,exclude] of [['04027',['gf-az-218','gf-az-219'],['gf-az-47']],['04021',['mt-az-banner-4','mt-az-banner-5'],[]],['04012',['gf-az-229','gf-az-parker4'],[]]]){
      await page.locator('[data-geoid="'+county+'"]').dispatchEvent('click');
      const active=await page.locator('.radius.active').evaluateAll(nodes=>nodes.map(node=>node.__data__.id));
      for(const id of include)assert(active.includes(id),id);
      for(const id of exclude)assert(!active.includes(id),id);
    }
    // Utah: Blanding fixed-wing shown on map but never in county results.
    assert.equal(rows.filter(r=>r.state==='UT').length,29);
    await page.locator('#state-view').selectOption('UT');
    await page.locator('[data-geoid="49037"]').dispatchEvent('click');
    assert.equal(await page.locator('.county-base-list [data-base-id="gf-ut-55"]').count(),0);
    assert(await page.locator('.radius.active').evaluateAll(nodes=>nodes.every(el=>el.__data__.id!=='gf-ut-55')));
    await page.locator('[data-geoid="49005"]').dispatchEvent('click');
    assert.equal(await page.locator('.county-base-list [data-base-id="gf-id-233"]').count(),1);
    // Idaho: current hospital rotor in its home county.
    assert.equal(rows.filter(r=>r.state==='ID').length,44);
    await page.locator('#state-view').selectOption('ID');
    await page.locator('[data-geoid="16005"]').dispatchEvent('click');
    assert((await page.locator('.county-base-list [data-base-id="gf-id-233"]').innerText()).includes('0 NM'));
    assert(await page.locator('.radius.active').evaluateAll(nodes=>nodes.some(el=>el.__data__.id==='gf-id-233')));
    // Montana: no invented in-state pins; genuine cross-border rotor overlap.
    assert.equal(rows.filter(r=>r.state==='MT').length,56);
    await page.locator('#state-view').selectOption('MT');
    await page.locator('[data-geoid="30067"]').dispatchEvent('click');
    assert.equal(await page.locator('.county-base-list [data-base-id="gf-wy-225"]').count(),1);
    await page.locator('[data-geoid="30049"]').dispatchEvent('click');
    assert((await page.locator('#selection').innerText()).includes('No eligible mapped base radius'));
    // Nebraska: hospital rotor included, airport fixed-wing excluded.
    await page.locator('[data-geoid="31157"]').dispatchEvent('click');
    assert((await page.locator('.county-base-list [data-base-id="mt-ne-airlink"]').innerText()).includes('0 NM'));
    assert.equal(await page.locator('.county-base-list [data-base-id="gf-ne-airlink"]').count(),0);
    assert(await page.locator('.radius.active').evaluateAll(nodes=>nodes.some(el=>el.__data__.id==='mt-ne-airlink')));
    assert(await page.locator('.radius.active').evaluateAll(nodes=>nodes.every(el=>el.__data__.id!=='gf-ne-airlink')));
    // Iowa: home counties for the three corroborated rotor programs.
    for(const [county,base] of [["19111", "ae-ia-59"], ["19193", "mt-ia-wings"], ["19113", "mt-ia-lifeguard"]]){
      await page.locator(`[data-geoid="${county}"]`).dispatchEvent('click');
      assert((await page.locator(`.county-base-list [data-base-id="${base}"]`).innerText()).includes('0 NM'));
    }
    // Missouri: all eleven home counties; St. Louis City is separate from the county.
    for(const [county,base] of [["29091", "ae-mo-1"], ["29201", "ae-mo-3"], ["29187", "ae-mo-8"], ["29065", "ae-mo-18"], ["29023", "ae-mo-24"], ["29001", "ae-mo-38"], ["29159", "ae-mo-60"], ["29157", "ae-mo-80"], ["29175", "ae-mo-119"], ["29163", "ae-mo-146"], ["29029", "ae-mo-170"]]){
      await page.locator(`[data-geoid="${county}"]`).dispatchEvent('click');
      assert((await page.locator(`.county-base-list [data-base-id="${base}"]`).innerText()).includes('0 NM'));
    }
    for(const [county,title] of [['29510','St. Louis City, MO'],['29189','St. Louis County, MO']]){
      await page.locator(`[data-geoid="${county}"]`).dispatchEvent('click');
      assert.equal(await page.locator('#selection h2').innerText(),title);
    }
    // Illinois: every rotor program, including both members of Joint Base Jefferson.
    for(const [county,base] of [["17001", "ae-il-5"], ["17081", "ae-il-11"], ["17137", "ae-il-27"], ["17049", "ae-il-28"], ["17199", "ae-il-35"], ["17005", "ae-il-137"], ["17165", "ae-il-138"], ["17109", "ae-il-144"], ["17029", "ae-il-145"], ["17159", "ae-il-150"], ["17119", "ae-il-156"], ["17081", "ae-il-172"]]){
      await page.locator(`[data-geoid="${county}"]`).dispatchEvent('click');
      assert((await page.locator(`.county-base-list [data-base-id="${base}"]`).innerText()).includes('0 NM'));
    }
    // Indiana: all six rotor bases in their home counties and cross-border overlap.
    for(const [county,base] of [["18117", "ae-in-17"], ["18021", "ae-in-39"], ["18163", "ae-in-46"], ["18075", "ae-in-162"], ["18169", "ae-in-163"], ["18149", "ae-in-161"]]){
      await page.locator(`[data-geoid="${county}"]`).dispatchEvent('click');
      assert((await page.locator(`.county-base-list [data-base-id="${base}"]`).innerText()).includes('0 NM'));
    }
    await page.locator('[data-geoid="21101"]').dispatchEvent('click');
    assert.equal(await page.locator('.county-base-list [data-base-id="ae-in-46"]').count(),1);
    await page.locator('[data-geoid="39037"]').dispatchEvent('click');
    assert.equal(await page.locator('.county-base-list [data-base-id="ae-in-162"]').count(),1);
    // Kentucky: every home county, corrected Prestonsburg location, and cross-border coverage.
    for(const [county,base] of [["21047", "ae-ky-10"], ["21083", "ae-ky-108"], ["21051", "ae-ky-109"], ["21071", "ae-ky-116"], ["21175", "ae-ky-118"], ["21055", "ae-ky-120"], ["21081", "ae-ky-133"], ["21053", "ae-ky-14"], ["21145", "ae-ky-157"], ["21155", "ae-ky-173"], ["21193", "ae-ky-178"], ["21125", "ae-ky-179"], ["21013", "ae-ky-33"], ["21217", "ae-ky-43"], ["21021", "ae-ky-56"], ["21227", "ae-ky-62"], ["21235", "ae-ky-79"], ["21095", "ae-ky-88"], ["21027", "ae-ky-92"]]){
      await page.locator(`[data-geoid="${county}"]`).dispatchEvent('click');
      assert((await page.locator(`.county-base-list [data-base-id="${base}"]`).innerText()).includes('0 NM'));
    }
    await page.locator('[data-geoid="54059"]').dispatchEvent('click');
    assert.equal(await page.locator('.county-base-list [data-base-id="ae-ky-116"]').count(),1);
    await page.locator('[data-geoid="21133"]').dispatchEvent('click');
    assert.equal(await page.locator('.county-base-list [data-base-id="mt-va-heart3"]').count(),1);
    assert(!bases.some(b=>b.state==='KY'&&b.city==='Jenkins'));
    // West Virginia: the three independently identified home counties and a cross-border overlap.
    for(const [county,base] of [["54045", "ae-wv-85"], ["54067", "ae-wv-103"], ["54081", "ae-wv-121"]]){
      await page.locator(`[data-geoid="${county}"]`).dispatchEvent('click');
      assert((await page.locator(`.county-base-list [data-base-id="${base}"]`).innerText()).includes('0 NM'));
    }
    await page.locator('[data-geoid="51027"]').dispatchEvent('click');
    assert.equal(await page.locator('.county-base-list [data-base-id="ae-wv-85"]').count(),1);
    assert(!bases.some(b=>b.id==='ae-wv-78'));
    // Virginia: all nine facility references lie in their independently identified county or city.
    for(const [locality,base] of [["51085", "mt-va-lifeevac1"], ["51097", "mt-va-lifeevac3"], ["51730", "mt-va-lifeevac4"], ["51117", "mt-va-lifeevac5"], ["51067", "mt-va-lifeguard10"], ["51121", "mt-va-lifeguard11"], ["51678", "mt-va-lifeguard12"], ["51720", "mt-va-heart3"], ["51173", "mt-va-heart4"]]){
      await page.locator(`[data-geoid="${locality}"]`).dispatchEvent('click');
      assert((await page.locator(`.county-base-list [data-base-id="${base}"]`).innerText()).includes('0 NM'));
    }
    // Independent cities stay distinct from surrounding counties and namesakes.
    for(const [id,title] of [['51678','Lexington City, VA'],['51720','Norton City, VA'],['51620','Franklin City, VA'],['51067','Franklin County, VA']]){
      await page.locator(`[data-geoid="${id}"]`).dispatchEvent('click');
      assert.equal(await page.locator('#selection h2').innerText(),title);
      assert((await page.locator(`[data-geoid="${id}"]`).getAttribute('aria-label')).startsWith(title));
    }
    await page.locator('[data-geoid="37185"]').dispatchEvent('click');
    assert.equal(await page.locator('.county-base-list [data-base-id="mt-va-lifeevac5"]').count(),1);
    // North Carolina: four program facilities are inside their independently identified home counties.
    for(const [county,base] of [['37165','mt-nc-lifelink1'],['37085','mt-nc-lifelink2'],['37017','mt-nc-lifelink3'],['37039','mt-nc-lf6']]){
      await page.locator(`[data-geoid="${county}"]`).dispatchEvent('click');
      assert((await page.locator(`.county-base-list [data-base-id="${base}"]`).innerText()).includes('0 NM'));
    }
    await page.locator('[data-geoid="13291"]').dispatchEvent('click');
    assert.equal(await page.locator('.county-base-list [data-base-id="mt-nc-lf6"]').count(),1);
    await page.locator('[data-geoid="45033"]').dispatchEvent('click');
    assert.equal(await page.locator('.county-base-list [data-base-id="mt-nc-lifelink1"]').count(),1);
    // South Carolina: each new rotor site is inside its independently identified home county.
    for(const [county,base] of [['45007','mt-sc-anmed'],['45029','mt-sc-care'],['45067','mt-sc-airreach'],['45047','mt-sc-mtone'],['45019','mt-sc-meducare1'],['45085','mt-sc-meducare2'],['45057','mt-sc-meducare3'],['45075','mt-sc-meducare4'],['45083','mt-sc-regional1']]){
      await page.locator(`[data-geoid="${county}"]`).dispatchEvent('click');
      assert((await page.locator(`.county-base-list [data-base-id="${base}"]`).innerText()).includes('0 NM'));
    }
    // South Carolina bases also qualify across the state boundary in Georgia.
    await page.locator('[data-geoid="13147"]').dispatchEvent('click');
    assert.equal(await page.locator('.county-base-list [data-base-id="mt-sc-anmed"]').count(),1);
    // Florida: newly reviewed rotor-wing bases have zero distance in their home county.
    for(const [county,base] of [['12001','mt-fl-sc1'],['12127','mt-fl-sc3'],['12113','mt-fl-sc6'],['12103','mt-fl-lifeline1'],['12105','mt-fl-airstar1'],['12089','mt-fl-trauma-n'],['12023','mt-fl-trauma-lc'],['12053','mt-fl-mtc']]){
      await page.locator(`[data-geoid="${county}"]`).dispatchEvent('click');
      assert((await page.locator(`.county-base-list [data-base-id="${base}"]`).innerText()).includes('0 NM'));
    }
    // Georgia: both Dublin bases are inside Laurens; southern and northern sites are selectable.
    for(const [county,base] of [['13185','ae-ga-190'],['13111','mt-ga-lf4'],['13129','mt-ga-lf3'],['13285','ae-ga-77']]){
      await page.locator(`[data-geoid="${county}"]`).dispatchEvent('click');
      assert.equal(await page.locator('.county-base-list li').first().getAttribute('data-base-id'),base);
    }
    await page.locator('[data-geoid="13175"]').dispatchEvent('click');
    for(const id of ['ae-ga-102','ae-ga-176']){
      assert((await page.locator(`.county-base-list [data-base-id="${id}"]`).innerText()).includes('0 NM'));
    }
    // Pennsylvania has selectable counties, cross-border coverage, and an honest status note.
    await page.locator('[data-geoid="42073"]').dispatchEvent('click');
    assert((await page.locator('#selection').innerText()).includes('Legacy Mid-Atlantic listing is unverified'));
    assert.equal(await page.locator('.county-base-list [data-base-id="mt-oh-air-bear"]').count(),1);
    await page.locator('[data-geoid="42101"]').dispatchEvent('click');
    assert.equal(await page.locator('.county-base-list li').count(),0);
    assert.equal(await page.locator('.radius.active').count(),0);
    // Ohio program pins fall inside their home counties and sort first.
    for(const [county,base] of [['39015','ae-oh-89'],['39145','ae-oh-97'],['39045','ae-oh-101'],['39089','ae-oh-107'],['39153','mt-oh-air-bear']]){
      await page.locator(`[data-geoid="${county}"]`).dispatchEvent('click');
      assert.equal(await page.locator('.county-base-list li').first().getAttribute('data-base-id'),base);
    }
    // Michigan rotor bases qualify; nearby fixed-wing-only bases do not.
    await page.locator('[data-geoid="26041"]').dispatchEvent('click');
    assert.equal(await page.locator('.county-base-list li').first().getAttribute('data-base-id'),'gf-mi-escanaba');
    assert.equal(await page.locator('.county-base-list [data-base-id="gf-mi-iron-mountain"]').count(),0);
    await page.locator('[data-geoid="26145"]').dispatchEvent('click');
    assert.equal(await page.locator('.county-base-list li').first().getAttribute('data-base-id'),'mt-mi-flightcare');
    // Hospital aviation partnerships qualify even when absent from membership lists.
    await page.locator('[data-geoid="55085"]').dispatchEvent('click');
    assert.equal(await page.locator('.county-base-list li').first().getAttribute('data-base-id'),'mt-wi-aspirus-1');
    assert.equal(await page.locator('.county-base-list [data-base-id="mt-wi-aspirus-2"]').count(),1);
    await page.locator('[data-geoid="55073"]').dispatchEvent('click');
    assert.equal(await page.locator('.county-base-list li').first().getAttribute('data-base-id'),'mt-wi-aspirus-2');
    // Minnesota mixed airport site is eligible through its helicopter program.
    await page.locator('[data-geoid="27061"]').dispatchEvent('click');
    assert((await page.locator('#selection h2').innerText()).includes('Itasca'));
    assert.deepEqual(await page.locator('.county-base-list li').evaluateAll(els=>els.map(e=>e.dataset.baseId)),['gf-mn-grand-rapids']);
    assert.equal(await page.locator('.radius.active').count(),1);
    // ND must not imply the unresolved Williston launch site or future Watford base is mapped.
    await page.locator('[data-geoid="38105"]').dispatchEvent('click');
    assert((await page.locator('#selection').innerText()).includes('Williston fixed-wing launch location unresolved'));
    assert.equal(await page.locator('.county-base-list li').count(),0);
    assert.equal(await page.locator('.radius.active').count(),0);
    // SD is selectable, with incomplete neighboring inventory stated explicitly.
    await page.locator('[data-geoid="46103"]').dispatchEvent('click');
    assert((await page.locator('#selection').innerText()).includes('No current in-state GMR bases verified in South Dakota'));
    assert.equal(await page.locator('.county-base-list [data-base-id="gf-wy-030"]').count(),0);
    // Wyoming includes rotor programs and excludes separate fixed-wing bases.
    await page.locator('[data-geoid="56013"]').dispatchEvent('click');
    assert.equal(await page.locator('.county-base-list [data-base-id="gf-wy-204"]').count(),1);
    assert.equal(await page.locator('.county-base-list [data-base-id="gf-wy-029"]').count(),0);
    await page.locator('[data-geoid="56021"]').dispatchEvent('click');
    assert.equal(await page.locator('.county-base-list [data-base-id="reach-wy-70"]').count(),1);
    await page.locator('[data-geoid="56025"]').dispatchEvent('click');
    assert.equal(await page.locator('.county-base-list [data-base-id="mt-wy-289"]').count(),1);
    await page.locator('[data-geoid="56005"]').dispatchEvent('click');
    assert.equal(await page.locator('.county-base-list [data-base-id="gf-wy-030"]').count(),0);
    // Colorado rotor bases qualify; the separate Alamosa fixed-wing site does not.
    await page.locator('[data-geoid="08003"]').dispatchEvent('click');
    assert.equal(await page.locator('.county-base-list [data-base-id="gf-co-203"]').count(),1);
    assert.equal(await page.locator('.county-base-list [data-base-id="gf-co-015"]').count(),0);
    await page.locator('[data-geoid="08069"]').dispatchEvent('click');
    assert.equal(await page.locator('.county-base-list [data-base-id="reach-co-30"]').count(),1);
    await page.locator('[data-geoid="08005"]').dispatchEvent('click');
    assert.equal(await page.locator('.county-base-list [data-base-id="gf-co-071"]').count(),0);
    // Alabama includes the dedicated pediatric helicopter, not AirMed's airport reference.
    await page.locator('[data-geoid="01073"]').dispatchEvent('click');
    assert.equal(await page.locator('.county-base-list [data-base-id="ami-birmingham"]').count(),0);
    assert.equal(await page.locator('.county-base-list [data-base-id="mt-al-childrens"]').count(),1);
    await page.locator('[data-geoid="01083"]').dispatchEvent('click');
    assert.equal(await page.locator('.county-base-list [data-base-id="ael-177"]').count(),1);
    // Mississippi fixed-wing AirCare 5 stays on the map but not in county helicopter lists.
    await page.locator('[data-geoid="28121"]').dispatchEvent('click');
    assert.equal(await page.locator('.county-base-list [data-base-id="gf-ms-292"]').count(),0);
    assert.equal(await page.locator('.county-base-list [data-base-id="mt-ms-175"]').count(),1);
    await page.locator('[data-geoid="28001"]').dispatchEvent('click');
    assert.equal(await page.locator('.county-base-list [data-base-id="ael-99"]').count(),1);
    // Both Jackson programs qualify; shared Memphis/Paris facilities are counted once each.
    await page.locator('[data-geoid="47113"]').dispatchEvent('click');
    for(const id of ['ael-7','ael-188'])assert.equal(await page.locator(`.county-base-list [data-base-id="${id}"]`).count(),1);
    await page.locator('[data-geoid="47079"]').dispatchEvent('click');
    assert.equal(await page.locator('.county-base-list [data-base-id="ael-159"]').count(),1);
    assert((await page.locator('.county-base-list [data-base-id="ael-159"]').innerText()).includes('123 / 159'));
    await page.locator('[data-geoid="47157"]').dispatchEvent('click');
    assert.equal(await page.locator('.county-base-list [data-base-id="mt-tn-257"]').count(),1);
    // Louisiana uses parish labels, including accessible names and result distances.
    await page.locator('[data-geoid="22003"]').dispatchEvent('click');
    assert.equal(await page.locator('#selection h2').innerText(),'Allen Parish, LA');
    assert((await page.locator('[data-geoid="22003"]').getAttribute('aria-label')).startsWith('Allen Parish, LA'));
    assert.equal(await page.locator('.county-base-list [data-base-id="airevac-eb3025e4"]').count(),1);
    assert((await page.locator('.county-base-list [data-base-id="airevac-eb3025e4"] .county-distance').innerText()).includes('Inside parish'));
    assert(!/county/i.test(await page.locator('#selection').innerText()));
    await page.locator('[data-geoid="22097"]').dispatchEvent('click');
    assert.equal(await page.locator('.county-base-list [data-base-id="ael-124"]').count(),1);
    // Wichita's shared rotor/fixed site qualifies; Kansas fixed-only sites do not.
    await page.locator('[data-geoid="20173"]').dispatchEvent('click');
    assert.equal(await page.locator('.county-base-list [data-base-id="mt-eaglemed-wichita"]').count(),1);
    assert(await page.locator('.radius.active').evaluateAll(nodes=>nodes.some(el=>el.__data__.id==='mt-eaglemed-wichita')));
    // Arkansas's relocated rotor base is represented in its new county.
    await page.locator('[data-geoid="05071"]').dispatchEvent('click');
    assert.equal(await page.locator('.county-base-list [data-base-id="ael-22"]').count(),1);
    assert((await page.locator('.county-base-list [data-base-id="ael-22"]').innerText()).includes('Clarksville'));
    // Gallup's mixed site qualifies for NM counties; closed/withheld records do not.
    await page.locator('[data-geoid="35031"]').dispatchEvent('click');
    assert.equal(await page.locator('.county-base-list [data-base-id="gfl-gallup-airport"]').count(),1);
    assert(await page.locator('.radius.active').evaluateAll(nodes=>nodes.some(el=>el.__data__.id==='gfl-gallup-airport')));
    // Border-state rotor bases remain; SAT's county list contains only AEL 148.
    await page.locator('[data-county="Lubbock"]').dispatchEvent('click');
    assert.equal(await page.locator('.county-base-list [data-base-id="medtrans-46bff629"]').count(),1,'Mixed AeroCare I + III must remain included');
    assert(await page.locator('.radius.active').evaluateAll(nodes=>nodes.some(el=>el.__data__.id==='medtrans-46bff629')));
    assert(rows.some(r=>r.matches.some(m=>bases.find(b=>b.id===m.id).state!=='TX')));
    await bexar.focus();await page.keyboard.press('Enter');
    for(const b of bases.filter(b=>b.siteGroup==='san-antonio-international'))assert.equal(await page.locator(`.county-base-list [data-base-id="${b.id}"]`).count(),b.operator==='airmed'?0:1);
    const muted=await page.locator('.radius.county-muted').first().evaluate(el=>getComputedStyle(el).stroke);
    assert.equal(muted,'rgb(170, 182, 188)');
    await page.locator('#close-selection').click();
    assert.equal(await page.locator('.county-selected,.county-muted,.radius.active').count(),0);
    await page.locator('#search').fill('Uvalde');
    await page.locator('#rings').uncheck();
    await bexar.focus();await page.keyboard.press('Space');
    assert.equal(await page.locator('#search').inputValue(),'');
    assert(await page.locator('#rings').isChecked());
    assert.equal(await page.locator('.radius').count(),bases.length);
    await page.locator('#labels').check();
    assert.equal(await page.locator('.county-selected').count(),1);
    await page.locator('#search').fill('San Antonio');
    assert.equal(await page.locator('.county-selected').count(),0);
    await page.locator('#search').fill('');
    await page.locator('#labels').uncheck();
    const out=process.env.SCREENSHOT_DIR;if(out)fs.mkdirSync(out,{recursive:true});
    for(const [width,height] of [[390,844],[768,1024],[1440,900]]){
      await page.setViewportSize({width,height});await page.waitForTimeout(180);
      await bexar.focus();await page.keyboard.press('Enter');
      const panel=await page.locator('#selection').boundingBox();
      assert(panel.x>=0&&panel.x+panel.width<=width&&panel.y>=0&&panel.y+panel.height<=height);
      if(width<=700){const countyBox=await bexar.boundingBox();assert(countyBox.y+countyBox.height<panel.y,'Selected county must remain above mobile panel');}
      assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
      assert(await page.locator('#selection').evaluate(el=>el.scrollHeight>el.clientHeight));
      const lastLink=page.locator('.county-base-list a').last();await lastLink.scrollIntoViewIfNeeded();
      assert(await lastLink.isVisible());
      await page.locator('#selection').evaluate(el=>el.scrollTop=0);
      if(out)await page.screenshot({path:path.join(out,`county-bexar-${width}.png`)});
    }
    await page.locator('#zoom-in').click();await page.waitForTimeout(250);
    assert.equal(await page.locator('.county-selected').count(),1);
    await page.locator('#reset').click();
    assert.equal(await page.locator('#selection').isVisible(),false);
    assert.deepEqual(errors,[]);
    console.log(JSON.stringify({passed:true,counties:rows.length,countiesChecked:checkedRows.length,state:stateScope||'all',baseScope:baseScope||null,allListsAndRings:true,clickOnly:true,keyboard:true,borderBases:true,sharedSAT:true,mobile:true}));
  }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
