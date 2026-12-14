/* Entra Device Reconciler — MIT — Lijane Consulting */
(function (root, factory) {
  'use strict';
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.EDR = factory();
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';
  const VERSION = '1.0.1';
  const BRAND_LOGO = typeof module === 'object' && module.exports
    ? 'data:image/png;base64,' + require('node:fs').readFileSync(require('node:path').join(__dirname, '..', 'assets', 'lijane-consulting-logo.png')).toString('base64')
    : '/*LOGO_DATA*/';
  const DAY = 86400000;
  const LIMITS = { bytes: 25 * 1024 * 1024, rows: 100000, cell: 200000, columns: 250 };
  const FIELDS = {
    entra: {
      objectId: ['id', 'objectId', 'Object ID'], name: ['displayName', 'Display name', 'Device name'],
      deviceId: ['deviceId', 'Device ID'], lastActivity: ['approximateLastSignInDateTime', 'Approximate last sign-in', 'Activity'],
      enabled: ['accountEnabled', 'Enabled'], sid: ['onPremisesSecurityIdentifier'],
      os: ['operatingSystem', 'Operating system'], joinType: ['trustType', 'joinType', 'Join type']
    },
    intune: {
      objectId: ['id', 'managedDeviceId', 'Intune Device ID'], name: ['deviceName', 'Device name'],
      deviceId: ['azureADDeviceId', 'azureActiveDirectoryDeviceId', 'Microsoft Entra Device ID', 'Azure AD Device ID'],
      lastActivity: ['lastSyncDateTime', 'Last check-in', 'Last check in'],
      serial: ['serialNumber', 'Serial number'], os: ['operatingSystem', 'OS'], compliance: ['complianceState', 'Compliance']
    },
    ad: {
      objectId: ['ObjectGUID', 'Object GUID'], name: ['Name', 'ComputerName'],
      sid: ['SID', 'ObjectSID'], lastActivity: ['LastLogonDate', 'LastLogonUtc'], enabled: ['Enabled'], os: ['OperatingSystem']
    }
  };
  const LABELS = {
    MATCHED: 'Identifier match', AMBIGUOUS: 'Ambiguous identifiers', NAME_ONLY: 'Name-only candidate',
    UNLINKED: 'No identifier match', SOURCE_NOT_PROVIDED: 'Other source not provided',
    RECENT: 'Recent activity', AGING: 'Aging activity', STALE: 'Stale activity', UNKNOWN: 'Unknown activity',
    MULTIPLE_ENTRA: 'Multiple Entra objects share this deviceId', MULTIPLE_INTUNE: 'Multiple Intune objects share this deviceId',
    DUPLICATE_NAME: 'Duplicate name within a source', NAME_MISMATCH: 'Different names on linked objects',
    ACTIVITY_GAP: 'Recent Entra activity, stale Intune sync', SERIAL_REUSED: 'Shared serial number',
    AD_AMBIGUOUS: 'Ambiguous AD SID match', DATA_QUALITY: 'Invalid or unavailable value',
    DISABLED: 'Disabled in source', LINK_NOT_FOUND: 'No identifier counterpart in supplied exports'
  };
  const norm = v => String(v ?? '').trim().toLowerCase();
  const headerKey = v => norm(v).replace(/[\s_\-]/g, '');
  const own = (o,k) => Object.prototype.hasOwnProperty.call(o,k);
  function fail(message) { throw new Error(message); }
  function delimiterOf(text) {
    let counts = new Map([[',',0],[';',0],['\t',0]]), quoted = false;
    for (let i=0;i<text.length;i++) {
      let c=text[i];
      if(c==='"') { if(quoted && text[i+1]==='"') i++; else quoted=!quoted; }
      if(!quoted && (c==='\n'||c==='\r')) break;
      if(!quoted && counts.has(c)) counts.set(c, counts.get(c)+1);
    }
    return [...counts].sort((a,b)=>b[1]-a[1])[0][0];
  }
  function parseCSV(input, options={}) {
    let text=String(input).replace(/^\uFEFF/, '');
    if(new TextEncoder().encode(text).length>LIMITS.bytes) fail('CSV exceeds the 25 MiB limit.');
    let declared=text.match(/^sep=([,;\t])\r?\n/i);
    if(declared) text=text.slice(declared[0].length);
    let delimiter=options.delimiter || (declared && declared[1]) || delimiterOf(text);
    if(![',',';','\t'].includes(delimiter)) fail('Unsupported delimiter.');
    let rows=[], row=[], value='', quoted=false, afterQuote=false, atStart=true;
    const field=()=>{ if(value.length>LIMITS.cell) fail('CSV cell exceeds the length limit.'); row.push(value); value=''; atStart=true; afterQuote=false; if(row.length>LIMITS.columns) fail('Too many CSV columns.'); };
    const line=()=>{field(); if(row.some(x=>x!=='')) rows.push(row); row=[]; if(rows.length>LIMITS.rows+1) fail('More than 100,000 rows in one source.');};
    for(let i=0;i<text.length;i++) {
      let c=text[i];
      if(quoted) {
        if(c==='"') { if(text[i+1]==='"') {value+='"';i++;} else {quoted=false;afterQuote=true;} }
        else value+=c;
      } else if(c==='"') {
        if(!atStart || afterQuote) fail('Unexpected CSV quote.');
        quoted=true;atStart=false;
      } else if(c===delimiter) field();
      else if(c==='\n'||c==='\r') { if(c==='\r'&&text[i+1]==='\n') i++;line(); }
      else { if(afterQuote) fail('Unexpected character after a closing CSV quote.');value+=c;atStart=false; }
    }
    if(quoted) fail('Unclosed quoted CSV field.');
    if(value!==''||row.length||afterQuote) line();
    if(!rows.length) fail('Empty CSV.');
    const headers=rows.shift().map(x=>x.trim());
    if(headers.some(x=>!x)) fail('Empty CSV header.');
    if(new Set(headers.map(headerKey)).size!==headers.length) fail('Duplicate or ambiguous CSV headers.');
    rows.forEach((r,i)=>{ if(r.length!==headers.length) fail(`Data row ${i+1}: ${r.length} columns; expected ${headers.length}.`); });
    return {headers, rows, delimiter};
  }
  function suggestMapping(headers, source) {
    if(!own(FIELDS, source)) fail('Unknown source.');
    const result={};
    for(const [field,aliases] of Object.entries(FIELDS[source])) {
      const hits=headers.filter(h=>aliases.some(a=>headerKey(a)===headerKey(h)));
      result[field]=hits.length===1 ? hits[0] : '';
    }
    return result;
  }
  function guid(raw) {
    const s=norm(raw).replace(/^\{(.*)\}$/, '$1');
    return /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/.test(s)&&s!=='00000000-0000-0000-0000-000000000000' ? s : null;
  }
  function sid(raw) { const s=String(raw||'').trim().toUpperCase();return /^S-1-\d+(?:-\d+)+$/.test(s)?s:null; }
  function dateValue(raw) {
    if(!raw) return null;
    const s=String(raw).trim();
    if(!/^\d{4}-\d{2}-\d{2}(?:T(?:[01]\d|2[0-3]):[0-5]\d:[0-5]\d(?:\.\d{1,7})?(?:Z|[+-](?:0\d|1[0-4]):[0-5]\d))?$/.test(s)) return null;
    const day=s.slice(0,10), check=new Date(day+'T00:00:00Z');
    if(!Number.isFinite(check.getTime()) || check.toISOString().slice(0,10)!==day) return null;
    const ms=Date.parse(s.length===10?s+'T00:00:00Z':s);
    return Number.isFinite(ms) && ms>=Date.UTC(2000,0,1)?new Date(ms).toISOString():null;
  }
  function booleanValue(raw) {
    if(['true','1','yes','oui'].includes(norm(raw))) return true;
    if(['false','0','no','non'].includes(norm(raw))) return false;
    return null;
  }
  function importSource(source, parsed, mapping, fileName='export.csv') {
    if(!own(FIELDS,source)) fail('Unknown source.');
    if(!mapping || !mapping.objectId) fail(`${source}: map the object ID column.`);
    const indexes={};
    for(const field of Object.keys(FIELDS[source])) {
      const col=mapping[field];
      if(col) { const i=parsed.headers.indexOf(col);if(i<0) fail(`Column not found: ${col}`);indexes[field]=i; }
    }
    if(new Set(Object.values(indexes)).size!==Object.keys(indexes).length) fail('One column cannot be mapped to two fields.');
    const issues=[], records=[], ids=new Set();
    parsed.rows.forEach((row,i)=>{
      const get=field=>own(indexes,field)?String(row[indexes[field]]).trim():'';
      const id=guid(get('objectId'));
      if(!id) fail(`${source}, row ${i+1}: missing, zero or invalid object GUID. Check the file and column mapping.`);
      if(ids.has(id)) fail(`${source}: duplicate object ID ${id}. Deduplicate the export before analysis.`);
      ids.add(id);
      const r={key:source+':'+id, source, objectId:id, row:i+1, name:get('name'), deviceId:guid(get('deviceId')), sid:sid(get('sid')), serial:get('serial'), lastActivity:dateValue(get('lastActivity')), activityRaw:get('lastActivity'), enabled:booleanValue(get('enabled')), os:get('os'), joinType:get('joinType'), compliance:get('compliance')};
      for(const field of ['deviceId','sid','lastActivity','enabled']) {
        const valid={deviceId:r.deviceId,sid:r.sid,lastActivity:r.lastActivity,enabled:r.enabled}[field];
        if(get(field)&&valid===null) issues.push({key:r.key,row:r.row,field,code:'INVALID_VALUE',message:`${field} is invalid or a sentinel value; not used.`});
      }
      if(!r.name) issues.push({key:r.key,row:r.row,field:'name',code:'MISSING_NAME',message:'Missing name; name matching is unavailable.'});
      records.push(r);
    });
    return {source,fileName:String(fileName),mapping:{...mapping},count:records.length,records,issues,missingFields:Object.keys(FIELDS[source]).filter(k=>!mapping[k])};
  }
  function indexBy(records,field,filter=()=>true) {
    const map=new Map();for(const r of records) {const k=filter(r)?norm(r[field]):''; if(k) {if(!map.has(k))map.set(k,[]);map.get(k).push(r);} }return map;
  }
  function analyze(inputs,options={}) {
    const reference=options.reference || new Date().toISOString();
    const referenceDate=dateValue(reference);if(!referenceDate)fail('Invalid reference date; use ISO 8601.');
    const recentDays=Number(options.recentDays??30), staleDays=Number(options.staleDays??90), syncDays=Number(options.syncDays??30);
    if(![recentDays,staleDays,syncDays].every(x=>Number.isInteger(x)&&x>=1&&x<=3650)||recentDays>=staleDays)fail('Invalid thresholds: use integers from 1 to 3650; recent must be lower than stale.');
    if(!inputs.entra && !inputs.intune)fail('Provide at least one Entra or Intune export.');
    for(const [s,d] of Object.entries(inputs))if(!own(FIELDS,s)||d.source!==s)fail('Inconsistent source data.');
    if(Object.values(inputs).reduce((n,d)=>n+d.records.length,0)>50000)fail('Analysis is limited to 50,000 objects. Reduce the export scope.');
    const records=Object.values(inputs).flatMap(d=>d.records).map(r=>({...r,findings:[],links:[],candidates:[],activityStatus:'UNKNOWN',ageDays:null,matchStatus:'UNLINKED'}));
    const byKey=new Map(records.map(r=>[r.key,r]));
    const bySource={};for(const s of Object.keys(FIELDS))bySource[s]=records.filter(r=>r.source===s);
    const ids={};for(const s of ['entra','intune'])ids[s]=indexBy(bySource[s],'deviceId');
    const names=indexBy(records,'name');
    const sids={};for(const s of ['entra','ad'])sids[s]=indexBy(bySource[s],'sid');
    const serials=indexBy(bySource.intune,'serial',r=>!['unknown','default string','to be filled by o.e.m.','0','none','n/a','system serial number'].includes(norm(r.serial)));
    for(const map of [names,serials,...Object.values(ids),...Object.values(sids)])for(const group of map.values())if(group.length>250)fail('A group exceeds 250 identical values. Check generic names and identifiers or reduce the scope.');
    const findings=[];
    function add(r,code,message,severity='review') {if(r.findings.some(f=>f.code===code&&f.message===message))return;const f={recordKey:r.key,code,severity,message};r.findings.push(f);findings.push(f);}
    for(const d of Object.values(inputs))for(const issue of d.issues) {const r=byKey.get(issue.key);if(r)add(r,'DATA_QUALITY',issue.message,'info');}
    const ref=Date.parse(referenceDate);
    for(const r of records) {
      if(r.lastActivity) {
        const delta=ref-Date.parse(r.lastActivity);
        if(delta < -DAY) add(r,'DATA_QUALITY','Activity is more than 24 hours after the reference date; not classified.','info');
        else {r.ageDays=Math.max(0,Math.floor(delta/DAY));r.activityStatus=r.ageDays<=recentDays?'RECENT':r.ageDays>=staleDays?'STALE':'AGING';}
      }
      if(r.enabled===false)add(r,'DISABLED','Object is disabled according to the source export.','info');
      if(r.source!=='ad') {
        const other=r.source==='entra'?'intune':'entra';
        const ownBucket=r.deviceId?(ids[r.source].get(r.deviceId)||[]):[];
        const opposite=r.deviceId?(ids[other].get(r.deviceId)||[]):[];
        r.linkCount=opposite.length;r.links=opposite.slice(0,20).map(x=>({key:x.key,method:'DEVICE_ID',evidence:r.deviceId}));
        if(ownBucket.length>1)add(r,r.source==='entra'?'MULTIPLE_ENTRA':'MULTIPLE_INTUNE',`${ownBucket.length} ${r.source} objects share this identifier.`, 'high');
        if(opposite.length>1)add(r,other==='entra'?'MULTIPLE_ENTRA':'MULTIPLE_INTUNE',`${opposite.length} ${other} objects match this identifier.`, 'high');
        if(ownBucket.length>1||opposite.length>1)r.matchStatus='AMBIGUOUS';
        else if(opposite.length===1)r.matchStatus='MATCHED';
        else if(!inputs[other])r.matchStatus='SOURCE_NOT_PROVIDED';
        else if(r.deviceId)add(r,'LINK_NOT_FOUND','No counterpart with this identifier in the supplied exports.','info');
        for(const target of opposite.slice(0,20))if(r.name&&target.name&&norm(r.name)!==norm(target.name))add(r,'NAME_MISMATCH',`Name differs from ${target.name}; the link is based on deviceId.`);
      }
      const sameName=r.name?(names.get(norm(r.name))||[]):[];
      if(sameName.filter(x=>x.source===r.source).length>1)add(r,'DUPLICATE_NAME','Multiple objects in one source share this name. This does not confirm a duplicate physical device.');
      const linked=new Set(r.links.map(x=>x.key));
      r.candidates=sameName.filter(x=>x.source!==r.source&&!linked.has(x.key)).slice(0,20).map(x=>({key:x.key,method:'NAME_ONLY',evidence:r.name}));
      if(r.candidates.length && r.matchStatus==='UNLINKED')r.matchStatus='NAME_ONLY';
      if(r.source==='entra' && r.sid) {
        const matches=sids.ad.get(norm(r.sid))||[], ownMatches=sids.entra.get(norm(r.sid))||[];
        for(const a of matches.slice(0,20)) {r.links.push({key:a.key,method:'SID',evidence:r.sid});a.links.push({key:r.key,method:'SID',evidence:r.sid});}
        if(matches.length>1||(matches.length&&ownMatches.length>1)) {add(r,'AD_AMBIGUOUS','Multiple objects share this SID. Check the device lifecycle.', 'high'); for(const a of matches)add(a,'AD_AMBIGUOUS','Multiple Entra/AD objects share this SID.', 'high');}
      }
      if(r.source==='intune' && serials.get(norm(r.serial))?.length>1)add(r,'SERIAL_REUSED','Shared serial number; possible re-enrollment or a non-unique manufacturer value.');
    }
    // Rebuild name candidates after all SID links exist; do not duplicate proven links.
    for(const r of records){
      const sameName=r.name?(names.get(norm(r.name))||[]):[];
      const candidates=sameName.filter(x=>x.source!==r.source && !(r.source==='entra'&&x.source==='intune'&&r.deviceId&&r.deviceId===x.deviceId) && !(r.source==='intune'&&x.source==='entra'&&r.deviceId&&r.deviceId===x.deviceId) && !(['entra','ad'].includes(r.source)&&['entra','ad'].includes(x.source)&&r.sid&&r.sid===x.sid));
      r.candidateCount=candidates.length;r.candidates=candidates.slice(0,20).map(x=>({key:x.key,method:'NAME_ONLY',evidence:r.name}));
      r.links=r.links.slice(0,20);
      r.linkCount=(r.source==='ad'? (r.sid?(sids.entra.get(norm(r.sid))||[]).length:0) : (r.linkCount||0)+(r.source==='entra'&&r.sid?(sids.ad.get(norm(r.sid))||[]).length:0));
      if(r.matchStatus==='NAME_ONLY'&&!r.candidates.length)r.matchStatus='UNLINKED';
    }
    // AD SID links are assembled before deriving AD status (independent of input ordering).
    for(const r of bySource.ad) {
      if(r.findings.some(f=>f.code==='AD_AMBIGUOUS'))r.matchStatus='AMBIGUOUS';
      else if(r.links.length===1)r.matchStatus='MATCHED';
      else if(!inputs.entra)r.matchStatus='SOURCE_NOT_PROVIDED';
      else if(r.candidates.length)r.matchStatus='NAME_ONLY';
    }
    for(const e of bySource.entra)if(e.activityStatus==='RECENT'&&e.deviceId)for(const i of (ids.intune.get(e.deviceId)||[])) {
      if(i.ageDays!==null && i.ageDays>syncDays) {
        const message=`Entra activity within ${recentDays} days; Intune sync older than ${syncDays} days. Check timestamps and enrollment; this does not prove a loss of management.`;
        add(e,'ACTIVITY_GAP',message,'high');add(i,'ACTIVITY_GAP',message,'high');
      }
    }
    const severityRank={high:0,review:1,info:2};
    for(const r of records) {r.priority=r.findings.some(f=>f.severity==='high')?'high':r.findings.some(f=>f.severity==='review')?'review':'info';r.findings.sort((a,b)=>severityRank[a.severity]-severityRank[b.severity]||a.code.localeCompare(b.code));}
    records.sort((a,b)=>severityRank[a.priority]-severityRank[b.priority]||a.name.localeCompare(b.name)||a.key.localeCompare(b.key));
    const summary={objects:records.length,matched:records.filter(r=>r.matchStatus==='MATCHED').length,ambiguous:records.filter(r=>r.matchStatus==='AMBIGUOUS').length,review:records.filter(r=>r.priority!=='info').length,stale:records.filter(r=>r.activityStatus==='STALE').length,unknownActivity:records.filter(r=>r.activityStatus==='UNKNOWN').length,activityGaps:records.filter(r=>r.findings.some(f=>f.code==='ACTIVITY_GAP')).length};
    return {schemaVersion:'1.0.0',toolVersion:VERSION,reference:referenceDate,options:{recentDays,staleDays,syncDays},sources:Object.fromEntries(Object.entries(inputs).map(([s,d])=>[s,{fileName:d.fileName,count:d.count,mapping:d.mapping,missingFields:d.missingFields,issues:d.issues}])),summary,records};
  }
  const escapeHTML=value=>String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  function csvCell(value) {let s=String(value??'');if(/^[\s\u0000-\u001f]*[=+@-]/.test(s))s="'"+s;return '"'+s.replace(/"/g,'""')+'"';}
  function exportCSV(report,subset=report.records) {
    const cols=['source','objectId','name','deviceId','serial','sid','matchStatus','activityStatus','lastActivity','ageDays','enabled','priority','findings','linkCount','candidateCount','links','candidates'];
    const rows=subset.map(r=>cols.map(k=>csvCell(k==='findings'?r.findings.map(f=>f.code+': '+f.message).join(' | '):k==='links'||k==='candidates'?r[k].map(l=>l.method+':'+l.key).join(' | '):r[k])).join(';'));
    return '\uFEFF'+[cols.map(csvCell).join(';'),...rows].join('\r\n');
  }
  function renderReport(report) {
    const h=escapeHTML, rows=report.records.map(r=>`<tr><td>${h(r.source)}</td><td><strong>${h(r.name||'Unnamed')}</strong><br><small>${h(r.objectId)}</small></td><td>${h(LABELS[r.matchStatus]||r.matchStatus)}</td><td>${h(LABELS[r.activityStatus])}<br>${h(r.lastActivity||'Not available')}</td><td>${r.findings.map(f=>`<p><b>${h(LABELS[f.code]||f.code)}</b> — ${h(f.message)}</p>`).join('')||'—'}<details><summary>Identifiers and evidence</summary><pre>${h(JSON.stringify({deviceId:r.deviceId,sid:r.sid,serial:r.serial,links:r.links,candidates:r.candidates},null,2))}</pre></details></td></tr>`).join('');
    return `<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta http-equiv="Content-Security-Policy" content="default-src 'none'; img-src data:; style-src 'unsafe-inline'; base-uri 'none'; form-action 'none'"><title>Report — Entra Device Reconciler</title><style>body{font:15px system-ui;color:#17233c;background:#f4f6fa;margin:32px}h1{font-size:30px}small{color:#57657b}table{width:100%;border-collapse:collapse;background:white}td,th{text-align:left;padding:16px;border-bottom:1px solid #dfe5ef;vertical-align:top}th{background:#e9eef8}pre{white-space:pre-wrap;overflow-wrap:anywhere}p{margin:0 0 8px}article{padding:20px;background:white;border-radius:12px;margin:20px 0}.notice{border-left:4px solid #c18b26}a{color:#285ab5}.report-logo{width:210px;height:auto;margin-bottom:20px}@media print{body{margin:0;background:white}td{padding:7px}}</style><img class="report-logo" src="${BRAND_LOGO}" alt="Lijane Consulting"><h1>Entra Device Reconciler</h1><p>Reference: ${h(report.reference)}</p><article class="notice">Results are limited to the supplied exports. Name matches are unconfirmed. Entra activity is approximate. Verify export dates, scope and device lifecycle before making changes. Counts refer to source objects, not physical devices.</article><article><b>${report.summary.objects}</b> objects · <b>${report.summary.review}</b> to review · <b>${report.summary.ambiguous}</b> ambiguous · <b>${report.summary.stale}</b> with stale activity.<br>Thresholds: recent ≤ ${report.options.recentDays} days · stale ≥ ${report.options.staleDays} days · Intune sync gap > ${report.options.syncDays} days. Evidence lists are capped at 20 links and 20 candidates per object; JSON includes total counts.</article><article><h2>Sources</h2>${Object.entries(report.sources).map(([s,d])=>`<p><b>${h(s)}</b> — ${h(d.fileName)} · ${d.count} objects · ${d.issues.length} warnings. Unmapped fields: ${h(d.missingFields.join(', ')||'none')}.</p>`).join('')}</article><table><thead><tr><th>Source</th><th>Object</th><th>Match</th><th>Activity</th><th>Findings and evidence</th></tr></thead><tbody>${rows}</tbody></table><article><h2>Matching rules</h2><p>Entra deviceId ↔ Intune azureADDeviceId. Entra onPremisesSecurityIdentifier ↔ AD SID. Names are used for unconfirmed candidates only.</p><a href="https://lijaneconsulting.com/">Lijane Consulting</a></article></html>`;
  }
  return {VERSION,LIMITS,FIELDS,LABELS,parseCSV,suggestMapping,importSource,analyze,exportCSV,renderReport,escapeHTML,dateValue,guid};
});
