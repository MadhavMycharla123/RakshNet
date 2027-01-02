import React, { useEffect, useState } from 'react';
import { NavLink, useLocation, useNavigate } from 'react-router-dom';
import { addDoc, collection, doc, increment, writeBatch, onSnapshot, query, serverTimestamp, where } from 'firebase/firestore';
import { db } from './firebase';
import { useAuth } from './contexts/AuthContext';
import { analyzeURL } from './services/urlAnalyzer';
import { ReportedURL, URLScan } from './types';
import { ShieldIcon, SearchIcon, ActivityIcon, FlagIcon, ListIcon, GlobeIcon } from './components/Icons';

// Download public datasets only. Never send the inspected address to a list provider.
const providers = [
  {name:'MetaMask', path:'MetaMask/eth-phishing-detect/main/src/config.json', deny:'blacklist', allow:'whitelist'},
  {name:'Polkadot JS', path:'polkadot-js/phishing/master/all.json', deny:'deny', allow:'allow'}
];
type Feed = {name:string, domains:Set<string>, exceptions:Set<string>, time:number};
async function loadFeed(p:typeof providers[number], signal:AbortSignal):Promise<Feed> {
  const res=await fetch('https://raw.githubusercontent.com/'+p.path,{signal,credentials:'omit',referrerPolicy:'no-referrer',cache:'no-cache'});
  if(!res.ok) throw Error('Unavailable');
  const data=await res.json();
  function entries(key:string){
    const rows:unknown=data[key];
    if(!Array.isArray(rows)||!rows.every(v=>typeof v==='string')) throw Error('Invalid feed');
    return new Set<string>(rows.map(v=>v.trim().toLowerCase()).filter(Boolean));
  }
  const domains=entries(p.deny);
  if(domains.size<100) throw Error('Incomplete feed');
  return {domains,exceptions:entries(p.allow),name:p.name,time:Date.now()};
}
function useFeeds(){
  const [revision,refresh]=useState(0);
  const [feeds,set]=useState<Feed[]>([]);
  const [busy,loading]=useState(true);
  useEffect(()=>{
    let active=true;
    const c=new AbortController();
    const timeout=window.setTimeout(()=>c.abort(),18000);
    const next=window.setInterval(()=>refresh(i=>i+1),30*60000);
    loading(true);set([]);
    Promise.allSettled(providers.map(p=>loadFeed(p,c.signal))).then(results=>{
      if(!active)return;
      set(results.flatMap(x=>x.status==='fulfilled'?[x.value]:[]));loading(false);
    });
    return ()=>{active=false;c.abort();window.clearTimeout(timeout);window.clearInterval(next);};
  },[revision]);
  return {feeds,busy,reload:()=>refresh(i=>i+1)};
}
function parse(value:string){
  const s=value.trim();
  if(!s||s.length>2047||/[\s\\\u0000-\u001f]/.test(s)||(/^[a-z][\w+.-]*:/i.test(s)&&!/^https?:\/\//i.test(s)&&!/^[-\w.]+:\d+(?:\/|$)/.test(s)))return null;
  try{
    const u=new URL(/^https?:\/\//i.test(s)?s:'https://'+s);
    if(!u.hostname.includes('.')||u.username||u.password||u.hostname.includes('..')||u.href.length>2047)return null;
    u.hostname=u.hostname.replace(/\.$/,'');return u;
  }catch{return null;}
}
function inspect(u:URL, feeds:Feed[]){
  const local=analyzeURL(u.href);
  const checks=feeds.filter(f=>Date.now()-f.time<3600000).map(f=>({source:f.name,readAt:new Date(f.time).toISOString(),match:f.domains.has(u.hostname)&&!f.exceptions.has(u.hostname)}));
  const listed=checks.some(c=>c.match);
  const level=listed?'phishing':local.threatLevel==='safe'&&checks.length<providers.length?'unknown':local.threatLevel;
  return {host:u.hostname,checks,listed,level,score:local.confidenceScore,indicators:local.indicators,checkedAt:new Date().toISOString()};
}
type Check=ReturnType<typeof inspect>;
type Entry={id:string,url:string,timestamp:Date|null,threatLevel?:string,status?:string,category?:string,checks?:Check['checks'],indicators?:URLScan['indicators'],listed?:boolean};
function useRecords(uid:string,kind:'scans'|'reports'){
  const [rows,set]=useState<Entry[]>([]);
  const [state,status]=useState('Connecting');
  const [version,retry]=useState(0);
  useEffect(()=>{
    status('Connecting');set([]);
    const q=query(collection(db,kind),where(kind==='scans'?'userId':'reportedBy','==',uid));
    return onSnapshot(q,{includeMetadataChanges:true},snapshot=>{
      const records=snapshot.docs.map(d=>{const x=d.data();return {...x,id:d.id,url:String(x.url||''),timestamp:x.timestamp?.toDate?.()||null} as Entry;});
      set(records.sort((a,b)=>(b.timestamp?.getTime()??Infinity)-(a.timestamp?.getTime()??Infinity)));
      status(snapshot.metadata.hasPendingWrites?'Saving':snapshot.metadata.fromCache?'Cached':'Synced');
    },()=>status('Unavailable'));
  },[uid,kind,version]);
  return {rows,state,retry:()=>retry(n=>n+1)};
}
function download(rows:unknown,name:string){
  const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([JSON.stringify(rows,null,2)],{type:'application/json'}));
  a.download='RakshNet-'+name+'.json';a.click();window.setTimeout(()=>URL.revokeObjectURL(a.href),2000);
}
const labels:Record<string,string>={safe:'Lower risk',suspicious:'Review',phishing:'High risk',unknown:'Incomplete',pending:'Pending',verified:'Verified',dismissed:'Dismissed'};
const categories:ReportedURL['category'][]=['phishing','malware','scam','spam','other'];
const links=[['dashboard','Overview'],['scan','Check links'],['history','History'],['report','Reports'],['algorithms','Sources']];
const icons=[ActivityIcon,SearchIcon,ListIcon,FlagIcon,GlobeIcon];


// Local calendar boundaries keep activity and the selected chart bucket in sync.
function midnight(offset:number){
  const d=new Date();d.setHours(0,0,0,0);d.setDate(d.getDate()+offset);return d;
}
const bands=['phishing','suspicious','safe','unknown'];
const paint=['#fa7487','#ffc462','#49dfc3','#9aaecb'];
function Pulse({rows,days,render}:{rows:Entry[],days:number,render:(rows:Entry[])=>React.ReactNode}){
  const [picked,pick]=useState<number|null>(null);
  const step=days===90?6:days===30?3:1;
  const day=(date:Date)=>date.toLocaleDateString(undefined,{month:'short',day:'numeric'});
  const buckets=Array.from({length:days/step},(_,i)=>{
    const start=1-days+i*step,from=midnight(start),end=midnight(start+step);
    const entries=rows.filter(r=>r.timestamp&&r.timestamp>=from&&r.timestamp<end);
    const counts=bands.map(b=>entries.filter(r=>(bands.includes(r.threatLevel||'')?r.threatLevel:'unknown')===b).length);
    return {caption:day(from)+(step>1?' – '+day(midnight(start+step-1)):''),entries,counts};
  });
  const peak=Math.max(1,...buckets.map(b=>b.entries.length));
  const selected=picked===null?null:buckets[picked];
  const summary=selected?.entries??rows;
  return <><div className="pulse">
    <div className="line"><b>Risk timeline</b><span>{step===1?'Daily':step+' days per bar'}</span></div>
    <div className="bars" role="group" aria-label="Saved checks by date. Select a bar for details.">{buckets.map((b,i)=>{
      const title=b.caption+' · '+b.entries.length+' checks · '+b.counts.map((n,j)=>labels[bands[j]]+' '+n).join(', ');
      return <button key={i} aria-label={title} aria-pressed={picked===i} title={title} onClick={()=>pick(i===picked?null:i)}>
        <span>{b.entries.length||'·'}</span>{b.counts.map((n,j)=><i key={j} style={{height:(n/peak*78)+'%',background:paint[j]}}/>)}</button>;
    })}</div>
    <div className="line"><span>{day(midnight(1-days))}</span><span>Today</span></div>
    <div className="legend" aria-live="polite">{bands.map((level,j)=><span key={level}><i style={{background:paint[j]}}/>{labels[level]} <b>{summary.filter(r=>(bands.includes(r.threatLevel||'')?r.threatLevel:'unknown')===level).length}</b></span>)}</div>
    </div>{selected?<><div className="line"><b>{selected.caption} · {summary.length} saved</b><button onClick={()=>pick(null)}>Show all dates</button></div>{summary.length?render(summary):<p>No saved checks in this interval.</p>}</>:<p>{rows.length?'Select any bar to inspect its saved domains.':'No checks saved in this period. Save a result to start your timeline.'}</p>}</>;
}
const reasons:Record<string,[string,string]>={
  http_only:['Unencrypted address','The link begins with HTTP. Someone on the network could read or change traffic before a secure connection is established.'],
  ip_in_url:['Numeric destination','An IP address gives you no organisation name to compare with the sender’s claim.'],
  url_shortener:['Hidden destination','The short link can redirect elsewhere. Ask the sender for the original address.'],
  suspicious_tld:['Domain ending','This ending appears in the local caution list. Legitimate sites use it too, so check the complete hostname.'],
  excessive_subdomains:['Long chain of labels','Several dots can push the important end of a hostname out of view. Read the host from right to left.'],
  brand_impersonation:['Brand in an unexpected position','A familiar name before the domain or after the first slash can be chosen by someone else. It does not establish ownership.'],
  domain_spoofing:['Brand mixed with extra text','Adding words or hyphens to a trusted name can lead to a different organisation. Compare it with a known bookmark.'],
  homograph_attack:['Lookalike spelling','Letters or digits resemble a familiar brand. Check each character against the official address.'],
  typosquatting:['One character away','A small spelling change can send you to an unrelated site. Use your saved bookmark instead.'],
  suspicious_keywords:['Pressure or sign-in language','These words can push you to act quickly. Verify the request through the official app before responding.'],
  lookalike_domain:['Internationalised hostname','Encoded labels can hide lookalike letters. Many multilingual sites also use them legitimately.']
};
function Evidence({result:r,address}:{result:Check,address:URL|null}){
  const [copied,copy]=useState('Copy defanged host');
  const hits=r.checks.filter(c=>c.match).map(c=>c.source);
  const warning=r.level==='phishing'||r.level==='suspicious';
  const tone=paint[bands.indexOf(r.level)];
  const points=[...r.indicators].sort((a,b)=>['critical','high','medium','low'].indexOf(a.severity)-['critical','high','medium','low'].indexOf(b.severity));
  const defanged=r.host.replace(/\./g,'[.]');
  const headline=hits.length?'Exact match on '+hits.join(' and '):points.length?(reasons[points[0].type]?.[0]||'Check the address'):r.level==='unknown'?'Missing list coverage':'No warning signs detected';
  return <div className="evidence">
    <div className="readout"><svg viewBox="0 0 100 100" width="104" height="104" role="img" aria-label={'Local rule score '+r.score+' out of 100'}>
      <circle cx="50" cy="50" r="43" fill="none" stroke="#314864" strokeWidth="8"/>
      <circle cx="50" cy="50" r="43" fill="none" pathLength="100" stroke={tone} strokeWidth="8" strokeDasharray={r.score+' 100'} transform="rotate(-90 50 50)"/>
      <text x="50" y="55" textAnchor="middle" fontWeight="750" fontSize="30" fill="white">{r.score}</text><text x="50" y="70" fontSize="10" fill="#d4e4f4" textAnchor="middle">/ 100</text></svg>
      <div><small>LOCAL RULE SCORE</small><b>{headline}</b><span>{hits.length?'A blocklist match overrides the local score.':r.score>=55?'55 or more points triggers high risk.':r.score>=25?'25 to 54 points triggers review.':r.level==='unknown'?'Some checks could not finish.':'Below 25 points. This cannot guarantee safety.'}</span></div></div>
    {address&&<div className="parts"><div><small>Scheme</small><b>{address.protocol.slice(0,-1).toUpperCase()}</b></div><div><small>Host and port</small><bdi>{address.host}</bdi></div><div><small>Path segments</small>{address.pathname.split('/').filter(Boolean).length}</div><div><small>Parameters</small>{Array.from(address.searchParams.keys()).length}</div></div>}
    <small>Checked {new Date(r.checkedAt).toLocaleString()} · Rule points add up to a maximum of 100. The score is not a probability. Bare domains assume HTTPS.</small>
    <div className="sources">{providers.map(p=>{const c=r.checks.find(v=>v.source===p.name);return <span key={p.name} className={'pill '+(!c?'unknown':c.match?'phishing':'')}>{p.name} · {c?c.match?'Listed':'No exact match':'Unavailable'}</span>})}</div>
    {hits.length>0&&<p>This exact hostname appears in a downloaded phishing list. Treat it as high risk even if the address looks ordinary.</p>}
    {!!points.length&&<><b>Why it was flagged</b>{points.map((a,j)=><div className="reason" key={j}><small>+{(a as typeof a & {points?:number}).points} points · {a.severity.toUpperCase()} · {reasons[a.type]?.[0]||a.type}</small><b>{a.description}</b><p>{reasons[a.type]?.[1]}</p></div>)}</>}
    <div className="next"><b>{warning?'Avoid opening this link':'Verify before proceeding'}</b><p>{warning?'Use the organisation’s official app or a saved bookmark. Do not enter a password or payment details here.':'Confirm the sender separately. These checks do not inspect the page, redirects or files.'}</p>
    <details><summary>Already interacted with it?</summary><p>If you entered a password, change it on the official service and review active sessions. If you shared payment details, contact your bank through its official channel. Do not run downloaded files.</p></details></div>
    <div className="tools"><button onClick={async()=>{try{await navigator.clipboard.writeText(defanged);copy('Copied defanged host');}catch{copy('Select to copy');}}}>{copied}</button><code>{defanged}</code></div>
  </div>;
}

function Workspace({uid,children}:{uid:string,children:React.ReactNode}){
  const {currentUser,appUser,logout}=useAuth();
  const email=currentUser?.email||appUser?.email||'';
  const page=useLocation().pathname.slice(1).replace(/\/$/,'');
  const go=useNavigate();
  const scans=useRecords(uid,'scans'), reports=useRecords(uid,'reports');
  const {feeds,busy,reload}=useFeeds();
  const [text,input]=useState(''),[results,show]=useState<Check[]>([]),[error,warn]=useState('');
  const [saveState,saved]=useState(''),[needle,search]=useState(''),[filter,select]=useState('');
  const [target,change]=useState(''),[note,describe]=useState('');
  const [category,choose]=useState<ReportedURL['category']>('phishing');
  const [sending,send]=useState(false),[notice,tell]=useState('');
  const [days,range]=useState(30);
  const [menu,toggle]=useState(false);
  useEffect(()=>{toggle(false);window.scrollTo(0,0);search('');select('');},[page]);
  const nav=[...links];
  if(appUser?.role==='analyst'||appUser?.role==='admin') nav.push(['analyst','Analyst']);
  if(appUser?.role==='admin')nav.push(['admin','Admin']);
  const subset=scans.rows.filter(r=>r.timestamp&&r.timestamp>=midnight(1-days)&&r.timestamp<=new Date());
  const flagged=subset.filter(r=>['phishing','suspicious'].includes(r.threatLevel||''));
  const history=scans.rows.filter(r=>r.url.toLowerCase().includes(needle.trim().toLowerCase())&&(!filter||r.threatLevel===filter));
  function start(value:string){input(value);show([]);warn('');saveTicket.current++;saved('');go('/scan');}
  function report(value:string){change(parse(value)?.origin||'');tell('');go('/report');}
  function check(){
    const lines=text.split(/\r?\n/).map(v=>v.trim()).filter(Boolean);
    show([]);saveTicket.current++;saved('');warn('');
    if(!lines.length||lines.length>20)return warn('Enter 1–20 links, one per line.');
    const batch:Check[]=[];
    for(const [i,line] of lines.entries()){
      const u=parse(line);
      if(!u)return warn('Check line '+(i+1)+'. Use a web address without spaces, credentials or unsupported schemes.');
      batch.push(inspect(u,feeds));
    }
    show(batch);
  }
  const saveTicket=React.useRef(0);
  async function save(){
    const ticket=++saveTicket.current; saved('Saving…');
    const batch=writeBatch(db);
    results.forEach(r=>batch.set(doc(collection(db,'scans')),{
      userId:uid,userEmail:email,url:r.host,threatLevel:r.level,confidenceScore:r.score,listed:r.listed,checks:r.checks,checkedAt:r.checkedAt,
      indicators:r.indicators,heuristicFlags:r.indicators.map(i=>i.type),aiAnalysis:'',isBulk:results.length>1,timestamp:serverTimestamp()
    }));
    batch.update(doc(db,'users',uid),{scansCount:increment(results.length),threatsFound:increment(results.filter(r=>r.level==='phishing'||r.level==='suspicious').length)});
    try{await batch.commit();if(ticket===saveTicket.current)saved('Saved to history');}catch{if(ticket===saveTicket.current)saved('Retry save');}
  }
  async function submit(e:React.FormEvent){
    e.preventDefault();const u=parse(target);
    if(!u||note.trim().length<11)return tell('Enter a valid web address and at least 11 characters of detail.');
    send(true);tell('Sending report…');
    try{const {id}=await addDoc(collection(db,'reports'),{
        reportedBy:uid,reporterEmail:email,url:u.origin+u.pathname,category,description:note.trim(),status:'pending',timestamp:serverTimestamp()
      });
      tell('Submitted · Reference '+id);change('');describe('');
    }catch{tell('Submission failed. Your draft is still here. Check connectivity and retry.');}finally{send(false);}
  }
  function status(source:ReturnType<typeof useRecords>){return <span className="rn-status" role="status">{source.state}{source.state==='Unavailable'&&<button onClick={source.retry}>Retry</button>}</span>}
  function list(rows:Entry[],isReport=false){
    const source=isReport?reports:scans;
    if(!rows.length)return <p className="empty">{source.state==='Synced'?(isReport?'No reports yet.':source.rows.length?'No matching checks.':'Save a check to start your history.'):'Records · '+source.state}</p>;
    return rows.map(r=>{
      const tag=String(r.status||r.threatLevel||'unknown');
      const host=parse(r.url)?.hostname||'Address unavailable';
      return <details key={r.id}><summary><span><b>{host}</b><small>{r.timestamp?.toLocaleString()||'Time unavailable'} {isReport&&String(r.category||'')}</small></span><strong className={'pill '+tag}>{labels[tag]||'Unknown'}</strong></summary>
        {isReport?<p>Reference · {r.id}</p>:<><p>{Array.isArray(r.checks)?r.checks.map(c=>c.source+(c.match?' · Listed':' · No match')).join(' / ')||'No feeds available':'Legacy local check'}</p>
        {Array.isArray(r.indicators)&&r.indicators.map((a,i)=><p key={i}>{String(a.description)}</p>)}</>}
        <div className="tools"><button onClick={()=>start(host)}>Check domain</button>{!isReport&&<button onClick={()=>report(r.url)}>Report</button>}</div></details>;
    });
  }
  const feedsCard=<section><div className="line"><h2>Phishing lists</h2><button disabled={busy} onClick={reload}>Refresh</button></div>
    {providers.map(p=>{const f=feeds.find(v=>v.name===p.name);return <div className="provider" key={p.name}><a href={'https://github.com/'+p.path.split('/').slice(0,2).join('/')} target="_blank" rel="noreferrer">{p.name} ↗</a><small>{busy?'Downloading…':f?f.domains.size.toLocaleString()+' entries · fetched '+new Date(f.time).toLocaleTimeString():'Unavailable'}</small></div>})}
    <p>Crypto-focused lists. Exact hostname checks only. Fetch times show when your browser retrieved a list, not when its entries were updated.</p></section>;
  const checker=<><section className="hero"><div className="eyebrow">PRIVATE CHECK · UP TO 20 LINKS</div><h1>Check before you click.</h1><p>Paste one address per line. We don’t open the links or send them to list providers.</p>
    <textarea aria-label="Links to check" spellCheck={false} autoComplete="off" rows={page==='scan'?4:2} maxLength={41000} placeholder="Paste a link or domain" value={text} onChange={e=>{input(e.target.value);show([]);warn('');saveTicket.current++;saved('');}}/>
    <div className="line"><span>{busy?'Updating lists…':feeds.length+' / 2 lists loaded'}</span><button className="action" onClick={check} disabled={busy||!text.trim()}>Check links →</button></div></section>
    {error&&<section role="alert">{error}</section>}
    {!!results.length&&<section aria-live="polite"><div className="line"><h2>Results · {results.length}</h2><button onClick={()=>download(results,'checks')}>Export JSON</button></div>
      {results.map((r,i)=><article key={i}><div className="line"><b>{i+1}. {r.host}</b><strong className={'pill '+r.level}>{labels[r.level]}</strong></div>
        <Evidence result={r} address={parse(text.split(/\r?\n/).filter(s=>s.trim())[i]||'')}/>
        <button onClick={()=>report(r.host)}>Report domain</button></article>)}
      <p>Saving shares hostnames, flags and results with RakshNet for account history and analyst review. Paths and queries are excluded.</p>
      <button className="primary" disabled={!!saveState&&saveState!=='Retry save'} onClick={save}>{saveState||'Save to history'}</button></section>}
    </>;

  const available=scans.state==='Synced'||scans.rows.length>0;
  const overview=<><section><div className="line"><h2>Your activity</h2><select aria-label="Activity period" value={days} onChange={e=>range(+e.target.value)}>{[7,30,90].map(n=><option key={n} value={n}>Last {n} days</option>)}</select></div>
    <div className="metrics">{[['Saved checks',subset.length],['Flagged',flagged.length],['Distinct hosts',new Set(subset.map(r=>parse(r.url)?.hostname).filter(Boolean)).size]].map(([label,n])=><div key={label}><small>{label}</small><b>{available?n:'—'}</b></div>)}</div>
    {available?<Pulse key={days} rows={subset} days={days} render={list}/>:<p>Waiting for saved activity · {scans.state}</p>}
    <p>Flagged includes high risk and review results. Counts use saved checks with recorded times.</p></section>
    <section><div className="line"><h2>Recent checks</h2>{status(scans)}</div>{list(scans.rows.slice(0,5))}<NavLink to="/history">See history →</NavLink></section></>;
  const preview=parse(target);
  return <div className="rn"><style>{skin}</style>
    <header><div className="bar"><NavLink to="/dashboard" className="brand"><ShieldIcon className="w-7 h-7"/>RakshNet</NavLink><button className="toggle" aria-expanded={menu} onClick={()=>toggle(!menu)}>Menu</button>
    <nav className={menu?'expanded':''}>{nav.map(([to,name],i)=>{const Icon=icons[i]||ShieldIcon;return <NavLink key={to} to={'/'+to} onClick={()=>toggle(false)}><Icon className="w-4 h-4"/>{name}</NavLink>})}</nav><button onClick={()=>logout()}>Sign out</button></div></header>
    <main className="canvas"><div className="line heading"><div><small>RAKSHNET / {String(appUser?.role||'user').toUpperCase()}</small><h1>{nav.find(n=>n[0]===page)?.[1]||'Workspace'}</h1></div><span className="rn-status">{email}</span></div>
    {page==='dashboard'||page==='scan'?<div className="split"><div>{checker}{page==='dashboard'&&overview}</div><aside>{feedsCard}<section><h2>Report queue</h2>{status(reports)}<p>{reports.state==='Synced'||reports.rows.length?reports.rows.filter(r=>r.status==='pending').length+' awaiting review':'Waiting for report data'}</p><NavLink to="/report">Open reports →</NavLink></section></aside></div>:
    page==='history'?<section><div className="line"><h2>Saved checks · {history.length}</h2>{status(scans)}</div><div className="tools"><input type="search" aria-label="Search history" placeholder="Find a domain" value={needle} onChange={e=>search(e.target.value)}/><select aria-label="Risk level" value={filter} onChange={e=>select(e.target.value)}><option value="">All levels</option>{['safe','suspicious','phishing','unknown'].map(v=><option key={v} value={v}>{labels[v]}</option>)}</select>
    <button disabled={!history.length} onClick={()=>download(history.map(r=>({host:parse(r.url)?.hostname,level:r.threatLevel,time:r.timestamp,checks:r.checks})),'history')}>Export filtered JSON</button></div>{list(history)}</section>:
    page==='report'?<div className="split"><section><h2>Report a suspicious link</h2><p>Share evidence with RakshNet reviewers. Remove personal information, tokens and passwords first.</p>
    <form onSubmit={submit}><fieldset disabled={sending}><label>Web address<input required maxLength={2047} value={target} autoComplete="off" spellCheck={false} onChange={e=>{change(e.target.value);tell('');}} placeholder="Paste a link"/></label>
    <small>{preview?'Will share · '+preview.origin+preview.pathname:target?'Check the web address.':'Query strings and fragments are removed.'}</small>
    <label>Category<select value={category} onChange={e=>choose(e.target.value as ReportedURL['category'])}>{categories.map(c=><option value={c} key={c}>{c[0].toUpperCase()+c.slice(1)}</option>)}</select></label>
    <label>What happened?<textarea rows={5} required minLength={11} maxLength={1500} value={note} onChange={e=>describe(e.target.value)} placeholder="Where did you see it? What did it ask you to do?"/></label><small>{note.trim().length}/1500 · Minimum 11 characters</small>
    <p>Submitted with your account email. This does not notify the website owner.</p><button className="primary" disabled={!preview||note.trim().length<11}>Submit report</button></fieldset><p role="status">{notice}</p></form></section>
    <aside><section><div className="line"><h2>My reports</h2>{status(reports)}</div>{list(reports.rows,true)}</section></aside></div>:
    page==='algorithms'?<div className="split"><section><h2>How checks work</h2><article><b>01 · Local rules</b><p>RakshNet inspects address structure, lookalikes, shortened links and suspicious wording. The rule score is a weighted warning index, not a probability. Below 25 is lower risk, 25–54 means review and 55 or more is high risk.</p></article><article><b>02 · Public lists</b><p>The browser downloads two domain lists on entry and every 30 minutes. A direct match outside the source’s exceptions raises the result to high risk. Missing coverage prevents a lower-risk verdict. No page content, certificate, redirects or files are checked.</p></article><article><b>03 · What to do</b><p>Use a known bookmark or the official app to contact the organisation. If you already shared credentials, change them through the official service and review active sessions.</p></article></section>{feedsCard}</div>:children}
    </main></div>;
}
const skin=`
.rn .pulse,.rn .readout{margin:16px 0;border-radius:17px;padding:19px;color:#f6fbff;background:radial-gradient(ellipse at top right,#174f61,transparent 65%),#102540}.rn .pulse .line span,.rn .readout span{font-size:13px;color:#d0dfed}.rn .bars{height:165px;display:flex;gap:4px;margin:15px 0 6px;border-bottom:1px solid #90b1cb;background:repeating-linear-gradient(to top,#89b3cd29 0px,#89b3cd29 1px,transparent 1px,transparent 25%)}.rn .bars button{display:flex;flex-direction:column;justify-content:flex-end;align-items:center;padding:0;flex:1;min-width:0;height:100%;border:0;border-radius:6px 6px 0 0;color:#ddeefc;background:transparent;font-size:12px;overflow:visible}.rn .bars button:hover,.rn .bars button[aria-pressed=true]{background:#b0dee62b;outline:1px solid #c5fff3}.rn .bars button i{display:block;width:68%;max-width:40px}.rn .bars button span{padding-bottom:3px}.rn .legend,.rn .sources{display:flex;flex-wrap:wrap;gap:9px 15px;margin:16px 0 4px;font-size:13px}.rn .legend i{display:inline-block;margin-right:5px;width:9px;height:9px;border-radius:3px}.rn .readout{display:flex;align-items:center;gap:15px}.rn .readout svg{flex:none}.rn .readout small{color:#93eedc;font-weight:700;letter-spacing:.08em;font-size:11px}.rn .readout b{display:block;font-size:20px;line-height:1.25;margin:5px 0}.rn .parts{display:grid;grid-template-columns:1fr 2fr 1fr 1fr;gap:9px;background:#eff5fb;border-radius:12px;padding:13px;margin-bottom:9px;font:600 14px/1.6 monospace}.rn .parts small{font:12px/1.6 system-ui}.rn .parts div,.rn .readout div{min-width:0}.rn .sources{margin-bottom:18px}.rn .sources .pill{background:#edf2fa;color:#31486b}.rn .sources .phishing{background:#ffe3eb;color:#a22340}.rn .sources .unknown{background:#fff0d2;color:#784704}.rn .reason,.rn .next{padding:13px 16px;margin:11px 0;border-left:4px solid #e8a240;background:#fffbf2;border-radius:0 12px 12px 0;font-size:14px}.rn .next{background:#eff6ff;border-color:#366eda}.rn .reason p,.rn .next p{margin:5px 0}.rn .next details{margin:8px 0 0;padding-top:0}.rn .reason small{font-weight:700;color:#89580a;margin-bottom:4px}.rn .evidence code{font-size:13px;user-select:all;overflow-wrap:anywhere}.rn .evidence .tools>*{min-width:0;max-width:100%}
@media(max-width:600px){.rn .parts{grid-template-columns:1fr 1.5fr}.rn .pulse,.rn .readout{padding:13px}.rn .bars{gap:1px}.rn .bars button{font-size:10px}.rn .readout svg{width:76px;height:76px}.rn .readout b{font-size:17px}.rn .readout{gap:10px}.rn .legend{display:grid;grid-template-columns:1fr 1fr;gap:8px}.rn .sources .pill{white-space:normal}}

.rn{min-height:100vh;background:#f2f5fa;color:#142844;font:15px/1.55 system-ui,sans-serif;overflow-wrap:anywhere}.rn header{background:#101f39;color:#fff}.rn .bar,.rn .canvas{width:min(1180px,94%);margin:auto}.rn .bar,.rn .line,.rn .tools,.rn nav,.rn nav a,.rn .brand{display:flex;align-items:center;gap:10px;flex-wrap:wrap}.rn .bar,.rn .line{justify-content:space-between}.rn .bar{min-height:74px;padding:12px 0}.rn .brand{font-size:21px;font-weight:800;letter-spacing:-.8px}.rn .brand svg{color:#60ead2}.rn nav{gap:3px}.rn nav a,.rn header button{padding:12px;color:#c2d0e5;font-size:14px;font-weight:600;border-radius:11px}.rn nav .active,.rn nav a:hover,.rn header button:hover{color:white;background:#253e60}.rn .toggle{display:none}.rn .canvas{padding-bottom:50px}.rn .heading{margin:28px 0 22px}.rn .heading small,.rn .eyebrow{font-size:11px;font-weight:750;letter-spacing:.13em}.rn h1{font-size:clamp(28px,3vw,36px);letter-spacing:-.045em;font-weight:760;line-height:1.23}.rn .split{display:grid;grid-template-columns:minmax(0,1.8fr) minmax(0,1fr);gap:22px;align-items:start}.rn section{border-radius:20px;border:1px solid #dfe6ef;background:white;padding:clamp(17px,2.4vw,28px);box-shadow:0 5px 18px #182d5010;margin-bottom:20px;min-width:0}.rn section h2{font-weight:720;font-size:19px;letter-spacing:-.035em}.rn section a{font-weight:650;color:#195bd2}.rn section a:hover{text-decoration:underline}.rn section p,.rn small{color:#50647e;font-size:14px}.rn small{display:block;font-size:12px}.rn section p{margin:10px 0 16px}.rn .rn-status{color:#47617d;font-size:13px;border-radius:12px;background:#edf3fa;padding:6px 10px}.rn section button,.rn section input,.rn section textarea,.rn section select{border:1px solid #ccd8e8;border-radius:11px;min-height:44px;padding:10px 14px;font-size:14px;max-width:100%;background:#fff;color:#132b49}.rn section button{font-weight:660;color:#2153a6}.rn section button:hover{background:#eaf1ff}.rn section button:disabled{opacity:.58;cursor:not-allowed}.rn section .primary{background:#1958ce;color:white;border:none}.rn section .primary:hover{background:#134299}.rn .tools{margin:15px 0}.rn .tools input{flex:1;min-width:140px}.rn section label{display:block;margin-top:20px;font-weight:660}.rn label input,.rn label select,.rn section textarea{display:block;width:100%;margin:7px 0;font-weight:400}.rn section textarea{resize:vertical;font-size:16px}.rn fieldset,.rn .line>*{min-width:0}.rn :focus-visible{outline:3px solid #338af7;outline-offset:3px}.rn section.hero{background:radial-gradient(ellipse at 98% 0%,#126574,transparent 62%),linear-gradient(125deg,#112746,#10385e);color:white;border:none}.rn .hero h1{margin-top:10px}.rn .hero .eyebrow{color:#86f2d6}.rn .hero p,.rn .hero span{color:#d1e3f7;font-size:14px}.rn .hero .line{margin-top:16px}.rn .hero .action{background:#77efd5;color:#0d3340;border:none;padding:12px 22px}.rn .hero .action:hover{background:#abffed}.rn .metrics{display:grid;grid-template-columns:repeat(3,1fr);gap:9px;margin:18px 0}.rn .metrics div{background:#eef4ff;padding:15px;border-radius:14px}.rn .metrics div:nth-child(2){background:#fff3df}.rn .metrics div:last-child{background:#e1f8f2}.rn .metrics b{font-size:30px;letter-spacing:-1px}.rn article,.rn details,.rn .provider{margin:14px 0;padding-top:15px;border-top:1px solid #e0e6ed}.rn summary{cursor:pointer;display:flex;align-items:center;gap:9px;justify-content:space-between;min-height:48px}.rn summary:after{content:'+';color:#245eb9;font-size:19px}.rn details[open] summary:after{content:'−'}.rn summary span{flex:1;min-width:0}.rn .pill{font-size:12px;padding:5px 10px;border-radius:20px;background:#eef2f8}.rn .phishing{color:#a32338;background:#ffe4ea}.rn .pending,.rn .suspicious,.rn .unknown{color:#854605;background:#fff1cb}.rn .safe,.rn .verified{color:#006b54;background:#d9f9ed}.rn .signal,.rn .empty{background:#f4f7fb;padding:14px;border-radius:12px}
@media(max-width:1000px){.rn .toggle{display:block;margin-left:auto}.rn nav{display:none;order:4;width:100%}.rn nav.expanded{display:flex}.rn nav a{flex:1 1 135px}.rn .split{display:block}.rn .bar{gap:4px}.rn .heading{margin:20px 0}.rn .brand{font-size:18px;gap:5px}.rn header button{padding:12px 8px}.rn .metrics div{padding:10px}.rn .metrics small{min-height:36px}.rn .metrics b{font-size:24px}.rn .tools input{flex-basis:100%}.rn section input,.rn section select{font-size:16px}}
`;

export default Workspace;
