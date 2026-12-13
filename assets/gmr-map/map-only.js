(() => {
  'use strict';
  const data=window.GMR_MAP_ONLY_DATA;
  const $=id=>document.getElementById(id);
  const operators={airevac:{name:'Air Evac Lifeteam',color:'#b53942'},medtrans:{name:'Med-Trans',color:'#197790'},airmed:{name:'AirMed International',color:'#32794c'},guardian:{name:'Guardian Flight',color:'#7753a6'},reach:{name:'REACH Air Medical Services',color:'#b66a1a'}};
  const escape=value=>String(value).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const modeText=b=>b.mode==='Air medical'?'Aircraft type not established':b.mode;
  const sharedNames={
    'hi-phnl':'Honolulu: Guardian Flight 034 + REACH 87',
    'hi-phli':'Lihue: Guardian Flight 036 + REACH 88',
    'hi-phog':'Kahului: Guardian Flight 054 + REACH 48',
    'anchorage-airport':'Anchorage: Guardian Flight 021 + 079',
    'kenai-airport':'Kenai: Guardian Flight 077 + 227',
    'bend-airport':'Bend Municipal Airport: AirLink I + II',
    'klamath-airport':'Klamath Falls: AirLink III + IV',
    'redding-airport':'Redding Regional Airport: REACH 5 + 50',
    'elko-airport':'Elko Regional Airport: REACH 23 + 58',
    'reno-tahoe':'Reno–Tahoe International: REACH 64 + 84',
    'san-antonio-international':'San Antonio: AEL 148 + AirMed International',
    'mount-vernon-joint-base':'Joint Base Jefferson: AEL 11 + AEL 172',
    'banner-casa-grande':'Casa Grande: BannerAir 4 + 5',
    'yuma-airport':'Yuma Airport: Guardian Flight 47 + 219'
  };
  const members=b=>b.members || [b];
  const socialPages=new Map((window.GMR_FACEBOOK_DATA?.rows||[]).map(row=>[row.id,row]));
  const socialDetail=b=>{
    const page=socialPages.get(b.id);
    return page?.url?`<div class="social-link"><a href="${escape(page.url)}" target="_blank" rel="noopener noreferrer">Facebook ↗</a><span>${escape(page.scope)}</span></div>`:'';
  };
  const memberDetails=b=>members(b).map(x=>`<div class="member"><h2>${escape(x.name)}</h2><p>${escape(modeText(x))}</p>${socialDetail(x)}${x.locationNote?`<p class="provenance">${escape(x.locationNote)}</p>`:''}</div>`).join('')+'<p class="provenance">Base identified in public sources.</p>';
  let tooltipTimer,tooltipId=null;
  const keepTooltip=()=>clearTimeout(tooltipTimer);
  function hideTooltip(){keepTooltip();$('tooltip').hidden=true;tooltipId=null;}
  function scheduleTooltipHide(){keepTooltip();tooltipTimer=setTimeout(()=>{if(!$('tooltip').matches(':hover')&&!$('tooltip').contains(document.activeElement))hideTooltip();},300);}
  const kind=b=>{
    const modes=members(b).map(x=>x.mode.toLowerCase());
    const rotor=modes.some(x=>x.includes('rotor')),fixed=modes.some(x=>x.includes('fixed'));
    return rotor&&fixed?'mixed':rotor?'rotor':fixed?'fixed':'unknown';
  };
  let scale=1,selected=null,selectedCounty=null,hovered=null,visible=[],points=[],width=1000,height=860;
  const alaskaSuffix=/ (City and Borough|Census Area|Borough|Municipality)$/;
  const alaskaUnits=new Map(data.counties.features.filter(f=>f.properties.geoid?.startsWith('02')).map(f=>[f.properties.geoid,f.properties.name.match(alaskaSuffix)[1]]));
  const countyName=f=>countyState(f)==='CT'?f.properties.name.replace(/ Planning Region$/,''):countyId(f)==='24510'?'Baltimore':countyState(f)==='AK'?f.properties.name.replace(alaskaSuffix,''):countyId(f)==='32510'?'Carson':(f.properties.NAME || f.properties.name).replace(/ (County|Parish)$/,'');
  const countyUnit=(state,id)=>state==='CT'?'Planning Region':state==='AK'?alaskaUnits.get(id):((state==='VA'&&Number(id?.slice(2))>=500)||id==='29510'||id==='32510'||id==='24510')?'City':state==='LA'?'Parish':'County';
  const countyId=f=>f.properties.GEOID || f.properties.geoid;
  const stateNotes={NH:"No current in-state GMR flight base was verified in New Hampshire. No mapped helicopter circle reaches this state. Other providers may operate here.",VT:"No current in-state GMR flight base was verified in Vermont. Mapped helicopter circles reach 1 of 14 county equivalents.",MA:"No current in-state GMR flight base was verified in Massachusetts. Mapped helicopter circles reach 4 of 14 county equivalents.",RI:"No current in-state GMR flight base was verified in Rhode Island. No mapped helicopter circle reaches this state. Other providers may operate here.",CT:"No current in-state GMR flight base was verified in Connecticut. Mapped helicopter circles reach 8 of 9 county equivalents.",NY:"SkyHealth 246 is mapped at Republic Airport. Wappingers Falls is a provisional operating location, included in county results. Its permanent base status is unverified.",NJ:"No current in-state GMR flight base was verified in New Jersey. Mapped helicopter circles reach 15 of 21 county equivalents.",DE:"No current in-state GMR flight base was verified in Delaware. No mapped helicopter circle reaches this state. Other providers may operate here.",MD:"No current in-state GMR flight base was verified in Maryland. Mapped helicopter circles reach 10 of 24 county equivalents.",HI:'Six airports, four helicopters and five airplanes. Airport locations are approximate. The Lihue helicopter pad is unverified. County results include only helicopters.',AK:'Eight airports, nine fixed-wing operations and one helicopter. Area selections show only the Kenai helicopter. Airport positions are approximate.',WA:'No current GMR flight base was verified in Washington. The 75 NM circle from Medevac 503 in Hillsboro, Oregon touches nine counties. Other providers operate in Washington.',OR:'Oregon includes five helicopters and three airplanes at six mapped locations. The Bend helicopter uses a provisional airport location. Bend and Klamath Falls each share one pin. County results include only their helicopters.',CA:'California includes 30 helicopter and six airplane operations. REACH 5 and 50 share a Redding airport pin. Airport and hospital references are approximate. County results exclude fixed-wing-only operations. Oregon overlaps are included.',NV:'Nevada includes 16 counties and Carson City. Elko shares one airport pin for helicopter and airplane operations. Reno–Tahoe has two airplanes and Reno–Stead has a helicopter. Las Vegas marks a registered office. Exact staging and neighboring-state coverage remain uncertain.',AZ:'Arizona includes Med-Trans and Guardian Flight programs. BannerAir 4 and 5 share a Casa Grande pin. Yuma airport combines a helicopter and an airplane. Parker staging is approximate; only one Parker base appears in the network directory. County results include rotor operations only.',UT:'One corroborated Eagle Air Med / Guardian Flight fixed-wing base at Blanding Municipal Airport, using an approximate airport-apron reference; exact routine aircraft parking is unverified. No current in-state GMR rotor base independently corroborated. Fixed-only operations are excluded from county selections. Legacy MountainStar references remain unplotted; adjacent-state review is incomplete.',ID:'One corroborated Portneuf Air Rescue rotor program in Pocatello, operated through the Guardian Flight / Med-Trans partnership. The pin uses an approximate mapped helipad reference on the current hospital campus; an older ID64 coordinate points to a different site and is not used. Adjacent-state review is incomplete.',MT:'No current in-state GMR air base was independently corroborated. County results show overlap from currently mapped neighboring rotor/mixed bases. Legacy Butte and Sidney references remain unplotted; this does not mean Montana lacks air-medical service. Adjacent-state review is incomplete.',NE:'Two corroborated Air Link operations at Scottsbluff: a Med-Trans helicopter on the hospital campus and a Guardian Flight airplane at the regional airport. Pins use approximate ground-pad and airport references; exact routine pad and airplane hangar remain unverified. Fixed-only operations are excluded from county selections. Adjacent-state review is incomplete.',IA:'Three publicly corroborated rotor programs: Air Evac 59 at Keokuk, Wings Air Rescue at Sioux City and LifeGuard at Cedar Rapids. Keokuk uses an approximate approved airport lease-site reference; exact launch-pad position remains unverified. Clarinda remains unplotted. Adjacent-state review is incomplete.',MO:'Eleven publicly corroborated Air Evac rotor bases, including four MU Health programs. Sullivan remains unplotted because current operation is unresolved. Salem public addresses conflict; Osage Beach pad choice remains qualified. Adjacent-state review is incomplete.',IL:'Twelve publicly corroborated rotor programs at eleven locations. Air Evac 11 and 172 share Joint Base Jefferson. Exact hangar or staging positions at Mount Vernon, Mattoon, Raleigh and Watson remain unresolved; these references are approximate. Decatur is excluded following its announced closure. Adjacent-state review is incomplete.',IN:'Six publicly corroborated Air Evac-operated rotor sites, including Lutheran Air 1, 2 and 3. Portland and Wabash airport apron references are approximate; exact assigned hangars remain unresolved. Knox public street numbers differ. Adjacent-state review is incomplete.',KY:'Nineteen publicly corroborated Air Evac sites. Legacy Jenkins / Wings III is not duplicated; HEART at Norton is already mapped. Airport facility references are approximate where exact hangars remain unresolved. Adjacent-state review is incomplete.',WV:'Three publicly corroborated Air Evac sites. New Martinsville / AEL 78 remains unplotted because current operations are not independently corroborated. Pad references are approximate; adjacent-state review is incomplete.',VA:'Approximate airport and hospital references are labeled; exact hangars and several routine staging positions remain unresolved. Older Marion and Dinwiddie locations are not duplicated. Adjacent-state review is incomplete.',NC:'Laurinburg uses a qualified hospital heliport reference; exact current staging is unresolved. Andrews uses an approximate airport facility reference. Former Salisbury GMR service is excluded. Adjacent-state review is incomplete.',SC:'Approximate airport and hospital references are labeled. Orangeburg routine pad and several aircraft parking positions remain unresolved. Conflicting Greenville listings remain unplotted. Adjacent-state review is incomplete.',FL:'Approximate airport and hospital-facility references are labeled. Pierson hangar and several routine aircraft parking positions remain unverified. Conflicting legacy listings remain unplotted.',GA:'Approximate airport and temporary-facility references are labeled. Unverified listings in Augusta, Elberton and Greensboro remain unplotted. Adjacent-state review is incomplete.',PA:'No current in-state GMR bases verified in Pennsylvania. Legacy Mid-Atlantic listing is unverified. Neighboring-state review remains incomplete.',SD:'No current in-state GMR bases verified in South Dakota. Neighboring-state review remains incomplete.',ND:'Williston fixed-wing launch location unresolved; pending bases excluded. Neighboring-state review remains incomplete.'};
  const countyState=f=>data.reviewedStates.find(s=>countyId(f).startsWith(s.fips))?.code || '';
  const countyEligibleIds=new Set(data.bases.filter(b=>!/fixed/i.test(b.mode)||/rotor/i.test(b.mode)).map(b=>b.id));
  const countyCoverage=new Map(window.GMR_COUNTY_COVERAGE.counties.map(c=>[c.id,{...c,matches:c.matches.filter(m=>countyEligibleIds.has(m.id))}]));
  const basesById=new Map(data.bases.map(b=>[b.id,b]));
  const orient=coordinates=>d3.geoArea({type:'Polygon',coordinates})>2*Math.PI?coordinates.map(r=>[...r].reverse()):coordinates;
  const feature=f=>({...f,geometry:{...f.geometry,coordinates:f.geometry.type==='MultiPolygon'?f.geometry.coordinates.map(orient):orient(f.geometry.coordinates)}});
  const counties=data.counties.features.map(feature),texas=(data.states || data.texas).features.map(feature);
  // Alaska spans both sides of the date line. Fit its land and geodesic rings together.
  const regionFor=state=>state==='AK'||state==='HI'?state:'mainland';
  const extentFor=region=>({type:'FeatureCollection',features:[...texas.filter(f=>regionFor(f.properties.state)===region),...data.bases.filter(b=>regionFor(b.state)===region).map(b=>({type:'Feature',geometry:b.circle}))]});
  const extent=extentFor('mainland'),akExtent=extentFor('AK');
  // Honolulu County includes the remote Northwestern Hawaiian Islands.
  // Separate only the display geometry. County selection uses the entire county.
  const hiParts=new Map();
  for(const f of [...counties.filter(f=>countyState(f)==='HI'),...texas.filter(f=>f.properties.state==='HI')]){
    const g=f.geometry,polys=g.type==='Polygon'?[g.coordinates]:g.coordinates;
    const part=remote=>({type:'MultiPolygon',coordinates:polys.filter(p=>(p[0][0][0]<-161)===remote)});
    hiParts.set(f,[part(false),part(true)]);
  }
  const hiOutline=texas.find(f=>f.properties.state==='HI');
  const [islands,northwest]=hiParts.get(hiOutline);
  const hiRings=new Set(data.bases.filter(b=>b.state==='HI').map(b=>b.circle));
  const hiExtent={type:'GeometryCollection',geometries:[islands,...hiRings]};
  const akShapes=new Set([...counties.filter(f=>countyState(f)==='AK'),...texas.filter(f=>f.properties.state==='AK'),...data.bases.filter(b=>b.state==='AK').map(b=>b.circle)]);
  const mainland=d3.geoConicConformal().parallels([27.5,35]).rotate([100,0]);
  const alaska=d3.geoConicConformal().parallels([55,65]).rotate([154,0]);
  const lowerPath=d3.geoPath(mainland),akPath=d3.geoPath(alaska),svg=d3.select('#map');
  const hawaii=d3.geoConicConformal().parallels([19,22]).rotate([157.5,0]);
  const remote=d3.geoMercator().rotate([170,0]);
  const hiPath=d3.geoPath(hawaii),remotePath=d3.geoPath(remote);
  const projection=point=>(point[1]>50?alaska:point[0]<-140?hawaii:mainland)(point);
  const path=shape=>{
    if(hiParts.has(shape)){
      const [local,outer]=hiParts.get(shape);
      return hiPath(local)+(outer.coordinates.length?remotePath(outer):'');
    }
    return (akShapes.has(shape)?akPath:hiRings.has(shape)?hiPath:lowerPath)(shape);
  };
  path.centroid=shape=>hiParts.has(shape)?hiPath.centroid(hiParts.get(shape)[0]):(akShapes.has(shape)?akPath:lowerPath).centroid(shape);
  const airplane='M0,-10 C1.1,-10 1.5,-8 1.5,-6 L1.5,-2 L9,2 L9,4 L1.5,2 L1.2,6 L4,8 L4,9 L0,8 L-4,9 L-4,8 L-1.2,6 L-1.5,2 L-9,4 L-9,2 L-1.5,-2 L-1.5,-6 C-1.5,-8 -1.1,-10 0,-10Z';
  const helicopter='M0,-8 C2.7,-8 3,-5 2.5,-2 L1.4,2 L.8,7 L3.5,8 L3.5,9 L0,8.5 L-3.5,9 L-3.5,8 L-.8,7 L-1.4,2 L-2.5,-2 C-3,-5 -2.7,-8 0,-8Z M-9,-3 L9,-3 M-6.5,-9 L6.5,3';
  svg.append('defs').html(`<clipPath id="glyph-left"><rect x="-11" y="-12" width="11" height="24"/></clipPath><clipPath id="glyph-right"><rect x="0" y="-12" width="11" height="24"/></clipPath><g id="glyph-fixed"><path d="${airplane}"/></g><g id="glyph-rotor"><path d="${helicopter}"/></g><g id="glyph-mixed"><path d="${helicopter}" clip-path="url(#glyph-left)"/><path d="${airplane}" clip-path="url(#glyph-right)"/></g>`);
  const world=svg.append('g');
  const countyLayer=world.append('g').selectAll('path').data(counties).join('path').attr('class','county');
  countyLayer.append('title').text(f=>`${countyName(f)} ${countyUnit(countyState(f),countyId(f))}, ${countyState(f)}`);
  countyLayer.attr('data-county',countyName).attr('data-geoid',countyId).attr('data-state',countyState).attr('tabindex',0).attr('role','button')
    .attr('aria-label',f=>`${countyName(f)} ${countyUnit(countyState(f),countyId(f))}, ${countyState(f)}: show bases within 75 nautical miles`)
    .on('click',(event,f)=>{event.stopPropagation();selectCounty(f);})
    .on('keydown',(event,f)=>{if(event.key==='Enter'||event.key===' '){event.preventDefault();event.stopPropagation();selectCounty(f);}});
  const boundary=world.append('g').selectAll('path').data(texas).join('path').attr('class','texas-outline');
  const rings=world.append('g');
  const states=world.append('g').selectAll('text').data([['TEXAS',-100,31],['NEW MEXICO',-104.5,34.8],['OKLAHOMA',-98,35.6],['LOUISIANA',-92.3,31.2],['ARKANSAS',-93.2,34.7],['KANSAS',-98.3,38.5],['TENNESSEE',-86.3,35.85],['MISSISSIPPI',-89.7,32.5],['ALABAMA',-86.8,32.7],['COLORADO',-105.5,39.0],['WYOMING',-107.5,43.0],['SOUTH DAKOTA',-100.0,44.5],['NORTH DAKOTA',-100.5,47.5],['MINNESOTA',-94.5,46.0],['WISCONSIN',-89.8,44.5],['MICHIGAN',-84.8,43.7],['OHIO',-82.8,40.2],['PENNSYLVANIA',-77.8,40.9],['GEORGIA',-83.5,32.6],['FLORIDA',-81.6,27.4],['SOUTH CAROLINA',-80.8,33.8],['NORTH CAROLINA',-79.6,35.6],['VIRGINIA',-79.2,37.5],['WEST VIRGINIA',-80.6,38.7],['KENTUCKY',-85.2,37.6],['INDIANA',-86.1,39.9],['ILLINOIS',-89.2,40.0],['MISSOURI',-92.6,38.5],['IOWA',-93.5,42.1],['NEBRASKA',-99.8,41.5],['MONTANA',-109.6,47.0],['IDAHO',-114.5,44.2],['UTAH',-111.7,39.2],['ARIZONA',-111.9,34.3],['NEVADA',-116.65,39.3],['CALIFORNIA',-119.7,36.8],['OREGON',-120.5,44.1],['WASHINGTON',-120.5,47.43],['ALASKA',-155.2,65.5],["MD", -76.75, 39.2],["DE", -75.45, 38.91],["NJ", -74.6, 40.15],["NY", -75.4, 42.9],["CT", -72.68, 41.59],["RI", -71.53, 41.66],["MA", -71.86, 42.32],["VT", -72.7, 44.12],["NH", -71.58, 43.62],['HAWAII',-159.2,19.2]]).join('text').attr('class','state-label').attr('text-anchor','middle').text(d=>d[0]);
  const outerFrame=world.insert('rect',':first-child').attr('fill','white').attr('stroke','#c6d6da').attr('rx',5).attr('pointer-events','none');
  const outerLabel=world.append('text').attr('text-anchor','middle').attr('class','state-label').text('NW ISLANDS · INSET');
  const markers=world.append('g'),labels=world.append('g');
  const zoom=d3.zoom().scaleExtent([1,14]).on('zoom',event=>{
    scale=event.transform.k;
    world.attr('transform',event.transform);
    positionMarks();
    hideTooltip();
  });
  svg.call(zoom).on('dblclick.zoom',null).on('click',()=>clearSelection());

  function positionMarks(){
    markers.selectAll('.base-marker').attr('transform',b=>`translate(${projection([b.lng,b.lat])}) scale(${1/scale})`);
    labels.selectAll('text').attr('x',b=>projection([b.lng,b.lat])[0]).attr('y',b=>projection([b.lng,b.lat])[1]).attr('dx',9/scale).attr('dy',-8/scale).style('font-size',`${11/scale}px`).style('stroke-width',`${3/scale}px`);
    states.style('display',d=>d[0].length===2&&$('state-view').value==='all'&&scale<2? 'none':null).style('font-size',`${12/scale}px`).style('opacity',scale>2?.35:1);
  }
  function preview(){
    markers.selectAll('.base-marker').classed('preview',function(b){return kind(b)!=='unknown'&&(hovered===b.id||this===document.activeElement);});
  }
  function showTooltip(event,b){
    keepTooltip();
    const box=$('map').getBoundingClientRect(),target=event.currentTarget.getBoundingClientRect();
    if(tooltipId!==b.id){
      $('tooltip').innerHTML='<button class="tip-close" type="button" aria-label="Close quick details">×</button>'+memberDetails(b);
      $('tooltip').querySelector('.tip-close').onclick=hideTooltip;
      tooltipId=b.id;
    }
    $('tooltip').hidden=false;
    const tip=$('tooltip'),x=Number.isFinite(event.clientX)?event.clientX:target.left+target.width/2,y=Number.isFinite(event.clientY)?event.clientY:target.top+target.height/2;
    const place=(anchor,size,space)=>{
      const limit=space-size-8;
      if(anchor+12>limit&&anchor-size-12>=8)return anchor-size-12;
      return Math.max(8,Math.min(anchor+12,limit));
    };
    tip.style.left=`${place(x-box.left,tip.offsetWidth,box.width)}px`;
    tip.style.top=`${place(y-box.top,tip.offsetHeight,box.height)}px`;
  }
  function selectionStyle(){
    const ids=new Set(selectedCounty?selectedCounty.matches.map(m=>m.id):selected?members(selected).map(b=>b.id):[]);
    countyLayer.classed('county-selected',f=>countyId(f)===selectedCounty?.id).attr('aria-pressed',f=>String(countyId(f)===selectedCounty?.id));
    markers.selectAll('.base-marker').classed('selected',b=>selectedCounty?members(b).some(x=>ids.has(x.id)):b.id===selected?.id);
    rings.selectAll('path').classed('active',b=>ids.has(b.id)).classed('county-muted',b=>!!selectedCounty&&!ids.has(b.id)).style('opacity',b=>selected&&!ids.has(b.id)?.22:1);
    $('selection').classList.toggle('county-selection',!!selectedCounty);
  }
  function clearSelection(){selected=null;selectedCounty=null;$('selection').hidden=true;hideTooltip();selectionStyle();}
  function positionCounty(){
    if(!selectedCounty||width>700||$('selection').hidden)return;
    const f=counties.find(f=>countyId(f)===selectedCounty.id),[x,y]=path.centroid(f);
    const available=$('selection').getBoundingClientRect().top-$('map').getBoundingClientRect().top;
    const current=d3.zoomTransform(svg.node());
    svg.call(zoom.transform,d3.zoomIdentity.translate(width/2-x*current.k,available/2-y*current.k).scale(current.k));
  }
  function selectCounty(f){
    selected=null;selectedCounty=countyCoverage.get(countyId(f));
    // County results exclude exclusively fixed-wing operations; mixed bases qualify.
    $('search').value='';$('aircraft').value='all';$('rings').checked=true;
    document.querySelectorAll('#operators input').forEach(el=>el.checked=true);
    closeFilters();render();
    const matches=selectedCounty.matches;
    const unit=countyUnit(selectedCounty.state,selectedCounty.id).toLowerCase();
    $('selection-content').innerHTML=`<h2>${escape(selectedCounty.name)} ${countyUnit(selectedCounty.state,selectedCounty.id)}, ${escape(selectedCounty.state)}</h2><p>${matches.length} mapped ${matches.length===1?'base has':'bases have'} a 75 NM radius touching this ${unit}.</p><p class="provenance">Closest to farthest by distance to the nearest point in the ${unit}. Bases inside are 0 NM. ${countyEligibleIds.size} eligible mapped bases checked; mixed rotor/fixed-wing bases included, exclusively fixed-wing operations excluded.</p>${!['TX','AK','HI'].includes(selectedCounty.state)?'<p class="provenance">Adjacent-state inventory is still being expanded. Results cover the bases currently on this map.</p>':''}${stateNotes[selectedCounty.state]?`<p class="provenance">${escape(stateNotes[selectedCounty.state])}</p>`:''}${matches.length?`<ol class="county-base-list">${matches.map(m=>{const b=basesById.get(m.id);return `<li data-base-id="${escape(b.id)}"><strong>${escape(b.name)}</strong><p class="county-distance">${m.distanceMeters===0?`0 NM · Inside ${unit}`:`${(m.distanceMeters/1852).toFixed(2)} NM to ${unit}`}</p><p>${escape(modeText(b))}</p>${socialDetail(b)}</li>`;}).join('')}</ol>`:`<p class="empty">No eligible mapped base radius touches this ${unit}.</p>`}<p class="provenance">Geographic overlap, not guaranteed service availability.</p>`;
    $('selection').hidden=false;
    $('selection').scrollTop=0;
    positionCounty();
  }
  function select(b,focus=false){
    if(focus&&$('state-view').value!=='all'&&regionFor($('state-view').value)!==regionFor(members(b)[0].state)){
      $('state-view').value=members(b)[0].state;resize();
    }
    selected=b;selectedCounty=null;
    $('selection-content').innerHTML=memberDetails(b);
    $('selection').hidden=false;
    hideTooltip();
    selectionStyle();
    if(focus){const [x,y]=projection([b.lng,b.lat]);svg.transition().duration(250).call(zoom.transform,d3.zoomIdentity.translate(width/2-x*2.8,height/2-y*2.8).scale(2.8));}
  }
  function render(){
    hovered=null;hideTooltip();
    const enabled=new Set([...document.querySelectorAll('#operators input:checked')].map(x=>x.value));
    const query=$('search').value.trim().toLowerCase(),mode=$('aircraft').value;
    visible=data.bases.filter(b=>enabled.has(b.operator)&&`${b.name} ${b.city} ${b.state}`.toLowerCase().includes(query)&&(mode==='all'||(mode==='unknown'?kind(b)==='unknown':b.mode.toLowerCase().includes(mode))));
    const groups=d3.group(visible,b=>b.siteGroup||b.id);
    points=[...groups].map(([key,group])=>group.length<2?group[0]:{
      id:key==='san-antonio-international'?'sat-shared':`${key}-shared`,
      name:sharedNames[key]||group.map(base=>base.name).join(' + '),
      operator:group[0].operator,state:group[0].state,lat:d3.mean(group,b=>b.lat),lng:d3.mean(group,b=>b.lng),members:group
    });
    if(selected&&!points.some(b=>b.id===selected.id))clearSelection();
    $('visible-count').textContent=`${visible.length} base records`;
    $('results').innerHTML=visible.map(b=>`<button class="base-row" data-id="${escape(b.id)}">${escape(b.name)}<small>${escape(modeText(b))}</small></button>`).join('')||'<p class="empty">No matching bases</p>';
    $('results').querySelectorAll('button').forEach(el=>el.onclick=()=>{const b=visible.find(x=>x.id===el.dataset.id);closeFilters();select(points.find(x=>members(x).some(m=>m.id===b.id)),true);});
    rings.selectAll('path').data(visible,b=>b.id).join('path').attr('class','radius').attr('d',b=>path(b.circle)).attr('fill',b=>operators[b.operator].color).attr('stroke',b=>operators[b.operator].color).style('display',$('rings').checked?null:'none');
    const nodes=markers.selectAll('.base-marker').data(points,b=>b.id).join(enter=>{
      const g=enter.append('g').attr('class','base-marker');
      g.append('circle').attr('class','pin').attr('r',b=>b.members?8:5).attr('stroke','white').attr('stroke-width',1.7).attr('fill',b=>operators[b.operator].color);
      g.filter(b=>b.id==='sat-shared'||b.members&&b.state==='HI').append('path').attr('class','pin').attr('d',d3.arc().innerRadius(0).outerRadius(8).startAngle(Math.PI).endAngle(2*Math.PI)()).attr('fill',b=>b.state==='HI'?operators.reach.color:operators.airmed.color);
      const aircraft=g.append('g').attr('class','aircraft');
      aircraft.append('use').attr('class','aircraft-halo').attr('href',b=>`#glyph-${kind(b)}`);
      aircraft.append('use').attr('class','aircraft-shape').attr('href',b=>`#glyph-${kind(b)}`).attr('fill',b=>operators[b.operator].color).attr('stroke',b=>operators[b.operator].color);
      aircraft.filter(b=>b.id==='sat-shared'||b.members&&b.state==='HI').append('use').attr('class','aircraft-shape').attr('href','#glyph-mixed').attr('clip-path','url(#glyph-right)').attr('fill',b=>b.state==='HI'?operators.reach.color:operators.airmed.color).attr('stroke',b=>b.state==='HI'?operators.reach.color:operators.airmed.color);
      g.append('circle').attr('r',12).attr('fill','transparent');
      return g;
    }).attr('tabindex',0).attr('role','button').attr('data-id',b=>b.id).attr('data-aircraft',kind).attr('aria-label',b=>members(b).map(x=>`${x.name}, ${modeText(x)}`).join('; '));
    nodes.on('pointerenter',(event,b)=>{hovered=b.id;preview();showTooltip(event,b);}).on('pointermove',showTooltip).on('pointerleave',()=>{hovered=null;preview();scheduleTooltipHide();})
      .on('focus',(event,b)=>{preview();showTooltip(event,b);}).on('blur',()=>{preview();scheduleTooltipHide();})
      .on('click',(event,b)=>{event.stopPropagation();select(b);}).on('keydown',(event,b)=>{if(event.key==='Enter'||event.key===' '){event.preventDefault();select(b);}});
    labels.selectAll('text').data(points,b=>b.id).join('text').attr('class','base-label').text(b=>b.id==='sat-shared'?'SAT: AEL 148 + AirMed':b.name.replace('Air Evac Lifeteam ','AEL ')).style('display',$('labels').checked?null:'none');
    const region=$('state-view').value;
    world.selectAll('.base-marker,.base-label,.county,.texas-outline,.radius').attr('visibility',d=>{
      const part=d.geometry?(akShapes.has(d)?'AK':hiParts.has(d)?'HI':'mainland'):regionFor(d.state);
      return region==='all'||regionFor(region)===part?null:'hidden';
    });
    positionMarks();selectionStyle();preview();
  }
  function resize(){
    const box=$('map').getBoundingClientRect();width=box.width;height=box.height;
    if(width<80||height<80)return;
    svg.attr('viewBox',`0 0 ${width} ${height}`);
    const state=$('state-view').value;
    $('state-note').hidden=!stateNotes[state];
    $('state-note').textContent=stateNotes[state]||'';
    const full=[[24,25],[width-24,height-55]];
    const stacked=width<height*1.15;
    const split=stacked?height*.32:width*.23;
    const inset=stacked?[[10,16],[width*.49,split-6]]:[[14,height*.05],[split-8,height*.46]];
    const hiBox=state==='HI'?[[24,25],[width-24,height-78]]:stacked?[[width*.51,16],[width-47,split-6]]:[[14,height*.49],[split-8,height*.87]];
    const mainArea=stacked?[[24,split+8],[width-24,height-70]]:[[split+8,25],[width-24,height-55]];
    const view=state==='all'||regionFor(state)!=='mainland'?extent:{type:'FeatureCollection',features:texas.filter(f=>f.properties.state===state)};
    mainland.fitExtent(state==='all'?mainArea:full,view);
    alaska.fitExtent(state==='AK'?full:inset,akExtent);
    hawaii.fitExtent(hiBox,hiExtent);
    const [[left,top],[right,bottom]]=hiPath.bounds(hiExtent);
    const nwBox=[[left+.65*(right-left),top],[right,top+.21*(bottom-top)]];
    remote.fitExtent(nwBox,northwest);
    outerFrame.attr('x',nwBox[0][0]-5).attr('y',top-5).attr('width',right-nwBox[0][0]+10).attr('height',nwBox[1][1]-top+23).attr('visibility',state==='HI'?null:'hidden');
    outerLabel.attr('x',(nwBox[0][0]+right)/2).attr('y',nwBox[1][1]+13).style('font-size','10px').attr('visibility',state==='HI'?null:'hidden');
    states.attr('visibility',d=>state==='all'||regionFor(state)===(d[0]==='ALASKA'?'AK':d[0]==='HAWAII'?'HI':'mainland')?null:'hidden');
    states.text(d=>['ALASKA','HAWAII'].includes(d[0])&&state==='all'?d[0]+' · INSET':d[0]);
    countyLayer.attr('d',path);boundary.attr('d',path);
    states.attr('x',d=>projection([d[1],d[2]])[0]).attr('y',d=>projection([d[1],d[2]])[1]);
    if(state==='all'&&stacked)states.filter(d=>d[0]==='HAWAII').attr('x',(left+right)/2).attr('y',bottom+14);
    svg.call(zoom.extent([[0,0],[width,height]]).translateExtent([[-width,-height],[width*2,height*2]]));
    svg.call(zoom.transform,d3.zoomIdentity);render();positionCounty();
  }
  function closeFilters(){ $('filters').hidden=true;$('filter-toggle').setAttribute('aria-expanded','false'); }
  $('filter-toggle').onclick=()=>{const open=$('filters').hidden;$('filters').hidden=!open;$('filter-toggle').setAttribute('aria-expanded',String(open));if(open){$('selection').hidden=true;$('close-filters').focus();}};
  $('close-filters').onclick=()=>{closeFilters();$('filter-toggle').focus();};
  $('close-selection').onclick=clearSelection;
  $('tooltip').addEventListener('pointerenter',keepTooltip);
  $('tooltip').addEventListener('pointerleave',scheduleTooltipHide);
  $('tooltip').addEventListener('focusin',keepTooltip);
  $('tooltip').addEventListener('focusout',scheduleTooltipHide);
  document.addEventListener('keydown',event=>{if(event.key==='Escape'){closeFilters();clearSelection();}});
  $('operators').insertAdjacentHTML('beforeend',Object.entries(operators).map(([id,o])=>`<label class="operator"><input type="checkbox" value="${id}" checked><span class="swatch" style="background:${o.color}"></span>${o.name}<span class="count">${data.bases.filter(b=>b.operator===id).length}</span></label>`).join(''));
  $('search').addEventListener('input',()=>{if(selectedCounty)clearSelection();render();});
  document.querySelectorAll('input[type=checkbox],select:not(#state-view)').forEach(el=>el.addEventListener('change',()=>{if(selectedCounty&&el.id!=='rings'&&el.id!=='labels')clearSelection();render();}));
  $('state-view').onchange=()=>{clearSelection();resize();};
  $('zoom-in').onclick=()=>svg.transition().duration(200).call(zoom.scaleBy,1.6);
  $('zoom-out').onclick=()=>svg.transition().duration(200).call(zoom.scaleBy,1/1.6);
  $('reset').onclick=()=>{clearSelection();svg.transition().duration(250).call(zoom.transform,d3.zoomIdentity);};
  window.lucide?.createIcons();
  new ResizeObserver(resize).observe(document.querySelector('.map-shell'));
  resize();
})();
