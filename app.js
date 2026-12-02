const $=s=>document.querySelector(s), root=$('#app'), cfg=window.FAMILY_CONFIG||{}, demo=!cfg.supabaseUrl||!cfg.supabaseAnonKey, db=demo?null:window.supabase.createClient(cfg.supabaseUrl,cfg.supabaseAnonKey);
let session=null,families=[],fid=null,records=[],channel=null,tab='Overview',month=new Date().toLocaleDateString('en-CA',{timeZone:'Asia/Dubai'}).slice(0,7),rate=null,fxStatus='Not loaded',error='';
const banks=['Emirates NBD','ADCB','FAB','Mashreq','Dubai Islamic Bank','ADIB','RAKBANK','Emirates Islamic','Commercial Bank of Dubai','Wio Bank','Liv','HSBC UAE','Standard Chartered UAE','Ajman Bank','Sharjah Islamic Bank','United Arab Bank','Other'];
const cats=['Housing','Groceries','Utilities','Transport','Dining','Shopping','Health','Education','Remittance','Entertainment','Subscriptions','Other'];
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));const money=(v,c='AED')=>new Intl.NumberFormat('en-AE',{style:'currency',currency:c}).format(Number(v)||0);const today=()=>new Date().toLocaleDateString('en-CA',{timeZone:'Asia/Dubai'});const num=v=>Number(v)||0;const list=k=>records.filter(r=>r.kind===k), get=i=>records.find(r=>r.id===i), name=i=>get(i)?.data.name||'Unassigned', mt=()=>list('transaction').filter(r=>r.data.date.startsWith(month));const sum=t=>mt().filter(r=>r.data.type===t).reduce((s,r)=>s+num(r.data.amount)/(r.data.currency!=='AED'?num(r.data.fx)||Infinity:1),0);const balance=r=>num(r.data.opening)+list('transaction').reduce((s,t)=>{let d=t.data;return s+(d.type==='transfer'?(d.to===r.id?num(d.amount):0)-(d.account===r.id?num(d.amount):0):d.account===r.id?(d.type==='income'?1:-1)*num(d.amount):0)},0);
const safeName=v=>!/(?:\d[ -]?){12,}/.test(v||'');
const opts=(a,v)=>a.map(x=>{let [k,l]=Array.isArray(x)?x:[x,x];return `<option value="${esc(k)}" ${k===v?'selected':''}>${esc(l)}</option>`}).join('');const field=(n,l,t='text',v='',extra='')=>`<label>${l}<input name="${n}" type="${t}" value="${esc(v)}" ${extra}></label>`;const sel=(n,l,a,v)=>`<label>${l}<select name="${n}">${opts(a,v)}</select></label>`;const linked=(n,l,v)=>sel(n,l,[['','Unassigned'],...list('account').map(r=>[r.id,r.data.name])],v);const amt=(n,l,v)=>field(n,l,'number',v??0,'required min="0" step="0.01"');
function check(r){if(r.error)throw r.error;return r.data}function fail(e){error=e.message||String(e);render()}async function load(){const workspace=fid,user=session?.user?.id;const next=demo?JSON.parse(localStorage.getItem('finos-alpha1-demo-v1')||'[]'):workspace?await fetchRecords(workspace):[];if(demo||(workspace===fid&&user===session?.user?.id))records=next}
async function fetchRecords(id){let all=[];for(let offset=0;;offset+=500){let page=check(await db.from('records').select('*').eq('family_id',id).order('id').range(offset,offset+499));all.push(...page);if(page.length<500)return all}}
async function sync(){if(channel)await db.removeChannel(channel);await load();if(fid&&!demo)channel=db.channel('family-'+fid).on('postgres_changes',{event:'*',schema:'public',table:'records',filter:'family_id=eq.'+fid},async()=>{try{await load();if(!$('#dialog')?.open)render()}catch(e){fail(e)}}).subscribe();render()}
async function refresh(){families=check(await db.from('families').select('id,name'));if(!families.some(f=>f.id===fid))fid=families[0]?.id||null;await sync()}
async function save(kind,data,id){if(demo){if(id)records=records.map(r=>r.id===id?{...r,data}:r);else records.push({id:crypto.randomUUID(),kind,data});localStorage.setItem('finos-alpha1-demo-v1',JSON.stringify(records))}else{if(id)check(await db.from('records').update({data}).eq('id',id).eq('family_id',fid));else check(await db.from('records').insert({family_id:fid,kind,data}));await load()}render()}
async function del(id){if(!confirm('Delete this record?'))return;if(['bill','subscription'].includes(get(id).kind)&&list('transaction').some(t=>t.data.recurringId===id))throw Error('Pause this schedule instead; payment history exists.');if(get(id).kind==='account'&&records.some(r=>r.data.account===id||r.data.to===id))throw Error('Remove linked transactions first.');if(demo){records=records.filter(r=>r.id!==id);localStorage.setItem('finos-alpha1-demo-v1',JSON.stringify(records))}else{check(await db.from('records').delete().eq('id',id).eq('family_id',fid));await load()}render()}
const notice=()=>error?`<div class="notice">${esc(error)} <button id="dismiss" class="secondary">Dismiss</button></div>`:'';
let authPage='login', authMessage='', authBusy=false, authEmail='', recovering=false;
const authRedirect=()=>location.origin+location.pathname;
const recoveryRedirect=()=>authRedirect()+'?recover=1';
const recoveryRequested=new URLSearchParams(location.search).get('recover')==='1'||new URLSearchParams(location.hash.slice(1)).get('type')==='recovery';
function auth(){
 const mode=recovering?'reset':authPage, register=mode==='register', forgot=mode==='forgot', reset=mode==='reset';
 root.innerHTML=`<div class="auth card"><div class="auth-brand"><span class="auth-logo" aria-hidden="true"><img src="icon-192.png" alt=""></span><h1>FinOS</h1><p>Your Financial Operating System.</p></div><hr><h2>${register?'Create your account':forgot?'Forgot your password?':reset?'Set a new password':'Welcome back'}</h2><p class="muted">${register?'Start managing your family finances.':forgot?'Enter your registered email to request a reset link.':reset?'Choose a new password for your account.':'Sign in to your family workspace.'}</p>${authMessage?`<div class="notice" role="status">${esc(authMessage)}</div>`:''}${error?`<div class="notice" role="alert">${esc(error)}</div>`:''}<form id="auth">${register?field('full_name','Full name','text','','required maxlength="100" autocomplete="name"'):''}${reset?'':field('email','Email address','email',authEmail,'required autocomplete="email"')}${forgot?'':field('password',reset?'New password':'Password','password','',`required ${register||reset?'minlength="12" autocomplete="new-password"':'autocomplete="current-password"'}`)}${register||reset?field('confirm','Confirm password','password','','required minlength="12" autocomplete="new-password"'):''}${forgot?'':`<label class="auth-check"><input id="showPasswords" type="checkbox"> Show password${register||reset?'s':''}</label>`}${register||reset?'<small>At least 12 characters, including uppercase, lowercase and numbers.</small>':''}${mode==='login'?'<button type="button" class="auth-link" data-auth-page="forgot">Forgot password?</button>':''}<button type="submit" ${authBusy?'disabled':''}>${authBusy?'Please wait…':register?'Create account':forgot?'Send reset link':reset?'Update password':'Sign in'}</button></form><div class="auth-footer">${mode==='login'?`<span>Don't have an account?</span> <button class="auth-link" data-auth-page="register">Register now</button>`:reset?'<button class="auth-link" id="cancelRecovery">Cancel and sign out</button>':'<button class="auth-link" data-auth-page="login">Back to sign in</button>'}</div></div>`;
 const form=$('#auth'); if(form.elements.email)form.elements.email.oninput=e=>authEmail=e.target.value;
 document.querySelectorAll('[data-auth-page]').forEach(el=>el.onclick=()=>{if(authBusy)return;authPage=el.dataset.authPage;error='';authMessage='';auth()});
 if($('#showPasswords'))$('#showPasswords').onchange=e=>{for(const n of ['password','confirm'])if(form.elements[n])form.elements[n].type=e.target.checked?'text':'password'};
 if($('#cancelRecovery'))$('#cancelRecovery').onclick=async()=>{if(authBusy)return;try{check(await db.auth.signOut());recovering=false;authPage='login';history.replaceState(null,'',authRedirect());error='';authMessage='';auth()}catch(e){error=e.message;auth()}};
 form.onsubmit=async e=>{e.preventDefault();if(authBusy)return;const d=Object.fromEntries(new FormData(form));error='';authMessage='';authBusy=true;e.submitter.disabled=true;try{
 if(register||reset){if(d.password!==d.confirm)throw Error('Passwords do not match.');if(d.password.length<12||!/[A-Z]/.test(d.password)||!/[a-z]/.test(d.password)||!/[0-9]/.test(d.password))throw Error('Use at least 12 characters with uppercase, lowercase and numbers.');}
 if(register){if(!d.full_name.trim())throw Error('Enter your name.');const x=check(await db.auth.signUp({email:d.email.trim(),password:d.password,options:{data:{full_name:d.full_name.trim()},emailRedirectTo:authRedirect()}}));authPage='login';if(!x.session)authMessage='If registration is available for this address, check your email to verify your account.';}
 else if(forgot){check(await db.auth.resetPasswordForEmail(d.email.trim(),{redirectTo:recoveryRedirect()}));authPage='login';authMessage='If an account exists for that email, a password reset link will be sent. Check your inbox and spam folder.';}
 else if(reset){if(!recovering||!session)throw Error('Request a new password reset link.');check(await db.auth.updateUser({password:d.password}));check(await db.auth.signOut());recovering=false;authPage='login';history.replaceState(null,'',authRedirect());authMessage='Password updated. Sign in with your new password.';}
 else check(await db.auth.signInWithPassword({email:d.email.trim(),password:d.password}));
 }catch(e){error=e.message||String(e)}finally{authBusy=false;render()}};
}

const add=(k,l)=>`<button data-add="${k}">+ ${l}</button>`, actions=r=>`<button class="secondary" data-edit="${r.id}">Edit</button> <button class="danger" data-delete="${r.id}">Delete</button>`, tr=(...a)=>'<tr>'+a.map(v=>'<td>'+v+'</td>').join('')+'</tr>', table=(h,r)=>`<div class="tablewrap"><table><thead><tr>${h.map(x=>'<th>'+x+'</th>').join('')}</tr></thead><tbody>${r.join('')||`<tr><td colspan="${h.length}" class="empty">No records yet</td></tr>`}</tbody></table></div>`;
const currencyNames=new Intl.DisplayNames(['en'],{type:'currency'});
let fxRates={},fxMeta='',fxFetched=0,fxBusy=false,convertFrom='AED',convertTo='PHP',convertAmount='1000',billSnooze=new Map();
const currencyCodes=()=>[...new Set(['AED','PHP','USD','EUR','GBP','JPY','INR','SGD','AUD','CAD','SAR','CHF','CNY','KWD','BHD',...Object.keys(fxRates),...list('account').map(r=>r.data.currency),...list('transaction').map(r=>r.data.currency),...list('bill').map(r=>r.data.currency),...list('subscription').map(r=>r.data.currency)])].filter(c=>/^[A-Z]{3}$/.test(c)).sort();
const currencyOptions=()=>currencyCodes().map(c=>[c,c+' — '+currencyNames.of(c)]);
const monthDate=(m,day)=>m+'-'+String(Math.min(Math.max(1,num(day)||1),new Date(Date.UTC(+m.slice(0,4),+m.slice(5),0)).getUTCDate())).padStart(2,'0');
const monthShift=(m,n)=>new Date(Date.UTC(+m.slice(0,4),+m.slice(5)-1+n,1)).toISOString().slice(0,7);
const daysAfter=(date,n)=>new Date(Date.parse(date+'T00:00:00Z')+n*86400000).toISOString().slice(0,10);
function dueDates(d,m){const start=d.startDate||monthDate(m,d.day), repeat=d.repeat||'monthly';if(!d.startDate)return [monthDate(m,d.day)];if(m<start.slice(0,7))return [];if(repeat==='once')return start.startsWith(m)?[start]:[];if(repeat==='weekly'){let first=m+'-01',delta=Math.max(0,Math.ceil((Date.parse(first)-Date.parse(start))/604800000)),out=[];for(let x=daysAfter(start,delta*7);x.startsWith(m);x=daysAfter(x,7))out.push(x);return out;}let gap=(+m.slice(0,4)-+start.slice(0,4))*12+ +m.slice(5)- +start.slice(5,7);return gap%(repeat==='quarterly'?3:repeat==='yearly'?12:1)===0?[monthDate(m,+start.slice(8))]:[];}
const periodKey=(d,date)=>d.repeat==='weekly'?date:date.slice(0,7);
function paidFor(r,date){return list('transaction').find(t=>t.data.recurringId===r.id&&(t.data.recurringPeriod||t.data.date.slice(0,7))===periodKey(r.data,date));}
function billItems(m){return [...list('bill'),...list('subscription')].flatMap(r=>[...new Set([...dueDates(r.data,m),...list('transaction').filter(t=>t.data.recurringId===r.id&&(t.data.recurringPeriod||t.data.date.slice(0,7)).startsWith(m)).map(t=>{let k=t.data.recurringPeriod||t.data.date.slice(0,7);return k.length===10?k:monthDate(m,r.data.day);})])].map(date=>({r,date,paid:paidFor(r,date)}))).sort((a,b)=>a.date.localeCompare(b.date));}
function billAlerts(){const now=today(),m=now.slice(0,7);return [monthShift(m,-1),m,monthShift(m,1)].flatMap(billItems).filter(({r,date,paid})=>!paid&&r.data.active!=='no'&&r.data.reminder!=='no'&&date<=daysAfter(now,num(r.data.remindDays??3))&&date>=(r.data.startDate||monthDate(m,r.data.day))&&(!billSnooze.has(fid+':'+r.id+date)||billSnooze.get(fid+':'+r.id+date)<=now));}
function billStatus(r,date,paid){return paid?'Paid':r.data.active==='no'?'Paused':date<today()?'Overdue':date===today()?'Due today':'Upcoming';}
// v1.9.2: read-only reminder engine; input is the current RLS-visible workspace.
function smartReminderRows(rows, now, prefs={lead:3,bills:true,cards:true,debts:true,budget:true,goals:true}) {
 const out=[], m=now.slice(0,7), tx=rows.filter(r=>r.kind==='transaction'), accounts=new Map(rows.filter(r=>r.kind==='account').map(r=>[r.id,r]));
 const validDate=d=>typeof d==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(d)&&Number.isFinite(Date.parse(d))&&new Date(d+'T00:00:00Z').toISOString().slice(0,10)===d;
 const amount=v=>v!==null&&v!==''&&Number.isFinite(Number(v))&&Number(v)>=0?Number(v):null;
 const lead=[1,3,7,14].includes(Number(prefs.lead))?Number(prefs.lead):3;
 const add=(r,date,type,value,currency,extra={})=>{if(!validDate(date)||date>daysAfter(now,extra.lead??lead))return;const status=date<now?'Overdue':date===now?'Due today':'Upcoming';out.push({key:[type,r.id,date,status].join(':'),type,id:r.id,date,status,name:r.data.name||accounts.get(r.data.account)?.data.name||'Recorded statement',value,currency,...extra});};
 for(const r of rows){const d=r.data||{};
  if(prefs.bills&&['bill','subscription'].includes(r.kind)&&d.active!=='no'&&d.reminder!=='no'){
   const horizon=[monthShift(m,-1),m,monthShift(m,1)];for(const month of horizon){for(const date of dueDates(d,month)){if(tx.some(t=>t.data.recurringId===r.id&&(t.data.recurringPeriod||String(t.data.date||'').slice(0,7))===periodKey(d,date)))continue;add(r,date,'bill',amount(d.amount),d.currency,{lead:d.remindDays==null?lead:Math.min(30,Math.max(0,Number(d.remindDays)||0))});}}
  }
  if(prefs.cards&&r.kind==='statement'&&accounts.get(d.account)?.data.type==='credit'&&validDate(d.date)&&validDate(d.dueDate)){
   const next=rows.filter(x=>x.kind==='statement'&&x.data.account===d.account&&x.data.date>d.date).map(x=>x.data.date).sort()[0];
   const paid=tx.filter(t=>t.data.type==='transfer'&&t.data.to===d.account&&t.data.date>d.date&&t.data.date<=now&&(!next||t.data.date<=next)).reduce((s,t)=>s+(amount(t.data.amount)??0),0);
   if(amount(d.amount)!==null&&Number(d.amount)>paid)add(r,d.dueDate,'card',Number(d.amount)-paid,accounts.get(d.account).data.currency,{minimum:Math.max(0,(amount(d.minimum)??0)-paid)});
  }
  if(prefs.debts&&r.kind==='obligation'&&d.type!=='lent'&&amount(d.remaining)>0)add(r,d.dueDate,'debt',amount(d.remaining),d.currency,{installment:amount(d.installment)});
  if(prefs.goals&&r.kind==='goal'&&amount(d.target)>0&&amount(d.saved)!==null){const pct=100*Number(d.saved)/Number(d.target),level=[100,75,50,25].find(x=>pct>=x);if(level)out.push({key:`goal:${r.id}:${level}`,type:'goal',id:r.id,name:d.name,status:'Milestone',value:level});if(pct<100)add(r,d.dueDate,'goal-date',Number(d.target)-Number(d.saved),d.currency);}
 }
 if(prefs.budget){const budgets=rows.filter(r=>r.kind==='budget'&&r.data.month===m);if(budgets.length===1&&amount(budgets[0].data.amount)>0){const report=reportTotals(rows,m+'-01',now);const limit=Number(budgets[0].data.amount),pct=report.expenses/limit*100,level=[100,90,80].find(x=>pct>=x);if(level)out.push({key:`budget:${budgets[0].id}:${m}:${level}`,type:'budget',id:budgets[0].id,name:'Monthly budget',status:'Threshold reached',value:level,expenses:report.expenses,limit,partial:report.excludedInvalidTransactions>0});}}
 return [...new Map(out.map(x=>[x.key,x])).values()].sort((a,b)=>(a.date||'9999').localeCompare(b.date||'9999')||a.key.localeCompare(b.key));
}
const smartDefaults={lead:3,bills:true,cards:true,debts:true,budget:true,goals:true};
let smartFilter='all';
function smartStorageKey(){return 'fb-notify-v192:'+ (demo?'demo':session?.user?.id||'signed-out')+':'+(fid||'none');}
function smartState(){try{const x=JSON.parse(localStorage.getItem(smartStorageKey())||'{}');return {prefs:{...smartDefaults,...x.prefs},read:x.read&&typeof x.read==='object'?x.read:{},snooze:x.snooze&&typeof x.snooze==='object'?x.snooze:{}};}catch{return {prefs:{...smartDefaults},read:{},snooze:{}};}}
function smartWrite(s){try{localStorage.setItem(smartStorageKey(),JSON.stringify(s));}catch{error='Notification preferences could not be saved on this device.';}}
function smartRows(s=smartState()){if(!demo&&(!session||mfaGate!=='ready'||!fid||recovering))return [];return smartReminderRows(records,today(),s.prefs).filter(r=>!(s.snooze[r.key]>today()));}
function smartUnread(){const s=smartState();return smartRows(s).filter(r=>!s.read[r.key]).length;}
function notifications(){const s=smartState(),all=smartRows(s),rows=all.filter(r=>smartFilter==='all'||!s.read[r.key]);const labels={bill:'Bill / subscription',card:'Credit card statement',debt:'Loan / installment',budget:'Budget alert',goal:'Savings milestone','goal-date':'Savings target date'};return `<div class="card"><div class="flex between"><h2>Smart notifications</h2><button id="smartReadAll" class="secondary">Mark all as read</button></div><p class="muted">${smartUnread()} unread · Current Dubai date ${esc(today())}. Reminders use recorded balances and are not bank confirmations. Nothing is paid automatically.</p><div class="flex"><button data-smart-filter="all" class="secondary">All active</button><button data-smart-filter="unread" class="secondary">Unread</button></div>${rows.map(r=>`<article class="bill-alert smart-alert"><small>${esc(labels[r.type])} · ${esc(r.status)} · ${s.read[r.key]?'Read':'Unread'}</small><p><b>${esc(r.name)}</b>${r.date?' · '+esc(r.date):''}</p><p>${r.type==='budget'?`Reached ${r.value}% of monthly budget · ${money(r.expenses)} / ${money(r.limit)}${r.partial?' (invalid transactions excluded)':''}`:r.type==='goal'?`Reached ${r.value}% of savings target`:r.value===null?'Amount not recorded':`${r.type==='bill'?'Estimated payment':r.type==='goal-date'?'Target remaining':'Recorded remaining'}: ${money(r.value,r.currency||'AED')}${r.type==='card'?' · Minimum remaining '+money(r.minimum,r.currency):r.type==='debt'&&r.installment!==null?' · Expected installment '+money(r.installment,r.currency):''}`}</p><div class="flex">${r.type==='bill'?`<button data-post="${esc(r.id)}" data-due="${esc(r.date)}">Review payment</button>`:r.type==='card'?'<button data-tab="Credit cards">Review cards</button>':r.type==='debt'?'<button data-tab="Loans & installments">Review loan</button>':r.type==='budget'?'<button data-tab="Reports">Review reports</button>':'<button data-tab="Savings goals">Review goal</button>'}<button class="secondary" data-smart-read="${esc(r.key)}">${s.read[r.key]?'Mark unread':'Mark read'}</button><button class="secondary" data-smart-snooze="${esc(r.key)}">Remind tomorrow</button></div></article>`).join('')||'<p>No active reminders in this view.</p>'}</div>${demo?'':cloudEmailPanel()+cloudPushPanel()}<div class="card"><h2 id="fin-notification-prefs">Notification preferences</h2><p class="muted">Saved on this browser for this user and workspace. Bills use their own configured reminder lead time. In-app settings remain local. Daily email reminders have separate account-wide consent below.</p><form id="smartPrefs">${sel('lead','Default reminder lead time',['1','3','7','14'],String(s.prefs.lead))}${[['bills','Bills and subscriptions'],['cards','Credit card statements'],['debts','Loans and installments'],['budget','Monthly budget thresholds'],['goals','Savings milestones and dates']].map(([k,l])=>`<label class="smart-check"><input type="checkbox" name="${k}" ${s.prefs[k]?'checked':''}>${l}</label>`).join('')}<button>Save preferences</button></form></div>`;}
function bindSmart(){if(tab!=='Notifications')return;bindCloudEmail();bindCloudPush();const change=fn=>{const s=smartState();fn(s);smartWrite(s);render()};document.querySelectorAll('[data-smart-filter]').forEach(el=>el.onclick=()=>{smartFilter=el.dataset.smartFilter;render()});document.querySelectorAll('[data-smart-read]').forEach(el=>el.onclick=()=>change(s=>{const k=el.dataset.smartRead;if(s.read[k])delete s.read[k];else s.read[k]=today()}));document.querySelectorAll('[data-smart-snooze]').forEach(el=>el.onclick=()=>change(s=>{s.snooze[el.dataset.smartSnooze]=daysAfter(today(),1)}));if($('#smartReadAll'))$('#smartReadAll').onclick=()=>change(s=>smartRows(s).forEach(r=>s.read[r.key]=today()));if($('#smartPrefs'))$('#smartPrefs').onsubmit=e=>{e.preventDefault();const f=new FormData(e.target);change(s=>{s.prefs={lead:Number(f.get('lead')),...Object.fromEntries(['bills','cards','debts','budget','goals'].map(k=>[k,f.has(k)]))}})};}

function overview(){
 const r=reportTotals(records,month+'-01',monthDate(month,31)), history=reportTotals(records,monthShift(month,-5)+'-01',monthDate(month,31)), totals=financeTotals(records), a=totals.AED||{assets:0,liabilities:0,allocated:0}, entries=Object.entries(r.spendingByCategory).sort((a,b)=>b[1]-a[1]), palette=['#0891b2','#60a5fa','#818cf8','#14b8a6','#f59e0b','#a78bfa','#64748b'];
 const val=(v,c='AED')=>`<span class="fin-value">${money(v,c)}</span>`, go=(t,l)=>`<button class="secondary" data-tab="${t}">${l}</button>`, card=(title,body,cls='')=>`<section class="card fin-panel ${cls}"><h2>${title}</h2>${body}</section>`;
 const months=Object.entries(history.monthly), peak=Math.max(1,...months.flatMap(([m,x])=>[x.income,x.expenses]));
 const bars=months.map(([m,x])=>`<div class="fin-chart-col"><div class="fin-bars"><button class="fin-bar income" style="height:${100*x.income/peak}%" title="${m} income ${money(x.income)}" aria-label="${m} income ${money(x.income)}" data-chart-detail="${m} · Income ${money(x.income)}"></button><button class="fin-bar expense" style="height:${100*x.expenses/peak}%" title="${m} expenses ${money(x.expenses)}" aria-label="${m} expenses ${money(x.expenses)}" data-chart-detail="${m} · Expenses ${money(x.expenses)}"></button></div><small>${esc(m)}</small></div>`).join('');
 let offset=0;const stops=entries.map(([k,v],i)=>{let from=offset;offset+=v/r.expenses*100;return `${palette[i%palette.length]} ${from}% ${offset}%`}).join(',');
 const donut=entries.length?`<div class="fin-donut" style="background:conic-gradient(${stops})"><div><small>Expenses</small><b>${val(r.expenses)}</b></div></div><div class="fin-legend">${entries.map(([k,v],i)=>`<button class="secondary" data-chart-detail="${esc(k)} · ${money(v)}"><i style="background:${palette[i%palette.length]}"></i>${esc(k)} <b>${val(v)}</b></button>`).join('')}</div>`:'<p class="muted">No expenses recorded for this month.</p>';
 const alerts=smartReminderRows(records,today(),{lead:14,bills:true,cards:true,debts:true,budget:false,goals:false}).filter(x=>['bill','card','debt'].includes(x.type)).slice(0,5);
 const recent=mt().slice().sort((a,b)=>b.data.date.localeCompare(a.data.date)).slice(0,5);
 return `<div class="fin-dashboard"><div class="fin-intro"><div><h2>Your financial workspace</h2><p class="muted">Monthly activity and current tracked balances.</p></div><button class="secondary" id="fin-privacy" aria-pressed="${finPrivacy}">${finPrivacy?'Show':'Hide'} dashboard amounts</button></div><div class="fin-kpis">${[['Net worth · AED',a.assets-a.liabilities,'Current balances'],['Income',r.income,'Selected month'],['Expenses',r.expenses,'Selected month'],['Net cash flow',r.net,'Selected month'],['Outstanding debt · AED',a.liabilities,'Current liabilities']].map(([k,v,n],i)=>`<section class="card fin-kpi ${i===0?'fin-primary':''}"><small>${k}</small><div class="metric">${val(v)}</div><small>${n}</small></section>`).join('')}</div>${Object.keys(totals).some(c=>c!=='AED')?'<p class="muted">Other currencies are shown separately in Net worth; no combined conversion.</p>':''}${r.excludedInvalidTransactions||history.excludedInvalidTransactions?'<p class="notice">Charts exclude transactions with invalid or missing exchange rates or amounts.</p>':''}<div class="fin-actions card"><h2>Quick actions</h2><button data-fin-tx="expense">+ Expense</button><button data-fin-tx="income">+ Income</button>${go('Monthly bills','Bills')}${go('Savings goals','Savings')}${go('Credit cards','Card payments')}${go('Cash on Hand','Cash wallets')}</div><div class="fin-split">${card('Income & expense trends',`<p class="muted">Six months ending ${esc(month)} · AED · Scale maximum ${val(peak)}</p><div class="fin-chart">${bars}</div><div class="fin-chart-key"><span>● Income</span><span>● Expenses</span></div><p id="fin-chart-detail" aria-live="polite" class="muted">Select a bar or category for details.</p>`)}${card('Spending breakdown',donut)}</div><div class="fin-split">${card('Upcoming payments',alerts.map(x=>`<div class="fin-line"><div><b>${esc(x.name)}</b><small>${esc(x.date)} · ${esc(x.status)}</small></div>${val(x.type==='debt'?(x.installment??x.value):x.value,x.currency||'AED')}</div>`).join('')||'<p class="muted">No qualifying payments in the reminder window.</p>')}${card('Savings goals',list('goal').slice(0,5).map(x=>{const d=x.data,p=num(d.target)>0?Math.min(100,Math.max(0,num(d.saved)/num(d.target)*100)):0;return `<div class="fin-goal"><b>${esc(d.name)}</b><progress max="100" value="${p}"></progress><small>${val(d.saved,d.currency)} / ${val(d.target,d.currency)} · ${Math.round(p)}%</small></div>`}).join('')||'<p class="muted">No goals yet.</p>')}</div>${card('Recent transactions',table(['Date','Description','Type','Amount'],recent.map(x=>tr(esc(x.data.date),esc(x.data.name),esc(x.data.type),val(x.data.amount,x.data.currency))))+go('Transactions','View all transactions'))}<div class="fin-split">${cashOverview()}${card('Monthly budget',`<div class="metric">${r.remainingBudget===null?'Not set':val(r.remainingBudget)}</div><p class="muted">Remaining recorded budget</p>${add('budget','Set budget')}`)}</div></div>`;
}
function transactions(){return `<div class="card"><div class="flex between"><h2>Monthly transaction history</h2>${add('transaction','Transaction')}<button id="export" class="secondary">Export CSV</button></div>${table(['Date','Description','Type','Account','Amount','Actions'],mt().map(r=>tr(esc(r.data.date),esc(r.data.name),esc(r.data.type),esc(name(r.data.account)),money(r.data.amount,r.data.currency),actions(r))))}</div>`}
function recurring(k){let rows=billItems(month).filter(x=>x.r.kind===k);return `<div class="card"><div class="flex between"><h2>${k==='bill'?'Monthly bills':'Card subscriptions'}</h2>${add(k,k==='bill'?'Bill':'Subscription')}</div>${table(['Name','Account','Due date','Estimate','Actual paid','Status','Actions'],rows.map(({r,date,paid})=>tr(esc(r.data.name),esc(name(r.data.account)),esc(date),money(r.data.amount,r.data.currency),paid?money(paid.data.amount,paid.data.currency):'—',billStatus(r,date,paid),paid?'Recorded in Transactions':`<button data-post="${r.id}" data-due="${date}" ${r.data.active==='no'?'disabled':''}>Confirm payment</button>`)))}<h3>Recurring schedules</h3>${table(['Name','Repeat','Actions'],list(k).map(r=>tr(esc(r.data.name),esc(r.data.repeat||'monthly'),actions(r))))}<small>Payment history follows the selected billing month; the transaction date is the actual date paid.</small></div>`;}
let cardHistory=new Set(),historyScope={};
function cardImpact(d,id){return d.type==='transfer'?(d.to===id?num(d.amount):0)-(d.account===id?num(d.amount):0):d.account===id?(d.type==='income'?1:-1)*num(d.amount):0}
function cardHistoryView(r){let scope=historyScope[r.id]||'month', rows=list('transaction').filter(t=>t.data.account===r.id||(t.data.type==='transfer'&&t.data.to===r.id)).filter(t=>scope==='all'||String(t.data.date||'').startsWith(month)).sort((a,b)=>String(b.data.date||'').localeCompare(String(a.data.date||''))||String(b.created_at||'').localeCompare(String(a.created_at||'')));return `<section class="card-history"><div class="flex between"><h3>Transaction history (${rows.length})</h3><select aria-label="History period" data-history-scope="${r.id}">${opts([['month','Selected month: '+month],['all','All time']],scope)}</select></div>${table(['Date','Description','Type','Balance impact','Actions'],rows.map(t=>{let d=t.data,v=cardImpact(d,r.id),type=d.type==='transfer'?(d.to===r.id?'Transfer in / repayment':'Transfer out'):d.type;return tr(esc(d.date),esc(d.name),esc(type),`<span class="${v<0?'red':'green'}">${v<0?'−':'+'}${money(Math.abs(v),r.data.currency)}</span>`,actions(t))}))}<small>Balance impact shows the change to funds or available credit, not a new charge to your bank.</small></section>`}
function statementPaid(r,d,next){return list('transaction').filter(t=>t.data.type==='transfer'&&t.data.to===r.id&&t.data.date>d.date&&t.data.date<=today()&&(!next||t.data.date<=next)).reduce((a,t)=>a+num(t.data.amount),0)}
function statementView(r){let rows=list('statement').filter(x=>x.data.account===r.id).sort((a,b)=>b.data.date.localeCompare(a.data.date));return `<section class="statement-panel"><h3>Billing cycle</h3><div class="flex"><button data-statement="${r.id}">Record bank statement</button><button data-repay="${r.id}">Record repayment</button></div>${rows.map((x,i)=>{let d=x.data,next=rows[i-1]?.data.date,paid=statementPaid(r,d,next),remaining=Math.max(0,num(d.amount)-paid),min=Math.max(0,num(d.minimum)-paid),status=remaining===0?'Statement paid':today()>d.dueDate?(min>0?'Minimum overdue':'Statement not fully paid'):today()===d.dueDate?'Due today':paid>0?'Partially paid':'Upcoming';return `<div class="statement-row"><b>${esc(d.date)} · ${esc(status)}</b><p>Due ${esc(d.dueDate)} · Statement ${money(d.amount,r.data.currency)}</p><p>Recorded repayments ${money(paid,r.data.currency)} · Minimum remaining ${money(min,r.data.currency)}</p><div class="metric ${remaining?'red':'green'}">${money(remaining,r.data.currency)}</div><small>Estimated statement remaining</small><div class="flex">${actions(x)}</div></div>`}).join('')||'<p class="muted">No bank statement recorded yet.</p>'}<small>Based on recorded repayments after closing date, through the next statement date if present. Verify against your bank. Due dates never reset credit.</small></section>`}
function cashFlow(r){let rows=mt().map(t=>cardImpact(t.data,r.id)),incoming=rows.filter(x=>x>0).reduce((a,x)=>a+x,0),outgoing=-rows.filter(x=>x<0).reduce((a,x)=>a+x,0);return `<div class="cash-flow"><div><small>Cash in · ${esc(month)}</small><b class="green">${money(incoming,r.data.currency)}</b></div><div><small>Cash out · ${esc(month)}</small><b class="red">${money(outgoing,r.data.currency)}</b></div></div><small>Includes transfers; not all cash out is spending.</small>`}
function cashOverview(){let wallets=list('account').filter(r=>r.data.type==='cash');return `<div class="card"><h2>Cash on Hand</h2>${currencyCodes().filter(c=>wallets.some(r=>r.data.currency===c)).map(c=>`<div class="metric green">${money(wallets.filter(r=>r.data.currency===c).reduce((a,r)=>a+balance(r),0),c)}</div>`).join('')||'<p>No cash wallets yet.</p>'}<button data-tab="Cash on Hand">Manage cash wallets</button></div>`}
function cards(credit,cash=false){return `<div class="flex between"><h2>${credit?'Credit cards':cash?'Cash on Hand':'Debit & bank accounts'}</h2>${add('account',cash?'Cash wallet':'Account')}</div><div class="grid account-grid">${list('account').filter(r=>credit?r.data.type==='credit':cash?r.data.type==='cash':!['credit','cash'].includes(r.data.type)).map(r=>{let d=r.data,b=balance(r),limit=num(d.limit),avail=limit+b,used=limit>0?Math.max(0,Math.min(100,-b/limit*100)):0;return `<div class="card account-card"><small>${cash?'Physical wallet':esc(d.bank)} · ${esc(d.type)} · ${esc(d.visibility||'shared')}</small><h2>${esc(d.name)} ${d.last4?'•••• '+esc(d.last4):''}</h2>${credit?`<div class="credit-available"><small>AVAILABLE CREDIT</small><div class="metric">${money(avail,d.currency)}</div><small>Remaining spending capacity</small></div><div class="credit-debt"><small>OUTSTANDING BALANCE</small><div class="metric">${money(Math.max(0,-b),d.currency)}</div><small>Amount owed${b>0?' · Credit surplus '+money(b,d.currency):''}</small></div><p class="credit-meta">Credit limit: <b>${money(limit,d.currency)}</b></p>${limit>0?`<div class="bar"><span style="width:${used}%"></span></div><small>${Math.max(0,-b/limit*100).toFixed(1)}% of limit used</small>`:''}<p class="credit-meta">Statement day ${esc(d.statement)} · Due day ${esc(d.due)}</p>`:`<div class="credit-available"><small>${cash?'AVAILABLE CASH':'TRACKED AVAILABLE BALANCE'}</small><div class="metric">${money(b,d.currency)}</div><small>${cash?'Physical cash balance':'Recorded account funds'}</small></div>`}<div class="flex account-actions">${actions(r)}<button data-reconcile="${r.id}">Reconcile</button><button data-tx="${r.id}">Add expense</button>${cash?`<button data-cashin="${r.id}">Cash received</button><button data-cashwithdraw="${r.id}">ATM withdrawal</button><button data-cashdeposit="${r.id}">Bank deposit</button>`:''}<button class="secondary" data-history="${r.id}" aria-expanded="${cardHistory.has(r.id)}">${cardHistory.has(r.id)?'Hide':'View'} transactions</button></div>${credit?statementView(r):cash?cashFlow(r):''}${cardHistory.has(r.id)?cardHistoryView(r):''}</div>`}).join('')||'<div class="card muted">Add your first account.</div>'}</div>${credit?recurring('subscription'):''}`}
function family(){return demo?'<div class="card">Configure the cloud database to invite family members.</div>':`<div class="card"><h2>Family workspace</h2><form id="create" class="formgrid">${field('name','New family name','text','','required maxlength="100"')}<button>Create family</button></form><form id="join" class="formgrid">${field('code','Invitation code','text','','required')}<button>Join family</button></form>${fid?'<button id="invite">Create 7-day invitation</button><p id="inviteResult"></p>':''}</div>`}
function converter(){return `<div class="card"><h2>Global currency converter</h2><p id="fxstatus">${esc(fxMeta||'Fetching rates…')}</p><div class="formgrid">${field('fxAmount','Amount','number',convertAmount,'min="0" step="any" id="fxAmount"')}${sel('from','From',currencyOptions(),convertFrom)}${sel('toCurrency','To',currencyOptions(),convertTo)}<button id="fxSwap">⇄ Swap</button><button id="fxRefresh">Refresh rates</button></div><div class="metric green" id="result">Rate unavailable</div><small>Indicative rates, not bank quotes. <a href="https://exchangerate.fun/" target="_blank" rel="noopener">ExchangeRate.fun</a> · <a href="https://www.exchangerate-api.com" target="_blank" rel="noopener">Rates By Exchange Rate API</a></small></div>`;}
const finGroups=[['Accounts','wallet',['Credit cards','Debit accounts','Cash on Hand']],['Planning','calendar',['Monthly bills','Savings goals','Loans & installments']],['Analytics','chart',['Net worth','Reports']],['Notifications','bell',['Notifications','Notification preferences']],['Tools','tools',['Currency','JARVIS AI']],['Management','users',['Family','Settings','Account & security']]];
const finRead=(k,d)=>{try{return JSON.parse(localStorage.getItem('finos-a2-'+k))??d}catch{return d}},finWrite=(k,v)=>{try{localStorage.setItem('finos-a2-'+k,JSON.stringify(v))}catch{}};
let finOpen=finRead('groups',[]);if(!Array.isArray(finOpen))finOpen=[];let finCollapsed=!!finRead('collapsed',false),finPrivacy=!!finRead('privacy',false),finMobile=false;
const finIcons={home:'M3 11 12 3l9 8v10H3z',swap:'M3 7h17l-4-4m5 14H4l4 4',wallet:'M3 5h18v15H3z M3 10h18 M16 15h2',calendar:'M3 5h18v16H3z M3 10h18 M7 2v6 M17 2v6',chart:'M3 3v18h18 M7 16l5-6 4 3 5-8',bell:'M5 17h14l-2-4V8a5 5 0 0 0-10 0v5z M10 21h4',tools:'M4 4h6v6H4z M14 4h6v6h-6z M4 14h6v6H4z M14 14h6v6h-6z',users:'M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8 M4 21v-3a8 8 0 0 1 16 0v3',menu:'M4 6h16 M4 12h16 M4 18h16',spark:'M12 2l2.5 7.5L22 12l-7.5 2.5L12 22l-2.5-7.5L2 12l7.5-2.5z'};
const finIcon=k=>`<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="${finIcons[k]||finIcons.home}"/></svg>`;
function finNav(){const leaf=(t,k)=>`<button class="fin-leaf ${t===tab?'active':''}" ${['JARVIS AI','Notification preferences','Account & security'].includes(t)||t==='Settings'&&demo?`data-fin-special="${t}"`:`data-tab="${t}"`} title="${t}" ${t===tab?'aria-current="page"':''}>${finIcon(k)}<span>${t==='Notifications'?'Notification center':t==='Reports'?'Reports & insights':t==='Currency'?'Currency converter':t==='Family'?'Family workspace':t}</span></button>`;return `<aside class="fin-sidebar"><div class="brand"><img class="finos-brand-icon" src="icon-192.png" alt=""><span>FinOS</span></div><button id="fin-collapse" title="Toggle sidebar" aria-label="Toggle sidebar">${finIcon('menu')}<span>Collapse sidebar</span></button><small class="fin-nav-label">WORKSPACE</small>${leaf('Overview','home')}${leaf('Transactions','swap')}<small class="fin-nav-label">MANAGE</small>${finGroups.map(([g,k,items])=>{const open=finOpen.includes(g);return `<div class="fin-group"><button data-fin-group="${g}" aria-expanded="${open&&!finCollapsed}" title="${g}">${finIcon(k)}<span>${g}</span><b class="fin-chevron">${open?'⌄':'›'}</b></button>${open&&!finCollapsed?`<div class="fin-sub">${items.map(t=>leaf(t,k)).join('')}</div>`:''}</div>`}).join('')}<small class="fin-nav-label">ALPHA 2 · PREVIEW</small></aside>`}
function finBind(){document.querySelectorAll('[data-fin-group]').forEach(b=>b.onclick=()=>{const g=b.dataset.finGroup,items=finGroups.find(x=>x[0]===g)[2];if(finCollapsed){finCollapsed=false;finOpen=[...new Set([...finOpen,g])]}else finOpen=finOpen.includes(g)?finOpen.filter(x=>x!==g):[...finOpen,g];finWrite('groups',finOpen);finWrite('collapsed',finCollapsed);render()});if($('#fin-collapse'))$('#fin-collapse').onclick=()=>{if(matchMedia('(max-width:760px)').matches)finMobile=false;else finCollapsed=!finCollapsed;finWrite('collapsed',finCollapsed);render()};if($('#fin-mobile'))$('#fin-mobile').onclick=()=>{finMobile=!finMobile;if(finMobile)finCollapsed=false;render()};document.querySelectorAll('[data-fin-special]').forEach(b=>b.onclick=()=>{const t=b.dataset.finSpecial;if(t==='JARVIS AI'){document.querySelector('.fb-help-launch')?.click();return}if(t==='Notification preferences'){tab='Notifications';finMobile=false;finOpen=[...new Set([...finOpen,'Notifications'])];finWrite('groups',finOpen);render();document.querySelector('#fin-notification-prefs')?.scrollIntoView({block:'start'});return}if(demo){alert('Cloud account settings are disabled in this isolated preview.');return}tab='Settings';render()});document.querySelectorAll('[data-fin-tx]').forEach(b=>b.onclick=()=>edit('transaction',null,{type:b.dataset.finTx}));if($('#fin-privacy'))$('#fin-privacy').onclick=()=>{finPrivacy=!finPrivacy;finWrite('privacy',finPrivacy);render()};document.querySelectorAll('[data-chart-detail]').forEach(b=>b.onclick=()=>{if(!finPrivacy&&$('#fin-chart-detail'))$('#fin-chart-detail').textContent=b.dataset.chartDetail});document.querySelectorAll('[data-tab]').forEach(b=>{const orig=b.onclick;b.onclick=()=>{finMobile=false;const group=finGroups.find(x=>x[2].includes(b.dataset.tab));if(group){finOpen=[...new Set([...finOpen,group[0]])];finWrite('groups',finOpen)}orig?.()}})}
function render(){window.fbAiScopeChanged?.();if(!demo&&session&&mfaGate!=='ready'){document.body.classList.add('mfa-locked');mfaScreen();return}document.body.classList.toggle('mfa-locked',!demo&&(!session||recovering));if((demo||session)&&!recovering&&!fxFetched&&!fxBusy)fx();if(!demo&&(recovering||!session)){auth();return}let tabs=['Overview','Transactions','Credit cards','Debit accounts','Cash on Hand','Monthly bills','Savings goals','Loans & installments','Net worth','Reports','Notifications','Currency','Family',...(!demo?['Settings']:[])];root.innerHTML=`<div class="shell ${finCollapsed?'fin-collapsed':''} ${finMobile?'fin-mobile-open':''} ${finPrivacy?'fin-private':''}">${finNav()}<main><div class="top"><div><button id="fin-mobile" class="secondary" aria-label="Toggle navigation">${finIcon('menu')}</button><small>${demo?'FINOS ALPHA 2':'FAMILY WORKSPACE'}</small><h1>${tab}</h1></div><div class="flex">${!demo&&families.length?`<select id="workspace">${opts(families.map(f=>[f.id,f.name]),fid)}</select>`:''}<button data-tab="Notifications" class="secondary" aria-label="Unread notifications">🔔 ${smartUnread()}</button><input id="month" type="month" value="${month}"></div></div>${demo?'<div class="notice">Design preview: fictional records only. Cloud accounts, AI and notifications are disabled.</div>':''}${notice()}${!demo&&fid?'<p class="muted">Totals include only records visible to you. Private accounts are excluded from other members’ totals.</p>':''}${tab==='Settings'&&!demo?settings():!demo&&!fid?family():['Savings goals','Loans & installments','Net worth'].includes(tab)?financeView():tab==='Reports'?reportView():tab==='Overview'?overview():tab==='Transactions'?transactions():tab==='Credit cards'?cards(true):tab==='Debit accounts'?cards(false):tab==='Cash on Hand'?cards(false,true):tab==='Monthly bills'?recurring('bill'):tab==='Currency'?converter():tab==='Notifications'?notifications():family()}</main></div><dialog id="dialog"></dialog>`;bind();bindReports();bindSmart();finBind();if(tab==='Settings'&&!demo)bindSettings()}
function edit(k,r=null,p={}){if(['goal','obligation'].includes(k))return financeEdit(k,r);let d={...r?.data,...p},f='';if(k==='account')f=field('name','Account nickname','text',d.name,'required')+sel('bank','Bank',['Not applicable',...banks],d.bank)+sel('type','Type',['credit','debit','savings','cash'],d.type||(tab==='Credit cards'?'credit':tab==='Cash on Hand'?'cash':'debit'))+sel('currency','Currency',currencyOptions(),d.currency||'AED')+field('last4','Last four digits (optional)','text',d.last4,'pattern="[0-9]{4}" maxlength="4"')+field('opening','Opening balance (negative for credit debt)','number',d.opening??0,'required step="0.01"')+sel('visibility','Card visibility',['shared','private'],d.visibility||'shared')+amt('limit','Credit limit',d.limit)+field('statement','Statement day','number',d.statement,'min="1" max="31"')+field('due','Due day','number',d.due,'min="1" max="31"');else if(k==='transaction')f=field('name','Description','text',d.name,'required')+sel('type','Type',[['expense','Expense'],['income','Income'],['transfer','Transfer'],['repayment','Credit card repayment']],(d.type==='transfer'&&get(d.to)?.data.type==='credit')||d.type==='repayment'?'repayment':d.type)+amt('amount','Amount',d.amount)+sel('currency','Currency',currencyOptions(),d.currency||'AED')+field('date','Date','date',d.date||today(),'required')+sel('category','Category',cats,d.category)+linked('account','Payment account (required)',d.account)+linked('to','Transfer to',d.to)+field('fx','Units of selected currency per AED (required for non-AED)','number',d.fx||fxRates[d.currency]||'','min="0.000001" step="any"')+`<input type="hidden" name="recurringId" value="${esc(d.recurringId)}"><input type="hidden" name="recurringPeriod" value="${esc(d.recurringPeriod||(r&&d.recurringId?d.date.slice(0,7):''))}">`;else if(k==='statement')f=`<input type="hidden" name="account" value="${esc(d.account)}"><input type="hidden" name="currency" value="${esc(d.currency)}">`+field('date','Statement date','date',d.date||today(),'required')+field('dueDate','Actual payment due date','date',d.dueDate,'required')+amt('amount','Statement balance',d.amount)+amt('minimum','Minimum payment',d.minimum)+'<p class=muted>Enter the amounts from your bank statement. Only recorded repayments after the statement date count automatically.</p>';else if(k==='budget')f=field('month','Month','month',d.month||month,'required')+amt('amount','Budget (AED)',d.amount);else f=field('name','Name','text',d.name,'required')+amt('amount','Expected amount',d.amount)+sel('currency','Currency',currencyOptions(),d.currency||'AED')+field('day','Billing day','number',d.day||1,'required min="1" max="31"')+linked('account','Linked account',d.account)+sel('active','Active',['yes','no'],d.active);if(k==='bill'||k==='subscription')f=field('name','Name','text',d.name,'required')+amt('amount','Estimated amount',d.amount)+sel('currency','Currency',currencyOptions(),d.currency||'AED')+sel('amountType','Amount type',[['variable','Variable — confirm actual amount'],['fixed','Fixed — confirm payment']],d.amountType||'variable')+field('startDate','First due date','date',d.startDate||monthDate(month,d.day||1),'required')+sel('repeat','Repeat',[['monthly','Every month'],['weekly','Every week'],['quarterly','Every 3 months'],['yearly','Every year'],['once','One time']],d.repeat||'monthly')+linked('account','Payment account',d.account)+sel('active','Active',['yes','no'],d.active||'yes')+sel('reminder','Reminders',['yes','no'],d.reminder||'yes')+sel('remindDays','Remind before due date',[['0','Due date'],['1','1 day'],['3','3 days'],['7','7 days']],String(d.remindDays??3))+'<p class=muted>Payment is never recorded until confirmed. Edit estimates without changing earlier transactions.</p>';if(k==='account')f='<p class="muted">Tracking only. Never enter your full card number, CVV, PIN, expiry or banking password. Shared accounts are visible to family members. Private accounts and linked records are visible only to the creator. Visibility cannot change while linked records exist.</p>'+f;if(k==='transaction')f+='<p id="impact" class="notice"></p>';let dlg=$('#dialog');dlg.innerHTML=`<h2>${k==='transaction'&&d.recurringId&&!r?'Confirm actual bill payment':(r?'Edit':'Add')+' '+k}</h2><form id="editform">${f}<p class="red" id="formError"></p><div class="flex"><button>${k==='transaction'&&d.recurringId&&!r?'Confirm payment':'Save'}</button><button type="button" id="cancel" class="secondary">Cancel</button></div></form>`;dlg.showModal();if(k==='account'){let form=$('#editform');const refreshAccount=()=>{let t=form.elements.type.value;for(let n of ['bank','last4','limit','statement','due']){let el=form.elements[n],hide=t==='cash'||(['limit','statement','due'].includes(n)&&t!=='credit');el.parentElement.hidden=hide;el.disabled=hide;}form.elements.opening.parentElement.firstChild.textContent=t==='cash'?'Opening cash balance':t==='credit'?'Opening balance (negative for credit debt)':'Opening account balance';};form.elements.type.onchange=refreshAccount;refreshAccount();}if(k==='transaction'){let form=$('#editform');form.elements.to.value=d.to||'';if(d.recurringId){form.elements.type.value='expense';form.elements.type.parentElement.hidden=true;form.elements.currency.parentElement.hidden=true;form.elements.account.parentElement.hidden=true;}let prevCurrency=form.elements.currency.value;if(!form.elements.fx.value&&prevCurrency!=='AED')form.elements.fx.value=fxRates[prevCurrency]||'';const refreshFields=()=>{let t=form.elements.type.value,c=form.elements.currency.value,a=form.elements.account,b=form.elements.to,prev=a.value,dest=b.value,eligible=list('account').filter(x=>x.data.currency===c);a.innerHTML=opts([['','Select account'],...eligible.filter(x=>!['income','repayment','transfer'].includes(t)||x.data.type!=='credit').map(x=>[x.id,x.data.name])],prev);b.innerHTML=opts([['','Select destination'],...eligible.filter(x=>x.id!==a.value&&(t==='repayment'?x.data.type==='credit':x.data.type!=='credit')&&(!get(a.value)||(x.data.visibility||'shared')===(get(a.value).data.visibility||'shared'))).map(x=>[x.id,x.data.name])],dest);a.parentElement.firstChild.textContent=t==='expense'?'Paid using':t==='income'?'Deposit to':'Transfer from';b.parentElement.hidden=!['transfer','repayment'].includes(t);b.disabled=b.parentElement.hidden;if(c!==prevCurrency){form.elements.fx.value=fxRates[c]||'';prevCurrency=c;}form.elements.fx.parentElement.hidden=c==='AED';form.elements.fx.disabled=c==='AED';form.elements.category.parentElement.hidden=t!=='expense';};refreshFields();form.addEventListener('change',refreshFields);let preview=()=>{let v=Object.fromEntries(new FormData(form));if(v.type==='repayment')v.type='transfer';let a=get(v.account),b=get(v.to),impact=(d,id)=>d.type==='transfer'?((d.to===id?num(d.amount):0)-(d.account===id?num(d.amount):0)):d.account===id?(d.type==='income'?1:-1)*num(d.amount):0;$('#impact').textContent=!a?'Select a payment account to update its tracked balance.':a.data.currency!==v.currency?'Account currency must match.': [a,...(v.type==='transfer'&&b&&b.id!==a.id?[b]:[])].map(x=>{let next=balance(x)-(r?impact(r.data,x.id):0)+impact(v,x.id),c=x.data.type==='credit';return x.data.name+': '+(c?'outstanding ':'balance ')+money(c?-next:next,x.data.currency)+(c?' · available '+money(num(x.data.limit)+next,x.data.currency):'')}).join(' | ');};form.addEventListener('input',preview);form.addEventListener('change',preview);preview();}$('#cancel').onclick=()=>dlg.close();$('#editform').onsubmit=async e=>{e.preventDefault();let v=Object.fromEntries(new FormData(e.target));try{if(k==='bill'||k==='subscription'){if(!get(v.account)||get(v.account).data.currency!==v.currency||num(v.amount)<=0)throw Error('Select a matching payment account and positive estimate');v.day=String(+v.startDate.slice(8));if(r&&list('transaction').some(t=>t.data.recurringId===r.id)&&((r.data.repeat||'monthly')!==v.repeat||(r.data.startDate&&r.data.startDate!==v.startDate)))throw Error('Keep the original schedule for a bill with payments; create a new bill for a changed schedule.');}if(k==='statement'){if(!get(v.account)||get(v.account).data.type!=='credit'||v.dueDate<v.date||num(v.minimum)>num(v.amount))throw Error('Check statement dates and amounts');if(list('statement').some(x=>x.id!==r?.id&&x.data.account===v.account&&x.data.date===v.date))throw Error('Statement already recorded for this date');}if(k==='transaction'){if(v.type==='repayment'){if(get(v.to)?.data.type!=='credit'||get(v.account)?.data.type==='credit')throw Error('Select a debit account and credit card');v.type='transfer';}if(num(v.amount)<=0)throw Error('Amount must be positive');if(v.currency!=='AED'&&num(v.fx)<=0)throw Error('Enter a valid exchange rate (currency units per AED)');let a=get(v.account),b=get(v.to);if(!a||a.kind!=='account')throw Error('Select the card or cash account used for this transaction');if(a&&a.data.currency!==v.currency)throw Error('Account currency must match');if(v.type==='transfer'&&(!a||!b||a.id===b.id||b.data.currency!==v.currency))throw Error('Select two different accounts with matching currency');if(v.type==='transfer'&&(a.data.visibility||'shared')!==(b.data.visibility||'shared'))throw Error('Private/shared transfers are not supported');if(v.type!=='transfer')v.to=''}if(k==='account'){if(v.type==='cash'){v.bank='Not applicable';v.last4='';v.limit='0';v.statement='';v.due='';}if(r&&(r.data.visibility||'shared')!==v.visibility&&records.some(x=>x.data.account===r.id||x.data.to===r.id))throw Error('Visibility cannot change while linked records exist');if(!safeName(v.name))throw Error('Use a nickname only, never a full card number');if(v.last4&&!/^\d{4}$/.test(v.last4))throw Error('Only the last four digits are allowed');if(r&&r.data.type!==v.type&&records.some(x=>x.data.account===r.id||x.data.to===r.id))throw Error('Cannot change account type with linked records');}if(k==='budget'&&!r)r=list('budget').find(x=>x.data.month===v.month);if(k==='account'&&r&&r.data.currency!==v.currency&&records.some(x=>x.data.account===r.id||x.data.to===r.id))throw Error('Cannot change currency with linked records');e.submitter.disabled=true;await save(k,v,r?.id)}catch(e){if(e.submitter)e.submitter.disabled=false;$('#formError').textContent=e.message}}}
function updateFx(){if(!$('#fxAmount'))return;convertFrom=$('[name=from]').value;convertTo=$('[name=toCurrency]').value;convertAmount=$('#fxAmount').value;const a=fxRates[convertFrom],b=fxRates[convertTo];$('#result').textContent=a>0&&b>0?money(num(convertAmount)*b/a,convertTo):'Rate unavailable';}
async function fx(force=false){if(demo){fxRates={AED:1,USD:0.2723,PHP:15.7,EUR:0.25,GBP:0.21};fxMeta='Illustrative preview rates — not live exchange rates';fxFetched=Date.now();if($('#fxstatus'))$('#fxstatus').textContent=fxMeta;updateFx();return;}if(fxBusy||(!force&&Date.now()-fxFetched<3600000))return;fxBusy=true;if($('#fxstatus'))$('#fxstatus').textContent='Fetching rates…';try{let j,source;try{let r=await fetch('https://api.exchangerate.fun/latest?base=AED',{signal:AbortSignal.timeout(8000)});j=await r.json();if(!r.ok||j.base!=='AED'||!j.date||!(j.rates?.PHP>0))throw Error('Invalid primary data');source='ExchangeRate.fun · hourly provider · data date '+j.date;}catch{let r=await fetch('https://open.er-api.com/v6/latest/AED',{signal:AbortSignal.timeout(8000)});j=await r.json();if(!r.ok||j.result!=='success'||j.base_code!=='AED'||!(j.rates?.PHP>0))throw Error('Invalid fallback data');source='ExchangeRate-API · daily fallback · updated '+j.time_last_update_utc;}fxRates=Object.fromEntries(Object.entries(j.rates).filter(([c,v])=>/^[A-Z]{3}$/.test(c)&&typeof v==='number'&&Number.isFinite(v)&&v>0));fxRates.AED=1;rate=fxRates.PHP;fxFetched=Date.now();fxMeta=source+' · fetched '+new Date().toLocaleString('en-GB',{timeZone:'Asia/Dubai'})+' UAE';}catch{fxMeta=(fxRates.AED?'Refresh failed; cached rates shown. '+fxMeta:'Rates unavailable; try again.');}finally{fxBusy=false;fxFetched=Date.now();if(tab==='Currency'&&!$('#dialog')?.open){render();}else if($('#fxstatus'))$('#fxstatus').textContent=fxMeta;}}
setInterval(()=>{if((demo||session)&&!recovering)fx();if((demo||session)&&!recovering&&!$('#dialog')?.open&&tab==='Notifications')render();else if((demo||session)&&!recovering){const b=document.querySelector('[aria-label="Unread notifications"]');if(b)b.textContent='🔔 '+smartUnread();}},60000);
function bind(){for(const [attr,make] of [['cashin',r=>({type:'income',account:r.id,name:'Cash received'})],['cashwithdraw',r=>({type:'transfer',to:r.id,name:'ATM withdrawal'})],['cashdeposit',r=>({type:'transfer',account:r.id,name:'Cash deposit'})]])document.querySelectorAll('[data-'+attr+']').forEach(el=>el.onclick=()=>{let r=get(el.dataset[attr]);edit('transaction',null,{...make(r),currency:r.data.currency})});document.querySelectorAll('[data-statement]').forEach(el=>el.onclick=()=>{let r=get(el.dataset.statement);edit('statement',null,{account:r.id,currency:r.data.currency})});document.querySelectorAll('[data-repay]').forEach(el=>el.onclick=()=>{let r=get(el.dataset.repay);edit('transaction',null,{type:'repayment',to:r.id,currency:r.data.currency,name:'Credit card repayment'})});document.querySelectorAll('[data-history]').forEach(el=>el.onclick=()=>{let id=el.dataset.history;if(cardHistory.has(id))cardHistory.delete(id);else cardHistory.add(id);render()});document.querySelectorAll('[data-history-scope]').forEach(el=>el.onchange=()=>{historyScope[el.dataset.historyScope]=el.value;render()});const on=(s,fn)=>{if($(s))$(s).onclick=async()=>{try{await fn()}catch(e){fail(e)}}};document.querySelectorAll('[data-tab]').forEach(el=>el.onclick=()=>{tab=el.dataset.tab;render();if(tab==='Currency')fx()});$('#month').onchange=e=>{month=e.target.value;render()};if($('#workspace'))$('#workspace').onchange=e=>{fid=e.target.value;records=[];smartFilter='all';reportAccount='';window.fbAiScopeChanged?.();cardHistory.clear();historyScope={};sync().catch(fail)};on('#dismiss',()=>{error='';render()});on('#logout',()=>db.auth.signOut({scope:'local'}));document.querySelectorAll('[data-add]').forEach(el=>el.onclick=()=>edit(el.dataset.add));document.querySelectorAll('[data-edit]').forEach(el=>el.onclick=()=>{let r=get(el.dataset.edit);edit(r.kind,r)});document.querySelectorAll('[data-delete]').forEach(el=>el.onclick=()=>del(el.dataset.delete).catch(fail));document.querySelectorAll('[data-tx]').forEach(el=>el.onclick=()=>{let r=get(el.dataset.tx);edit('transaction',null,{type:'expense',account:r.id,currency:r.data.currency})});document.querySelectorAll('[data-reconcile]').forEach(el=>el.onclick=async()=>{try{let r=get(el.dataset.reconcile),c=r.data.type==='credit',v=prompt('Enter actual '+(c?'outstanding debt':'balance')+' in '+r.data.currency,c?-balance(r):balance(r));if(v===null)return;if(!v.trim()||!Number.isFinite(Number(v)))throw Error('Invalid balance');await save('account',{...r.data,opening:num(r.data.opening)+Number(v)*(c?-1:1)-balance(r)},r.id)}catch(e){fail(e)}});document.querySelectorAll('[data-post]').forEach(el=>el.onclick=()=>{let r=get(el.dataset.post),d=r.data,date=el.dataset.due;if(paidFor(r,date))return;edit('transaction',null,{name:d.name,amount:d.amount,currency:d.currency,account:d.account,category:r.kind==='subscription'?'Subscriptions':'Utilities',date:today(),recurringId:r.id,recurringPeriod:periodKey(d,date),type:'expense'})});document.querySelectorAll('[data-snooze]').forEach(el=>el.onclick=()=>{billSnooze.set(fid+':'+el.dataset.snooze+el.dataset.due,daysAfter(today(),1));render()});on('#fxRefresh',()=>fx(true));on('#fxSwap',()=>{[convertFrom,convertTo]=[convertTo,convertFrom];render()});if($('#fxAmount')){$('#fxAmount').oninput=updateFx;$('[name=from]').onchange=updateFx;$('[name=toCurrency]').onchange=updateFx;updateFx();}on('#export',()=>{let q=v=>'"'+String(v??'').replace(/^[=+\-@\t\r]/,"'$&").replace(/"/g,'""')+'"',rows=[['Date','Description','Type','Category','Account','Amount','Currency'],...mt().map(r=>{let d=r.data;return[d.date,d.name,d.type,d.category,name(d.account),d.amount,d.currency]})],url=URL.createObjectURL(new Blob([rows.map(r=>r.map(q).join(',')).join('\n')],{type:'text/csv'})),a=document.createElement('a');a.href=url;a.download=`family-budget-${month}.csv`;a.click();URL.revokeObjectURL(url)});if($('#create'))$('#create').onsubmit=async e=>{e.preventDefault();try{fid=check(await db.rpc('create_family',{label:new FormData(e.target).get('name')}));await refresh()}catch(e){fail(e)}};if($('#join'))$('#join').onsubmit=async e=>{e.preventDefault();try{fid=check(await db.rpc('join_family',{token:new FormData(e.target).get('code').trim()}));await refresh()}catch(e){fail(e)}};on('#invite',async()=>{$('#inviteResult').textContent='Share privately: '+check(await db.rpc('create_invite',{fid}))})}
// v1.7: optional TOTP, account settings and own audit metadata.
let mfaGate='checking',authSerial=0,factorRows=[],enrollment=null,auditRows=[],settingsMessage='',settingsBusy=false;
async function verifyGate(serial=authSerial){
 const a=check(await db.auth.mfa.getAuthenticatorAssuranceLevel());
 if(serial!==authSerial)return;
 mfaGate=a.nextLevel==='aal2'&&a.currentLevel!=='aal2'?'challenge':'ready';
 if(mfaGate==='challenge'){if(channel){await db.removeChannel(channel);channel=null}records=[];families=[];fid=null;factorRows=check(await db.auth.mfa.listFactors()).totp.filter(f=>f.status==='verified');if(serial===authSerial)render();}
}
function mfaScreen(){root.innerHTML=`<div class="auth card"><h1>FinOS</h1><h2>${mfaGate==='challenge'?'Two-step verification':mfaGate==='error'?'Unable to verify session':'Checking your session…'}</h2>${error?`<p class="notice">${esc(error)}</p>`:''}${mfaGate==='challenge'?`<p>Enter the six-digit code from your authenticator app.</p><form id="mfaLogin">${sel('factor','Authenticator',factorRows.map(f=>[f.id,f.friendly_name||'Authenticator']),factorRows[0]?.id)}${field('code','Verification code','text','','required inputmode="numeric" pattern="[0-9]{6}" maxlength="6" autocomplete="one-time-code"')}<button>Verify</button></form>`:''}<button id="mfaExit" class="secondary">Sign out</button></div>`;
 $('#mfaExit').onclick=()=>db.auth.signOut({scope:'local'});if($('#mfaLogin'))$('#mfaLogin').onsubmit=async e=>{e.preventDefault();e.submitter.disabled=true;const d=Object.fromEntries(new FormData(e.target));try{error='';check(await db.auth.mfa.challengeAndVerify({factorId:d.factor,code:d.code}));}catch(err){error=err.message;render()}};
}
function settings(){return `<div class="card"><h2>Account settings</h2><p class="muted">${esc(session.user.email)}</p>${settingsMessage?`<p class="notice" role="status">${esc(settingsMessage)}</p>`:''}<form id="profileForm">${field('full_name','Display name','text',session.user.user_metadata?.full_name||'','required maxlength="100"')}<button>Save profile</button></form><hr><h3>Account security</h3><button id="loadFactors" class="secondary">View authenticator settings</button><button id="resetAccount" class="secondary">Send password reset email</button><button id="logoutOthers" class="secondary">Sign out other devices</button><button id="logoutAll" class="danger">Sign out everywhere</button><p class="muted">Revoked sessions may retain access until their current access token expires.</p><div id="factorPanel"></div><hr><h3>My audit history</h3><p class="muted">Shows your own record changes in this family, not private activity of other users.</p><button id="auditLoad" class="secondary" ${fid?'':'disabled'}>Load latest 100 events</button><div id="auditPanel"></div></div>`}
/*
QRCode for JavaScript
Copyright (c) 2009 Kazuhiko Arase

Permission is hereby granted, free of charge, to any person obtaining a copy of this software and associated documentation files (the "Software"), to deal in the Software without restriction, including without limitation the rights to use, copy, modify, merge, publish, distribute, sublicense, and/or sell copies of the Software, and to permit persons to whom the Software is furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY, FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM, OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE SOFTWARE.
*/
const localMfaQR=(()=>{const modules={
'./QR8bitByte':function(module,exports,require){
var QRMode = require('./QRMode');

function QR8bitByte(data) {
	this.mode = QRMode.MODE_8BIT_BYTE;
	this.data = data;
}

QR8bitByte.prototype = {

	getLength : function() {
		return this.data.length;
	},
	
	write : function(buffer) {
		for (var i = 0; i < this.data.length; i++) {
			// not JIS ...
			buffer.put(this.data.charCodeAt(i), 8);
		}
	}
};

module.exports = QR8bitByte;

},
'./QRBitBuffer':function(module,exports,require){
function QRBitBuffer() {
	this.buffer = [];
	this.length = 0;
}

QRBitBuffer.prototype = {

	get : function(index) {
		var bufIndex = Math.floor(index / 8);
		return ( (this.buffer[bufIndex] >>> (7 - index % 8) ) & 1) == 1;
	},
	
	put : function(num, length) {
		for (var i = 0; i < length; i++) {
			this.putBit( ( (num >>> (length - i - 1) ) & 1) == 1);
		}
	},
	
	getLengthInBits : function() {
		return this.length;
	},
	
	putBit : function(bit) {
	
		var bufIndex = Math.floor(this.length / 8);
		if (this.buffer.length <= bufIndex) {
			this.buffer.push(0);
		}
	
		if (bit) {
			this.buffer[bufIndex] |= (0x80 >>> (this.length % 8) );
		}
	
		this.length++;
	}
};

module.exports = QRBitBuffer;

},
'./QRErrorCorrectLevel':function(module,exports,require){
module.exports = {
	L : 1,
	M : 0,
	Q : 3,
	H : 2
};


},
'./QRMaskPattern':function(module,exports,require){
module.exports = {
	PATTERN000 : 0,
	PATTERN001 : 1,
	PATTERN010 : 2,
	PATTERN011 : 3,
	PATTERN100 : 4,
	PATTERN101 : 5,
	PATTERN110 : 6,
	PATTERN111 : 7
};

},
'./QRMath':function(module,exports,require){
var QRMath = {

	glog : function(n) {
	
		if (n < 1) {
			throw new Error("glog(" + n + ")");
		}
		
		return QRMath.LOG_TABLE[n];
	},
	
	gexp : function(n) {
	
		while (n < 0) {
			n += 255;
		}
	
		while (n >= 256) {
			n -= 255;
		}
	
		return QRMath.EXP_TABLE[n];
	},
	
	EXP_TABLE : new Array(256),
	
	LOG_TABLE : new Array(256)

};
	
for (var i = 0; i < 8; i++) {
	QRMath.EXP_TABLE[i] = 1 << i;
}
for (var i = 8; i < 256; i++) {
	QRMath.EXP_TABLE[i] = QRMath.EXP_TABLE[i - 4]
		^ QRMath.EXP_TABLE[i - 5]
		^ QRMath.EXP_TABLE[i - 6]
		^ QRMath.EXP_TABLE[i - 8];
}
for (var i = 0; i < 255; i++) {
	QRMath.LOG_TABLE[QRMath.EXP_TABLE[i] ] = i;
}

module.exports = QRMath;

},
'./QRMode':function(module,exports,require){
module.exports = {
    MODE_NUMBER :       1 << 0,
    MODE_ALPHA_NUM :    1 << 1,
    MODE_8BIT_BYTE :    1 << 2,
    MODE_KANJI :        1 << 3
};

},
'./QRPolynomial':function(module,exports,require){
var QRMath = require('./QRMath');

function QRPolynomial(num, shift) {
	if (num.length === undefined) {
		throw new Error(num.length + "/" + shift);
	}

	var offset = 0;

	while (offset < num.length && num[offset] === 0) {
		offset++;
	}

	this.num = new Array(num.length - offset + shift);
	for (var i = 0; i < num.length - offset; i++) {
		this.num[i] = num[i + offset];
	}
}

QRPolynomial.prototype = {

	get : function(index) {
		return this.num[index];
	},
	
	getLength : function() {
		return this.num.length;
	},
	
	multiply : function(e) {
	
		var num = new Array(this.getLength() + e.getLength() - 1);
	
		for (var i = 0; i < this.getLength(); i++) {
			for (var j = 0; j < e.getLength(); j++) {
				num[i + j] ^= QRMath.gexp(QRMath.glog(this.get(i) ) + QRMath.glog(e.get(j) ) );
			}
		}
	
		return new QRPolynomial(num, 0);
	},
	
	mod : function(e) {
	
		if (this.getLength() - e.getLength() < 0) {
			return this;
		}
	
		var ratio = QRMath.glog(this.get(0) ) - QRMath.glog(e.get(0) );
	
		var num = new Array(this.getLength() );
		
		for (var i = 0; i < this.getLength(); i++) {
			num[i] = this.get(i);
		}
		
		for (var x = 0; x < e.getLength(); x++) {
			num[x] ^= QRMath.gexp(QRMath.glog(e.get(x) ) + ratio);
		}
	
		// recursive call
		return new QRPolynomial(num, 0).mod(e);
	}
};

module.exports = QRPolynomial;

},
'./QRRSBlock':function(module,exports,require){
var QRErrorCorrectLevel = require('./QRErrorCorrectLevel');

function QRRSBlock(totalCount, dataCount) {
	this.totalCount = totalCount;
	this.dataCount  = dataCount;
}

QRRSBlock.RS_BLOCK_TABLE = [

	// L
	// M
	// Q
	// H

	// 1
	[1, 26, 19],
	[1, 26, 16],
	[1, 26, 13],
	[1, 26, 9],
	
	// 2
	[1, 44, 34],
	[1, 44, 28],
	[1, 44, 22],
	[1, 44, 16],

	// 3
	[1, 70, 55],
	[1, 70, 44],
	[2, 35, 17],
	[2, 35, 13],

	// 4		
	[1, 100, 80],
	[2, 50, 32],
	[2, 50, 24],
	[4, 25, 9],
	
	// 5
	[1, 134, 108],
	[2, 67, 43],
	[2, 33, 15, 2, 34, 16],
	[2, 33, 11, 2, 34, 12],
	
	// 6
	[2, 86, 68],
	[4, 43, 27],
	[4, 43, 19],
	[4, 43, 15],
	
	// 7		
	[2, 98, 78],
	[4, 49, 31],
	[2, 32, 14, 4, 33, 15],
	[4, 39, 13, 1, 40, 14],
	
	// 8
	[2, 121, 97],
	[2, 60, 38, 2, 61, 39],
	[4, 40, 18, 2, 41, 19],
	[4, 40, 14, 2, 41, 15],
	
	// 9
	[2, 146, 116],
	[3, 58, 36, 2, 59, 37],
	[4, 36, 16, 4, 37, 17],
	[4, 36, 12, 4, 37, 13],
	
	// 10		
	[2, 86, 68, 2, 87, 69],
	[4, 69, 43, 1, 70, 44],
	[6, 43, 19, 2, 44, 20],
	[6, 43, 15, 2, 44, 16],

	// 11
	[4, 101, 81],
	[1, 80, 50, 4, 81, 51],
	[4, 50, 22, 4, 51, 23],
	[3, 36, 12, 8, 37, 13],

	// 12
	[2, 116, 92, 2, 117, 93],
	[6, 58, 36, 2, 59, 37],
	[4, 46, 20, 6, 47, 21],
	[7, 42, 14, 4, 43, 15],

	// 13
	[4, 133, 107],
	[8, 59, 37, 1, 60, 38],
	[8, 44, 20, 4, 45, 21],
	[12, 33, 11, 4, 34, 12],

	// 14
	[3, 145, 115, 1, 146, 116],
	[4, 64, 40, 5, 65, 41],
	[11, 36, 16, 5, 37, 17],
	[11, 36, 12, 5, 37, 13],

	// 15
	[5, 109, 87, 1, 110, 88],
	[5, 65, 41, 5, 66, 42],
	[5, 54, 24, 7, 55, 25],
	[11, 36, 12],

	// 16
	[5, 122, 98, 1, 123, 99],
	[7, 73, 45, 3, 74, 46],
	[15, 43, 19, 2, 44, 20],
	[3, 45, 15, 13, 46, 16],

	// 17
	[1, 135, 107, 5, 136, 108],
	[10, 74, 46, 1, 75, 47],
	[1, 50, 22, 15, 51, 23],
	[2, 42, 14, 17, 43, 15],

	// 18
	[5, 150, 120, 1, 151, 121],
	[9, 69, 43, 4, 70, 44],
	[17, 50, 22, 1, 51, 23],
	[2, 42, 14, 19, 43, 15],

	// 19
	[3, 141, 113, 4, 142, 114],
	[3, 70, 44, 11, 71, 45],
	[17, 47, 21, 4, 48, 22],
	[9, 39, 13, 16, 40, 14],

	// 20
	[3, 135, 107, 5, 136, 108],
	[3, 67, 41, 13, 68, 42],
	[15, 54, 24, 5, 55, 25],
	[15, 43, 15, 10, 44, 16],

	// 21
	[4, 144, 116, 4, 145, 117],
	[17, 68, 42],
	[17, 50, 22, 6, 51, 23],
	[19, 46, 16, 6, 47, 17],

	// 22
	[2, 139, 111, 7, 140, 112],
	[17, 74, 46],
	[7, 54, 24, 16, 55, 25],
	[34, 37, 13],

	// 23
	[4, 151, 121, 5, 152, 122],
	[4, 75, 47, 14, 76, 48],
	[11, 54, 24, 14, 55, 25],
	[16, 45, 15, 14, 46, 16],

	// 24
	[6, 147, 117, 4, 148, 118],
	[6, 73, 45, 14, 74, 46],
	[11, 54, 24, 16, 55, 25],
	[30, 46, 16, 2, 47, 17],

	// 25
	[8, 132, 106, 4, 133, 107],
	[8, 75, 47, 13, 76, 48],
	[7, 54, 24, 22, 55, 25],
	[22, 45, 15, 13, 46, 16],

	// 26
	[10, 142, 114, 2, 143, 115],
	[19, 74, 46, 4, 75, 47],
	[28, 50, 22, 6, 51, 23],
	[33, 46, 16, 4, 47, 17],

	// 27
	[8, 152, 122, 4, 153, 123],
	[22, 73, 45, 3, 74, 46],
	[8, 53, 23, 26, 54, 24],
	[12, 45, 15, 28, 46, 16],

	// 28
	[3, 147, 117, 10, 148, 118],
	[3, 73, 45, 23, 74, 46],
	[4, 54, 24, 31, 55, 25],
	[11, 45, 15, 31, 46, 16],

	// 29
	[7, 146, 116, 7, 147, 117],
	[21, 73, 45, 7, 74, 46],
	[1, 53, 23, 37, 54, 24],
	[19, 45, 15, 26, 46, 16],

	// 30
	[5, 145, 115, 10, 146, 116],
	[19, 75, 47, 10, 76, 48],
	[15, 54, 24, 25, 55, 25],
	[23, 45, 15, 25, 46, 16],

	// 31
	[13, 145, 115, 3, 146, 116],
	[2, 74, 46, 29, 75, 47],
	[42, 54, 24, 1, 55, 25],
	[23, 45, 15, 28, 46, 16],

	// 32
	[17, 145, 115],
	[10, 74, 46, 23, 75, 47],
	[10, 54, 24, 35, 55, 25],
	[19, 45, 15, 35, 46, 16],

	// 33
	[17, 145, 115, 1, 146, 116],
	[14, 74, 46, 21, 75, 47],
	[29, 54, 24, 19, 55, 25],
	[11, 45, 15, 46, 46, 16],

	// 34
	[13, 145, 115, 6, 146, 116],
	[14, 74, 46, 23, 75, 47],
	[44, 54, 24, 7, 55, 25],
	[59, 46, 16, 1, 47, 17],

	// 35
	[12, 151, 121, 7, 152, 122],
	[12, 75, 47, 26, 76, 48],
	[39, 54, 24, 14, 55, 25],
	[22, 45, 15, 41, 46, 16],

	// 36
	[6, 151, 121, 14, 152, 122],
	[6, 75, 47, 34, 76, 48],
	[46, 54, 24, 10, 55, 25],
	[2, 45, 15, 64, 46, 16],

	// 37
	[17, 152, 122, 4, 153, 123],
	[29, 74, 46, 14, 75, 47],
	[49, 54, 24, 10, 55, 25],
	[24, 45, 15, 46, 46, 16],

	// 38
	[4, 152, 122, 18, 153, 123],
	[13, 74, 46, 32, 75, 47],
	[48, 54, 24, 14, 55, 25],
	[42, 45, 15, 32, 46, 16],

	// 39
	[20, 147, 117, 4, 148, 118],
	[40, 75, 47, 7, 76, 48],
	[43, 54, 24, 22, 55, 25],
	[10, 45, 15, 67, 46, 16],

	// 40
	[19, 148, 118, 6, 149, 119],
	[18, 75, 47, 31, 76, 48],
	[34, 54, 24, 34, 55, 25],
	[20, 45, 15, 61, 46, 16]
];

QRRSBlock.getRSBlocks = function(typeNumber, errorCorrectLevel) {
	
	var rsBlock = QRRSBlock.getRsBlockTable(typeNumber, errorCorrectLevel);
	
	if (rsBlock === undefined) {
		throw new Error("bad rs block @ typeNumber:" + typeNumber + "/errorCorrectLevel:" + errorCorrectLevel);
	}

	var length = rsBlock.length / 3;
	
	var list = [];
	
	for (var i = 0; i < length; i++) {

		var count = rsBlock[i * 3 + 0];
		var totalCount = rsBlock[i * 3 + 1];
		var dataCount  = rsBlock[i * 3 + 2];

		for (var j = 0; j < count; j++) {
			list.push(new QRRSBlock(totalCount, dataCount) );	
		}
	}
	
	return list;
};

QRRSBlock.getRsBlockTable = function(typeNumber, errorCorrectLevel) {

	switch(errorCorrectLevel) {
	case QRErrorCorrectLevel.L :
		return QRRSBlock.RS_BLOCK_TABLE[(typeNumber - 1) * 4 + 0];
	case QRErrorCorrectLevel.M :
		return QRRSBlock.RS_BLOCK_TABLE[(typeNumber - 1) * 4 + 1];
	case QRErrorCorrectLevel.Q :
		return QRRSBlock.RS_BLOCK_TABLE[(typeNumber - 1) * 4 + 2];
	case QRErrorCorrectLevel.H :
		return QRRSBlock.RS_BLOCK_TABLE[(typeNumber - 1) * 4 + 3];
	default :
		return undefined;
	}
};

module.exports = QRRSBlock;

},
'./QRUtil':function(module,exports,require){
var QRMode = require('./QRMode');
var QRPolynomial = require('./QRPolynomial');
var QRMath = require('./QRMath');
var QRMaskPattern = require('./QRMaskPattern');

var QRUtil = {

    PATTERN_POSITION_TABLE : [
        [],
        [6, 18],
        [6, 22],
        [6, 26],
        [6, 30],
        [6, 34],
        [6, 22, 38],
        [6, 24, 42],
        [6, 26, 46],
        [6, 28, 50],
        [6, 30, 54],        
        [6, 32, 58],
        [6, 34, 62],
        [6, 26, 46, 66],
        [6, 26, 48, 70],
        [6, 26, 50, 74],
        [6, 30, 54, 78],
        [6, 30, 56, 82],
        [6, 30, 58, 86],
        [6, 34, 62, 90],
        [6, 28, 50, 72, 94],
        [6, 26, 50, 74, 98],
        [6, 30, 54, 78, 102],
        [6, 28, 54, 80, 106],
        [6, 32, 58, 84, 110],
        [6, 30, 58, 86, 114],
        [6, 34, 62, 90, 118],
        [6, 26, 50, 74, 98, 122],
        [6, 30, 54, 78, 102, 126],
        [6, 26, 52, 78, 104, 130],
        [6, 30, 56, 82, 108, 134],
        [6, 34, 60, 86, 112, 138],
        [6, 30, 58, 86, 114, 142],
        [6, 34, 62, 90, 118, 146],
        [6, 30, 54, 78, 102, 126, 150],
        [6, 24, 50, 76, 102, 128, 154],
        [6, 28, 54, 80, 106, 132, 158],
        [6, 32, 58, 84, 110, 136, 162],
        [6, 26, 54, 82, 110, 138, 166],
        [6, 30, 58, 86, 114, 142, 170]
    ],

    G15 : (1 << 10) | (1 << 8) | (1 << 5) | (1 << 4) | (1 << 2) | (1 << 1) | (1 << 0),
    G18 : (1 << 12) | (1 << 11) | (1 << 10) | (1 << 9) | (1 << 8) | (1 << 5) | (1 << 2) | (1 << 0),
    G15_MASK : (1 << 14) | (1 << 12) | (1 << 10)    | (1 << 4) | (1 << 1),

    getBCHTypeInfo : function(data) {
        var d = data << 10;
        while (QRUtil.getBCHDigit(d) - QRUtil.getBCHDigit(QRUtil.G15) >= 0) {
            d ^= (QRUtil.G15 << (QRUtil.getBCHDigit(d) - QRUtil.getBCHDigit(QRUtil.G15) ) );    
        }
        return ( (data << 10) | d) ^ QRUtil.G15_MASK;
    },

    getBCHTypeNumber : function(data) {
        var d = data << 12;
        while (QRUtil.getBCHDigit(d) - QRUtil.getBCHDigit(QRUtil.G18) >= 0) {
            d ^= (QRUtil.G18 << (QRUtil.getBCHDigit(d) - QRUtil.getBCHDigit(QRUtil.G18) ) );    
        }
        return (data << 12) | d;
    },

    getBCHDigit : function(data) {

        var digit = 0;

        while (data !== 0) {
            digit++;
            data >>>= 1;
        }

        return digit;
    },

    getPatternPosition : function(typeNumber) {
        return QRUtil.PATTERN_POSITION_TABLE[typeNumber - 1];
    },

    getMask : function(maskPattern, i, j) {
        
        switch (maskPattern) {
            
        case QRMaskPattern.PATTERN000 : return (i + j) % 2 === 0;
        case QRMaskPattern.PATTERN001 : return i % 2 === 0;
        case QRMaskPattern.PATTERN010 : return j % 3 === 0;
        case QRMaskPattern.PATTERN011 : return (i + j) % 3 === 0;
        case QRMaskPattern.PATTERN100 : return (Math.floor(i / 2) + Math.floor(j / 3) ) % 2 === 0;
        case QRMaskPattern.PATTERN101 : return (i * j) % 2 + (i * j) % 3 === 0;
        case QRMaskPattern.PATTERN110 : return ( (i * j) % 2 + (i * j) % 3) % 2 === 0;
        case QRMaskPattern.PATTERN111 : return ( (i * j) % 3 + (i + j) % 2) % 2 === 0;

        default :
            throw new Error("bad maskPattern:" + maskPattern);
        }
    },

    getErrorCorrectPolynomial : function(errorCorrectLength) {

        var a = new QRPolynomial([1], 0);

        for (var i = 0; i < errorCorrectLength; i++) {
            a = a.multiply(new QRPolynomial([1, QRMath.gexp(i)], 0) );
        }

        return a;
    },

    getLengthInBits : function(mode, type) {

        if (1 <= type && type < 10) {

            // 1 - 9

            switch(mode) {
            case QRMode.MODE_NUMBER     : return 10;
            case QRMode.MODE_ALPHA_NUM  : return 9;
            case QRMode.MODE_8BIT_BYTE  : return 8;
            case QRMode.MODE_KANJI      : return 8;
            default :
                throw new Error("mode:" + mode);
            }

        } else if (type < 27) {

            // 10 - 26

            switch(mode) {
            case QRMode.MODE_NUMBER     : return 12;
            case QRMode.MODE_ALPHA_NUM  : return 11;
            case QRMode.MODE_8BIT_BYTE  : return 16;
            case QRMode.MODE_KANJI      : return 10;
            default :
                throw new Error("mode:" + mode);
            }

        } else if (type < 41) {

            // 27 - 40

            switch(mode) {
            case QRMode.MODE_NUMBER     : return 14;
            case QRMode.MODE_ALPHA_NUM  : return 13;
            case QRMode.MODE_8BIT_BYTE  : return 16;
            case QRMode.MODE_KANJI      : return 12;
            default :
                throw new Error("mode:" + mode);
            }

        } else {
            throw new Error("type:" + type);
        }
    },

    getLostPoint : function(qrCode) {
        
        var moduleCount = qrCode.getModuleCount();
        var lostPoint = 0;
        var row = 0; 
        var col = 0;

        
        // LEVEL1
        
        for (row = 0; row < moduleCount; row++) {

            for (col = 0; col < moduleCount; col++) {

                var sameCount = 0;
                var dark = qrCode.isDark(row, col);

                for (var r = -1; r <= 1; r++) {

                    if (row + r < 0 || moduleCount <= row + r) {
                        continue;
                    }

                    for (var c = -1; c <= 1; c++) {

                        if (col + c < 0 || moduleCount <= col + c) {
                            continue;
                        }

                        if (r === 0 && c === 0) {
                            continue;
                        }

                        if (dark === qrCode.isDark(row + r, col + c) ) {
                            sameCount++;
                        }
                    }
                }

                if (sameCount > 5) {
                    lostPoint += (3 + sameCount - 5);
                }
            }
        }

        // LEVEL2

        for (row = 0; row < moduleCount - 1; row++) {
            for (col = 0; col < moduleCount - 1; col++) {
                var count = 0;
                if (qrCode.isDark(row,     col    ) ) count++;
                if (qrCode.isDark(row + 1, col    ) ) count++;
                if (qrCode.isDark(row,     col + 1) ) count++;
                if (qrCode.isDark(row + 1, col + 1) ) count++;
                if (count === 0 || count === 4) {
                    lostPoint += 3;
                }
            }
        }

        // LEVEL3

        for (row = 0; row < moduleCount; row++) {
            for (col = 0; col < moduleCount - 6; col++) {
                if (qrCode.isDark(row, col) && 
                        !qrCode.isDark(row, col + 1) && 
                         qrCode.isDark(row, col + 2) && 
                         qrCode.isDark(row, col + 3) && 
                         qrCode.isDark(row, col + 4) && 
                        !qrCode.isDark(row, col + 5) && 
                         qrCode.isDark(row, col + 6) ) {
                    lostPoint += 40;
                }
            }
        }

        for (col = 0; col < moduleCount; col++) {
            for (row = 0; row < moduleCount - 6; row++) {
                if (qrCode.isDark(row, col) &&
                        !qrCode.isDark(row + 1, col) &&
                         qrCode.isDark(row + 2, col) &&
                         qrCode.isDark(row + 3, col) &&
                         qrCode.isDark(row + 4, col) &&
                        !qrCode.isDark(row + 5, col) &&
                         qrCode.isDark(row + 6, col) ) {
                    lostPoint += 40;
                }
            }
        }

        // LEVEL4
        
        var darkCount = 0;

        for (col = 0; col < moduleCount; col++) {
            for (row = 0; row < moduleCount; row++) {
                if (qrCode.isDark(row, col) ) {
                    darkCount++;
                }
            }
        }
        
        var ratio = Math.abs(100 * darkCount / moduleCount / moduleCount - 50) / 5;
        lostPoint += ratio * 10;

        return lostPoint;       
    }

};

module.exports = QRUtil;

},
'./index':function(module,exports,require){
//---------------------------------------------------------------------
// QRCode for JavaScript
//
// Copyright (c) 2009 Kazuhiko Arase
//
// URL: http://www.d-project.com/
//
// Licensed under the MIT license:
//   http://www.opensource.org/licenses/mit-license.php
//
// The word "QR Code" is registered trademark of 
// DENSO WAVE INCORPORATED
//   http://www.denso-wave.com/qrcode/faqpatent-e.html
//
//---------------------------------------------------------------------
// Modified to work in node for this project (and some refactoring)
//---------------------------------------------------------------------

var QR8bitByte = require('./QR8bitByte');
var QRUtil = require('./QRUtil');
var QRPolynomial = require('./QRPolynomial');
var QRRSBlock = require('./QRRSBlock');
var QRBitBuffer = require('./QRBitBuffer');

function QRCode(typeNumber, errorCorrectLevel) {
	this.typeNumber = typeNumber;
	this.errorCorrectLevel = errorCorrectLevel;
	this.modules = null;
	this.moduleCount = 0;
	this.dataCache = null;
	this.dataList = [];
}

QRCode.prototype = {
	
	addData : function(data) {
		var newData = new QR8bitByte(data);
		this.dataList.push(newData);
		this.dataCache = null;
	},
	
	isDark : function(row, col) {
		if (row < 0 || this.moduleCount <= row || col < 0 || this.moduleCount <= col) {
			throw new Error(row + "," + col);
		}
		return this.modules[row][col];
	},

	getModuleCount : function() {
		return this.moduleCount;
	},
	
	make : function() {
		// Calculate automatically typeNumber if provided is < 1
		if (this.typeNumber < 1 ){
			var typeNumber = 1;
			for (typeNumber = 1; typeNumber < 40; typeNumber++) {
				var rsBlocks = QRRSBlock.getRSBlocks(typeNumber, this.errorCorrectLevel);

				var buffer = new QRBitBuffer();
				var totalDataCount = 0;
				for (var i = 0; i < rsBlocks.length; i++) {
					totalDataCount += rsBlocks[i].dataCount;
				}

				for (var x = 0; x < this.dataList.length; x++) {
					var data = this.dataList[x];
					buffer.put(data.mode, 4);
					buffer.put(data.getLength(), QRUtil.getLengthInBits(data.mode, typeNumber) );
					data.write(buffer);
				}
				if (buffer.getLengthInBits() <= totalDataCount * 8)
					break;
			}
			this.typeNumber = typeNumber;
		}
		this.makeImpl(false, this.getBestMaskPattern() );
	},
	
	makeImpl : function(test, maskPattern) {
		
		this.moduleCount = this.typeNumber * 4 + 17;
		this.modules = new Array(this.moduleCount);
		
		for (var row = 0; row < this.moduleCount; row++) {
			
			this.modules[row] = new Array(this.moduleCount);
			
			for (var col = 0; col < this.moduleCount; col++) {
				this.modules[row][col] = null;//(col + row) % 3;
			}
		}
	
		this.setupPositionProbePattern(0, 0);
		this.setupPositionProbePattern(this.moduleCount - 7, 0);
		this.setupPositionProbePattern(0, this.moduleCount - 7);
		this.setupPositionAdjustPattern();
		this.setupTimingPattern();
		this.setupTypeInfo(test, maskPattern);
		
		if (this.typeNumber >= 7) {
			this.setupTypeNumber(test);
		}
	
		if (this.dataCache === null) {
			this.dataCache = QRCode.createData(this.typeNumber, this.errorCorrectLevel, this.dataList);
		}
	
		this.mapData(this.dataCache, maskPattern);
	},

	setupPositionProbePattern : function(row, col)  {
		
		for (var r = -1; r <= 7; r++) {
			
			if (row + r <= -1 || this.moduleCount <= row + r) continue;
			
			for (var c = -1; c <= 7; c++) {
				
				if (col + c <= -1 || this.moduleCount <= col + c) continue;
				
				if ( (0 <= r && r <= 6 && (c === 0 || c === 6) ) || 
                     (0 <= c && c <= 6 && (r === 0 || r === 6) ) || 
                     (2 <= r && r <= 4 && 2 <= c && c <= 4) ) {
					this.modules[row + r][col + c] = true;
				} else {
					this.modules[row + r][col + c] = false;
				}
			}		
		}		
	},
	
	getBestMaskPattern : function() {
	
		var minLostPoint = 0;
		var pattern = 0;
	
		for (var i = 0; i < 8; i++) {
			
			this.makeImpl(true, i);
	
			var lostPoint = QRUtil.getLostPoint(this);
	
			if (i === 0 || minLostPoint >  lostPoint) {
				minLostPoint = lostPoint;
				pattern = i;
			}
		}
	
		return pattern;
	},
	
	createMovieClip : function(target_mc, instance_name, depth) {
	
		var qr_mc = target_mc.createEmptyMovieClip(instance_name, depth);
		var cs = 1;
	
		this.make();

		for (var row = 0; row < this.modules.length; row++) {
			
			var y = row * cs;
			
			for (var col = 0; col < this.modules[row].length; col++) {
	
				var x = col * cs;
				var dark = this.modules[row][col];
			
				if (dark) {
					qr_mc.beginFill(0, 100);
					qr_mc.moveTo(x, y);
					qr_mc.lineTo(x + cs, y);
					qr_mc.lineTo(x + cs, y + cs);
					qr_mc.lineTo(x, y + cs);
					qr_mc.endFill();
				}
			}
		}
		
		return qr_mc;
	},

	setupTimingPattern : function() {
		
		for (var r = 8; r < this.moduleCount - 8; r++) {
			if (this.modules[r][6] !== null) {
				continue;
			}
			this.modules[r][6] = (r % 2 === 0);
		}
	
		for (var c = 8; c < this.moduleCount - 8; c++) {
			if (this.modules[6][c] !== null) {
				continue;
			}
			this.modules[6][c] = (c % 2 === 0);
		}
	},
	
	setupPositionAdjustPattern : function() {
	
		var pos = QRUtil.getPatternPosition(this.typeNumber);
		
		for (var i = 0; i < pos.length; i++) {
		
			for (var j = 0; j < pos.length; j++) {
			
				var row = pos[i];
				var col = pos[j];
				
				if (this.modules[row][col] !== null) {
					continue;
				}
				
				for (var r = -2; r <= 2; r++) {
				
					for (var c = -2; c <= 2; c++) {
					
						if (Math.abs(r) === 2 || 
                            Math.abs(c) === 2 ||
                            (r === 0 && c === 0) ) {
							this.modules[row + r][col + c] = true;
						} else {
							this.modules[row + r][col + c] = false;
						}
					}
				}
			}
		}
	},
	
	setupTypeNumber : function(test) {
	
		var bits = QRUtil.getBCHTypeNumber(this.typeNumber);
        var mod;
	
		for (var i = 0; i < 18; i++) {
			mod = (!test && ( (bits >> i) & 1) === 1);
			this.modules[Math.floor(i / 3)][i % 3 + this.moduleCount - 8 - 3] = mod;
		}
	
		for (var x = 0; x < 18; x++) {
			mod = (!test && ( (bits >> x) & 1) === 1);
			this.modules[x % 3 + this.moduleCount - 8 - 3][Math.floor(x / 3)] = mod;
		}
	},
	
	setupTypeInfo : function(test, maskPattern) {
	
		var data = (this.errorCorrectLevel << 3) | maskPattern;
		var bits = QRUtil.getBCHTypeInfo(data);
        var mod;
	
		// vertical		
		for (var v = 0; v < 15; v++) {
	
			mod = (!test && ( (bits >> v) & 1) === 1);
	
			if (v < 6) {
				this.modules[v][8] = mod;
			} else if (v < 8) {
				this.modules[v + 1][8] = mod;
			} else {
				this.modules[this.moduleCount - 15 + v][8] = mod;
			}
		}
	
		// horizontal
		for (var h = 0; h < 15; h++) {
	
			mod = (!test && ( (bits >> h) & 1) === 1);
			
			if (h < 8) {
				this.modules[8][this.moduleCount - h - 1] = mod;
			} else if (h < 9) {
				this.modules[8][15 - h - 1 + 1] = mod;
			} else {
				this.modules[8][15 - h - 1] = mod;
			}
		}
	
		// fixed module
		this.modules[this.moduleCount - 8][8] = (!test);
	
	},
	
	mapData : function(data, maskPattern) {
		
		var inc = -1;
		var row = this.moduleCount - 1;
		var bitIndex = 7;
		var byteIndex = 0;
		
		for (var col = this.moduleCount - 1; col > 0; col -= 2) {
	
			if (col === 6) col--;
	
			while (true) {
	
				for (var c = 0; c < 2; c++) {
					
					if (this.modules[row][col - c] === null) {
						
						var dark = false;
	
						if (byteIndex < data.length) {
							dark = ( ( (data[byteIndex] >>> bitIndex) & 1) === 1);
						}
	
						var mask = QRUtil.getMask(maskPattern, row, col - c);
	
						if (mask) {
							dark = !dark;
						}
						
						this.modules[row][col - c] = dark;
						bitIndex--;
	
						if (bitIndex === -1) {
							byteIndex++;
							bitIndex = 7;
						}
					}
				}
								
				row += inc;
	
				if (row < 0 || this.moduleCount <= row) {
					row -= inc;
					inc = -inc;
					break;
				}
			}
		}
		
	}

};

QRCode.PAD0 = 0xEC;
QRCode.PAD1 = 0x11;

QRCode.createData = function(typeNumber, errorCorrectLevel, dataList) {
	
	var rsBlocks = QRRSBlock.getRSBlocks(typeNumber, errorCorrectLevel);
	
	var buffer = new QRBitBuffer();
	
	for (var i = 0; i < dataList.length; i++) {
		var data = dataList[i];
		buffer.put(data.mode, 4);
		buffer.put(data.getLength(), QRUtil.getLengthInBits(data.mode, typeNumber) );
		data.write(buffer);
	}

	// calc num max data.
	var totalDataCount = 0;
	for (var x = 0; x < rsBlocks.length; x++) {
		totalDataCount += rsBlocks[x].dataCount;
	}

	if (buffer.getLengthInBits() > totalDataCount * 8) {
		throw new Error("code length overflow. (" + 
            buffer.getLengthInBits() + 
            ">" +  
            totalDataCount * 8 + 
            ")");
	}

	// end code
	if (buffer.getLengthInBits() + 4 <= totalDataCount * 8) {
		buffer.put(0, 4);
	}

	// padding
	while (buffer.getLengthInBits() % 8 !== 0) {
		buffer.putBit(false);
	}

	// padding
	while (true) {
		
		if (buffer.getLengthInBits() >= totalDataCount * 8) {
			break;
		}
		buffer.put(QRCode.PAD0, 8);
		
		if (buffer.getLengthInBits() >= totalDataCount * 8) {
			break;
		}
		buffer.put(QRCode.PAD1, 8);
	}

	return QRCode.createBytes(buffer, rsBlocks);
};

QRCode.createBytes = function(buffer, rsBlocks) {

	var offset = 0;
	
	var maxDcCount = 0;
	var maxEcCount = 0;
	
	var dcdata = new Array(rsBlocks.length);
	var ecdata = new Array(rsBlocks.length);
	
	for (var r = 0; r < rsBlocks.length; r++) {

		var dcCount = rsBlocks[r].dataCount;
		var ecCount = rsBlocks[r].totalCount - dcCount;

		maxDcCount = Math.max(maxDcCount, dcCount);
		maxEcCount = Math.max(maxEcCount, ecCount);
		
		dcdata[r] = new Array(dcCount);
		
		for (var i = 0; i < dcdata[r].length; i++) {
			dcdata[r][i] = 0xff & buffer.buffer[i + offset];
		}
		offset += dcCount;
		
		var rsPoly = QRUtil.getErrorCorrectPolynomial(ecCount);
		var rawPoly = new QRPolynomial(dcdata[r], rsPoly.getLength() - 1);

		var modPoly = rawPoly.mod(rsPoly);
		ecdata[r] = new Array(rsPoly.getLength() - 1);
		for (var x = 0; x < ecdata[r].length; x++) {
            var modIndex = x + modPoly.getLength() - ecdata[r].length;
			ecdata[r][x] = (modIndex >= 0)? modPoly.get(modIndex) : 0;
		}

	}
	
	var totalCodeCount = 0;
	for (var y = 0; y < rsBlocks.length; y++) {
		totalCodeCount += rsBlocks[y].totalCount;
	}

	var data = new Array(totalCodeCount);
	var index = 0;

	for (var z = 0; z < maxDcCount; z++) {
		for (var s = 0; s < rsBlocks.length; s++) {
			if (z < dcdata[s].length) {
				data[index++] = dcdata[s][z];
			}
		}
	}

	for (var xx = 0; xx < maxEcCount; xx++) {
		for (var t = 0; t < rsBlocks.length; t++) {
			if (xx < ecdata[t].length) {
				data[index++] = ecdata[t][xx];
			}
		}
	}

	return data;

};

module.exports = QRCode;

}
};const cache={};function load(id){if(!Object.prototype.hasOwnProperty.call(modules,id))throw Error('Unknown QR module');if(!cache[id]){const m={exports:{}};cache[id]=m;modules[id](m,m.exports,load)}return cache[id].exports}return load('./index')})();
function localMfaQrSource(totp){
 try{
  const uri=totp?.uri;
  if(typeof uri!=='string'||uri.length>1200||!/^otpauth:\/\/totp\//i.test(uri))return '';
  const u=new URL(uri);if(u.protocol!=='otpauth:'||u.hostname!=='totp'||!totp.secret||u.searchParams.get('secret')!==totp.secret)return '';
  // QR vendor uses byte mode; encode non-ASCII as UTF-8 bytes.
  const bytes=Array.from(new TextEncoder().encode(uri),b=>String.fromCharCode(b)).join('');
  const qr=new localMfaQR(-1,0);qr.addData(bytes);qr.make();
  const n=qr.getModuleCount(), size=n+8;let path='';
  for(let y=0;y<n;y++)for(let x=0;x<n;x++)if(qr.isDark(y,x))path+=`M${x+4} ${y+4}h1v1h-1z`;
  const svg=`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${size} ${size}" shape-rendering="crispEdges"><rect width="${size}" height="${size}" fill="white"/><path fill="black" d="${path}"/></svg>`;
  return 'data:image/svg+xml;charset=utf-8,'+encodeURIComponent(svg);
 }catch{return ''}
}
// v1.7.1: render Supabase enrollment SVG only as an isolated image.
function mfaQrSource(value){
 if(typeof value!=='string'||value.length>250000)return '';
 const prefix='data:image/svg+xml;utf-8,';
 let svg=value.trim();
 if(svg.startsWith(prefix)){svg=svg.slice(prefix.length);if(!svg.trim().startsWith('<svg')){try{svg=decodeURIComponent(svg)}catch{return ''}}}
 else if(svg.startsWith('data:image/svg+xml;base64,')){try{svg=atob(svg.slice('data:image/svg+xml;base64,'.length))}catch{return ''}}
 svg=svg.trim().replace(/^<\?xml[^?]*\?>\s*/i,'');
 if(!/^<svg(?:\s|>)/i.test(svg))return '';
 return 'data:image/svg+xml;charset=utf-8,'+encodeURIComponent(svg);
}
function mfaEnrollmentMarkup(totp){const qr=localMfaQrSource(totp)||mfaQrSource(totp.qr_code);return `<p>Open Microsoft Authenticator or Google Authenticator, add an account and scan this QR code.</p>${qr?`<img class="mfa-qr" src="${esc(qr)}" alt="Private authenticator enrollment QR code" width="240" height="240" referrerpolicy="no-referrer">`:'<p>QR code unavailable. Use the manual setup key below.</p>'}<p class="muted">Keep the QR code and setup key private. Never share or screenshot them.</p><details><summary>Cannot scan? Enter setup key manually</summary><code class="mfa-secret">${esc(totp.secret)}</code></details>`}
function drawFactors(){const el=$('#factorPanel');if(!el)return;el.innerHTML=`<p>${factorRows.some(f=>f.status==='verified')?'Authenticator MFA enabled':'No verified authenticator'}</p>${factorRows.map(f=>`<div class="flex"><span>${esc(f.friendly_name||'Authenticator')} · ${esc(f.status)}</span><button class="secondary" data-remove-factor="${esc(f.id)}">${f.status==='verified'?'Remove':'Discard unfinished setup'}</button></div>`).join('')}<button id="enrollFactor">Add authenticator</button>${enrollment?`<div class="notice">${mfaEnrollmentMarkup(enrollment.totp)}<form id="enrollVerify">${field('code','Six-digit code','text','','required inputmode="numeric" pattern="[0-9]{6}" maxlength="6" autocomplete="one-time-code"')}<button>Verify and enable</button></form></div>`:''}`;
 const run=fn=>async e=>{if(e?.preventDefault&&e.type==='submit')e.preventDefault();if(settingsBusy)return;settingsBusy=true;try{await fn(e)}catch(err){alert(err.message)}finally{settingsBusy=false}};
 $('#enrollFactor').onclick=run(async()=>{if(enrollment)throw Error('Complete or discard the current setup first');enrollment=check(await db.auth.mfa.enroll({factorType:'totp',friendlyName:'FinOS '+new Date().toISOString()}));factorRows=check(await db.auth.mfa.listFactors()).all;drawFactors()});
 document.querySelectorAll('[data-remove-factor]').forEach(b=>b.onclick=run(async()=>{if(!confirm('Remove this authenticator? Make sure you retain access to your account.'))return;check(await db.auth.mfa.unenroll({factorId:b.dataset.removeFactor}));if(enrollment?.id===b.dataset.removeFactor)enrollment=null;factorRows=check(await db.auth.mfa.listFactors()).all;drawFactors()}));
 if($('#enrollVerify'))$('#enrollVerify').onsubmit=run(async e=>{e.preventDefault();const code=e.target.elements.code.value;check(await db.auth.mfa.challengeAndVerify({factorId:enrollment.id,code}));enrollment=null;settingsMessage='Authenticator verified.';factorRows=check(await db.auth.mfa.listFactors()).all;drawFactors()});
}
function bindSettings(){const on=(id,fn)=>{$(id).onclick=async()=>{try{await fn()}catch(e){alert(e.message)}}};$('#profileForm').onsubmit=async e=>{e.preventDefault();try{const n=e.target.elements.full_name.value.trim();if(!n)throw Error('Enter a name');check(await db.auth.updateUser({data:{full_name:n}}));settingsMessage='Profile saved.';render()}catch(err){alert(err.message)}};
 on('#loadFactors',async()=>{factorRows=check(await db.auth.mfa.listFactors()).all;drawFactors()});on('#resetAccount',async()=>{check(await db.auth.resetPasswordForEmail(session.user.email,{redirectTo:recoveryRedirect()}));alert('Password reset requested. Check your email.')});on('#logoutOthers',async()=>{if(confirm('Sign out other devices?')){check(await db.auth.signOut({scope:'others'}));alert('Other sessions revoked. Existing access tokens expire normally.')}});on('#logoutAll',async()=>{if(confirm('Sign out every device?'))check(await db.auth.signOut({scope:'global'}))});on('#auditLoad',async()=>{const f=fid;const rows=check(await db.from('record_audit').select('occurred_at,kind,action,record_id').eq('family_id',f).order('occurred_at',{ascending:false}).limit(100));if(fid===f&&$('#auditPanel'))$('#auditPanel').innerHTML=table(['Date (UAE)','Record type','Action','Record ID'],rows.map(r=>tr(esc(new Date(r.occurred_at).toLocaleString('en-GB',{timeZone:'Asia/Dubai'})),esc(r.kind),esc(r.action),esc(r.record_id))))});}
// v1.9: manually reconciled goals and obligations; no automatic money movement.
function reportRangeValid(start,end){const valid=s=>typeof s==='string'&&/^[1-9]\d{3}-\d{2}-\d{2}$/.test(s)&&s.slice(0,4)<='9998'&&Number.isFinite(Date.parse(s+'T00:00:00Z'))&&new Date(s+'T00:00:00Z').toISOString().slice(0,10)===s;return valid(start)&&valid(end)&&start<=end&&(Date.parse(end)-Date.parse(start))/86400000<=365;}
function reportTotals(rows,start,end,account=''){
 if(!reportRangeValid(start,end))throw Error('Choose a valid date range of up to 366 days.');
 const categories=['Housing','Groceries','Utilities','Transport','Dining','Shopping','Health','Education','Remittance','Entertainment','Subscriptions','Other'];
 const monthly={},spending=Object.fromEntries(categories.map(c=>[c,0]));
 for(let d=new Date(start.slice(0,7)+'-01T00:00:00Z');d.toISOString().slice(0,7)<=end.slice(0,7);d.setUTCMonth(d.getUTCMonth()+1)){const m=d.toISOString().slice(0,7);monthly[m]={income:0,expenses:0,budget:null,budgetCount:0};}
 let income=0,expenses=0,excluded=0,transfers=0,transactions=0;
 for(const r of rows){const d=r.data||{};if(r.kind==='budget'&&Object.hasOwn(monthly,d.month)){const m=monthly[d.month];m.budgetCount++;const a=Number(d.amount);if(d.amount!=null&&d.amount!==''&&Number.isFinite(a)&&a>=0)m.budget=a;continue;}
 if(r.kind!=='transaction'||typeof d.date!=='string'||!reportRangeValid(d.date,d.date)||d.date<start||d.date>end||account&&d.account!==account&&d.to!==account)continue;
 if(['transfer','repayment'].includes(d.type)){transfers++;continue;}if(!['income','expense'].includes(d.type))continue;
 const a=Number(d.amount),fx=d.currency==='AED'?1:Number(d.fx);if(d.amount==null||d.amount===''||!Number.isFinite(a)||a<0||!Number.isFinite(fx)||fx<=0||!d.currency||!Number.isFinite(a/fx)){excluded++;continue;}
 const v=a/fx,m=monthly[d.date.slice(0,7)];transactions++;if(d.type==='income'){income+=v;m.income+=v;}else{expenses+=v;m.expenses+=v;spending[categories.includes(d.category)?d.category:'Other']+=v;}}
 const round=v=>Math.round(v*100)/100;let budget=0,complete=!account;
 for(const [key,m] of Object.entries(monthly)){const last=new Date(Date.UTC(+key.slice(0,4),+key.slice(5),0)).toISOString().slice(0,10);if(account||start>key+'-01'||end<last||m.budgetCount!==1||m.budget===null){m.budget=null;complete=false;}else budget+=m.budget;delete m.budgetCount;m.income=round(m.income);m.expenses=round(m.expenses);if(m.budget!==null)m.budget=round(m.budget);}
 return {start,end,currency:'AED',income:round(income),expenses:round(expenses),net:round(income-expenses),surplusRate:income>0?round((income-expenses)/income*100):null,budget:complete?round(budget):null,remainingBudget:complete?round(budget-expenses):null,spendingByCategory:Object.fromEntries(Object.entries(spending).filter(([,v])=>v>0).map(([k,v])=>[k,round(v)])),monthly,transactions,excludedInvalidTransactions:excluded,excludedTransfers:transfers};
}

let reportMode='month',reportStart='',reportEnd='',reportAccount='';
function reportDates(){if(reportMode==='year')return [month.slice(0,4)+'-01-01',month.slice(0,4)+'-12-31'];if(reportMode==='custom')return [reportStart,reportEnd];return [month+'-01',monthDate(month,31)];}
function reportAiRange(){const [start,end]=reportDates();return tab==='Reports'&&reportRangeValid(start,end)?{start,end}:null;}
function reportAiScope(){const r=reportAiRange();return r?'|'+r.start+'|'+r.end:'';}
function reportView(){const [start,end]=reportDates(),accounts=list('account');if(reportAccount&&!accounts.some(r=>r.id===reportAccount))reportAccount='';
 const filters=`<div class="card report-controls"><h2>Report filters</h2><div class="formgrid">${sel('reportMode','Period',[['month','Selected month'],['year','Selected year'],['custom','Custom dates']],reportMode)}${reportMode==='custom'?field('reportStart','From','date',start)+field('reportEnd','To','date',end):''}${sel('reportAccount','Account',[['','All visible accounts'],...accounts.map(r=>[r.id,r.data.name])],reportAccount)}</div><p class="muted">Month and year follow the top month selector. Custom ranges support up to 366 days.</p></div>`;
 if(!reportRangeValid(start,end))return filters+'<p class="notice">Choose valid start and end dates (up to 366 days).</p>';
 const r=reportTotals(records,start,end,reportAccount),fmt=v=>v===null?'Not available':money(v),max=Math.max(1,...Object.values(r.monthly).flatMap(x=>[x.income,x.expenses])),catmax=Math.max(1,...Object.values(r.spendingByCategory));
 const metric=(label,value,cls='')=>`<div class="card"><small>${label}</small><div class="metric ${cls}">${value}</div></div>`;
 const bars=Object.entries(r.monthly).map(([m,x])=>`<div class="report-month"><b>${esc(m)}</b><div><small>Income ${money(x.income)}</small><div class="bar"><span style="width:${x.income/max*100}%"></span></div><small>Expenses ${money(x.expenses)}</small><div class="bar report-expense"><span style="width:${x.expenses/max*100}%"></span></div></div></div>`).join('');
 const category=Object.entries(r.spendingByCategory).sort((a,b)=>b[1]-a[1]).map(([c,v])=>`<div class="flex between"><span>${esc(c)}</span><b>${money(v)}</b></div><div class="bar"><span style="width:${v/catmax*100}%"></span></div>`).join('');
 const colors=['#176451','#3b82a0','#b77925','#7557a8','#b64e65','#64748b','#39866d','#a66f45','#426ab3','#8b6a91','#738331','#ad5741'];let pos=0;const entries=Object.entries(r.spendingByCategory).sort((a,b)=>b[1]-a[1]),total=entries.reduce((s,[,v])=>s+v,0);const segments=entries.map(([c,v],i)=>{const from=pos;pos+=v/total*100;return `${colors[i]} ${from}% ${pos}%`});const pie=total>0?`<div class="report-pie-wrap"><div class="report-pie" role="img" aria-label="Expense share by category" style="background:conic-gradient(${segments.join(',')})"></div><div>${entries.map(([c,v],i)=>`<div><span class="report-key" style="background:${colors[i]}"></span>${esc(c)} — ${(v/total*100).toFixed(1)}%</div>`).join('')}</div></div>`:'';
 const trackers=reportAccount?'':`<div class="card"><h2>Current savings & debt progress</h2><p class="muted">Current manual balances, independent of date range. No historical contribution or repayment journal exists yet.</p>${table(['Tracker','Type','Current / target or original','Progress'],[...list('goal'),...list('obligation')].map(x=>{const d=x.data,g=x.kind==='goal',a=num(g?d.target:d.original),b=g?num(d.saved):a-num(d.remaining);return tr(esc(d.name),esc(d.type),money(b,d.currency)+' / '+money(a,d.currency),a?Math.round(b/a*100)+'%':'—')}))}<h3>Current net worth by currency</h3>${table(['Currency','Assets','Liabilities','Net worth'],Object.entries(financeTotals(records)).map(([c,t])=>tr(esc(c),money(t.assets,c),money(t.liabilities,c),money(t.assets-t.liabilities,c))))}</div>`;
 return filters+`<section id="report-output"><div class="flex between"><div><h2>Financial report</h2><p>${esc(start)} — ${esc(end)} · ${esc(reportAccount?name(reportAccount):'All visible accounts')}</p></div><div class="flex report-actions"><button id="reportCsv" class="secondary">Export CSV</button><button id="reportPrint" class="secondary">Print / Save PDF</button></div></div><p class="muted">AED totals use recorded FX rates. Transfers and card repayments are excluded. Net cash flow is income less recorded expenses, not verified bank savings.</p>${r.excludedInvalidTransactions?`<p class="notice">${r.excludedInvalidTransactions} transaction(s) excluded due to invalid amount or FX. Totals are incomplete.</p>`:''}<div class="grid">${metric('Income',fmt(r.income),'green')}${metric('Expenses',fmt(r.expenses),'red')}${metric('Net cash flow',fmt(r.net),r.net<0?'red':'green')}${metric('Recorded surplus rate',r.surplusRate===null?'—':r.surplusRate+'%')}</div><div class="card"><h2>Budget vs actual</h2><p>Budget: ${fmt(r.budget)} · Expenses: ${fmt(r.expenses)} · Remaining: ${fmt(r.remainingBudget)}</p><p class="muted">Budget comparisons require all visible accounts, full calendar months and one budget per month. Partial or missing months are not prorated.</p></div><div class="card"><h2>Monthly income and expense trend</h2>${bars}${table(['Month','Income','Expenses','Net','Budget'],Object.entries(r.monthly).map(([m,x])=>tr(m,money(x.income),money(x.expenses),money(x.income-x.expenses),fmt(x.budget))))}</div><div class="card"><h2>Spending by category</h2>${pie}${category||'<p>No recorded expenses.</p>'}</div>${trackers}<p class="muted">${r.transactions} included income/expense records · ${r.excludedTransfers} transfers excluded. AI consent on this page uses the date range across all visible accounts, not the selected account.</p></section>`;
}
function reportCsvCell(v){let s=String(v??'');if(/^[\s\uFEFF]*[=+\-@]|^[\t\r\n]/.test(s)&&!(typeof v==='number'&&Number.isFinite(v)))s="'"+s;return '"'+s.replace(/"/g,'""')+'"';}
function bindReports(){if(tab!=='Reports')return;const change=(n,fn)=>{const el=$('[name='+n+']');if(el)el.onchange=()=>{fn(el.value);render()}};change('reportMode',v=>{if(v==='custom'&&!reportStart){reportStart=month+'-01';reportEnd=monthDate(month,31)}reportMode=v});change('reportStart',v=>reportStart=v);change('reportEnd',v=>reportEnd=v);change('reportAccount',v=>reportAccount=v);if($('#reportPrint'))$('#reportPrint').onclick=()=>{if(confirm('Print or save this report, including visible private data, to a local PDF? Keep it private.'))window.print()};if($('#reportCsv'))$('#reportCsv').onclick=()=>{if(!confirm('Export the selected report totals to an unencrypted CSV file? Keep it private.'))return;const [start,end]=reportDates(),r=reportTotals(records,start,end,reportAccount),rows=[['Report start',start],['Report end',end],['Scope',reportAccount?name(reportAccount):'All visible accounts'],['Currency','AED'],['Income',r.income],['Expenses',r.expenses],['Net',r.net],['Surplus rate (%)',r.surplusRate],['Budget',r.budget],['Remaining budget',r.remainingBudget],['Excluded invalid transactions',r.excludedInvalidTransactions],['Excluded transfers',r.excludedTransfers],[],['Month','Income','Expenses','Budget'],...Object.entries(r.monthly).map(([m,x])=>[m,x.income,x.expenses,x.budget]),[],['Category','Expense AED'],...Object.entries(r.spendingByCategory)];const url=URL.createObjectURL(new Blob(['\uFEFF'+rows.map(x=>x.map(reportCsvCell).join(',')).join('\r\n')],{type:'text/csv;charset=utf-8'}));const a=document.createElement('a');a.href=url;a.download=`family-budget-report-${start}-${end}.csv`;a.click();setTimeout(()=>URL.revokeObjectURL(url),1000)};}

function financeTotals(rows){
 const totals={}; const bucket=c=>totals[c]??=( {assets:0,liabilities:0,allocated:0} );
 for(const r of rows){const d=r.data||{},c=d.currency||'AED';if(r.kind==='account') {const b=Number(d.opening||0)+rows.filter(x=>x.kind==='transaction').reduce((s,x)=>{const t=x.data,a=Number(t.amount)||0;return s+(t.type==='transfer'?(t.to===r.id?a:0)-(t.account===r.id?a:0):t.account===r.id?(t.type==='income'?a:-a):0)},0);if(b>=0)bucket(c).assets+=b;else bucket(c).liabilities-=b;}
 else if(r.kind==='goal')bucket(c).allocated+=Number(d.saved)||0;
 else if(r.kind==='obligation'&&d.type!=='card-plan'){const b=Number(d.remaining)||0;if(d.type==='lent')bucket(c).assets+=b;else bucket(c).liabilities+=b;}}
 return totals;
}
function financeView(){const goals=tab==='Savings goals', debt=tab==='Loans & installments';if(!goals&&!debt){const totals=financeTotals(records);return `<div class="card"><h2>Net worth — visible tracked balances</h2><p class="muted">Current balances, not the selected month. Each currency is shown separately; no estimated FX conversion. Savings allocations are already part of your assets; card installment plans are already part of card debt. Add only obligations not already represented in your accounts.</p><div class="grid">${Object.entries(totals).map(([c,t])=>`<div class="card"><h3>${esc(c)}</h3><h2>${money(t.assets-t.liabilities,c)}</h2><p>Assets: ${money(t.assets,c)}</p><p>Liabilities: ${money(t.liabilities,c)}</p><p>Allocated to goals: ${money(t.allocated,c)} (not additional assets)</p></div>`).join('')||'<p>No tracked balances.</p>'}</div></div>`;}
 const kind=goals?'goal':'obligation';return `<div class="card"><div class="flex between"><h2>${goals?'Savings goals':'Loans & installments'}</h2>${add(kind,goals?'Savings goal':'Loan / installment')}</div><p class="muted">${goals?'Track an allocation of money already held. Update saved amounts after actual saving; this does not move money.':'Track actual outstanding balances. Record bank payments separately when applicable, then update the remaining balance here. No automatic deductions. Credit card plans are excluded from net worth to avoid double counting.'}</p><div class="grid">${list(kind).map(r=>{const d=r.data, total=num(goals?d.target:d.original), progress=goals?num(d.saved):total-num(d.remaining), pct=total?Math.max(0,Math.min(100,100*progress/total)):0;return `<div class="card"><h3>${esc(d.name)}</h3><p class="muted">${esc(d.visibility)} · ${esc(d.type)}</p><progress max="100" value="${pct}"></progress><p>${money(progress,d.currency)} / ${money(total,d.currency)} ${goals?'saved':'repaid'} (${Math.round(pct)}%)</p>${goals?`<p>Target date: ${esc(d.dueDate||'Not set')}</p>`:`<p>Outstanding: ${money(d.remaining,d.currency)}</p><p>Expected installment: ${money(d.installment,d.currency)}</p><p>Next due: ${esc(d.dueDate||'Not set')} ${num(d.remaining)>0&&d.dueDate&&d.dueDate<today()?'· Overdue':''}</p>`}${actions(r)}</div>`}).join('')||'<p>No records yet.</p>'}</div></div>`;
}
function financeEdit(k,r){const d=r?.data||{},goal=k==='goal';const dlg=$('#dialog');dlg.innerHTML=`<h2>${r?'Edit':'Add'} ${goal?'savings goal':'obligation'}</h2><form id="financeform">${field('name','Nickname','text',d.name,'required maxlength="100"')}${sel('type','Type',goal?['Savings','Emergency fund','Other']: [['loan','Personal loan'],['car','Car loan'],['tabby','Tabby'],['tamara','Tamara'],['card-plan','Credit card installment (already in card debt)'],['borrowed','Money borrowed'],['lent','Money lent']],d.type)}${sel('currency','Currency',currencyOptions(),d.currency||'AED')}${r?`<p>Visibility: ${esc(d.visibility)} (fixed)</p>`:sel('visibility','Visibility',['shared','private'],'private')}${goal?amt('target','Target amount',d.target)+amt('saved','Amount already allocated',d.saved):amt('original','Original total obligation',d.original)+amt('remaining','Actual remaining balance',d.remaining)+amt('installment','Expected installment',d.installment)}${field('dueDate',goal?'Target date (optional)':'Next due date (optional)','date',d.dueDate)}<p class="muted">Tracking only; no transactions or bank payments are created. ${goal?'Do not allocate the same money to multiple goals.':'For loans, use the current outstanding amount, not the sum of future interest charges if calculating net worth.'}</p><p id="financeError" class="red"></p><div class="flex"><button>Save</button><button type="button" class="secondary" id="financeCancel">Cancel</button></div></form>`;dlg.showModal();$('#financeCancel').onclick=()=>dlg.close();$('#financeform').onsubmit=async e=>{e.preventDefault();const btn=e.target.querySelector('button');btn.disabled=true;try{const v=Object.fromEntries(new FormData(e.target));v.name=v.name.trim();v.visibility=r?d.visibility:v.visibility;const keys=goal?['target','saved']:['original','remaining','installment'];for(const key of keys)v[key]=Number(v[key]);if(!v.name||!safeName(v.name)||keys.some(key=>!Number.isFinite(v[key])||v[key]<0||v[key]>1e12)||v[keys[0]]<=0||v[keys[1]]>v[keys[0]])throw Error('Enter a valid nickname and amounts; progress / outstanding cannot exceed the original amount.');await save(k,v,r?.id);dlg.close();}catch(err){$('#financeError').textContent=err.message;btn.disabled=false}};}

if(demo){load().then(render).catch(fail);window.addEventListener('storage',()=>load().then(render))}else{db.auth.onAuthStateChange((event,s)=>{const previousUser=session?.user?.id;session=s;if(previousUser!==s?.user?.id){enrollment=null;factorRows=[];records=[];families=[];fid=null;settingsMessage='';}const serial=++authSerial;if(event==='PASSWORD_RECOVERY'){recovering=true;error='';authMessage='';}if(!s||event!=='TOKEN_REFRESHED'){mfaGate='checking';if(!s){recovering=false;records=[];families=[];fid=null;enrollment=null;factorRows=[];settingsMessage='';}render();}setTimeout(async()=>{try{if(serial!==authSerial)return;if(s){await verifyGate(serial);if(serial!==authSerial||mfaGate!=='ready')return;if(recovering){auth();return;}await refresh();}else{if(channel)await db.removeChannel(channel);fid=null;records=[];families=[];cardHistory.clear();historyScope={};enrollment=null;factorRows=[];auditRows=[];settingsMessage='';tab='Overview';if(recoveryRequested&&event==='INITIAL_SESSION'){authPage='forgot';authMessage='If your reset link has expired, request a new one.';}render()}}catch(e){if(serial===authSerial){mfaGate='error';error=e.message;render()}}},0)})}
if(!demo)setInterval(async()=>{if(session&&mfaGate==='ready'&&!recovering&&fid&&!$('#dialog')?.open){try{let before=JSON.stringify(records);await load();if(before!==JSON.stringify(records))render()}catch(e){console.warn(e)}}},15000);
if(!demo&&'serviceWorker'in navigator&&location.protocol==='https:')navigator.serviceWorker.register('sw.js').catch(()=>{});

// v1.8: opt-in, one-shot aggregate financial analysis; ordinary chat has no financial context.
(() => {
 const el=(tag,cls,txt)=>{const n=document.createElement(tag);if(cls)n.className=cls;if(txt)n.textContent=txt;return n};
 const host=el('div','fb-help'), launcher=el('button','fb-help-launch','✦ JARVIS'); launcher.type='button';launcher.setAttribute('aria-expanded','false');
 const panel=el('section','fb-help-panel fb-ai-panel');panel.hidden=true;panel.setAttribute('aria-label','JARVIS assistant');
 const head=el('div','fb-help-head'), expand=el('button','secondary','Expand'), close=el('button','secondary','Close'), clear=el('button','secondary','New chat');head.append(el('strong','','JARVIS'),expand,clear,close);expand.onclick=()=>{const wide=panel.classList.toggle('fb-ai-expanded');expand.textContent=wide?'Shrink':'Expand';expand.setAttribute('aria-pressed',String(wide));};
 const note=el('p','fb-help-note','Online AI • Your chat messages are sent to Groq. Do not enter card numbers, passwords, personal details or sensitive financial information.');
 const consent=el('input');consent.type='checkbox';const consentLabel=el('label','fb-ai-consent');consentLabel.append(consent,document.createTextNode(' Include financial summary in next question (Reports: selected dates, all visible accounts)'));const scopeNote=el('p','fb-help-note','Optional: sends AED totals and category spending for records you are authorized to see (including your own private records) to Groq. No descriptions, account identifiers or card details. Consent applies to one request only.');const content=el('div','fb-ai-content');content.setAttribute('role','log');content.setAttribute('aria-live','polite');
 const status=el('p','fb-help-note');status.setAttribute('role','status');
 const form=el('form','fb-help-form'),input=el('input'),submit=el('button','','Send');input.placeholder='Ask a question…';input.maxLength=1200;input.setAttribute('aria-label','Chat message');submit.type='submit';form.append(input,submit);panel.append(head,note,consentLabel,scopeNote,content,status,form);host.append(panel,launcher);document.body.append(host);
 let messages=[],owner=null,busy=false,epoch=0,scope='',lastAnalysis=false;
 function bubble(role,text){const b=el('div','fb-ai-message '+(role==='user'?'fb-ai-user':'fb-ai-assistant'));if(role==='user')b.textContent=text;else for(const line of String(text).split('\n')){const heading=/^#{1,4}\s+/.test(line), row=el(heading?'strong':'div','fb-ai-line');const clean=line.replace(/^#{1,4}\s+/,'');for(const part of clean.split(/(\*\*[^*]+\*\*|`[^`]+`)/g)){if(part.startsWith('**')&&part.endsWith('**'))row.append(el('strong','',part.slice(2,-2)));else if(part.startsWith('`')&&part.endsWith('`'))row.append(el('code','',part.slice(1,-1)));else row.append(document.createTextNode(part));}b.append(row);}content.append(b);content.scrollTop=content.scrollHeight;}
 function reset(){epoch++;messages=[];busy=false;consent.checked=false;lastAnalysis=false;input.value='';status.textContent='';content.replaceChildren();bubble('assistant','Hi! Ask me about using FinOS, credit cards, cash wallets or budgeting. You can also ask follow-up questions in English or Tagalog.');submit.disabled=false;}
 function identity(){return !demo&&!recovering&&mfaGate==='ready'&&session?.user?.id||null}
 function checkIdentity(){const id=identity();const next=id+'|'+fid+'|'+month+reportAiScope();if(id!==owner||next!==scope){owner=id;scope=next;reset();}return id;}
 function toggle(open){checkIdentity();panel.hidden=!open;launcher.setAttribute('aria-expanded',String(open));if(open){if(!owner)status.textContent='Sign in and join a family workspace to use online AI.';input.focus()}else launcher.focus();}
 window.fbAiScopeChanged=()=>{checkIdentity();};reset();launcher.onclick=()=>toggle(panel.hidden);close.onclick=()=>toggle(false);clear.onclick=()=>{checkIdentity();reset()};panel.addEventListener('keydown',e=>{if(e.key==='Escape')toggle(false)});
 if(!demo)db.auth.onAuthStateChange((_event,s)=>{if(!s||s.user.id!==owner){owner=null;reset();panel.hidden=true;launcher.setAttribute('aria-expanded','false');}});
 form.onsubmit=async e=>{e.preventDefault();if(!checkIdentity()||!fid){status.textContent='Sign in and join a family workspace first.';return}const q=input.value.trim();if(!q||busy)return;if(/(?:\d[ -]?){12,}|\b(?:sk-(?:proj-)?|gsk_|sb_secret_)[\w-]{12,}/i.test(q)){status.textContent='Remove sensitive card numbers or API keys before sending.';return}const useSummary=consent.checked,range=reportAiRange();if(useSummary&&tab==='Reports'&&!range){status.textContent='Choose a valid report date range first.';return}if(useSummary&&!confirm('Send aggregate financial totals for '+(range?range.start+' to '+range.end+' (all visible accounts, regardless of account filter)':month)+', including your visible private records, to Groq for this question?'))return;if(lastAnalysis||useSummary){reset();}lastAnalysis=useSummary;consent.checked=false;const requestScope=scope, token=session.access_token, turn=++epoch;busy=true;submit.disabled=true;input.value='';bubble('user',q);status.textContent='Thinking…';const pending=[...messages,{role:'user',content:q}].slice(-9);try{const r=await fetch('/api/chat',{method:'POST',headers:{'Content-Type':'application/json',Authorization:'Bearer '+token},body:JSON.stringify({messages:pending,...(useSummary?{analysis:{consent:true,familyId:fid,month,...(range?{range}:{})}}:{})})});const d=await r.json().catch(()=>({error:'AI endpoint returned an unexpected response (HTTP '+r.status+').'}));if(turn!==epoch||identity()!==owner||requestScope!==identity()+'|'+fid+'|'+month+reportAiScope())return;if(!r.ok)throw Error(d.error||'Assistant unavailable.');messages=useSummary?[]:[...pending,{role:'assistant',content:d.reply}].slice(-8);bubble('assistant',d.reply);status.textContent='';}catch(err){if(turn===epoch)status.textContent=err.message||'Unable to connect.'}finally{if(turn===epoch){busy=false;submit.disabled=false;}}};
})();

function cloudEmailPanel(){return `<div class="card"><h2>Daily cloud email reminders</h2><p class="muted">Optional account-wide reminders at approximately 8:17 AM Dubai time. Email contains no names, balances or amounts. Uses your verified account email; applies to all accessible workspaces and all reminder categories. Local snoozes do not affect email. Push settings are separate below.</p><button id="cloudEmailLoad" class="secondary">Load email settings</button><div id="cloudEmailState" role="status"></div></div>`;}
function bindCloudEmail(){const b=$('#cloudEmailLoad'),out=$('#cloudEmailState');if(!b||!out)return;const uid=session?.user?.id;const valid=()=>session?.user?.id===uid&&mfaGate==='ready'&&out.isConnected;const load=async()=>{b.disabled=true;try{const p=check(await db.from('notification_email_preferences').select('enabled').eq('user_id',uid).maybeSingle());const h=check(await db.from('notification_email_delivery').select('delivery_day,status').eq('user_id',uid).order('delivery_day',{ascending:false}).limit(5));if(!valid())return;out.innerHTML=`<p>Email reminders: <b>${p?.enabled?'Enabled':'Disabled'}</b></p><button id="cloudEmailToggle">${p?.enabled?'Disable':'Enable'} daily email</button><p class="muted">Recent delivery attempts</p>${h.map(x=>`<p>${esc(x.delivery_day)} · ${esc(x.status)}</p>`).join('')||'<p>No delivery attempts yet.</p>'}`;$('#cloudEmailToggle').onclick=async()=>{if(!valid())return;const t=$('#cloudEmailToggle');t.disabled=true;try{if(!p?.enabled&&!confirm('Enable generic daily reminder emails to your verified account email for all your accessible workspaces?'))return;check(p?await db.from('notification_email_preferences').update({enabled:!p.enabled}).eq('user_id',uid):await db.from('notification_email_preferences').insert({user_id:uid,enabled:true}));if(valid())await load();}catch(e){if(valid())out.textContent='Could not save email settings.';}finally{t.disabled=false;}};}catch(e){if(valid())out.textContent='Email settings unavailable. Check database migration and login.';}finally{b.disabled=false;}};b.onclick=load;}

// Public VAPID key only. Replace placeholder before deployment.
const FB_PUSH_PUBLIC_KEY =  'BHXncjAa5osAUi_oZdTUZvwVW6yOJ5YfRi6XKESfgqdewzOilR-SlwI6Wj2cYzMVX9V6dOjkgd5Oes0lvnWfEHw';
function cloudPushPanel(){return `<div class="card"><h2>Web Push notification settings</h2><p class="muted">Manage this browser only. Generic messages may appear on the lock screen even after sign-out. Disable before sharing this device. Automatic delivery is currently limited to the pilot account; hourly scheduling is not active yet. At most one automatic notification per Dubai calendar day. Manual test messages are separate.</p><p id="pushState" role="status" aria-live="polite">Checking this device…</p><button id="pushEnable" disabled>Enable this device</button> <button id="pushDisable" class="secondary" disabled>Disable this device</button><p><label><input id="pushAutomatic" type="checkbox" disabled> Automatic financial reminders on this device</label></p><button id="pushRefresh" class="secondary">Refresh device status</button></div>`;}
function bindCloudPush(){
 const a=$('#pushEnable'),b=$('#pushDisable'),out=$('#pushState'),toggle=$('#pushAutomatic'),refresh=$('#pushRefresh');
 if(!a||!b||!out||!toggle||!refresh)return;
 const uid=session?.user?.id;
 const valid=()=>!demo&&!!uid&&session?.user?.id===uid&&mfaGate==='ready'&&out.isConnected;
 const supported=()=>('serviceWorker' in navigator&&'PushManager' in window&&'Notification' in window);
 const say=t=>{if(valid())out.textContent=t};
 const lock=()=>{a.disabled=b.disabled=toggle.disabled=refresh.disabled=true};
 let busy=false;
 if(!valid()||!supported()){out.textContent='Web Push requires a signed-in supported browser. On iOS use an installed Home Screen web app.';lock();return;}
 async function registration(){const reg=await navigator.serviceWorker.getRegistration();if(!reg?.active)throw Error('Service worker not active');return reg;}
 async function current(){const reg=await registration();const sub=await reg.pushManager.getSubscription();if(!valid())throw Error('Session changed');const row=sub?check(await db.from('notification_push_devices').select('automatic_enabled').eq('user_id',uid).eq('endpoint',sub.endpoint).maybeSingle()):null;if(!valid())throw Error('Session changed');return {reg,sub,row};}
 async function load(message){lock();try{const {sub,row}=await current();if(!valid())return;toggle.checked=!!row?.automatic_enabled;toggle.disabled=!row||Notification.permission!=='granted';a.disabled=!!row||Notification.permission==='denied';b.disabled=!sub;const state=row?'Device registered. Automatic reminders: '+(row.automatic_enabled?'Enabled':'Disabled')+'.':sub?'Browser subscription exists but is not registered to this account.':'This device is not registered.';say(state+(Notification.permission==='denied'?' Browser notifications are blocked.':'')+(message?' '+message:''));}catch(e){say('Could not verify device settings. Check your login, migration and browser service worker.');}finally{if(valid())refresh.disabled=false;}}
 async function run(fn){if(busy||!valid())return;busy=true;lock();let message='';try{message=await fn()||'';}catch(e){message='Change could not be confirmed. Refresh and verify before relying on these settings.';}finally{if(valid())await load(message);busy=false;}}
 refresh.onclick=()=>run(async()=>{});
 a.onclick=()=>run(async()=>{if(!/^[A-Za-z0-9_-]{87}$/.test(FB_PUSH_PUBLIC_KEY))throw Error('Public key not configured');const permission=await Notification.requestPermission();if(permission!=='granted'||!valid())throw Error('Permission not granted');const {reg,sub:existing,row}=await current();if(row)return;const sub=existing||await reg.pushManager.subscribe({userVisibleOnly:true,applicationServerKey:Uint8Array.from(atob(FB_PUSH_PUBLIC_KEY.replace(/-/g,'+').replace(/_/g,'/')+'='),c=>c.charCodeAt(0))});if(!valid())throw Error('Session changed');const j=sub.toJSON();check(await db.from('notification_push_devices').insert({user_id:uid,endpoint:j.endpoint,p256dh:j.keys.p256dh,auth:j.keys.auth}));return 'Registration saved. Automatic reminders require separate opt-in.';});
 b.onclick=()=>run(async()=>{const {sub,row}=await current();if(!sub)return;if(row){const removed=check(await db.from('notification_push_devices').delete().eq('endpoint',sub.endpoint).eq('user_id',uid).select('endpoint'));if(removed.length!==1)throw Error('Device removal not confirmed');}if(!valid())throw Error('Session changed');if(!await sub.unsubscribe())throw Error('Unsubscribe not confirmed');return 'Browser subscription disabled.';});
 toggle.onchange=()=>{const enabled=toggle.checked;run(async()=>{const {sub,row}=await current();if(!sub||!row||Notification.permission!=='granted')throw Error('No registered device');if(enabled&&!confirm('Enable generic automatic reminders on this personal browser? Messages may appear after sign-out. Automatic delivery is currently limited to the pilot account.'))return 'No change saved.';if(!valid())throw Error('Session changed');const updated=check(await db.from('notification_push_devices').update({automatic_enabled:enabled}).eq('user_id',uid).eq('endpoint',sub.endpoint).select('automatic_enabled').single());if(updated.automatic_enabled!==enabled)throw Error('Preference not confirmed');return 'Preference saved.';});};
 run(async()=>{});
}
