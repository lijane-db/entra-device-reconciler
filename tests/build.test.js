'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),{spawnSync}=require('node:child_process');
const root=path.join(__dirname,'..'),E=require('../src/core');
test('Build reproducible and includes the supplied logo and English UI',()=>{
 const htmlPath=path.join(root,'dist','Entra_Device_Reconciler.html'),before=fs.readFileSync(htmlPath,'utf8');
 const result=spawnSync(process.execPath,['build.js'],{cwd:root,encoding:'utf8'});assert.equal(result.status,0,result.stderr);
 const html=fs.readFileSync(htmlPath,'utf8');assert.equal(html,before);assert(html.includes('lang="en"'));assert(!html.includes('/*LOGO_DATA*/'));assert(!html.includes('Retrouvez les liens'));assert(!html.includes('Chaque rapprochement'));
 const logos=[...html.matchAll(/data:image\/png;base64,([A-Za-z0-9+/=]+)/g)];assert.equal(logos.length,3);for(const l of logos)assert.deepEqual(Buffer.from(l[1],'base64'),fs.readFileSync(path.join(root,'assets','lijane-consulting-logo.png')));
});
test('Built browser and Node CLI engines produce identical summaries and reports',()=>{
 const html=fs.readFileSync(path.join(root,'dist','Entra_Device_Reconciler.html'),'utf8'),script=[...html.matchAll(/<script>([\s\S]*?)<\/script>/g)][0][1],context={TextEncoder};vm.runInNewContext(script,context);
 const inputs={};for(const source of ['entra','intune','ad']){const parsed=E.parseCSV(fs.readFileSync(path.join(root,'examples',source+'.csv'),'utf8'));inputs[source]=E.importSource(source,parsed,E.suggestMapping(parsed.headers,source));}
 const options={reference:'2026-12-14'},nodeReport=E.analyze(inputs,options),browserReport=context.EDR.analyze(inputs,options);
 assert.deepEqual(JSON.parse(JSON.stringify(browserReport.summary)),nodeReport.summary);assert.equal(context.EDR.renderReport(browserReport),E.renderReport(nodeReport));assert.equal(context.EDR.VERSION,'1.0.1');
});
