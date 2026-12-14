#!/usr/bin/env node
'use strict';
const fs=require('node:fs'),path=require('node:path'),E=require('./src/core.js');
function main(args){
  const allowed=new Set(['entra','intune','ad','reference','recent-days','stale-days','sync-days','out','mapping']);const opts={};
  if(!args.length||args.includes('--help')){console.log('Usage: node cli.js --entra entra.csv --intune intune.csv [--ad ad.csv] [--reference YYYY-MM-DD] [--out results] [--mapping mapping.json] [--recent-days 30 --stale-days 90 --sync-days 30]\nNode 20+. Exports HTML, JSON and CSV. Exit 0: complete; 2: invalid input or write error. No deletion. Output directory must not exist.');return;}
  for(let i=0;i<args.length;i+=2){const k=args[i].replace(/^--/,'');if(!args[i].startsWith('--')||!allowed.has(k)||args[i+1]===undefined||args[i+1].startsWith('--')||Object.hasOwn(opts,k))throw new Error('Invalid or repeated argument: '+args[i]);opts[k]=args[i+1];}
  const mapping=opts.mapping?JSON.parse(fs.readFileSync(opts.mapping,'utf8')):{};
  for(const k of Object.keys(mapping))if(!['entra','intune','ad'].includes(k))throw new Error('Unknown mapping source: '+k);
  const inputs={};for(const s of ['entra','intune','ad'])if(opts[s]){
    const stat=fs.statSync(opts[s]);if(stat.size>E.LIMITS.bytes)throw new Error('CSV exceeds 25 MiB.');
    const bytes=fs.readFileSync(opts[s]);let encoding='utf-8';if(bytes[0]===255&&bytes[1]===254)encoding='utf-16le';else if(bytes[0]===254&&bytes[1]===255)encoding='utf-16be';
    const str=new TextDecoder(encoding,{fatal:true}).decode(bytes);if(str.includes('\u0000'))throw new Error('Invalid CSV encoding.');
    const parsed=E.parseCSV(str);inputs[s]=E.importSource(s,parsed,mapping[s]||E.suggestMapping(parsed.headers,s),path.basename(opts[s]));
  }
  const report=E.analyze(inputs,{reference:opts.reference,recentDays:opts['recent-days'],staleDays:opts['stale-days'],syncDays:opts['sync-days']});
  const dir=path.resolve(opts.out||'edr-results');if(fs.existsSync(dir))throw new Error('Output directory already exists. Choose a new directory.');
  fs.mkdirSync(dir,{recursive:true});fs.writeFileSync(path.join(dir,'analysis.json'),JSON.stringify(report,null,2));fs.writeFileSync(path.join(dir,'objects.csv'),E.exportCSV(report));fs.writeFileSync(path.join(dir,'report.html'),E.renderReport(report));
  console.log(JSON.stringify({output:dir,summary:report.summary},null,2));
}
try{main(process.argv.slice(2));}catch(err){console.error('Error: '+err.message);process.exitCode=2;}
