(function(){
'use strict';
const $=id=>document.getElementById(id), E=window.EDR;
const SOURCE_NAMES={entra:'Microsoft Entra ID',intune:'Microsoft Intune',ad:'Active Directory'};
const FIELD_NAMES={objectId:'Object ID (required)',name:'Name',deviceId:'Entra Device ID',lastActivity:'Last activity',enabled:'Enabled',sid:'AD SID',os:'Operating system',joinType:'Join type',serial:'Serial number',compliance:'Compliance'};
let uploads={},report=null,page=0,filtered=[],loadVersion=0;
const pageSize=50;
const text=(tag,value,className)=>{const n=document.createElement(tag);n.textContent=value;if(className)n.className=className;return n;};
function message(value){$('message').textContent=value;$('message').hidden=!value;}
function invalidate(){report=null;$('results').hidden=true;$('empty').hidden=false;}
function sourceCards(){
  $('sources').replaceChildren();
  for(const [source,name]of Object.entries(SOURCE_NAMES)){
    const data=uploads[source],card=text('div','','source-card'+(data?' loaded':''));
    const top=text('div','','source-top');top.append(text('h3',name));
    if(data){const remove=text('button','Remove','text-button');remove.type='button';remove.onclick=()=>{loadVersion++;delete uploads[source];invalidate();sourceCards();};top.append(remove);}else top.append(text('span',source==='ad'?'OPTIONAL':'CSV','pill neutral'));
    card.append(top);
    const input=document.createElement('input');input.type='file';input.accept='.csv,.tsv,text/csv,text/tab-separated-values';input.setAttribute('aria-label','Import '+name);
    input.onchange=async()=>{
      const file=input.files[0];if(!file)return;
      const version=loadVersion;
      try{
        if(file.size>E.LIMITS.bytes)throw new Error('25 MiB maximum per file.');
        const bytes=new Uint8Array(await file.arrayBuffer());
        if(version!==loadVersion)return;
        let encoding='utf-8';if(bytes[0]===255&&bytes[1]===254)encoding='utf-16le';else if(bytes[0]===254&&bytes[1]===255)encoding='utf-16be';
        const content=new TextDecoder(encoding,{fatal:true}).decode(bytes);
        if(content.includes('\u0000'))throw new Error('Unsupported encoding. Export as UTF-8 or UTF-16 CSV with BOM.');
        const parsed=E.parseCSV(content);
        uploads[source]={parsed,mapping:E.suggestMapping(parsed.headers,source),fileName:file.name};
        invalidate();sourceCards();message('File imported. Check the column mapping before running the analysis.');
      }catch(err){message(name+' : '+err.message);input.value='';}
    };
    card.append(input);
    card.append(text('div',data?`${data.fileName} · ${data.parsed.rows.length.toLocaleString('en-GB')} rows`:'Select a CSV file','file-meta'));
    if(data){
      const details=document.createElement('details');details.open=!data.mapping.objectId;details.append(text('summary','Column mapping'));
      const fields=text('div','','mapping-fields');
      for(const field of Object.keys(E.FIELDS[source])){
        const label=text('label',FIELD_NAMES[field]),select=document.createElement('select');select.setAttribute('aria-label',name+' — '+FIELD_NAMES[field]);
        select.append(new Option('— Not mapped —',''));
        for(const h of data.parsed.headers)select.append(new Option(h,h));
        select.value=data.mapping[field]||'';
        select.onchange=()=>{data.mapping[field]=select.value;invalidate();};label.append(select);fields.append(label);
      }
      details.append(fields);card.append(details);
      if(!data.mapping.objectId)card.append(text('p','Map the object ID column to continue.','mapping-warning'));
    }
    $('sources').append(card);
  }
}
function analyze(){
  const button=$('analyze');button.disabled=true;button.textContent='Analyzing…';
  setTimeout(()=>{
    try{
      const inputs={};for(const [s,d]of Object.entries(uploads))inputs[s]=E.importSource(s,d.parsed,d.mapping,d.fileName);
      report=E.analyze(inputs,{reference:$('reference').value,recentDays:$('recent').value,staleDays:$('stale').value,syncDays:$('sync').value});
      page=0;$('results').hidden=false;$('empty').hidden=true;
      const cards=[['Objects',report.summary.objects,'Across all supplied sources'],['Review',report.summary.review,'Objects with review findings'],['Identifier matches',report.summary.matched,'Matched source objects'],['Ambiguous',report.summary.ambiguous,'Multiple objects per identifier'],['Stale activity',report.summary.stale,'Based on the selected threshold']];
      $('metrics').replaceChildren();cards.forEach(([label,value,detail],i)=>{const n=text('div','','metric'+(i===1?' accent':''));n.append(text('p',label),text('strong',value.toLocaleString('en-GB')),text('small',detail));$('metrics').append(n);});
      $('coverage').replaceChildren();
      for(const [s,d]of Object.entries(report.sources))$('coverage').append(text('span',`${SOURCE_NAMES[s]} : ${d.count} objects · ${d.issues.length} warnings · ${d.missingFields.length} unmapped fields`));
      const warnings=Object.entries(report.sources).filter(([,d])=>d.missingFields.length).map(([s,d])=>`${SOURCE_NAMES[s]} — unmapped fields: ${d.missingFields.map(k=>FIELD_NAMES[k]).join(', ')}`);
      message(warnings.length?'Limited coverage:\n'+warnings.join('\n'):'');
      renderRows();
    }catch(err){invalidate();message(err.message);}finally{button.disabled=false;button.textContent='Analyze exports →';}
  },30);
}
function renderRows(){
  if(!report)return;
  const query=$('search').value.trim().toLowerCase(),source=$('source-filter').value,priority=$('priority-filter').value,status=$('status-filter').value;
  filtered=report.records.filter(r=>(!source||r.source===source)&&(!priority||r.priority===priority)&&(!status||r.matchStatus===status)&&(!query||[r.name,r.objectId,r.deviceId,r.serial,r.sid].some(v=>String(v||'').toLowerCase().includes(query))));
  const maxPage=Math.max(0,Math.ceil(filtered.length/pageSize)-1);page=Math.min(page,maxPage);
  $('rows').replaceChildren();
  for(const r of filtered.slice(page*pageSize,(page+1)*pageSize)){
    const tr=document.createElement('tr'),name=document.createElement('td');name.append(text('strong',r.name||'Unnamed'),text('small',SOURCE_NAMES[r.source]));
    const match=document.createElement('td'),style=r.matchStatus==='MATCHED'?'green':r.matchStatus==='AMBIGUOUS'?'red':r.matchStatus==='NAME_ONLY'?'amber':'neutral';match.append(text('span',E.LABELS[r.matchStatus],`pill ${style}`));
    if(r.links.length)match.append(text('small',`${r.linkCount} link(s) · ${r.candidateCount} name candidate(s)`));
    const activity=document.createElement('td');activity.append(text('span',E.LABELS[r.activityStatus],`pill ${r.activityStatus==='STALE'?'amber':r.activityStatus==='RECENT'?'blue':'neutral'}`),text('span',r.lastActivity?new Date(r.lastActivity).toLocaleDateString('en-GB',{timeZone:'UTC'})+(r.ageDays!==null?` · ${r.ageDays} d`:''):'Missing or invalid','activity-date'));
    const findings=document.createElement('td');if(r.findings.length){findings.append(text('span',E.LABELS[r.findings[0].code]||r.findings[0].code,'finding'));if(r.findings.length>1)findings.append(text('small',`+ ${r.findings.length-1} more finding(s)`));}else findings.append(text('span','No findings','muted'));
    const action=document.createElement('td'),button=text('button','Details →','detail-btn');button.onclick=()=>detail(r);action.append(button);tr.append(name,match,activity,findings,action);$('rows').append(tr);
  }
  if(!filtered.length){const tr=document.createElement('tr'),td=text('td','No objects match the filters.');td.colSpan=5;tr.append(td);$('rows').append(tr);}
  $('row-count').textContent=`${filtered.length.toLocaleString('en-GB')} objects of ${report.records.length.toLocaleString('en-GB')} · 50 per page`;
  $('page').textContent=`${page+1} / ${maxPage+1}`;$('prev').disabled=page===0;$('next').disabled=page===maxPage;
}
function detail(r){
  $('detail-title').textContent=r.name||'Unnamed object';const body=$('detail-body');body.replaceChildren();
  const dl=text('dl','','detail-grid');for(const [label,value]of [['Source',SOURCE_NAMES[r.source]],['Data row',r.row],['Object ID',r.objectId],['Device ID',r.deviceId],['SID',r.sid],['Serial number',r.serial],['Operating system',r.os],['Join type',r.joinType],['Compliance',r.compliance],['Enabled',r.enabled===null?'Unknown':r.enabled?'Yes':'No'],['Source activity',r.activityRaw||'Not provided'],['Reference date (UTC)',report.reference]])dl.append(text('dt',label),text('dd',value||'—'));body.append(dl);
  const findings=text('section','','detail-section');findings.append(text('h3','Findings'));const ul=document.createElement('ul');for(const f of r.findings){const li=document.createElement('li');li.append(text('strong',(E.LABELS[f.code]||f.code)+' : '),document.createTextNode(f.message));ul.append(li);}if(!r.findings.length)ul.append(text('li','No findings in the available data.'));findings.append(ul);body.append(findings);
  for(const [title,links]of [['Identifier links',r.links],['Name-only candidates',r.candidates]]){
    const section=text('section','','detail-section');section.append(text('h3',title));
    if(!links.length)section.append(text('p','None.','muted'));
    const total=title.startsWith('Identifier')?r.linkCount:r.candidateCount;if(total>links.length)section.append(text('p',`Showing ${links.length} of ${total} links. Reduce the scope to review the full list.`, 'notice'));
    for(const l of links){const target=report.records.find(x=>x.key===l.key),box=text('div','','link-proof');box.append(text('strong',`${SOURCE_NAMES[target.source]} · ${target.name||'Unnamed'}`),text('div',target.objectId),text('div',`${l.method} : ${l.evidence}`));section.append(box);}body.append(section);
  }
  body.append(text('p','Verify export dates, scope and device lifecycle before making changes.','notice'));$('detail').showModal();
}
function download(name,data,type){const url=URL.createObjectURL(new Blob([data],{type})),a=document.createElement('a');a.href=url;a.download=name;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),1000);}
$('analyze').onclick=analyze;
$('demo').onclick=()=>{
  loadVersion++;uploads={};for(const[s,csv]of Object.entries(window.EDR_DEMO)){const parsed=E.parseCSV(csv);uploads[s]={parsed,mapping:E.suggestMapping(parsed.headers,s),fileName:'demo-'+s+'.csv'};}
  for(const id of ['search','source-filter','priority-filter','status-filter'])$(id).value='';
  $('reference').value='2026-12-14';$('recent').value=30;$('stale').value=90;$('sync').value=30;sourceCards();analyze();
};
$('reset').onclick=()=>{loadVersion++;uploads={};invalidate();message('');sourceCards();for(const id of ['search','source-filter','priority-filter','status-filter'])$(id).value='';};
for(const id of ['reference','recent','stale','sync'])$(id).onchange=invalidate;
for(const id of ['search','source-filter','priority-filter','status-filter'])$(id).addEventListener('input',()=>{page=0;renderRows();});
$('prev').onclick=()=>{page--;renderRows();};$('next').onclick=()=>{page++;renderRows();};
$('export-html').onclick=()=>{if(report)download('Entra_Device_Reconciler_Report.html',E.renderReport(report),'text/html;charset=utf-8');};
$('export-csv').onclick=()=>{if(report)download('Entra_Device_Reconciler_Filtered.csv',E.exportCSV(report,filtered),'text/csv;charset=utf-8');};
$('export-json').onclick=()=>{if(report)download('Entra_Device_Reconciler_Analysis.json',JSON.stringify(report,null,2),'application/json');};
$('close-detail').onclick=()=>$('detail').close();$('detail').onclick=event=>{if(event.target===$('detail'))$('detail').close();};
$('reference').value=new Date().toISOString().slice(0,10);sourceCards();
})();
