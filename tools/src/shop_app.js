/* Red Apple Distribution - shop behaviour (one file for every shop page).
   Data logic (quote cart, units, 10 box minimum, forms, Supabase accounts, admin, quote summary) is carried over from the
   previous shop runtime. Presentation is new: pages are pre-rendered by tools/build_shop.py and this file enhances them. */
(function(){
'use strict';
const MAIN=()=>document.getElementById('main');
const THR={contact:20000,subscribe:20000,review:30000};
const P=window.PRODUCTS||[],PICKS=window.PICKS||{},AL=window.ALIASES||{},byId=id=>P.find(p=>p.id==id)||P.find(p=>p.id==AL[id]);
const CATS={vapes:'Vapes',flower:'Flower',hydroxys:'Hydroxy','pre-rolls':'Pre-Rolls',edibles:'Edibles',kratom:'Kratom',shrooms:'Shrooms','smoke-accessories':'Smoke Accessories'};
const TITLES={vapes:'Vapes',flower:'Flower',hydroxys:'Hydroxys','pre-rolls':'Pre-Rolls',edibles:'Edibles',kratom:'Kratom',shrooms:'Shrooms','smoke-accessories':'Smoke Accessories',all:'All products',new:'New arrivals',trending:'Trending'};
const $=(s,r=document)=>r.querySelector(s),$$=(s,r=document)=>[...r.querySelectorAll(s)];
const ld=(k,d)=>{try{return JSON.parse(localStorage.getItem(k))??d}catch(e){return d}},sv=(k,v)=>{try{localStorage.setItem(k,JSON.stringify(v))}catch(e){}if(k==='ra_cart'){try{cartChanged()}catch(e){}}};
const CFG=window.RA_CONFIG||{};const REVS=()=>(window.REVIEWS||[]).filter(r=>r&&r.text);
let cart=ld('ra_cart',{}),vis=12,state={},qdone='',lastSent=null;
const priceTxt=p=>CFG.showPrices?m0(p.p):'Get a quote';
const esc=t=>String(t==null?'':t).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const emailOK=v=>/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v),phoneOK=v=>v.replace(/\D/g,'').length>=10;
const SENT_AT={};
async function send(type,data){if(Date.now()-(SENT_AT[type]||0)<8000)return true;SENT_AT[type]=Date.now();const SUBJ={quote:'New QUOTE request',contact:'New contact message',subscribe:'New newsletter sign-up',review:'New customer REVIEW (to approve)'};
 const payload=lastSent=Object.assign({_subject:(SUBJ[type]||'New website lead')+' - Red Apple Distribution',_template:'table',_captcha:'false',_honey:'',type,site:'redappledistribution.com',submitted_at:new Date().toISOString()},data,type==='quote'?acctInfo():{});
 const viaBackup=async()=>{if(!CFG.backupEndpoint)return false;try{const b=Object.assign({},payload,{_subject:payload._subject});const r=await fetch(CFG.backupEndpoint,{method:'POST',headers:{'Content-Type':'application/json',Accept:'application/json'},body:JSON.stringify(b)});return r.ok}catch(e){return false}};
 if(CFG.endpoint){try{const r=await fetch(CFG.endpoint,{method:'POST',headers:{'Content-Type':'application/json',Accept:'application/json'},body:JSON.stringify(payload)});if(!r.ok)return await viaBackup();const j=await r.json().catch(()=>null);return (!!j&&(j.success===true||j.success==='true'))||await viaBackup()}catch(e){return await viaBackup()}}
 const q=ld('ra_outbox',[]);q.push(payload);sv('ra_outbox',q);return true}
// simple client throttle for contact, subscribe and review (the server-side honeypot is the _honey field)
function throttled(kind){const k='ra_thr_'+kind,now=Date.now();let last=0;try{last=+localStorage.getItem(k)||0}catch(e){}if(now-last<(THR[kind]||0))return true;try{localStorage.setItem(k,String(now))}catch(e){}return false}
// ---- hand-typed items (from agent quotes): the cart key carries the item itself, so it survives sign-in, sync and reload
const CXU=['piece','box','case','pack','carton','unit'],cxUL=u=>String(u||'unit').replace(/^./,c=>c.toUpperCase()),cxPl=(u,q)=>q===1?u:(u==='box'?'boxes':u+'s');
const cxEnc=o=>'c:'+btoa(unescape(encodeURIComponent(JSON.stringify(o)))).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'');
const cxDec=s=>{try{return JSON.parse(decodeURIComponent(escape(atob(s.replace(/-/g,'+').replace(/_/g,'/')))))}catch(e){return null}};
const cxMake=(it,un)=>cxEnc({n:String(it.n||'').slice(0,140),b:String(it.b||'').slice(0,60),c:String(it.c||'').slice(0,40),v:String(it.v||'').slice(0,80)})+'|'+(CXU.includes(un)?un:'unit');
function cxOf(k){k=String(k);if(k.slice(0,2)!=='c:')return null;const i=k.lastIndexOf('|'),o=cxDec(k.slice(2,i<0?undefined:i));if(!o||!String(o.n||'').trim())return null;const un=i<0?'unit':k.slice(i+1);return{n:String(o.n),b:String(o.b||''),c:String(o.c||''),v:String(o.v||''),un:CXU.includes(un)?un:'unit'}}
const cxLine=(x,q)=>cxUL(x.un)+' - '+q+' '+cxPl(x.un,q);
const isLine=k=>!!cxOf(k)||!!byId(ck(k).id);
const boxes=()=>Object.keys(cart).reduce((a,k)=>{const x=cxOf(k);if(x)return a+(x.un==='box'?cart[k]:0);const q=ck(k),p=byId(q.id);return p?a+cart[k]*factor(p,q.un):a},0);
const ck=k=>{k=String(k);let un='box';const m=/\|(piece|box|case)$/.exec(k);if(m){un=m[1];k=k.slice(0,m.index)}const i=k.indexOf('~');return {id:+(i<0?k:k.slice(0,i)),fl:i<0?'':k.slice(i+1),un}};const unit=p=>p.p;const HB='Check brand',bd=p=>p.b===HB?'':p.b;
const m2=n=>'$'+(Math.round(n*100)/100).toFixed(2),m0=n=>'$'+(Number.isInteger(n)?n:n.toFixed(2));
const dk=n=>{const m=/(\d+(?:\.\d+)?)\s*k\s*puffs?/i.exec(n)||/\b(\d+(?:\.\d+)?)\s*k\b/i.exec(n);return m?+m[1]:0};
const dSize=n=>{const m=/(\d+(?:\.\d+)?)\s*(ml|gm|g|mg)\b/i.exec(n);return m?m[1]+(m[2].toLowerCase()==='gm'?'g':m[2].toLowerCase()):''};
const dPack=n=>{const m=/(\d+)\s*(?:pc|pcs|ct)\s*\/?\s*box/i.exec(n);return m?m[1]+' per box':''};
const dList=a=>a.length<2?a.join(''):a.slice(0,-1).join(', ')+' and '+a[a.length-1];
const prodDesc=p=>{const sp=[];const k=dk(p.n);if(k)sp.push(k+'K puffs');const z=dSize(p.n);if(z)sp.push(z+' size');const pk=dPack(p.n);if(pk)sp.push(pk);if(p.f&&p.f.length)sp.push(p.f.length+(p.f.length===1?' flavor':' flavors')+' listed');return (bd(p)||'Wholesale')+' product in our '+p.c+' category'+(sp.length?', '+dList(sp):'')+'; wholesale for US retailers, 21+ only, get a quote for bulk terms.'};
const brandDesc=(b,l)=>{const cs=[...new Set(l.map(x=>x.c))];const mk=Math.max(0,...l.map(x=>dk(x.n)));const fl=new Set(l.flatMap(x=>(x.f||[]).map(y=>y.toLowerCase()))).size;const bits=[];if(mk)bits.push('puff counts up to '+mk+'K');if(fl)bits.push(fl+(fl===1?' flavor':' flavors')+' listed');return b+': '+l.length+(l.length===1?' product':' products')+' in '+dList(cs)+(bits.length?', with '+dList(bits):'')+'. Wholesale for US retailers, 21+ only; get a quote for bulk terms.'};
const strip=(p)=>p.dn||p.n.replace(/[\u2013\u2014]/g,'-').replace(new RegExp('^'+p.b.replace(/[.*+?^${}()|[\]\\]/g,'\\$&')+'[\\s-]*','i'),'')||p.n;
function toast(t){const e=document.createElement('div');e.className='toast';e.setAttribute('role','status');e.textContent=t;document.body.appendChild(e);setTimeout(()=>e.remove(),2200)}
function add(id,n){cart[id]=(cart[id]||0)+n;if(cart[id]<1)delete cart[id];sv('ra_cart',cart);refresh()}
function slugOf(p){return Object.keys(CATS).find(k=>CATS[k]===p.c)}
function list(slug,q){let l;if(slug==='all')l=P;else if(slug==='new'||slug==='trending')l=(PICKS[slug]||[]).map(byId).filter(Boolean);else l=P.filter(p=>slugOf(p)===slug);if(q){q=q.toLowerCase();l=P.filter(p=>(p.n+' | '+p.b+' | '+(p.dn||'')+' | '+p.b+' '+(p.dn||'')).replace(/[\u2013\u2014]/g,'-').toLowerCase().includes(q))}return l}
const flList=p=>{const seen={},o=[];((p&&p.f)||[]).forEach(f=>{const n=String(f).trim(),k=n.toLowerCase();if(n&&!seen[k]){seen[k]=1;o.push(n)}});return o};
const flImg=(p,n)=>{const m=(window.FLAVOR_IMAGES||{})[p.id];return(m&&m[n])||''};
const reduceMo=()=>{try{return matchMedia('(prefers-reduced-motion: reduce)').matches}catch(e){return false}};
// ---- order units: Piece / Box / Case, 10-box minimum (non-blocking). Source: units_runtime.js (spliced in by patch_runtime.py)
const MINB=10,UN={piece:'Piece',box:'Box',case:'Case'};
const unitsOf=p=>{if(p.po)return['piece'];const o=[];if(p.ppb>0)o.push('piece');o.push('box');if(p.bpc>0)o.push('case');return o};
const defUnit=p=>unitsOf(p).includes('box')?'box':unitsOf(p)[0];
const factor=(p,u)=>u==='piece'?(p.ppb>0?1/p.ppb:0):u==='case'?(p.bpc>0?+p.bpc:1):1;
const fb=n=>String(Math.round(n*10)/10);
const mk=(id,fl,un)=>id+(fl?'~'+fl:'')+'|'+un;
const altOf=p=>(bd(p)?bd(p)+' ':'')+strip(p);
const wd=(u,n)=>u==='box'?(n===1?'box':'boxes'):u==='piece'?(n===1?'piece':'pieces'):(n===1?'case':'cases');
const bw=x=>x>1?'boxes':'box';
const curUnit=p=>unitsOf(p).includes(state.un)?state.un:defUnit(p);
// item-level minimum (sheet MOQ): p.mq in p.mu ('box' | 'piece'); 1 when the item has none
const minQty=(p,u)=>{if(!(p.mq>0))return 1;if(p.mu==='piece')return u==='piece'?p.mq:1;if(u==='box')return p.mq;if(u==='piece')return Math.ceil(p.mq*(p.ppb||1));if(u==='case')return Math.max(1,Math.ceil(p.mq/(p.bpc||1)));return 1};
const minText=(p,u)=>{if(!(p.mq>0))return '';const n=minQty(p,u);if(p.mu==='piece')return 'Sold in minimum '+p.mq+' pieces';return 'Sold in minimum '+n+' '+wd(u,n)+(u==='box'?'':' ('+p.mq+' boxes)')};
const _mq=()=>{const p=byId(state.id);return p?minQty(p,curUnit(p)):1};
const safeN=p=>{let t=p.n.replace(/[\u2013\u2014]/g,'-');if(!CFG.showPrices)t=t.replace(/\s*-?\s*pre[\s-]*priced?\s*-?\s*\$?\s*\d+(?:\.\d+)?/ig,'');t=t.replace(/\(?\s*texas\s+compl\w+\s*\)?\.?/ig,'');return t.replace(/\s+/g,' ').trim()};
function migrateCart(){const n={};let ch=false;Object.keys(cart).forEach(k=>{if(cxOf(k)){const v0=Math.floor(+cart[k]);if(v0>=1)n[k]=Math.min(9999,(n[k]||0)+v0);else ch=true;return}const q=ck(k),p=byId(q.id),v=Math.floor(+cart[k]);if(!p||!(v>=1)){ch=true;return}let un=q.un;if(!unitsOf(p).includes(un)){un=defUnit(p);ch=true}const nk=mk(p.id,q.fl,un);if(nk!==k)ch=true;let vv=(n[nk]||0)+v;if(vv<minQty(p,un)){vv=minQty(p,un);ch=true}n[nk]=Math.min(9999,vv)});cart=n;if(ch)sv('ra_cart',cart)}
function unitLine(p,un,q){const bx=q*factor(p,un);return UN[un]+' - '+q+' '+wd(un,q)+(un==='box'||!(bx>0)?'':' = '+fb(bx)+' '+bw(Math.round(bx*10)/10))}
function obText(p,un,q){if(un==='piece'&&!(p.ppb>0))return 'Sold by the piece. The box size is not stated, so pieces are not counted toward the 10-box minimum.';if(un==='piece')return q+' '+wd('piece',q)+' = '+fb(q/p.ppb)+' '+bw(Math.round(q/p.ppb*10)/10)+'. 1 box = '+p.ppb+' pieces.';
 if(un==='case')return (q===1?'':q+' cases = '+fb(q*p.bpc)+' '+bw(Math.round(q*p.bpc*10)/10)+'. ')+'1 case = '+p.bpc+' boxes'+(p.ppb>0?' ('+Math.round(p.bpc*p.ppb)+' pieces)':'')+'.';
 const r=[];if(p.ppb>0)r.push('1 box = '+p.ppb+' pieces.');if(p.bpc>0)r.push('1 case = '+p.bpc+' boxes.');return r.length?r.join(' '):'Sold by the box. Quantity is counted in boxes.'}
function qMin(pg,n){const t=Math.round(n*10)/10;$$('[data-f=q-bar]',pg).forEach(e=>{e.style.width=Math.min(100,t/MINB*100)+'%'});$$('[data-qmin]',pg).forEach(e=>{e.classList.toggle('is-ok',t>=MINB);e.setAttribute('data-n',String(t))});
 $$('[data-f=q-minmsg]',pg).forEach(e=>{if(t>=MINB){e.textContent='Minimum reached.';e.className='rq-min-msg ok'}else if(t>0){const m=Math.round((MINB-t)*10)/10;e.textContent='Add '+fb(m)+' more '+bw(m)+' to reach the 10-box minimum. You can still send a smaller quote.';e.className='rq-min-msg warn'}else{e.textContent='Minimum order: 10 boxes across your quote. Smaller quotes can still be requested.';e.className='rq-min-msg'}})}
const prodDesc2=p=>{const fl=flList(p),f=(p.df||[]).slice();if(p.ppb>0)f.push(p.ppb+' pieces per box');if(fl.length)f.push(fl.length+(fl.length===1?' flavor':' flavors')+' to choose from');
 return strip(p)+(bd(p)?' from '+bd(p):'')+', in our '+p.c+' range.'+(f.length?' Details: '+dList(f)+'.':'')+(p.nt&&p.nt.length?' '+p.nt.map(x=>x+'.').join(' '):'')+' Wholesale for US retailers, 21+ only. Get a quote for bulk terms.'};
migrateCart();
// ---- optional retailer accounts. Source: auth_runtime.js (spliced in by patch_runtime.py). No library: direct fetch to Supabase Auth (GoTrue) and PostgREST.
// Guests are untouched: nothing here runs a network call unless a session exists or a visitor submits an account form.
const AUTHC=window.RA_AUTH||{};
let RECOV=/[#&](access_token|error_code|error|error_description|type)=/.test(location.hash)?location.hash:'';
const LOCALH=/^(localhost|127\.0\.0\.1|\[::1\])$/.test(location.hostname);
let MOCK=false;
try{if(/[?&]authmock=1/.test(location.search))sessionStorage.setItem('ra_authmock','1');MOCK=sessionStorage.getItem('ra_authmock')==='1'&&(!AUTHC.url||LOCALH)}catch(e){}
let MOCKC=false;try{if(MOCK){if(/[?&]confirm=1/.test(location.search))sessionStorage.setItem('ra_authmock_confirm','1');MOCKC=sessionStorage.getItem('ra_authmock_confirm')==='1'}}catch(e){}
const AUTH_ON=MOCK||!!(AUTHC.url&&AUTHC.anonKey);
const ADMINS=['gaurav@redappledistro.com','sales@redappledistro.com','ayesha@redappledistro.com','gurpreet@redappledistro.com','kabir@redappledistro.com','lisa@redappledistro.com','sapnameena@redappledistro.com'];
const STATES_US=["Alabama", "Alaska", "Arizona", "Arkansas", "California", "Colorado", "Connecticut", "Delaware", "District of Columbia", "Florida", "Georgia", "Hawaii", "Idaho", "Illinois", "Indiana", "Iowa", "Kansas", "Kentucky", "Louisiana", "Maine", "Maryland", "Massachusetts", "Michigan", "Minnesota", "Mississippi", "Missouri", "Montana", "Nebraska", "Nevada", "New Hampshire", "New Jersey", "New Mexico", "New York", "North Carolina", "North Dakota", "Ohio", "Oklahoma", "Oregon", "Pennsylvania", "Rhode Island", "South Carolina", "South Dakota", "Tennessee", "Texas", "Utah", "Vermont", "Virginia", "Washington", "West Virginia", "Wisconsin", "Wyoming"];
const PAYS=['Zelle','ACH/bank transfer','Wire','Check','Net terms request','Other'];
const SK='ra_auth';
let SESS=ld(SK,null),PROF=null,WELCOME=false,UIDN=0;
if(SESS&&!(SESS.user&&SESS.user.id&&SESS.access_token))SESS=null;
if(SESS&&(SESS.access_token==='mock')!==MOCK)SESS=null;
if(!SESS){try{localStorage.removeItem('ra_auth_name')}catch(e){}}
if(!AUTH_ON)SESS=null;
const nowS=()=>Math.floor(Date.now()/1000);
function saveSess(s){SESS=s;if(s)sv(SK,s);else{try{localStorage.removeItem(SK)}catch(e){}}}
function setSession(j){saveSess({access_token:j.access_token,refresh_token:j.refresh_token||'',expires_at:j.expires_at||nowS()+(j.expires_in||3600),user:{id:j.user.id,email:String(j.user.email||'').toLowerCase()}})}
class AErr extends Error{constructor(m,code,status){super(m);this.code=code||'';this.status=status||0}}

// ---- remote backend (Supabase REST)
async function raw(path,o){o=o||{};const h=Object.assign({apikey:AUTHC.anonKey,'Content-Type':'application/json'},o.headers||{});if(o.token)h.Authorization='Bearer '+o.token;else if(/^eyJ/.test(String(AUTHC.anonKey)))h.Authorization='Bearer '+AUTHC.anonKey; // publishable keys (sb_publishable_) go in apikey only
 let r;try{r=await fetch(String(AUTHC.url).replace(/\/+$/,'')+path,{method:o.method||'GET',headers:h,body:o.body==null?undefined:JSON.stringify(o.body),keepalive:!!o.keepalive})}catch(e){throw new AErr('network','network',0)}
 let j=null;const t=await r.text();try{j=t?JSON.parse(t):null}catch(e){}
 if(!r.ok){const m=(j&&(j.msg||j.message||j.error_description||j.error))||('HTTP '+r.status);throw new AErr(String(m),String((j&&(j.error_code||j.code))||''),r.status)}
 return j}
// ---- bot check (Cloudflare Turnstile). Leave TS_KEY empty to keep it off; paste the public site key to switch it on.
const TS_KEY='';
let tsLoad=null;
function tsToken(){if(!TS_KEY)return Promise.resolve(undefined);
 if(!tsLoad)tsLoad=new Promise((res,rej)=>{const s=document.createElement('script');s.src='https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';s.async=true;s.onload=res;s.onerror=()=>{tsLoad=null;rej(new AErr('network','network',0))};document.head.appendChild(s)});
 return tsLoad.then(()=>new Promise((res,rej)=>{const d=document.createElement('div');d.style.cssText='position:fixed;left:50%;bottom:24px;transform:translateX(-50%);z-index:99999';document.body.appendChild(d);let id;
  const done=(f,v)=>{try{window.turnstile.remove(id)}catch(e){}d.remove();f(v)};
  const fail=()=>done(rej,new AErr('We could not verify you are human. Please try again.','captcha_failed',400));
  id=window.turnstile.render(d,{sitekey:TS_KEY,appearance:'interaction-only',callback:t=>done(res,t),'error-callback':fail,'timeout-callback':fail})}))}
async function withCaptcha(body){const t=await tsToken();if(t)body.gotrue_meta_security={captcha_token:t};return body}
let refreshing=null;
function refreshSess(){if(refreshing)return refreshing;const s=SESS;refreshing=(async()=>{try{const j=await raw('/auth/v1/token?grant_type=refresh_token',{method:'POST',body:{refresh_token:s.refresh_token}});setSession(j);return true}catch(e){if(e.status>=400&&e.status<500){saveSess(null);PROF=null;acctNav()}return false}finally{refreshing=null}})();return refreshing}
async function tok(){if(!SESS)throw new AErr('signed out','signed_out',401);if(SESS.expires_at-nowS()<60){const ok=await refreshSess();if(!SESS)throw new AErr('signed out','signed_out',401);if(!ok)throw new AErr('network','network',0)}return SESS.access_token}
async function authed(path,o){o=o||{};const t=await tok();try{return await raw(path,Object.assign({},o,{token:t}))}catch(e){if(e.status===401&&SESS&&!o._r){if(await refreshSess()&&SESS)return raw(path,Object.assign({},o,{token:SESS.access_token}));}throw e}}
const PF=['name','shop','phone','whatsapp','state','requirements','payment_pref','address'];
const pick=(o,ks)=>{const r={};ks.forEach(k=>{r[k]=o[k]==null?'':o[k]});return r};
const remoteB={
 async createAccountFor(email,password,data){await raw('/auth/v1/signup?redirect_to='+encodeURIComponent(location.origin+'/shop/account/signin'),{method:'POST',body:await withCaptcha({email,password,data})});return{ok:true}},
 async signUp(email,password,data){const j=await raw('/auth/v1/signup?redirect_to='+encodeURIComponent(location.origin+'/shop/account/signin'),{method:'POST',body:await withCaptcha({email,password,data})});if(j&&j.access_token&&j.user){setSession(j);return{ok:true}}return{ok:true,confirm:true}},
 async signIn(email,password){const j=await raw('/auth/v1/token?grant_type=password',{method:'POST',body:await withCaptcha({email,password})});setSession(j)},
 async signOut(){try{if(SESS)await raw('/auth/v1/logout',{method:'POST',token:SESS.access_token})}catch(e){}},
 async recover(email){await raw('/auth/v1/recover?redirect_to='+encodeURIComponent(location.origin+'/shop/account/signin'),{method:'POST',body:await withCaptcha({email})})},
 async setPassword(password,token){return raw('/auth/v1/user',{method:'PUT',token,body:{password}})},
 async resend(email){await raw('/auth/v1/resend?redirect_to='+encodeURIComponent(location.origin+'/shop/account/signin'),{method:'POST',body:{type:'signup',email}})},
 async userFromToken(token){const u=await raw('/auth/v1/user',{token});return{id:u.id,email:String(u.email||'').toLowerCase()}},
 async getProfile(){const r=await authed('/rest/v1/profiles?id=eq.'+encodeURIComponent(SESS.user.id)+'&select=*');return r&&r[0]||null},
 async updateProfile(f){const r=await authed('/rest/v1/profiles?id=eq.'+encodeURIComponent(SESS.user.id),{method:'PATCH',headers:{Prefer:'return=representation'},body:pick(f,PF)});return r&&r[0]||null},
 async getCart(){const r=await authed('/rest/v1/carts?user_id=eq.'+encodeURIComponent(SESS.user.id)+'&select=cart,updated_at');return r&&r[0]||null},
 async saveCart(c,keep){const ts=new Date().toISOString();await authed('/rest/v1/carts?on_conflict=user_id',{method:'POST',keepalive:keep,headers:{Prefer:'resolution=merge-duplicates,return=minimal'},body:{user_id:SESS.user.id,cart:c,updated_at:ts}});return ts},
 async listQuotes(){return authed('/rest/v1/quotes?user_id=eq.'+encodeURIComponent(SESS.user.id)+'&select=id,payload,total_boxes,created_at,confirmed_at&order=created_at.desc&limit=50')},
 async saveQuote(payload,total){const r=await authed('/rest/v1/quotes',{method:'POST',headers:{Prefer:'return=representation'},body:{user_id:SESS.user.id,payload,total_boxes:total}});return r&&r[0]||null},
 async saveQuoteFor(uid,payload,total){const r=await authed('/rest/v1/quotes',{method:'POST',headers:{Prefer:'return=representation'},body:{user_id:uid,payload,total_boxes:total}});return r&&r[0]||null},
 async updateQuote(id,payload,total){const r=await authed('/rest/v1/quotes?id=eq.'+encodeURIComponent(id),{method:'PATCH',headers:{Prefer:'return=representation'},body:{payload,total_boxes:total}});if(!r||!r.length)throw new AErr('not allowed','42501',403);return r[0]},
 async cancelQuote(id,payload){const r=await authed('/rest/v1/quotes?id=eq.'+encodeURIComponent(id),{method:'PATCH',headers:{Prefer:'return=representation'},body:{payload,replied_at:null}});if(!r||!r.length)throw new AErr('not allowed','42501',403);return r[0]},
 async listAllQuotes(){return authed('/rest/v1/quotes?select=id,share_token,replied_at,confirmed_at,confirmed_by,created_at,total_boxes,payload,user_id&order=created_at.desc&limit=500')},
 async listGuestQuotes(){return authed('/rest/v1/guest_quotes?select=id,created_at,ref,total_boxes,payload,replied_at,confirmed_at,confirmed_by&order=created_at.desc&limit=500')},
 async updateGuest(id,payload){const r=await authed('/rest/v1/guest_quotes?id=eq.'+encodeURIComponent(id),{method:'PATCH',headers:{Prefer:'return=representation'},body:{payload}});if(!r||!r.length)throw new AErr('not allowed','42501',403);return r[0]},
 async markGuestReplied(id){const r=await authed('/rest/v1/guest_quotes?id=eq.'+encodeURIComponent(id),{method:'PATCH',headers:{Prefer:'return=representation'},body:{replied_at:new Date().toISOString(),replied_by:SESS.user.email}});return r&&r[0]||null},
 async markReplied(id){const r=await authed('/rest/v1/quotes?id=eq.'+encodeURIComponent(id),{method:'PATCH',headers:{Prefer:'return=representation'},body:{replied_at:new Date().toISOString()}});if(!r||!r.length)throw new AErr('not allowed','42501',403);return r[0]},
 async sendConfirmation(kind,id,subject,body,guest){return authed('/functions/v1/send-confirmation',{method:'POST',body:guest?{kind,id,subject,body,guest:true}:{kind,id,subject,body}})},
 async uploadInvoice(uid,qid,file){const t=await tok(),path=uid+'/'+qid+'-'+Date.now()+'.pdf';let r;try{r=await fetch(String(AUTHC.url).replace(/\/+$/,'')+'/storage/v1/object/invoices/'+path,{method:'POST',headers:{apikey:AUTHC.anonKey,Authorization:'Bearer '+t,'Content-Type':'application/pdf','x-upsert':'true'},body:file})}catch(e){throw new AErr('network','network',0)}
  if(!r.ok){let m='';try{m=(await r.json()).message||''}catch(e){}throw new AErr(m||'upload failed','storage',r.status)}return path},
 async invoiceUrl(path,name,view){const j=await authed('/storage/v1/object/sign/invoices/'+String(path).split('/').map(encodeURIComponent).join('/'),{method:'POST',body:{expiresIn:120}});if(!j||!j.signedURL)throw new AErr('no link','storage',404);return String(AUTHC.url).replace(/\/+$/,'')+'/storage/v1'+j.signedURL+(view?'':'&download='+encodeURIComponent(name||'invoice.pdf'))},
 async removeInvoice(path){try{await authed('/storage/v1/object/invoices/'+String(path).split('/').map(encodeURIComponent).join('/'),{method:'DELETE'})}catch(e){}},
 async uploadDoc(qid,kind,file){const t=await tok(),path=qid+'/'+kind+'-'+Date.now()+'-'+Math.random().toString(36).slice(2,6)+'.'+docExt(file);let r;try{r=await fetch(String(AUTHC.url).replace(/\/+$/,'')+'/storage/v1/object/quote-docs/'+path,{method:'POST',headers:{apikey:AUTHC.anonKey,Authorization:'Bearer '+t,'Content-Type':file.type||'application/octet-stream'},body:file})}catch(e){throw new AErr('network','network',0)}
  if(!r.ok){let m='';try{m=(await r.json()).message||''}catch(e){}throw new AErr(m||'upload failed','storage',r.status)}return path},
 async docUrl(path){const j=await authed('/storage/v1/object/sign/quote-docs/'+String(path).split('/').map(encodeURIComponent).join('/'),{method:'POST',body:{expiresIn:600}});if(!j||!j.signedURL)throw new AErr('no link','storage',404);return String(AUTHC.url).replace(/\/+$/,'')+'/storage/v1'+j.signedURL},
 async removeDoc(path){try{await authed('/storage/v1/object/quote-docs/'+String(path).split('/').map(encodeURIComponent).join('/'),{method:'DELETE'})}catch(e){}},
 async backdateAccount(email,iso){const r=await authed('/rest/v1/profiles?email=eq.'+encodeURIComponent(email)+'&select=id');if(!r||!r.length)throw new AErr('not found','404',404);const u=await authed('/rest/v1/profiles?id=eq.'+encodeURIComponent(r[0].id),{method:'PATCH',headers:{Prefer:'return=representation'},body:{created_at:iso}});if(!u||!u.length)throw new AErr('not allowed','42501',403);return u[0]},
 async getSummary(t){return raw('/rest/v1/rpc/get_quote_summary',{method:'POST',body:{t}})},
 async agentAccounts(body){return authed('/functions/v1/agent-account',{method:'POST',body})},
 async listProfiles(){return authed('/rest/v1/profiles?select=*&order=created_at.desc&limit=1000')},
 async setStatus(id,status){const r=await authed('/rest/v1/profiles?id=eq.'+encodeURIComponent(id),{method:'PATCH',headers:{Prefer:'return=representation'},body:{status}});if(!r||!r.length)throw new AErr('not allowed','42501',403);return r[0]}
};
// ---- mock backend (?authmock=1, localhost or when no backend is configured): everything lives in localStorage key ra_mock_db
const cLink=e=>location.origin+'/shop/account/signin?authmock=1&confirm=1#access_token=mockconfirm.'+encodeURIComponent(e)+'&refresh_token=mock&expires_in=3600&type=signup';
const mockB=(()=>{const L=()=>ld('ra_mock_db',{users:{},carts:{},quotes:[],mail:[]}),S=d=>sv('ra_mock_db',d),W=()=>new Promise(r=>setTimeout(r,120));
 const need=()=>{if(!SESS)throw new AErr('signed out','signed_out',401)},adm=()=>{need();if(!ADMINS.includes(SESS.user.email))throw new AErr('permission denied','42501',403)};
 const mk_=u=>setSession({access_token:'mock',refresh_token:'mock',expires_at:nowS()+86400,user:{id:u.id,email:u.email}});
 const byEmail=(d,e)=>d.users[String(e).toLowerCase()],byId_=(d,id)=>Object.values(d.users).find(u=>u.id===id);
 return{
 async signUp(email,pw,meta){await W();const d=L();email=email.toLowerCase();if(d.users[email])throw new AErr('User already registered','user_already_exists',422);if(pw.length<8)throw new AErr('Password should be at least 8 characters','weak_password',422);
  const id='mock-'+Math.random().toString(36).slice(2,10);d.users[email]={id,email,pw,profile:Object.assign({id,email,status:'pending',created_at:new Date().toISOString()},pick(meta,PF),{heard_from:(meta&&meta.heard_from)||''})};if(MOCKC){d.users[email].confirmed=false;d.mail.push({to:email,kind:'confirm',link:cLink(email),at:new Date().toISOString()});S(d);return{ok:true,confirm:true}}S(d);mk_(d.users[email]);return{ok:true}},
 async createAccountFor(email,pw,meta){await W();const d=L();email=email.toLowerCase();adm();if(d.users[email])throw new AErr('User already registered','user_already_exists',422);const id='mock-'+Math.random().toString(36).slice(2,10);d.users[email]={id,email,pw,profile:Object.assign({id,email,status:'pending',created_at:new Date().toISOString()},pick(meta,PF),{heard_from:(meta&&meta.heard_from)||''})};if(MOCKC){d.users[email].confirmed=false;d.mail.push({to:email,kind:'confirm',link:cLink(email),at:new Date().toISOString()})}S(d);return{ok:true}},
 async resend(email){await W();const d=L();if(byEmail(d,email)){d.mail.push({to:email.toLowerCase(),kind:'confirm',link:cLink(email),at:new Date().toISOString()});S(d)}},
 async userFromToken(token){await W();const d=L(),m=/^mockconfirm\.(.+)$/.exec(token||''),u=m&&byEmail(d,decodeURIComponent(m[1]));if(!u)throw new AErr('Invalid or expired link','otp_expired',401);u.confirmed=true;S(d);return{id:u.id,email:u.email}},
 async signIn(email,pw){await W();const u=byEmail(L(),email);if(!u||u.pw!==pw)throw new AErr('Invalid login credentials','invalid_credentials',400);if(u.confirmed===false)throw new AErr('Email not confirmed','email_not_confirmed',400);mk_(u)},
 async signOut(){await W()},
 async recover(email){await W();const d=L();if(byEmail(d,email)){d.mail.push({to:email.toLowerCase(),link:location.origin+'/shop/account/signin?authmock=1#access_token=mockrecovery.'+encodeURIComponent(email.toLowerCase())+'&refresh_token=mock&expires_in=3600&type=recovery',at:new Date().toISOString()});S(d)}},
 async setPassword(pw,token){await W();const d=L(),m=/^mockrecovery\.(.+)$/.exec(token||''),u=m&&byEmail(d,decodeURIComponent(m[1]));if(!u)throw new AErr('Invalid or expired link','otp_expired',401);if(pw.length<8)throw new AErr('Password should be at least 8 characters','weak_password',422);u.pw=pw;S(d);return{id:u.id,email:u.email}},
 async getProfile(){await W();need();const u=byId_(L(),SESS.user.id);return u?Object.assign({},u.profile):null},
 async updateProfile(f){await W();need();const d=L(),u=byId_(d,SESS.user.id);Object.assign(u.profile,pick(f,PF));S(d);return Object.assign({},u.profile)},
 async getCart(){await W();need();return L().carts[SESS.user.id]||null},
 async saveCart(c,keep){need();const d=L(),ts=new Date().toISOString();d.carts[SESS.user.id]={cart:JSON.parse(JSON.stringify(c)),updated_at:ts};S(d);return ts},
 async listQuotes(){await W();need();return L().quotes.filter(q=>q.user_id===SESS.user.id).sort((a,b)=>b.created_at<a.created_at?-1:1)},
 async saveQuote(payload,total){await W();need();const d=L(),q={id:'q-'+Math.random().toString(36).slice(2,10),user_id:SESS.user.id,payload:JSON.parse(JSON.stringify(payload)),total_boxes:total,created_at:new Date().toISOString(),share_token:Array.from({length:24},()=>'0123456789abcdef'[Math.floor(Math.random()*16)]).join(''),replied_at:null};d.quotes.push(q);S(d);return q},
 async saveQuoteFor(uid,payload,total){await W();adm();const d=L(),q={id:'q-'+Math.random().toString(36).slice(2,10),user_id:uid,payload:JSON.parse(JSON.stringify(payload)),total_boxes:total,created_at:new Date().toISOString(),share_token:Array.from({length:24},()=>'0123456789abcdef'[Math.floor(Math.random()*16)]).join(''),replied_at:null};d.quotes.push(q);S(d);return q},
 async updateQuote(id,payload,total){await W();adm();const d=L(),q=d.quotes.find(x=>x.id===id);if(!q)throw new AErr('not found','404',404);q.payload=JSON.parse(JSON.stringify(payload));q.total_boxes=total;S(d);return Object.assign({},q)},
 async cancelQuote(id,payload){await W();adm();const d=L(),q=d.quotes.find(x=>x.id===id);if(!q)throw new AErr('not found','404',404);q.payload=JSON.parse(JSON.stringify(payload));q.replied_at=null;S(d);return Object.assign({},q)},
 async listAllQuotes(){await W();adm();return L().quotes.slice().sort((a,b)=>b.created_at<a.created_at?-1:1)},
 async listGuestQuotes(){await W();adm();return (L().guests||[]).slice().sort((a,b)=>b.created_at<a.created_at?-1:1)},
 async updateGuest(id,payload){await W();adm();const d=L(),q=(d.guests||[]).find(x=>x.id===id);if(!q)throw new AErr('not found','404',404);q.payload=JSON.parse(JSON.stringify(payload));S(d);return Object.assign({},q)},
 async markGuestReplied(id){await W();adm();const d=L(),q=(d.guests||[]).find(x=>x.id===id);if(!q)throw new AErr('not found','404',404);q.replied_at=new Date().toISOString();S(d);return Object.assign({},q)},
 async markReplied(id){await W();adm();const d=L(),q=d.quotes.find(x=>x.id===id);if(!q)throw new AErr('not found','404',404);q.replied_at=new Date().toISOString();S(d);return Object.assign({},q)},
 async uploadInvoice(uid,qid,file){await W();adm();const d=L(),path=uid+'/'+qid+'-'+Date.now()+'.pdf',url=await new Promise((ok,no)=>{const fr=new FileReader();fr.onload=()=>ok(String(fr.result));fr.onerror=()=>no(new AErr('read failed','storage',400));fr.readAsDataURL(file)});d.files=d.files||{};d.files[path]=url;S(d);return path},
 async invoiceUrl(path,name,view){await W();const u=(L().files||{})[path];if(!u)throw new AErr('not found','storage',404);return u},
 async removeInvoice(path){await W();const d=L();if(d.files){delete d.files[path];S(d)}},
 async uploadDoc(qid,kind,file){await W();adm();const d=L(),path=qid+'/'+kind+'-'+Date.now()+'-'+Math.random().toString(36).slice(2,6)+'.'+docExt(file),url=await new Promise((ok,no)=>{const fr=new FileReader();fr.onload=()=>ok(String(fr.result));fr.onerror=()=>no(new AErr('read failed','storage',400));fr.readAsDataURL(file)});d.files=d.files||{};d.files[path]=url;S(d);return path},
 async docUrl(path){await W();const u=(L().files||{})[path];if(!u)throw new AErr('not found','storage',404);return u},
 async removeDoc(path){await W();const d=L();if(d.files){delete d.files[path];S(d)}},
 async backdateAccount(email,iso){await W();adm();const d=L(),u=d.users[String(email).toLowerCase()];if(!u)throw new AErr('not found','404',404);u.profile.created_at=iso;S(d);return Object.assign({},u.profile)},
 async sendConfirmation(kind,id,subject,body,guest){await W();adm();const d=L();if(kind==='account'){const u=Object.values(d.users).find(x=>x.profile&&x.profile.id===id);if(!u)throw new AErr('account not found','404',404);if(u.profile.status!=='approved')throw new AErr('account is not approved','409',409);u.profile.welcomed_at=new Date().toISOString();u.profile.welcomed_by=SESS.user.email;d.mail.push({to:u.profile.email,kind:'welcome',subject,body,at:u.profile.welcomed_at});S(d);return{success:true,confirmed_at:u.profile.welcomed_at}}const q=kind==='guest'||kind==='received'||guest?(d.guests||[]).find(x=>x.id===id):d.quotes.find(x=>x.id===id);if(!q)throw new AErr('quote not found','404',404);if(kind==='received'){const at=new Date().toISOString();q.payload=Object.assign({},q.payload||{},{received_emailed_at:at,received_emailed_by:SESS.user.email});d.mail.push({to:(q.payload&&q.payload.email)||'',kind:'received',subject,body,at});S(d);return{success:true,sent_at:at}}if(kind==='tracking'||kind==='invoice'||kind==='cancellation'||kind==='stock'){const at=new Date().toISOString();d.mail.push({to:(q.payload&&q.payload.email)||'',kind,subject,body,at});S(d);return{success:true,sent_at:at}}q.confirmed_at=new Date().toISOString();q.confirmed_by=SESS.user.email;d.mail.push({to:(q.payload&&q.payload.email)||'',kind:'order-confirmation',subject,body,at:q.confirmed_at});S(d);return{success:true,confirmed_at:q.confirmed_at}},
 async getSummary(t){await W();const d=L(),q=d.quotes.find(x=>x.share_token&&x.share_token===t&&x.replied_at);if(!q)return null;const u=byId_(d,q.user_id),pl=q.payload||{};return{ref:pl.ref,shop:(u&&u.profile.shop)||'',replied_at:q.replied_at,items:pl.items||[]}},
 async agentAccounts(body){await W();adm();const d=L(),me=String(SESS.user.email).toLowerCase(),TG='[added by agent ',own=r=>{const q=String(r||'').toLowerCase();return OWNERS.includes(SESS.user.email)?q.includes(TG):q.includes(TG+me+']')};
  if(body.action==='acctnos'){const ids=Object.values(d.users).map(u=>u.profile).filter(x=>x&&!isStaff(x)).sort((x,y)=>String(x.created_at||'').localeCompare(String(y.created_at||''))||String(x.id).localeCompare(String(y.id))).map(x=>x.id),map={};ids.forEach((id,i)=>{map[id]='RA-A'+(1001+i)});return{map}}
  if(body.action==='list')return{accounts:Object.values(d.users).map(u=>u.profile).filter(x=>x&&own(x.requirements)).map(x=>({id:x.id,email:x.email,name:x.name,shop:x.shop,phone:x.phone,address:x.address,state:x.state,status:x.status,created_at:x.created_at}))};
  const u=Object.values(d.users).find(x=>x.profile&&x.profile.id===body.id);if(!u)throw new AErr('account not found','404',404);if(!own(u.profile.requirements))throw new AErr('permission denied','403',403);
  if(body.email&&String(body.email).toLowerCase()!==u.profile.email){const ne=String(body.email).toLowerCase();if(d.users[ne])throw new AErr('email in use','409',409);delete d.users[u.profile.email];u.email=ne;u.profile.email=ne;d.users[ne]=u;d.mail.push({to:ne,kind:'confirm-signup',subject:'confirm',body:'',at:new Date().toISOString()})}
  if(body.address!=null)u.profile.address=String(body.address);if(body.shop!=null)u.profile.shop=String(body.shop);S(d);return{success:true}},
 async listProfiles(){await W();adm();return Object.values(L().users).map(u=>Object.assign({},u.profile)).sort((a,b)=>b.created_at<a.created_at?-1:1)},
 async setStatus(id,status){await W();adm();const d=L(),u=byId_(d,id);if(!u)throw new AErr('not found','404',404);u.profile.status=status;S(d);return Object.assign({},u.profile)}}})();
const B=MOCK?mockB:remoteB;

// ---- small helpers
const digits=v=>String(v||'').replace(/\D/g,'');
const us10=v=>{let d=digits(v);if(d.length===11&&d[0]==='1')d=d.slice(1);return d};
const fmtUS=v=>{const d=us10(v);return d.length===10?'('+d.slice(0,3)+') '+d.slice(3,6)+'-'+d.slice(6):String(v||'').trim()};
const waLink=v=>{let d=digits(v);if(d.length===10)d='1'+d;return d.length>=10?'https://wa.me/'+d:''};
const isAdmin=()=>!!SESS&&ADMINS.includes(SESS.user.email);
// only owners see the Accounts tab (approvals); other staff work from Quotes and New quote. Cosmetic: the database policies decide access.
const OWNERS=['gaurav@redappledistro.com','sapnameena@redappledistro.com','sales@redappledistro.com'],canAcct=()=>!!SESS&&OWNERS.includes(SESS.user.email);
const nextPath=n=>({quote:'/quote',account:'/account'})[n]||'';
const fdate=s=>{try{return new Date(s).toLocaleDateString('en-US',{month:'short',day:'numeric',year:'numeric'})}catch(e){return ''}};
const sfxOf=()=>'p';
const roots=pg=>$$('[data-acct-root]',pg);
const opt=(v,sel,lab)=>'<option value="'+esc(v)+'"'+(sel?' selected':'')+'>'+esc(lab||v)+'</option>';
function emsg(e,ctx){e=e||{};const c=e.code||'',s=e.status||0,m=String(e.message||'').toLowerCase();
 if(c==='network')return 'We could not reach the server. Check your connection and try again.';
 if(c==='user_already_exists'||/already registered|already exists/.test(m))return 'An account with this email already exists. Try signing in instead.';
 if(c==='invalid_credentials'||/invalid login/.test(m))return 'That email and password do not match. Please try again, or reset your password.';
 if(c==='weak_password'||(s===422&&/password/.test(m)))return 'Please choose a stronger password (at least 8 characters).';
 if(s===429||/rate limit/.test(m)||c==='over_request_rate_limit'||c==='over_email_send_rate_limit')return 'Too many attempts. Please wait a minute and try again.';
 if(c==='email_not_confirmed'||/not confirmed/.test(m))return 'Please confirm your email first. Check your inbox for our message.';
 if(c==='otp_expired'||c==='bad_jwt')return 'That link has expired. Please request a new one.';
 if(ctx==='admin'&&(s===401||s===403))return 'You do not have access.';
 if(s===401)return 'Your session has ended. Please sign in again.';
 return 'Something went wrong. Please try again, or email sales@redappledistro.com.'}

// ---- form builders (ids carry a per-frame suffix: the 1440 and 390 frames both live in the DOM)
function fld(o){const id=o.id,e=id+'-e',h=o.hint?id+'-h':'',ar=' aria-describedby="'+(h?h+' ':'')+e+'"'+(o.req?' aria-required="true"':'');let c;
 if(o.t==='select')c='<select class="rq-sel" id="'+id+'" name="'+o.n+'" autocomplete="'+(o.ac||'off')+'"'+ar+'>'+o.opts+'</select>';
 else if(o.t==='textarea')c='<textarea class="rq-ta" id="'+id+'" name="'+o.n+'" rows="3" maxlength="1000" placeholder="'+esc(o.ph||'')+'"'+ar+'>'+esc(o.v||'')+'</textarea>';
 else if(o.t==='password')c='<div class="aa-pw"><input class="rq-in" id="'+id+'" name="'+o.n+'" type="password" autocomplete="'+o.ac+'" autocapitalize="none" spellcheck="false"'+ar+'><button type="button" class="aa-eye" data-aa="pw" aria-controls="'+id+'" aria-pressed="false" aria-label="Show password">Show</button></div>';
 else c='<input class="rq-in" id="'+id+'" name="'+o.n+'" type="'+(o.t||'text')+'" autocomplete="'+(o.ac||'off')+'"'+(o.inm?' inputmode="'+o.inm+'"':'')+(o.t==='email'?' autocapitalize="none" spellcheck="false"':'')+(o.ro?' readonly aria-disabled="true"':'')+' maxlength="'+(o.max||120)+'" placeholder="'+esc(o.ph||'')+'" value="'+esc(o.v||'')+'"'+ar+'>';
 return '<div class="rq-f aa-f"><label for="'+id+'">'+esc(o.l)+(o.req?' <span class="aa-req" aria-hidden="true">*</span>':'')+(o.opt?' <small>optional</small>':'')+'</label>'+c+(o.hint?'<p class="aa-h" id="'+h+'">'+esc(o.hint)+'</p>':'')+'<p class="aa-fe" id="'+e+'" data-fe="'+o.n+'" role="alert"></p></div>'}
const stateOpts=v=>'<option value="">Select your state</option>'+STATES_US.map(s=>opt(s,s===v)).join('');
const payOpts=v=>'<option value="">No preference yet</option>'+PAYS.map(s=>opt(s,s===v)).join('');
// "Where did you hear about us?" - keep the keys in sync with the select in tools/build_shop.py (guest quote form)
const HEARD=[['instagram','Instagram'],['facebook','Facebook'],['tiktok','TikTok'],['youtube','YouTube'],['google','Google or web search'],['whatsapp','WhatsApp'],['referral','A friend or fellow retailer'],['agent','A Red Apple agent reached out'],['other','Somewhere else']];
const HEARD_L={};HEARD.forEach(x=>{HEARD_L[x[0]]=x[1]});
const heardOpts=v=>'<option value="">Pick one</option>'+HEARD.map(x=>opt(x[0],x[0]===v,x[1])).join('');
function guessHeard(){try{let g=sessionStorage.getItem('ra_heard');if(g!==null)return g;const q=new URLSearchParams(location.search),u=(q.get('utm_source')||q.get('ref')||'').toLowerCase();let h='';try{h=new URL(document.referrer).hostname.toLowerCase()}catch(e){}const t=u+' '+h;g=/instagram/.test(t)?'instagram':/facebook|fb\.com|fb\./.test(t)?'facebook':/tiktok/.test(t)?'tiktok':/youtu/.test(t)?'youtube':/google|bing|duckduckgo|yahoo/.test(t)?'google':/whatsapp|wa\.me/.test(t)?'whatsapp':'';sessionStorage.setItem('ra_heard',g);return g}catch(e){return ''}}
guessHeard();
const HP='<input class="rq-hp" name="hp_check" tabindex="-1" autocomplete="off" aria-hidden="true">';
function profFields(s,p,pre){p=p||{};const I=n=>pre+n+'-'+s;const same=p.whatsapp&&p.phone&&digits(p.whatsapp)===digits(p.phone);
 return '<div class="rq-row2">'+fld({id:I('name'),n:'name',l:'Your name',ac:'name',req:1,ph:'Full name',v:p.name})+fld({id:I('shop'),n:'shop',l:'Shop name',ac:'organization',req:1,ph:'Your shop name',v:p.shop})+'</div>'
 +'<div class="rq-row2">'+fld({id:I('phone'),n:'phone',t:'tel',l:'Phone (US)',ac:'tel',inm:'tel',req:1,ph:'(555) 123-4567',v:p.phone,max:20})+fld({id:I('wa'),n:'whatsapp',t:'tel',l:'WhatsApp number',opt:1,ac:'off',inm:'tel',ph:'(555) 123-4567',v:same?p.phone:p.whatsapp,ro:same,max:24})+'</div>'
 +'<label class="rq-check aa-same"><input type="checkbox" name="wa_same"'+(same?' checked':'')+'> <span>My WhatsApp number is the same as my phone</span></label>'
 +fld({id:I('addr'),n:'address',l:'Shop address',ac:'street-address',req:1,ph:'Street, city, ZIP',v:p.address,max:200})
 +'<div class="rq-row2">'+fld({id:I('state'),n:'state',t:'select',l:'Your state',ac:'address-level1',req:1,opts:stateOpts(p.state)})+fld({id:I('pay'),n:'payment_pref',t:'select',l:'Preferred payment method',opt:1,opts:payOpts(p.payment_pref),hint:'Preference only. Never enter card or bank numbers.'})+'</div>'
 +fld({id:I('req'),n:'requirements',t:'textarea',l:'What are you looking for?',opt:1,ph:'Brands, categories, flavors or target quantities',v:p.requirements})}
function formSignup(s){const I=n=>'su-'+n+'-'+s;
 return '<form class="rq-card aa-card" data-af="signup" novalidate><h2 class="rq-h2">Your details</h2>'
 +'<div class="rq-row2">'+fld({id:I('name'),n:'name',l:'Your name',ac:'name',req:1,ph:'Full name'})+fld({id:I('shop'),n:'shop',l:'Shop name',ac:'organization',req:1,ph:'Your shop name'})+'</div>'
 +'<div class="rq-row2">'+fld({id:I('email'),n:'email',t:'email',l:'Email',ac:'username',inm:'email',req:1,ph:'you@yourshop.com',max:160})+fld({id:I('pw'),n:'password',t:'password',l:'Password',ac:'new-password',req:1,hint:'At least 8 characters.'})+'</div>'
 +'<div class="rq-row2">'+fld({id:I('phone'),n:'phone',t:'tel',l:'Phone (US)',ac:'tel',inm:'tel',req:1,ph:'(555) 123-4567',max:20})+fld({id:I('wa'),n:'whatsapp',t:'tel',l:'WhatsApp number',opt:1,ac:'off',inm:'tel',ph:'(555) 123-4567',max:24})+'</div>'
 +'<label class="rq-check aa-same"><input type="checkbox" name="wa_same"> <span>My WhatsApp number is the same as my phone</span></label>'
 +fld({id:I('addr'),n:'address',l:'Shop address',ac:'street-address',req:1,ph:'Street, city, ZIP',max:200})
 +'<div class="rq-row2">'+fld({id:I('state'),n:'state',t:'select',l:'Your state',ac:'address-level1',req:1,opts:stateOpts('')})+fld({id:I('pay'),n:'payment_pref',t:'select',l:'Preferred payment method',opt:1,opts:payOpts(''),hint:'Preference only. Never enter card or bank numbers.'})+'</div>'
 +fld({id:I('req'),n:'requirements',t:'textarea',l:'What are you looking for?',opt:1,ph:'Brands, categories, flavors or target quantities'})
 +fld({id:I('heard'),n:'heard_from',t:'select',l:'Where did you hear about us?',opt:1,opts:heardOpts(guessHeard()),hint:'Optional. It helps us thank the right people.'})
 +HP+'<div class="aa-chk"><label class="rq-check"><input type="checkbox" name="age" id="'+I('age')+'" aria-describedby="'+I('age')+'-e" aria-required="true"> <span>I am 21 or older and I am signing up for a business that sells to adults 21 and older.</span></label><p class="aa-fe" id="'+I('age')+'-e" data-fe="age" role="alert"></p></div>'
 +'<p class="rq-err aa-ferr" data-err role="alert"></p>'
 +'<button type="submit" class="rq-btn full">Create account</button>'
 +'<p class="rq-note aa-consent">By creating an account you agree to how we use your details as described on our <a href="/shop/privacy/">Privacy page</a>. We never ask for card or bank numbers, and nothing is charged on this website.</p>'
 +'<p class="rq-note aa-alt">Already have an account? <a href="/shop/account/signin/">Sign in</a></p></form>'}
function formSignin(s,next){const I=n=>'si-'+n+'-'+s;
 return '<form class="rq-card aa-card aa-narrow" data-af="signin"'+(next?' data-next="'+esc(next)+'"':'')+' novalidate><h2 class="rq-h2">Welcome back</h2>'
 +fld({id:I('email'),n:'email',t:'email',l:'Email',ac:'username',inm:'email',req:1,ph:'you@yourshop.com',max:160})
 +fld({id:I('pw'),n:'password',t:'password',l:'Password',ac:'current-password',req:1})
 +HP+'<p class="rq-err aa-ferr" data-err role="alert"></p><button type="submit" class="rq-btn full">Sign in</button>'
 +'<p class="rq-note aa-alt"><button type="button" class="aa-link" data-aa="view" data-v="forgot">Forgot password?</button></p>'
 +'<p class="rq-note aa-alt">New here? <a href="/shop/account/signup'+(next&&nextPath(next)?'?next='+encodeURIComponent(next):'')+'">Create an account</a> or <a href="/shop/quote/">request a quote as a guest</a>.</p></form>'}
function formForgot(s){const I=n=>'fg-'+n+'-'+s;
 return '<form class="rq-card aa-card aa-narrow" data-af="forgot" novalidate><h2 class="rq-h2">Reset your password</h2><p class="rq-note" style="margin-bottom:16px">Enter the email you signed up with and we will send you a link to choose a new password.</p>'
 +fld({id:I('email'),n:'email',t:'email',l:'Email',ac:'username',inm:'email',req:1,ph:'you@yourshop.com',max:160})
 +HP+'<p class="rq-err aa-ferr" data-err role="alert"></p><button type="submit" class="rq-btn full">Send reset link</button>'
 +'<p class="rq-note aa-alt"><button type="button" class="aa-link" data-aa="view" data-v="in">Back to sign in</button></p></form>'}
function formReset(s){const I=n=>'rs-'+n+'-'+s;
 return '<form class="rq-card aa-card aa-narrow" data-af="reset" novalidate><h2 class="rq-h2">Choose a new password</h2>'
 +fld({id:I('pw'),n:'password',t:'password',l:'New password',ac:'new-password',req:1,hint:'At least 8 characters.'})
 +fld({id:I('pw2'),n:'password2',t:'password',l:'Repeat new password',ac:'new-password',req:1})
 +'<p class="rq-err aa-ferr" data-err role="alert"></p><button type="submit" class="rq-btn full">Save new password</button></form>'}
const msgCard=(pill,h,body,btns)=>'<div class="rq-card aa-card aa-narrow aa-msg"><p class="rq-pill">'+pill+'</p><h2 class="rq-h2">'+h+'</h2><p>'+body+'</p>'+(btns||'')+'</div>';
const mockBar=()=>MOCK?'<p class="aa-mock" role="note">Test mode: accounts are simulated in this browser only.</p>':'';
function paint(pg,fn){roots(pg).forEach(r=>{r.innerHTML=mockBar()+fn(sfxOf(r),r)})}
function setH1(pg,t){$$('.rq-h1',pg).forEach(h=>{h.textContent=t})}

// ---- validation
const RULE={name:v=>v.length<2?'Please enter your name.':'',shop:v=>v.length<2?'Please enter your shop name.':'',
 email:v=>!v?'Please enter your email.':!emailOK(v)?'Please enter a valid email address.':'',
 password:(v,a)=>a&&a.__signin?(v?'':'Please enter your password.'):(v.length<8?'Use at least 8 characters.':''),
 password2:(v,a)=>v!==a.password?'The two passwords do not match.':'',
 phone:v=>us10(v).length!==10?'Please enter a valid US phone number (10 digits).':'',
 whatsapp:(v,a)=>!a.wa_same&&v&&digits(v).length<10?'Please enter a valid WhatsApp number, or leave it empty.':'',
 address:v=>v.length<8?'Please enter the full shop address (street, city, ZIP).':'',state:v=>!v?'Please choose your state.':'',age:v=>!v?'Please confirm to continue.':''};
function rd(f){const o={};$$('input,select,textarea',f).forEach(i=>{if(!i.name)return;o[i.name]=i.type==='checkbox'?i.checked:(i.type==='password'?i.value:i.value.trim())});if(f.dataset.af==='signin')o.__signin=1;if(o.wa_same)o.whatsapp=o.phone;return o}
function setFE(f,n,msg){const p=$('[data-fe="'+n+'"]',f),i=$('[name="'+n+'"]',f);if(p)p.textContent=msg||'';if(i){i.classList.toggle('rq-bad',!!msg);if(msg)i.setAttribute('aria-invalid','true');else i.removeAttribute('aria-invalid')}}
function chk(f,names,v){const bad=[];names.forEach(n=>{const m=RULE[n]?RULE[n](v[n],v):'';setFE(f,n,m);if(m)bad.push(n)});return bad}
function focusBad(f,n){const i=$('[name="'+n+'"]',f);if(i){try{i.scrollIntoView({block:'center'})}catch(e){}i.focus({preventScroll:true})}}
function ferr(f,m){const e=$('[data-err]',f);if(e)e.textContent=m||''}
function busy(f,on,txt){const b=$('button[type=submit]',f);f.dataset.busy=on?'1':'';if(!b)return;if(on){b.dataset.t=b.textContent;b.textContent=txt;b.disabled=true;f.setAttribute('aria-busy','true')}else{b.textContent=b.dataset.t||b.textContent;b.disabled=false;f.removeAttribute('aria-busy')}}
document.addEventListener('focusout',e=>{const i=e.target,f=i&&i.closest&&i.closest('form[data-af]');if(!f||!i.name||!RULE[i.name])return;const v=rd(f),has=i.type==='checkbox'?i.checked:!!i.value;
 if(!has&&!i.getAttribute('aria-invalid'))return;if(i.type==='tel'&&i.name==='phone'&&us10(i.value).length===10)i.value=fmtUS(i.value);setFE(f,i.name,RULE[i.name](v[i.name],v))});
document.addEventListener('input',e=>{const i=e.target,f=i&&i.closest&&i.closest('form[data-af]');if(!f||!i.name)return;
 if(i.name==='phone'){const cb=$('[name=wa_same]',f),w=$('[name=whatsapp]',f);if(cb&&cb.checked&&w)w.value=i.value}
 if(i.getAttribute('aria-invalid')&&RULE[i.name]){const v=rd(f);setFE(f,i.name,RULE[i.name](v[i.name],v))}});
document.addEventListener('change',e=>{const i=e.target,f=i&&i.closest&&i.closest('form[data-af]');if(!f)return;
 if(i.name==='wa_same'){const w=$('[name=whatsapp]',f),p=$('[name=phone]',f);if(!w)return;w.readOnly=i.checked;w.setAttribute('aria-disabled',i.checked?'true':'false');if(i.checked){w.value=p?p.value:'';setFE(f,'whatsapp','')}else w.value=''}
 else if(RULE[i.name]&&i.getAttribute('aria-invalid')){const v=rd(f);setFE(f,i.name,RULE[i.name](v[i.name],v))}});
document.addEventListener('click',e=>{const b=e.target.closest('[data-aa=pw]');if(!b)return;const i=document.getElementById(b.getAttribute('aria-controls'));if(!i)return;const show=i.type==='password';i.type=show?'text':'password';b.textContent=show?'Hide':'Show';b.setAttribute('aria-pressed',show?'true':'false');b.setAttribute('aria-label',show?'Hide password':'Show password')});

// ---- cart sync (guests are unchanged; this only runs with a session)
function normCart(o){const n={};Object.keys(o||{}).forEach(k=>{if(cxOf(k)){const v0=Math.floor(+o[k]);if(v0>=1)n[k]=Math.min(9999,(n[k]||0)+v0);return}const q=ck(k),p=byId(q.id),v=Math.floor(+o[k]);if(!p||!(v>=1))return;let un=q.un;if(!unitsOf(p).includes(un))un=defUnit(p);const nk=mk(p.id,q.fl,un);n[nk]=Math.min(9999,(n[nk]||0)+v)});return n}
function mergeCarts(a,b){const A=normCart(a),Bc=normCart(b),o=Object.assign({},A);Object.keys(Bc).forEach(k=>{o[k]=Math.max(o[k]||0,Bc[k])});Object.keys(o).forEach(k=>{if(cxOf(k)){o[k]=Math.min(9999,Math.max(o[k],1));return}const q=ck(k),p=byId(q.id);o[k]=Math.min(9999,Math.max(o[k],minQty(p,q.un)))});return o}
let cTimer=0,cDirty=false,cReady=false,cPend=false,qFlush=false;
const tsGet=()=>(ld('ra_cart_ts',{})||{})[SESS&&SESS.user.id]||'';
const tsSet=t=>{if(!SESS)return;const o=ld('ra_cart_ts',{})||{};o[SESS.user.id]=t;sv('ra_cart_ts',o)};
function cartChanged(){if(!SESS||!AUTH_ON)return;if(!cReady){cPend=true;return}cDirty=true;clearTimeout(cTimer);cTimer=setTimeout(()=>pushCart(false),1200)}
async function pushCart(keep){if(!SESS||!cDirty)return true;cDirty=false;clearTimeout(cTimer);try{const ts=await B.saveCart(cart,keep);tsSet(ts);return true}catch(e){cDirty=true;return false}}
async function pullMerge(always){if(!SESS)return;let r;try{r=await B.getCart()}catch(e){cReady=true;return}
 const remote=(r&&r.cart)||{},ts=(r&&r.updated_at)||'';
 if(always||ts!==tsGet()){const m=mergeCarts(cart,remote),same=JSON.stringify(m)===JSON.stringify(normCart(remote));cart=m;sv('ra_cart',cart);cReady=true;if(!same||!r){cDirty=true;await pushCart(false)}else tsSet(ts)}
 else cReady=true;
 if(cPend){cPend=false;cDirty=true;pushCart(false)}
 render();if(state.page==='account')paintDash(MAIN())}
addEventListener('pagehide',()=>{if(cDirty)pushCart(true)});
document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='hidden'&&cDirty)pushCart(true)});

// ---- profile, header link, prompts, quote prefill and save
async function loadProfile(){if(!SESS)return null;try{PROF=await B.getProfile()}catch(e){if(e.code==='signed_out')PROF=null}
 if(PROF)rememberName();if(PROF&&state.page==='quote')prefillQuote(MAIN());return PROF}
function acctNav(){const on=!!SESS,n=on?String(localStorage.getItem('ra_auth_name')||''):'';$$('a[data-ra-acct]').forEach(a=>{a.textContent=on?'My account'+(n?' - '+n:''):'Sign in';a.setAttribute('href',on?'/shop/account/':'/shop/account/signin/')});$$('[data-ra-acct-cta]').forEach(e=>{e.hidden=on});$$('[data-ra-admin]').forEach(x=>x.remove());$$('[data-acct-line]').forEach(e=>{e.hidden=!AUTH_ON||on})}
function rememberName(){try{const p=PROF;if(!SESS||!p)return;const f=String(p.name||'').trim().split(/\s+/)[0]||String(p.shop||'').trim();localStorage.setItem('ra_auth_name',f.slice(0,14))}catch(e){}acctNav()}
function acctInfo(){return SESS?{account:'signed in',account_email:SESS.user.email,account_status:(PROF&&PROF.status)||'pending'}:{}}
function prefillQuote(pg){if(!SESS||!PROF||!pg)return;$$('form[data-form=quote]',pg).forEach(f=>{if(f.dataset.pf===PROF.id)return;f.dataset.pf=PROF.id;const set=(n,v)=>{const i=$('[name='+n+']',f);if(i&&v&&!i.value)i.value=v};set('shop',PROF.shop);set('contact',PROF.name);set('email',PROF.email||SESS.user.email);set('whatsapp',PROF.whatsapp||PROF.phone);set('state',PROF.state);$$('[data-heard]',f).forEach(w=>{w.hidden=true});const ok=String(PROF.address||'').trim().length>=8;$$('[data-ship-pick]',f).forEach(w=>{w.hidden=!ok});const sv=$('[data-ship-saved]',f);if(sv)sv.textContent=ok?'My saved shop address: '+(PROF.shop?PROF.shop+', ':'')+PROF.address:'';shipMode(f)})}
function shipMode(f){const logged=!!(SESS&&PROF&&String(PROF.address||'').trim().length>=8),r=$('[name=ship_mode]:checked',f),mode=logged?(r?r.value:'saved'):'new';$$('[data-ship-new]',f).forEach(w=>{w.hidden=mode==='saved'});$$('[data-ship-shop-w]',f).forEach(w=>{w.hidden=!(logged&&mode==='new')});const a=$('[name=address]',f);if(a)a.required=mode==='new'}
document.addEventListener('change',e=>{const r=e.target.closest&&e.target.closest('[name=ship_mode]');if(r)shipMode(r.closest('form'))});
function clearQuoteForms(){$$('form[data-form=quote]').forEach(f=>{if(!f.dataset.pf)return;delete f.dataset.pf;['shop','contact','email','whatsapp','state','address','ship_shop'].forEach(n=>{const i=$('[name='+n+']',f);if(i)i.value=''});$$('[data-heard]',f).forEach(w=>{w.hidden=false});$$('[data-ship-pick]',f).forEach(w=>{w.hidden=true});const sr=$('[name=ship_mode][value=saved]',f);if(sr)sr.checked=true;shipMode(f)})}
function quotePrompt(pg){$$('[data-heard] select',pg).forEach(x=>{if(!x.value&&!SESS)x.value=guessHeard()});$$('[data-acct-prompt]',pg).forEach(e=>{if(!AUTH_ON){e.hidden=true;return}e.hidden=false;
 e.innerHTML=SESS?'Signed in as <b>'+esc(SESS.user.email)+'</b>. Your details are filled in and this quote will be saved to your account.':'Have an account? <a href="/shop/account/signin/?next=quote">Sign in</a> or <a href="/shop/account/signup/?next=quote">create an account</a> to save your cart. Accounts are optional.'})}
function saveQuoteAcct(payload){if(!SESS||!payload)return;const total=payload.total_boxes==null?0:payload.total_boxes;
 const q=ld('ra_q_pending',[]);q.push({u:SESS.user.id,payload,total});sv('ra_q_pending',q);flushQuotes(true)}
async function flushQuotes(loud){if(!SESS)return;if(qFlush)return;let q=ld('ra_q_pending',[]);if(!q.length)return;qFlush=true;const mine=q.filter(x=>x.u===SESS.user.id);let failed=false;
 for(const x of mine){try{await B.saveQuote(x.payload,x.total);D.q=null;q=ld('ra_q_pending',[]).filter(y=>y!==x&&JSON.stringify(y)!==JSON.stringify(x))}catch(e){failed=true;break}sv('ra_q_pending',q)}
 qFlush=false;if(failed&&loud)toast('Quote sent. We could not add it to your account history yet.')}

// ---- sign-up notification to the owner (profile without password) through the existing form endpoint
async function notifySignup(p){const body=Object.assign({_subject:'New retailer account: '+(p.shop||p.email)},p);sv('ra_acct_notify',body);const ok=await send('account',body);if(ok)try{localStorage.removeItem('ra_acct_notify')}catch(e){}return ok}
async function retryNotify(){const b=ld('ra_acct_notify',null);if(b&&SESS&&b.email===SESS.user.email){const ok=await send('account',b);if(ok)try{localStorage.removeItem('ra_acct_notify')}catch(e){}}}

// ---- email confirmation (works with confirmation off or on; the live project decides)
const RS='ra_resend_ts';
const coolLeft=e=>Math.max(0,60-Math.floor((Date.now()-((ld(RS,{})||{})[e]||0))/1000));
function markResend(e){const o=ld(RS,{})||{};o[e]=Date.now();sv(RS,o)}
function tickResend(){let any=false;$$('[data-aa=resend]').forEach(b=>{const l=coolLeft(b.dataset.email);b.disabled=l>0;b.textContent=l>0?'Resend email ('+l+'s)':'Resend email';if(l>0)any=true});if(any)setTimeout(tickResend,1000)}
function paintConfirm(pg,email,first){setH1(pg,first?'Check your email':'Confirm your email');
 paint(pg,()=>msgCard(first?'Almost there':'One more step','<span data-confirm-h>'+(first?'Check your email to confirm your account':'Please confirm your email first')+'</span>','We sent a confirmation link to <b>'+esc(email)+'</b>. Open it to finish setting up your account. If you do not see it, check your spam folder.','<p><button type="button" class="rq-btn" data-aa="resend" data-email="'+esc(email)+'">Resend email</button></p><p class="rq-note"><button type="button" class="aa-link" data-aa="restart">Wrong address? Start again</button> <span aria-hidden="true">|</span> <button type="button" class="aa-link" data-aa="view" data-v="in">Back to sign in</button></p>'));tickResend()}
// first confirmed sign-in on this device after a sign-up that needed confirmation: tell the owner once (profile read from the server)
async function confirmedNotify(){const pend=ld('ra_signup_pending',null);if(!pend||!SESS||pend.email!==SESS.user.email||!PROF)return;try{localStorage.removeItem('ra_signup_pending')}catch(e){}
 await notifySignup(profileMail('yes'))}
function profileMail(conf){const p=PROF||{};return Object.assign({id:SESS.user.id,email:p.email||SESS.user.email,status:p.status||'pending',email_confirmed:conf},pick(p,PF),{heard_from:p.heard_from||''})}
function recovKind(){const hp=new URLSearchParams(RECOV.replace(/^#/,''));if(hp.get('error')||hp.get('error_code'))return 'error';if(hp.get('type')==='signup')return hp.get('access_token')?'confirm':'confirmed';return hp.get('access_token')?'recovery':'error'}
async function doConfirmReturn(){const pg=MAIN(),hp=new URLSearchParams(RECOV.replace(/^#/,''));setH1(pg,'Confirming your email');paint(pg,()=>msgCard('One moment','Confirming your email','Signing you in...'));
 try{const t=hp.get('access_token'),u=await B.userFromToken(t);setSession({access_token:t,refresh_token:hp.get('refresh_token')||'',expires_at:+hp.get('expires_at')||nowS()+(+hp.get('expires_in')||3600),user:u});RECOV='';
  try{localStorage.removeItem('ra_signup_pending')}catch(e){}
  PROF=null;await loadProfile();if(PROF)notifySignup(profileMail('yes'));WELCOME='confirmed';await afterSignIn(null,false)}
 catch(e){RECOV='';setH1(pg,'Email confirmed');paint(pg,()=>msgCard('Email confirmed','Email confirmed, please sign in','Thank you. Your email is confirmed. Sign in to open your account.','<p><button type="button" class="rq-btn" data-aa="view" data-v="in">Sign in</button></p>'))}}

// ---- actions
async function afterSignIn(f,fresh){PROF=null;cReady=false;await Promise.all([loadProfile(),pullMerge(true)]);flushQuotes(false);retryNotify();confirmedNotify();acctNav();clearQuoteForms();
 const nx=f&&f.dataset.next;if(nx==='admin'){authRoute();return}go(nextPath(nx)||'/account')}
async function doSignup(f){const v=rd(f);if(v.hp_check)return;const bad=chk(f,['name','shop','email','password','phone','whatsapp','address','state','age'],v);if(bad.length){ferr(f,'Please check the highlighted fields.');focusBad(f,bad[0]);return}
 ferr(f,'');busy(f,true,'Creating account...');
 try{const meta={name:v.name,shop:v.shop,phone:fmtUS(v.phone),whatsapp:v.wa_same?fmtUS(v.phone):(v.whatsapp?fmtUS(v.whatsapp):''),state:v.state,address:v.address,requirements:v.requirements,payment_pref:v.payment_pref,heard_from:v.heard_from||''},email=v.email.toLowerCase();
  const r=await B.signUp(email,v.password,meta);
  if(r.confirm){sv('ra_signup_pending',{email});markResend(email);busy(f,false);paintConfirm(MAIN(),email,true);return}
  WELCOME=true;PROF=null;notifySignup(Object.assign({id:SESS.user.id,email,status:'pending',email_confirmed:'no (confirmation is off)'},meta));
  await afterSignIn(f,true)}
 catch(e){busy(f,false);ferr(f,emsg(e,'signup'));if(e.code==='user_already_exists')focusBad(f,'email')}}
async function doSignin(f){const v=rd(f);if(v.hp_check)return;const bad=chk(f,['email','password'],v);if(bad.length){ferr(f,'Please enter your email and password.');focusBad(f,bad[0]);return}
 ferr(f,'');busy(f,true,'Signing in...');
 try{await B.signIn(v.email.toLowerCase(),v.password);await afterSignIn(f,false)}catch(e){busy(f,false);if(e.code==='email_not_confirmed'||/not confirmed/i.test(e.message||'')){paintConfirm(MAIN(),v.email.toLowerCase(),false);return}ferr(f,emsg(e,'signin'));const p=$('[name=password]',f);if(p){p.value='';p.focus()}}}
async function doForgot(f){const v=rd(f);if(v.hp_check)return;const bad=chk(f,['email'],v);if(bad.length){focusBad(f,bad[0]);return}
 ferr(f,'');busy(f,true,'Sending...');
 try{await B.recover(v.email.toLowerCase());const pg=MAIN();setH1(pg,'Check your email');paint(pg,()=>msgCard('Reset link sent','Check your email','If an account exists for <b>'+esc(v.email)+'</b>, a link to choose a new password is on its way. It can take a minute to arrive. Check your spam folder too.','<p><button type="button" class="rq-btn ghost" data-aa="view" data-v="in">Back to sign in</button></p>'))}
 catch(e){busy(f,false);ferr(f,emsg(e,'forgot'))}}
async function doReset(f){const v=rd(f);const bad=chk(f,['password','password2'],v);if(bad.length){focusBad(f,bad[0]);return}
 const hp=new URLSearchParams(RECOV.replace(/^#/,''));ferr(f,'');busy(f,true,'Saving...');
 try{const u=await B.setPassword(v.password,hp.get('access_token')||'');
  setSession({access_token:hp.get('access_token'),refresh_token:hp.get('refresh_token')||'',expires_at:+hp.get('expires_at')||nowS()+(+hp.get('expires_in')||3600),user:u});RECOV='';
  toast('Password updated');await afterSignIn(null,false)}
 catch(e){busy(f,false);ferr(f,emsg(e,'reset'))}}
async function doProfile(f){const v=rd(f);const bad=chk(f,['name','shop','phone','whatsapp','address','state'],v);if(bad.length){ferr(f,'Please check the highlighted fields.');focusBad(f,bad[0]);return}
 ferr(f,'');busy(f,true,'Saving...');
 try{const meta={name:v.name,shop:v.shop,phone:fmtUS(v.phone),whatsapp:v.wa_same?fmtUS(v.phone):(v.whatsapp?fmtUS(v.whatsapp):''),state:v.state,address:v.address,requirements:v.requirements,payment_pref:v.payment_pref};
  const p=await B.updateProfile(meta);PROF=Object.assign({},PROF||{},p||meta);D.edit=false;paintDash(MAIN());toast('Profile saved')}
 catch(e){busy(f,false);ferr(f,emsg(e,'profile'))}}
const FORMS={signup:doSignup,signin:doSignin,forgot:doForgot,reset:doReset,profile:doProfile};
// confirming the email (or signing in) in another tab or app moves this tab on by itself, no refresh
window.addEventListener('storage',e=>{if(e.key!==SK)return;SESS=e.newValue?ld(SK,null):null;PROF=null;acctNav();if(SESS&&['signin','signup'].includes(state.page))afterSignIn(null,false)});
document.addEventListener('submit',e=>{const t=e.target;if(t&&t.tagName==='FORM'&&!t.getAttribute('action'))e.preventDefault()},true);
document.addEventListener('submit',e=>{const f=e.target.closest&&e.target.closest('form[data-af]');if(!f)return;e.preventDefault();if(f.dataset.busy)return;const h=FORMS[f.dataset.af];if(h)h(f)});
async function doSignOut(){await pushCart(false);const ok=!cDirty;await B.signOut();saveSess(null);PROF=null;try{localStorage.removeItem('ra_auth_name')}catch(e){}cReady=false;cDirty=false;D.q=null;D.err='';A.rows=null;A.q='';A.f='all';WELCOME=false;
 if(ok){cart={};sv('ra_cart',cart)}clearQuoteForms();pastLoading=false;acctNav();render();toast('You are signed out');go('/')}
function itemKey(it){if(it&&it.custom){const nm=String(it.display_name||it.product||'').trim();if(!nm)return null;const u0=String(it.unit||'').toLowerCase(),un=CXU.includes(u0)?u0:'unit';return{custom:true,un,k:cxMake({n:nm,b:it.brand,c:it.category,v:it.flavor},un),q:Math.min(9999,Math.max(1,Math.floor(+it.quantity)||1))}}const p=byId(it.id);if(!p)return null;const rev={Piece:'piece',Box:'box',Case:'case'};let un=rev[it.unit]||'box';if(!unitsOf(p).includes(un))un=defUnit(p);return{p,un,k:mk(p.id,it.flavor||'',un),q:Math.min(9999,Math.max(minQty(p,un),Math.floor(+it.quantity)||1))}}
// adds only what is missing: the current cart is never replaced and existing lines keep their quantity
function addItems(items){let add=0,have=0,skip=0;const n=Object.assign({},cart);items.forEach(it=>{const r=itemKey(it);if(!r){skip++;return}if(n[r.k]){have++;return}n[r.k]=r.q;add++});if(add){cart=n;sv('ra_cart',cart);render()}return{add,have,skip}}
const addMsg=r=>!r.add?(r.have?'Already in your list':'Those products are no longer available'):'Added '+r.add+' item'+(r.add>1?'s':'')+' to your list'+(r.have?' ('+r.have+' already there)':'')+(r.skip?' ('+r.skip+' unavailable skipped)':'');
function reorder(id){const q=(D.q||[]).find(x=>String(x.id)===String(id));if(!q)return;const r=addItems((q.payload&&q.payload.items)||[]);toast(addMsg(r));if(r.add||r.have)go('/quote')}
// quote page: "From your past quotes" suggestions below the current list (signed-in only)
let pastLoading=false;
function paintPast(pg){if(!pg)return;const hosts=$$('[data-past]',pg);if(!hosts.length)return;
 if(!SESS||!AUTH_ON){hosts.forEach(h=>{h.hidden=true;h.innerHTML=''});return}
 if(D.q===null){if(!pastLoading){pastLoading=true;B.listQuotes().then(q=>{D.q=(q||[]).filter(x=>!(x&&x.payload&&x.payload.removed_at))},()=>{D.q=[]}).then(()=>{pastLoading=false;if(state.page==='quote')paintPast(MAIN())})}hosts.forEach(h=>{h.hidden=true});return}
 const qs=D.q.filter(q=>q.payload&&!q.payload.cancelled_at&&(q.payload.items||[]).length).slice(0,3);
 hosts.forEach(h=>{if(!qs.length){h.hidden=true;h.innerHTML='';return}h.hidden=false;
  h.innerHTML='<div class="rq-past-h"><b>Don\'t leave your first choices</b><span>From your past quotes. Add items to your list above. Your current list is never replaced.</span></div>'+qs.map(q=>{const p=q.payload,its=p.items;return '<div class="rq-pq"><div class="rq-pq-h"><div><b>'+esc(p.ref||String(q.id).slice(0,8))+'</b><span>'+esc(fdate(q.created_at))+' - '+esc(fb(+q.total_boxes||0))+' boxes</span></div><button type="button" class="rq-btn ghost aa-sm" data-aa="pq-add" data-id="'+esc(q.id)+'">Add these to my cart</button></div><ul>'
   +its.slice(0,6).map((it,i)=>'<li><span>'+esc(it.display_name||it.product||'Item')+(it.flavor?' - '+esc(it.flavor):'')+' <em>'+esc((it.quantity||it.boxes||'')+' '+(it.unit||'Box'))+'</em></span><button type="button" class="rq-pq-one" data-aa="pq-one" data-id="'+esc(q.id)+'" data-i="'+i+'" aria-label="Add '+esc(it.display_name||it.product||'item')+' to my cart">Add</button></li>').join('')+(its.length>6?'<li class="aa-more">and '+(its.length-6)+' more in this quote</li>':'')+'</ul></div>'}).join('')})}

// ---- views: sign-up, sign-in (+ forgot / reset), soon
function paintSignup(pg){paint(pg,s=>formSignup(s))}
function paintSignin(pg,view,next){const t={in:'Sign in',forgot:'Reset your password',recovery:'Choose a new password'}[view]||'Sign in';setH1(pg,t);
 if(view==='recovery'){const k=recovKind();
  if(k==='confirm'){doConfirmReturn();return}
  if(k==='confirmed'){RECOV='';setH1(pg,'Email confirmed');paint(pg,()=>msgCard('Email confirmed','Email confirmed, please sign in','Thank you. Your email is confirmed. Sign in to open your account.','<p><button type="button" class="rq-btn" data-aa="view" data-v="in">Sign in</button></p>'));return}
  if(k==='error'){RECOV='';setH1(pg,'Link expired');paint(pg,()=>msgCard('Link expired','This link is no longer valid','Links work once and expire after a while. For a password reset, request a new link. For a new account, sign in and we will offer to resend the confirmation email.','<p><button type="button" class="rq-btn" data-aa="view" data-v="forgot">Send a new reset link</button> <button type="button" class="rq-btn ghost" data-aa="view" data-v="in">Sign in</button></p>'));return}
  paint(pg,s=>formReset(s));return}
 paint(pg,s=>view==='forgot'?formForgot(s):formSignin(s,next))}
function soonState(pg){setH1(pg,state.page==='admin'?'Retailer accounts':state.page==='signup'?'Create your account':state.page==='account'?'Account':'Sign in');
 paint(pg,()=>'<div class="rq-card aa-card aa-msg aa-soon"><p class="rq-pill">Coming soon</p><h2 class="rq-h2">Accounts are opening soon</h2><p>Retailer accounts with a saved quote list and quote history are on the way. Until then you can browse the catalog and request a quote as a guest. It takes about a minute.</p><p><a class="rq-btn" href="/shop/quote/">Get a quote</a> <a class="rq-btn ghost" href="/shop/c/all/">Browse products</a></p></div>')}

// ---- dashboard
const D={q:null,p:null,edit:false,err:''};
function statusBadge(st){const ok=st==='approved';return '<span class="aa-badge '+(ok?'is-ok':'is-wait')+'"><i aria-hidden="true"></i>Account status: '+(ok?'Approved':'Pending review')+'</span>'}
function dashCart(){const ids=Object.keys(cart).filter(isLine);if(!ids.length)return '<p class="rq-empty">Your saved cart is empty. Add products from the catalog and they will be saved here.</p><p><a class="rq-btn" href="/shop/c/all/">Browse products</a></p>';
 return '<div class="aa-lines">'+ids.slice(0,12).map(k=>{const x=cxOf(k);if(x)return '<div class="aa-line"><b>'+esc((x.b?x.b+' ':'')+x.n)+'</b>'+(x.v?'<span>'+esc(x.v)+'</span>':'')+'<em>'+esc(cxLine(x,cart[k]))+'</em></div>';const q=ck(k),p=byId(q.id);return '<div class="aa-line"><b>'+esc(strip(p))+'</b>'+(q.fl?'<span>Flavor: '+esc(q.fl)+'</span>':'')+'<em>'+esc(unitLine(p,q.un,cart[k]))+'</em></div>'}).join('')+(ids.length>12?'<p class="rq-note">and '+(ids.length-12)+' more</p>':'')+'</div>'
 +'<p class="rq-note" style="margin:10px 0 16px"><b>'+fb(boxes())+'</b> boxes in total</p><p><a class="rq-btn" href="/shop/quote/">Review and request a quote</a></p>'}
const TRK={fedex:{n:'FedEx',u:n=>'https://www.fedex.com/fedextrack/?trknbr='+encodeURIComponent(n)},ups:{n:'UPS',u:n=>'https://www.ups.com/track?tracknum='+encodeURIComponent(n)},physical:{n:'Physical delivery',u:()=>''}};
const trkLbl=t=>t.c==='physical'?(t.n&&t.n!=='Physical delivery'?'Physical delivery - '+t.n:'Physical delivery'):t.name+' '+t.n;
const trkOf=pl=>{pl=pl||{};const c=String(pl.tracking_carrier||'').toLowerCase(),n=String(pl.tracking_number||'').trim();return TRK[c]&&n?{c,n,name:TRK[c].n,url:TRK[c].u(n)}:null};
const invOf=pl=>{const i=pl&&pl.invoice;return i&&typeof i==='object'&&i.path?{path:String(i.path),name:String(i.name||'invoice.pdf'),size:+i.size||0,at:i.uploaded_at||'',by:i.uploaded_by||'',num:String(i.number||'').trim()}:null};
const invGuess=n=>{const m=String(n||'').replace(/\.pdf$/i,'').match(/(?:inv(?:oice)?[\s_#:.-]*)?([A-Za-z]{0,4}-?\d{3,}[\w-]*)/i);return m?m[1].toUpperCase():''};
const fsize=n=>n>=1048576?(n/1048576).toFixed(1)+' MB':Math.max(1,Math.round(n/1024))+' KB';
function viewInvoice(path,btn){const w=window.open('','_blank');if(btn)btn.disabled=true;return B.invoiceUrl(path,'',true).then(u=>{if(w)w.location.href=u;else location.href=u},()=>{if(w)w.close();toast('Could not open the invoice. Please try again.')}).then(()=>{if(btn)btn.disabled=false})}
function dlInvoice(path,name,btn){if(btn)btn.disabled=true;return B.invoiceUrl(path,name).then(u=>{const l=document.createElement('a');l.href=u;l.download=name||'invoice.pdf';l.rel='noopener';document.body.appendChild(l);l.click();l.remove()},()=>toast('Could not open the invoice. Please try again.')).then(()=>{if(btn)btn.disabled=false})}
function dashQuotes(){if(D.err==='q')return '<p class="rq-empty">We could not load your quote history right now. Please refresh in a moment.</p>';if(D.q===null)return '<p class="rq-empty">Loading your quotes...</p>';
 if(!D.q.length)return '<p class="rq-empty">No quote requests yet. When you send a quote while signed in, it is saved here so you can re-order in one tap.</p><p><a class="rq-btn ghost" href="/shop/c/all/">Browse products</a></p>';
 return D.q.map(q=>{const p=q.payload||{},its=p.items||[],ref=p.ref||String(q.id).slice(0,8);return '<div class="aa-q"><div class="aa-q-h"><div><b>'+esc(ref)+'</b><span>'+esc(fdate(q.created_at))+' - '+esc(fb(+q.total_boxes||0))+' boxes</span>'+(p.address?'<span>Ship to: '+(p.ship_shop?esc(p.ship_shop)+', ':'')+esc(p.address)+'</span>':'')+'</div>'+(p.cancelled_at?'<span class="aa-badge sm is-x"><i aria-hidden="true"></i>Cancelled</span>':'<button type="button" class="rq-btn ghost aa-sm" data-aa="reorder" data-id="'+esc(q.id)+'">Re-order</button>')+'</div>'
  +'<ul class="aa-q-l">'+its.slice(0,5).map(it=>'<li>'+esc(it.display_name||it.product||'Item')+(it.flavor?' - '+esc(it.flavor):'')+' <em>'+esc((it.quantity||it.boxes||'')+' '+(it.unit||'Box'))+'</em></li>').join('')+(its.length>5?'<li class="aa-more">and '+(its.length-5)+' more</li>':'')+(its.length?'':'<li class="aa-more">Notes only</li>')+'</ul>'+(()=>{if(p.cancelled_at)return '';const t=trkOf(p),iv=invOf(p),ivh=iv?'<div class="aa-trk"><p><b>Your invoice is ready.</b> '+esc(iv.name)+(iv.size?' ('+esc(fsize(iv.size))+')':'')+'</p><button type="button" class="rq-btn ghost aa-sm" data-aa="dl-inv" data-path="'+esc(iv.path)+'" data-name="'+esc(iv.name)+'">Download invoice</button></div>':'';const tk=t&&t.c==='physical'?'<div class="aa-trk"><p><b>Your order is being delivered in person.</b>'+(t.n&&t.n!=='Physical delivery'?' '+esc(t.n):' Our team will bring it to you directly.')+'</p></div>':t?'<div class="aa-trk"><p><b>Your order has been shipped.</b> Tracking number: <span class="aa-tnw"><span class="aa-tn">'+esc(t.n)+'</span><button type="button" class="aa-cp" data-aa="copy-trk" data-n="'+esc(t.n)+'" data-tip="Copy tracking number" title="Copy tracking number" aria-label="Copy tracking number">'+ibIc('copy')+'</button></span></p><a class="rq-btn aa-sm" href="'+esc(t.url)+'" target="_blank" rel="noopener noreferrer">Track order</a></div>':q.confirmed_at?'<div class="aa-trk"><p><b>Your order is about to ship.</b> We will add your tracking number here as soon as it is on its way.</p></div>':'';return tk+ivh})()+'</div>'}).join('')}
function dashHTML(s){const p=PROF;if(!p)return '<p class="rq-empty">Loading your account...</p>';
 const row=(k,v)=>'<div><dt>'+k+'</dt><dd>'+(v||'<span class="aa-none">Not provided</span>')+'</dd></div>';
 const prof=D.edit?'<form class="aa-edit" data-af="profile" novalidate>'+profFields(s,p,'pr-')+'<p class="rq-note" style="margin:-4px 0 14px">Email: '+esc(p.email||SESS.user.email)+' (contact us to change it)</p><p class="rq-err aa-ferr" data-err role="alert"></p><div class="aa-btns"><button type="submit" class="rq-btn">Save changes</button><button type="button" class="rq-btn ghost" data-aa="edit-off">Cancel</button></div></form>'
  :'<dl class="aa-dl">'+row('Name',esc(p.name))+row('Shop',esc(p.shop))+row('Email',esc(p.email||SESS.user.email))+row('Phone',p.phone?'<a href="tel:+1'+us10(p.phone)+'">'+esc(p.phone)+'</a>':'')+row('WhatsApp',p.whatsapp?'<a href="'+esc(waLink(p.whatsapp))+'" target="_blank" rel="noopener">'+esc(p.whatsapp)+'</a>':'')+row('Address',esc(p.address))+row('State',esc(p.state))+row('Payment preference',esc(p.payment_pref))+row('Looking for',esc(p.requirements))+'</dl><p style="margin-top:6px"><button type="button" class="rq-btn ghost aa-sm" data-aa="edit-on">Edit profile</button></p>';
 const note=p.status==='approved'?'Your account is approved. Request a quote any time and our team will connect with you.':'Our team is reviewing your account. You can browse and request quotes in the meantime, nothing is on hold.';
 return (WELCOME?'<div class="aa-welcome" role="status"><b>'+(WELCOME==='confirmed'?'Email confirmed. ':'')+'Welcome to Red Apple Distribution.</b> Your account is ready and we have your details.</div>':'')
 +'<div class="aa-top">'+statusBadge(p.status)+'<p class="aa-note">'+note+'</p></div>'
 +'<div class="rq-grid aa-dgrid"><div class="rq-card"><h2 class="rq-h2">Your profile</h2>'+prof+'</div><div class="rq-card"><h2 class="rq-h2">Saved cart</h2>'+dashCart()+'</div></div>'
 +'<div class="rq-card aa-hist"><h2 class="rq-h2">Quote history</h2>'+dashQuotes()+'</div>'
 +'<p class="aa-out"><button type="button" class="rq-btn ghost" data-aa="signout">Sign out</button></p>'}
function paintDash(pg){if(!pg||state.page!=='account')return;paint(pg,s=>dashHTML(s))}
async function loadDash(){const pg=MAIN();paintDash(pg);
 const [,q]=await Promise.all([loadProfile(),B.listQuotes().catch(e=>{D.err='q';return null})]);
 if(!SESS)return;D.q=q||[];if(q)D.err='';paintDash(MAIN());
 if(!PROF)paint(MAIN(),()=>'<div class="rq-card aa-card aa-msg"><h2 class="rq-h2">We are setting up your profile</h2><p>This can take a moment. Please refresh the page, or contact us if it keeps happening.</p><p><button type="button" class="rq-btn" data-aa="signout">Sign out</button></p></div>')}

// ---- admin approvals (UI check is cosmetic; the database policies decide)
const A={rows:null,q:'',f:'all',err:'',loading:false,tab:'accounts',quotes:null,qerr:'',qloading:false,qq:'',qf:'all',qt:'all',qa:'all',qSel:'',qTab:'',qCancel:'',aSel:''};
const isTestAcc=r=>/^(iamgauravdgr52@gmail\.com|gaurav[^@]*@.+)$/i.test(String(r.email||'').trim())||/^test\b/i.test(String(r.shop||'').trim()),isStaff=r=>/@redappledistro\.com$/i.test(r.email||'')||ADMINS.includes(r.email)||isTestAcc(r),shopRows=()=>(A.rows||[]).filter(r=>!isStaff(r));
let _no=null,_noK='';
function acctNo(r){if(!canAcct()&&A.acctMap&&A.acctMap[r.id])return A.acctMap[r.id];const ids=shopRows().slice().sort((x,y)=>String(x.created_at||'').localeCompare(String(y.created_at||''))||String(x.id).localeCompare(String(y.id))).map(x=>x.id),k=ids.join('|');if(_noK!==k){_noK=k;_no=new Map(ids.map((id,i)=>[id,i+1]))}return 'RA-A'+String(1000+(_no.get(r.id)||0))}
function admRows(){const q=A.q.toLowerCase();return shopRows().filter(r=>(A.f==='all'||r.status===A.f)&&(!q||[r.shop,r.name,r.email,r.phone,r.whatsapp,r.address,r.state,r.payment_pref,r.requirements].join(' ').toLowerCase().includes(q)))}
const AB_RE=/\s*\[Added by agent ([^\]]+)\]\s*$/i;
const admBy=r=>{const m=AB_RE.exec(String(r.requirements||'')),e=m?m[1].trim():'',nm=e.includes('@')?e.split('@')[0].replace(/^./,c=>c.toUpperCase()):e;return{by:nm,em:e.includes('@')?e:'',req:String(r.requirements||'').replace(AB_RE,'').trim()}};
function admBody(){if(A.loading&&!A.rows)return '<p class="rq-empty">Loading accounts...</p>';if(A.err)return '<p class="rq-empty">'+esc(A.err)+'</p>';const rows=admRows();
 if(!rows.length)return '<p class="rq-empty">No accounts match.</p>';
 return '<div class="adm-wrap"><table class="adm-tbl adm-acc"><thead><tr><th>Account #</th><th>Shop</th><th>Owner</th><th>Email</th><th>Phone / WhatsApp</th><th>State</th><th>Address</th><th>Looking for</th><th>Added by</th><th>Joined</th><th>Status</th><th><span class="sr-only">Action</span></th></tr></thead><tbody>'
 +rows.map(r=>{const ok=r.status==='approved',wa=waLink(r.whatsapp),x=admBy(r);return '<tr data-row="'+esc(r.id)+'"><td data-l="Account #" class="adm-no">'+acctNo(r)+'</td><td data-l="Shop"><b class="adm-cl" title="'+esc(r.shop||'')+'">'+esc(r.shop||'-')+'</b></td><td data-l="Owner"><div class="adm-cl" title="'+esc(r.name||'')+'">'+esc(r.name||'-')+'</div></td>'
  +'<td data-l="Email" class="adm-em"><a class="adm-eml" title="'+esc(r.email)+'" data-eml="'+esc(r.email)+'" href="mailto:'+esc(r.email)+'">'+esc(r.email)+'</a></td>'
  +'<td data-l="Phone / WhatsApp" class="adm-ph">'+(r.phone?'<a class="adm-ct" href="tel:+1'+us10(r.phone)+'" title="Phone">'+ibIc('phone')+esc(r.phone)+'</a>':'')+(wa?'<a class="adm-ct" href="'+esc(wa)+'" target="_blank" rel="noopener" title="WhatsApp">'+ibIc('wa')+esc(r.whatsapp)+'</a>':'')+(!r.phone&&!wa?'-':'')+'</td>'
  +'<td data-l="State"'+((r.payment_pref||r.heard_from)?' title="'+esc((r.payment_pref?'Pays by '+String(r.payment_pref).toLowerCase():'')+(r.payment_pref&&r.heard_from?'. ':'')+(r.heard_from?'Heard about us: '+(HEARD_L[r.heard_from]||r.heard_from):''))+'"':'')+'>'+esc(r.state||'-')+'</td><td data-l="Address" class="adm-ad"><div class="adm-cl" title="'+esc(r.address||'')+'">'+esc(r.address||'-')+'</div></td>'
  +'<td data-l="Looking for" class="adm-req">'+(x.req?'<div class="adm-note" role="button" tabindex="0" data-aa="adm-note" title="Click to expand or collapse">'+esc(x.req)+'</div>':'-')+'</td><td data-l="Added by" class="adm-by"'+(x.em?' title="'+esc(x.em)+'"':'')+'>'+esc(x.by||'Website')+'</td><td data-l="Joined" class="adm-dt">'+esc(fdate(r.created_at))+'</td>'
  +'<td data-l="Status"><span class="adm-st '+(ok?'is-ok':'is-wait')+'">'+(ok?'Approved':'Pending')+'</span>'+(r.welcomed_at?'<span class="adm-wl" title="Welcome email sent '+esc(fdate(r.welcomed_at))+' by '+esc(r.welcomed_by||'staff')+'">Welcome sent</span>':'')+'</td>'
  +'<td class="adm-act">'+(ok&&r.email?ib('mail',r.welcomed_at?'Send another email':'Send welcome email','data-aa="adm-mail" data-id="'+esc(r.id)+'"',{pri:!r.welcomed_at,label:'Email '+(r.shop||r.email)}):'')+(ok?ib('ban','Revoke access','data-aa="adm-set" data-id="'+esc(r.id)+'" data-to="pending"',{label:'Revoke access for '+(r.shop||r.email)}):ib('check','Approve account','data-aa="adm-set" data-id="'+esc(r.id)+'" data-to="approved"',{pri:1,label:'Approve '+(r.shop||r.email)}))+'</td></tr>'}).join('')+'</tbody></table></div>'}
function admCount(){const r=shopRows();return r.length+' accounts, '+r.filter(x=>x.status!=='approved').length+' pending, showing '+admRows().length}
function admPaintBody(pg){$$('[data-adm-body]',pg).forEach(e=>{e.innerHTML=admBody()});$$('[data-adm-count]',pg).forEach(e=>{e.textContent=A.rows?admCount():''})}
const ADMTAB=s=>'<div class="adm-tabs" role="tablist" aria-label="Admin sections">'+(canAcct()?'<button type="button" role="tab" class="adm-tab'+(A.tab==='accounts'?' on':'')+'" aria-selected="'+(A.tab==='accounts')+'" data-aa="adm-tab" data-tab="accounts">Accounts</button>':'')+'<button type="button" role="tab" class="adm-tab'+(A.tab==='quotes'?' on':'')+'" aria-selected="'+(A.tab==='quotes')+'" data-aa="adm-tab" data-tab="quotes">Quotes</button><button type="button" role="tab" class="adm-tab'+(A.tab==='newquote'?' on':'')+'" aria-selected="'+(A.tab==='newquote')+'" data-aa="adm-tab" data-tab="newquote">New quote</button><button type="button" role="tab" class="adm-tab'+(A.tab==='addacct'?' on':'')+'" aria-selected="'+(A.tab==='addacct')+'" data-aa="adm-tab" data-tab="addacct">Add account</button><button type="button" role="tab" class="adm-tab'+(A.tab==='myaccts'?' on':'')+'" aria-selected="'+(A.tab==='myaccts')+'" data-aa="adm-tab" data-tab="myaccts">Edit accounts</button></div>';
function paintAdmin(pg){setH1(pg,'Retailer accounts');if(A.qSel&&(!SESS||A.tab!=='quotes')){A.qSel='';qDrawerPaint()}
 if(!SESS){paint(pg,s=>'<p class="rq-lead" style="margin-bottom:18px">Team sign-in.</p>'+formSignin(s,'admin'));return}
 if(!isAdmin()){paint(pg,()=>'<div class="rq-card aa-card aa-msg"><h2 class="rq-h2">Not authorised</h2><p>This account does not have access to this page.</p><p><button type="button" class="rq-btn ghost" data-aa="signout">Sign out</button></p></div>');return}
 if(A.tab==='accounts'&&!canAcct())A.tab='newquote';
 if(A.tab==='addacct'){acPaintAll(pg);return}
 if(A.tab==='myaccts'){myPaintAll(pg);if(MY.list===null&&!MY.busy)myLoad();return}
 if(A.tab==='newquote'){nqPaintAll(pg);if(!A.rows&&!A.loading)admLoad();return}
 if(A.tab==='quotes'){setH1(pg,'Quotes');
  paint(pg,s=>ADMTAB(s)+'<div class="adm-bar adm-qbar"><div class="rq-f"><label for="adm-qq-'+s+'">Search</label><input class="rq-in" id="adm-qq-'+s+'" type="search" data-aa-in="qq" autocomplete="off" placeholder="Shop, quote ref, email" value="'+esc(A.qq)+'"></div>'
   +'<div class="rq-f"><label for="adm-qf-'+s+'">Show</label><select class="rq-sel" id="adm-qf-'+s+'" data-aa-in="qf">'+opt('all',A.qf==='all','All')+opt('new',A.qf==='new','New')+opt('confirmed',A.qf==='confirmed','Confirmed')+opt('cancelled',A.qf==='cancelled','Cancelled')+(canAcct()?opt('removed',A.qf==='removed','Removed'):'')+'</select></div>'
   +'<div class="rq-f"><label for="adm-qt-'+s+'">Quote type</label><select class="rq-sel" id="adm-qt-'+s+'" data-aa-in="qt">'+opt('all',A.qt==='all','All types')+opt('Retailer',A.qt==='Retailer','Retailers')+opt('Guest',A.qt==='Guest','Guests')+opt('Agent',A.qt==='Agent','Agents / employees')+'</select></div>'
   +(canAcct()?'<div class="rq-f"><label for="adm-qa-'+s+'">Agent</label><select class="rq-sel" id="adm-qa-'+s+'" data-aa-in="qa">'+opt('all',A.qa==='all','All agents')+ADMINS.map(e=>String(e).toLowerCase()).filter((e,n,a)=>a.indexOf(e)===n).map(e=>opt(e,A.qa===e,asnName(e))).join('')+'</select></div>':'')
   +'<div class="adm-tools">'+ib('refresh','Refresh','data-aa="adm-qreload"')+ib('logout','Sign out','data-aa="signout"')+'</div></div>'
   +'<div class="aa-count qx-wrap" data-adm-qcount role="status"></div><div class="rq-card adm-card" data-adm-qbody></div>');
  admPaintQ(pg,true);if(!A.quotes&&!A.qloading)admQLoad();return}
 paint(pg,s=>ADMTAB(s)+'<div class="adm-bar"><div class="rq-f"><label for="adm-q-'+s+'">Search</label><input class="rq-in" id="adm-q-'+s+'" type="search" data-aa-in="q" autocomplete="off" placeholder="Shop, name, email, phone, state" value="'+esc(A.q)+'"></div>'
  +'<div class="rq-f"><label for="adm-f-'+s+'">Show</label><select class="rq-sel" id="adm-f-'+s+'" data-aa-in="f">'+opt('all',A.f==='all','All')+opt('pending',A.f==='pending','Pending')+opt('approved',A.f==='approved','Approved')+'</select></div>'
  +'<div class="adm-tools">'+ib('copy','Copy emails','data-aa="adm-copy"')+ib('refresh','Refresh','data-aa="adm-reload"')+ib('logout','Sign out','data-aa="signout"')+'</div></div>'
  +'<p class="aa-count" data-adm-count role="status"></p><div class="rq-card adm-card" data-adm-body></div>');
 admPaintBody(pg);if(!A.rows&&!A.loading)admLoad()}
// ---- quotes: list, detail panel, and order confirmation emails sent through the send-confirmation edge function.
const qUnits=r=>{const m=new Map();(Array.isArray(r.items)?r.items:[]).forEach(i=>{const n=Math.floor(+(i&&(i.quantity!=null?i.quantity:i.boxes)));if(!(n>0))return;const u=String(i.unit||'').trim()||'unit',k=u.toLowerCase();m.set(k,{u:m.has(k)?m.get(k).u:u,n:(m.has(k)?m.get(k).n:0)+n})});const o=[...m.values()];return o.length?o.map(x=>'<span class="qu">'+esc(x.n+' '+x.u)+'</span>').join(''):'-'};
function qRows(){const pr={};(A.rows||[]).forEach(x=>{pr[x.id]=x});const gs=(A.guests||[]).map(g=>{const pl=g.payload||{};return{id:'g-'+g.id,gid:g.id,guest:true,tok:'',replied:g.replied_at||'',confirmed:g.confirmed_at||'',confirmedBy:g.confirmed_by||'',created:g.created_at,boxes:+g.total_boxes||0,ref:String(g.ref||pl.ref||String(g.id).slice(0,8)),shop:pl.business||'',name:pl.name||'',email:pl.email||'',phone:pl.whatsapp||'',state:pl.state||'',contactVia:pl.preferred_contact||'',items:Array.isArray(pl.items)?pl.items:[],notes:pl.notes||'',source:'guest',heard:pl.heard_from||'',rcvEm:pl.received_emailed_at||'',rcvBy:pl.received_emailed_by||'',total:+pl.order_total||0,ship:+pl.shipping_total||0,itemsTot:+pl.items_total||0,agent:'',cancelled:pl.cancelled_at||'',cancelBy:pl.cancelled_by||'',cancelWhy:pl.cancel_reason||'',removed:pl.removed_at||'',removeBy:pl.removed_by||'',removeWhy:pl.remove_reason||'',edited:pl.edited_at||'',editBy:pl.edited_by||'',trk:trkOf(pl),trkAt:pl.tracking_added_at||'',trkBy:pl.tracking_added_by||'',inv:invOf(pl),pays:paysOf(pl),dels:delOf(pl),lic:licOf(pl),lfs:lfOf(pl),invEm:pl.invoice_emailed_at||'',paidAt:String(pl.paid_at||''),stkEm:String(pl.stock_emailed_at||''),asn:String(pl.assigned_to||''),asnBy:String(pl.assigned_by||''),asnAt:String(pl.assigned_at||''),trkEm:pl.tracking_emailed_at||'',cxEm:pl.cancel_emailed_at||'',uid:'',addr:pl.address||''}});
 return (A.quotes||[]).map(q=>{const p=pr[q.user_id]||{},pl=q.payload||{};
 return{id:q.id,tok:q.share_token||'',replied:q.replied_at||'',confirmed:q.confirmed_at||'',confirmedBy:q.confirmed_by||'',created:q.created_at,boxes:+q.total_boxes||0,ref:String(pl.ref||String(q.id).slice(0,8)),shop:pl.ship_shop||p.shop||pl.shop||'',name:p.name||pl.contact||'',email:p.email||pl.email||'',items:Array.isArray(pl.items)?pl.items:[],total:+pl.order_total||0,ship:+pl.shipping_total||0,itemsTot:+pl.items_total||0,notes:pl.notes||'',phone:p.phone||'',state:p.state||'',source:pl.source||'',agent:pl.created_by||'',cancelled:pl.cancelled_at||'',cancelBy:pl.cancelled_by||'',cancelWhy:pl.cancel_reason||'',removed:pl.removed_at||'',removeBy:pl.removed_by||'',removeWhy:pl.remove_reason||'',edited:pl.edited_at||'',editBy:pl.edited_by||'',trk:trkOf(pl),trkAt:pl.tracking_added_at||'',trkBy:pl.tracking_added_by||'',uid:q.user_id||'',heard:pl.heard_from||p.heard_from||'',inv:invOf(pl),pays:paysOf(pl),dels:delOf(pl),lic:licOf(pl),lfs:lfOf(pl),invEm:pl.invoice_emailed_at||'',paidAt:String(pl.paid_at||''),stkEm:String(pl.stock_emailed_at||''),asn:String(pl.assigned_to||''),asnBy:String(pl.assigned_by||''),asnAt:String(pl.assigned_at||''),trkEm:pl.tracking_emailed_at||'',cxEm:pl.cancel_emailed_at||'',addr:String(pl.address||p.address||'')}}).concat(gs).filter(r=>!isTestAcc(r)).sort((a,b)=>b.created<a.created?-1:1)}
const qAgent=r=>{if(r.guest)return 'Website (guest)';if(r.source!=='agent'&&!r.agent)return 'Website (retailer)';const e=String(r.agent||'').toLowerCase(),pr=(A.rows||[]).find(x=>String(x.email||'').toLowerCase()===e),nm=pr&&String(pr.name||'').trim();return nm||(e.split('@')[0]||'Agent').replace(/^./,c=>c.toUpperCase())};
function qFiltered(skip){const k=A.qq.toLowerCase();const out=qRows().filter(r=>(A.qf==='removed'?!!r.removed:!r.removed)&&(A.qf==='removed'||A.qf==='all'||(A.qf==='cancelled'?!!r.cancelled:(!r.cancelled&&(A.qf==='confirmed')===!!r.confirmed)))&&(A.qt==='all'||qType(r)===A.qt)&&(A.qa==='all'||String(r.agent||'').toLowerCase()===A.qa||String(r.asn||'').toLowerCase()===A.qa)&&(!k||[r.shop,r.ref,r.email,r.name,r.phone,qAgent(r),r.addr].join(' ').toLowerCase().includes(k))&&qColOk(r,skip));return skip?out:qSortRows(out)}
const QI={x:'<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg>',user:'<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><circle cx="12" cy="8" r="4"/><path d="M4 21c0-4 3.6-7 8-7s8 3 8 7"/></svg>'};
const IBP={pencil:'<path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z"/>',eye:'<path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12Z"/><circle cx="12" cy="12" r="3"/>',refresh:'<path d="M3 12a9 9 0 0 1 9-9 9.75 9.75 0 0 1 6.74 2.74L21 8M21 3v5h-5M21 12a9 9 0 0 1-9 9 9.75 9.75 0 0 1-6.74-2.74L3 16M8 16H3v5"/>',logout:'<path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4M16 17l5-5-5-5M21 12H9"/>',copy:'<rect x="8" y="8" width="14" height="14" rx="2"/><path d="M4 16c-1.1 0-2-.9-2-2V4c0-1.1.9-2 2-2h10c1.1 0 2 .9 2 2"/>',link:'<path d="M10 13a5 5 0 0 0 7.5.5l3-3a5 5 0 0 0-7-7l-1.7 1.7"/><path d="M14 11a5 5 0 0 0-7.5-.5l-3 3a5 5 0 0 0 7 7l1.7-1.7"/>',mail:'<rect x="2" y="4" width="20" height="16" rx="2"/><path d="m22 7-10 5L2 7"/>',code:'<path d="m16 18 6-6-6-6M8 6l-6 6 6 6"/>',trash:'<path d="M3 6h18M8 6V4h8v2M6 6l1 14h10l1-14M10 11v6M14 11v6"/>',ban:'<circle cx="12" cy="12" r="10"/><path d="m4.9 4.9 14.2 14.2"/>',x:'<path d="M18 6 6 18M6 6l12 12"/>',check:'<path d="M5 12.5l4.5 4.5L19 7.5"/>',clock:'<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',phone:'<path d="M22 16.9v3a2 2 0 0 1-2.2 2 19.8 19.8 0 0 1-8.6-3.1 19.5 19.5 0 0 1-6-6A19.8 19.8 0 0 1 2.1 4.2 2 2 0 0 1 4.1 2h3a2 2 0 0 1 2 1.7c.1 1 .4 1.9.7 2.8a2 2 0 0 1-.5 2.1L8.1 9.9a16 16 0 0 0 6 6l1.3-1.3a2 2 0 0 1 2.1-.4c.9.3 1.8.6 2.8.7a2 2 0 0 1 1.7 2Z"/>',wa:'<path d="M7.9 20A9 9 0 1 0 4 16.1L2 22Z"/><path d="M9 8.5c.3 2.2 2.3 4.7 5.5 5.5l1.2-1.2-1.7-1-.9.6c-.9-.4-1.7-1.2-2.1-2.1l.6-.9-1-1.7Z"/>',send:'<path d="m22 2-7 20-4-9-9-4Z"/><path d="M22 2 11 13"/>'};
/* icon-only button: tip is the hover/focus label, label is the accessible name */
const ibIc=n=>'<svg class="bi" viewBox="0 0 24 24" aria-hidden="true" focusable="false">'+IBP[n]+'</svg>';
const ib=(ic,tip,attrs,o)=>{o=o||{};return '<button type="button" class="rq-btn'+(o.pri?'':' ghost')+' ib'+(o.cls?' '+o.cls:'')+'" '+attrs+' data-tip="'+esc(tip)+'" aria-label="'+esc(o.label||tip)+'">'+ibIc(ic)+'</button>'};
const qType=r=>r.guest?'Guest':r.source==='agent'?'Agent':'Retailer';
const qTypeTag=r=>'<span class="qt-type qt-'+qType(r).toLowerCase()+'">'+(r.guest?QI.user:'')+qType(r)+'</span>';
const qStatus=r=>r.removed?{t:'Removed',c:'is-x'}:r.cancelled?{t:'Cancelled',c:'is-x'}:(r.confirmed||r.inv)?{t:'Confirmed',c:'is-ok'}:r.trk?{t:'Shipping',c:'is-ship'}:{t:'New',c:'is-wait'};

// ---- Excel-style column filters and sorting on the quotes table header.
const QB='(Blanks)';
const QCOLS=[
 {k:'shop',l:'Shop',g:r=>r.shop||''},{k:'email',l:'Email',g:r=>r.email||''},{k:'ref',l:'Quote ref',g:r=>r.ref||''},
 {k:'type',l:'Type',g:qType},{k:'date',l:'Date',g:r=>fdate(r.created),s:r=>String(r.created||'')},
 {k:'units',l:'Units',num:1,g:r=>r.boxes>0?String(r.boxes):'',s:r=>+r.boxes||0},{k:'total',l:'Total ($)',num:1,g:r=>r.total>0?m2(r.total):'',s:r=>+r.total||0},
 {k:'inv',l:'Invoice',g:r=>r.cancelled?'':r.inv?'Created':'Not created'},{k:'ps',l:'Payment status',g:r=>r.cancelled?'':r.paidAt?'Received':'Pending'},
 {k:'st',l:'Status',g:r=>qStatus(r).t},{k:'trk',l:'Tracking #',g:r=>r.trk?trkLbl(r.trk):''},
 {k:'pay',l:'Payment',g:r=>r.pays&&r.pays.length?'Uploaded':''},{k:'del',l:'Delivery',g:r=>r.dels&&r.dels.length?'Uploaded':''},
 {k:'lic',l:'License',g:r=>(r.lic&&DOCLIC.some(x=>String(r.lic[x[0]]||'').trim()))||(r.lfs&&r.lfs.length)?'Added':''}];
const qcol=k=>QCOLS.find(c=>c.k===k);
const qcv=(c,r)=>{const v=String(c.g(r)||'').trim();return v||QB};
A.qcf=A.qcf||{};A.qso=A.qso||null;
function qColOk(r,skip){for(const k in A.qcf){if(k===skip)continue;const c=qcol(k);if(c&&A.qcf[k].indexOf(qcv(c,r))<0)return false}return true}
function qSortRows(rows){const o=A.qso,c=o&&qcol(o.k);if(!c)return rows;const key=r=>c.s?c.s(r):qcv(c,r).toLowerCase();
 return rows.map((r,i)=>[r,i]).sort((x,y)=>{const a=key(x[0]),b=key(y[0]);const d=c.num||c.s?(a>b?1:a<b?-1:0):String(a).localeCompare(String(b),undefined,{numeric:true});return (d||x[1]-y[1])*(o.d==='desc'?-1:1)}).map(x=>x[0])}
function qTh(c){const on=!!A.qcf[c.k],so=A.qso&&A.qso.k===c.k?A.qso.d:'';
 return '<th'+(c.num?' class="num"':'')+(so?' aria-sort="'+(so==='asc'?'ascending':'descending')+'"':'')+'><button type="button" class="cf-h'+(on?' on':'')+'" data-cf="'+c.k+'" aria-haspopup="dialog" aria-label="Filter and sort '+esc(c.l)+(on?' (filter on)':'')+'"><span>'+esc(c.l)+'</span><svg class="cf-ic" viewBox="0 0 24 24" aria-hidden="true" focusable="false">'+(on?'<path d="M3 5h18l-7 8v6l-4 2v-8Z"/>':'<path d="m6 9 6 6 6-6"/>')+'</svg>'+(so?'<i class="cf-so">'+(so==='asc'?'&#9650;':'&#9660;')+'</i>':'')+'</button></th>'}
function qCfBar(){const ks=Object.keys(A.qcf);if(!ks.length&&!A.qso)return '';return '<div class="cf-bar" role="status">'+(ks.length?'Filtered by: <b>'+ks.map(k=>esc(qcol(k).l)).join(', ')+'</b>':'')+(A.qso?(ks.length?' &middot; ':'')+'Sorted by <b>'+esc(qcol(A.qso.k).l)+'</b> '+(A.qso.d==='asc'?'A-Z':'Z-A'):'')+' <button type="button" class="rq-btn ghost aa-sm" data-cf-clear="1">Clear filters and sorting</button></div>'}
let CF=null;
function cfClose(){const e=document.getElementById('cf-pop');if(e)e.remove();CF=null}
function cfList(){const c=qcol(CF.k),q=CF.q.toLowerCase(),vs=CF.vals.filter(v=>!q||v.toLowerCase().includes(q));
 return '<label class="cf-i cf-all"><input type="checkbox" data-cf-all'+(vs.length&&vs.every(v=>CF.sel.has(v))?' checked':'')+'> <span>(Select all'+(q?' results':'')+')</span></label>'+vs.map(v=>'<label class="cf-i"><input type="checkbox" data-cf-v="'+esc(v)+'"'+(CF.sel.has(v)?' checked':'')+'> <span>'+esc(v)+'</span></label>').join('')+(vs.length?'':'<p class="cf-none">No matches</p>')}
function cfOpen(k,btn){if(CF&&CF.k===k){cfClose();return}cfClose();const c=qcol(k);if(!c)return;
 const seen=new Map();qFiltered(k).forEach(r=>{const v=qcv(c,r);if(!seen.has(v))seen.set(v,c.s?c.s(r):v.toLowerCase())});
 const vals=[...seen.keys()].sort((a,b)=>a===QB?1:b===QB?-1:c.s?(seen.get(a)>seen.get(b)?1:-1):a.localeCompare(b,undefined,{numeric:true}));
 const cur=A.qcf[k];CF={k,vals,q:'',sel:new Set(cur?cur.filter(v=>vals.indexOf(v)>-1):vals)};
 const d=document.createElement('div');d.id='cf-pop';d.setAttribute('role','dialog');d.setAttribute('aria-label','Filter '+c.l);
 d.innerHTML='<div class="cf-sort"><button type="button" data-cf-sort="asc">Sort A to Z</button><button type="button" data-cf-sort="desc">Sort Z to A</button></div><input class="rq-in cf-q" type="search" placeholder="Search" aria-label="Search values" autocomplete="off"><div class="cf-list">'+cfList()+'</div><div class="cf-foot"><button type="button" data-noico="1" data-cf-x="1">Cancel</button><button type="button" data-noico="1" data-cf-ok="1">OK</button></div>';
 document.body.appendChild(d);const r=btn.getBoundingClientRect(),w=Math.min(260,innerWidth-16);d.style.width=w+'px';d.style.left=Math.max(8,Math.min(r.left,innerWidth-w-8))+'px';d.style.top=Math.min(r.bottom+4,innerHeight-Math.min(d.offsetHeight,innerHeight-16)-8)+'px';
 const i=d.querySelector('.cf-q');if(i)i.focus()}
function cfApply(){if(!CF)return;const k=CF.k,all=CF.vals.every(v=>CF.sel.has(v));if(all)delete A.qcf[k];else A.qcf[k]=CF.vals.filter(v=>CF.sel.has(v));cfClose();admPaintQ(MAIN(),true)}
document.addEventListener('click',e=>{const t=e.target;if(!t.closest)return;
 const h=t.closest('[data-cf]');if(h&&state.page==='admin'){e.stopPropagation();cfOpen(h.dataset.cf,h);return}
 if(t.closest('[data-cf-clear]')){A.qcf={};A.qso=null;cfClose();admPaintQ(MAIN(),true);return}
 const pop=t.closest('#cf-pop');if(!pop){if(CF)cfClose();return}
 const so=t.closest('[data-cf-sort]');if(so&&CF){A.qso={k:CF.k,d:so.dataset.cfSort};cfClose();admPaintQ(MAIN(),true);return}
 if(t.closest('[data-cf-x]')){cfClose();return}if(t.closest('[data-cf-ok]')){cfApply()}},true);
document.addEventListener('change',e=>{const t=e.target;if(!CF||!t.closest||!t.closest('#cf-pop'))return;const q=CF.q.toLowerCase(),vs=CF.vals.filter(v=>!q||v.toLowerCase().includes(q));
 if(t.hasAttribute('data-cf-all')){vs.forEach(v=>t.checked?CF.sel.add(v):CF.sel.delete(v));document.querySelector('#cf-pop .cf-list').innerHTML=cfList()}
 else if(t.hasAttribute('data-cf-v')){const v=t.getAttribute('data-cf-v');t.checked?CF.sel.add(v):CF.sel.delete(v);const al=document.querySelector('#cf-pop [data-cf-all]');if(al)al.checked=vs.every(x=>CF.sel.has(x))}});
document.addEventListener('input',e=>{const t=e.target;if(!CF||!t.classList||!t.classList.contains('cf-q'))return;CF.q=t.value;document.querySelector('#cf-pop .cf-list').innerHTML=cfList()});
document.addEventListener('keydown',e=>{if(!CF)return;if(e.key==='Escape'){const k=CF.k;cfClose();const b=document.querySelector('[data-cf="'+k+'"]');if(b)b.focus()}else if(e.key==='Enter'&&e.target.classList&&e.target.classList.contains('cf-q')){e.preventDefault();cfApply()}});
function qBody(){if(A.qloading&&!A.quotes)return '<p class="rq-empty">Loading quotes...</p>';if(A.qerr)return '<p class="rq-empty">'+esc(A.qerr)+'</p>';const rows=qFiltered();
 if(!rows.length)return qCfBar()+'<p class="rq-empty">No quotes match.</p>';
 return qCfBar()+'<div class="adm-wrap"><table class="adm-tbl adm-q2"><colgroup><col class="c-shop"><col class="c-mail"><col class="c-ref"><col class="c-type"><col class="c-date"><col class="c-box"><col class="c-tot"><col class="c-inv"><col class="c-ps"><col class="c-st"><col class="c-trk"><col class="c-pay"><col class="c-del"><col class="c-lic"><col class="c-act"></colgroup><thead><tr>'+QCOLS.map(qTh).join('')+'<th><span class="sr-only">Actions</span></th></tr></thead><tbody>'
 +rows.map(r=>{const st=qStatus(r),id=esc(r.id);return '<tr class="qt-row'+(A.qSel===r.id?' on':'')+'" data-nq="qview" data-id="'+id+'"><td data-l="Shop" class="qt-shop"><b title="'+esc(r.shop||'')+'">'+esc(r.shop||'-')+'</b>'+(r.guest&&r.asn?'<small class="asn-tag" title="Assigned to '+esc(r.asn)+'">Assigned: '+esc(asnName(r.asn))+'</small>':'')+'</td><td data-l="Email" class="qt-mail" title="'+esc(r.email||'')+'">'+esc(r.email||'-')+'</td><td data-l="Quote ref" class="qt-ref">'+esc(r.ref)+'</td><td data-l="Type">'+qTypeTag(r)+'</td><td data-l="Date">'+esc(fdate(r.created))+'</td><td data-l="Units" class="num">'+qUnits(r)+'</td><td data-l="Total ($)" class="num">'+(r.total>0?esc(m2(r.total)):'-')+'</td><td data-l="Invoice" class="qt-trk">'+(r.cancelled?'-':'<span class="qt-invc"><button type="button" class="qt-trkb'+(r.inv?' has':'')+'" data-nq="inv-open" data-id="'+id+'" data-tip="'+(r.inv?'Open invoice maker':'Create invoice')+'" aria-label="'+(r.inv?'Open':'Create')+' invoice for '+esc(r.ref)+'">'+(r.inv?esc(r.inv.num||'Invoice'):'Create')+'</button>'+(r.inv?ib('eye','View invoice PDF','data-nq="inv-view" data-id="'+id+'"',{cls:'sm',label:'View invoice PDF for '+r.ref}):'')+'</span>')+'</td><td data-l="Payment status" class="qt-trk">'+psCell(r)+'</td><td data-l="Status"><span class="qt-st '+st.c+'">'+st.t+'</span></td><td data-l="Tracking #" class="qt-trk">'+(r.cancelled?'-':'<button type="button" class="qt-trkb'+(r.trk?' has':'')+'" data-nq="trkedit" data-id="'+id+'" data-tip="'+(r.trk?'Edit tracking number':'Add tracking number')+'" aria-label="'+(r.trk?'Edit':'Add')+' tracking number for '+esc(r.ref)+'">'+(r.trk?esc(trkLbl(r.trk)):'-')+'</button>')+'</td><td data-l="Payment proof" class="qt-trk">'+docCell(r,'pay')+'</td><td data-l="Delivery" class="qt-trk">'+docCell(r,'del')+'</td><td data-l="License" class="qt-trk">'+docCell(r,'lic')+'</td><td class="qt-act">'+(r.cancelled||r.removed?'<button type="button" class="rq-btn ghost ib ib-sp" tabindex="-1" disabled aria-hidden="true">'+ibIc('pencil')+'</button>':ib('pencil','Edit quote','data-nq="qedit" data-id="'+id+'"',{label:'Edit quote '+r.ref}))+ib('eye','View details','data-nq="qview" data-id="'+id+'"',{label:'View quote '+r.ref})+(canAcct()?(r.removed?ib('refresh','Restore quote','data-nq="qrestore" data-id="'+id+'"',{label:'Restore quote '+r.ref}):ib('trash','Cancel or remove quote','data-nq="qremove" data-id="'+id+'"',{label:'Cancel or remove quote '+r.ref})):'')+'</td></tr>'}).join('')+'</tbody></table></div>'}
function docCell(r,k){const id=esc(r.id),l=r.lic||{},ids=DOCLIC.map(x=>String(l[x[0]]||'').trim()).filter(Boolean);
 const lf=r.lfs||[],has=k==='pay'?r.pays.length>0:k==='del'?r.dels.length>0:ids.length>0||!!l.expiry||lf.length>0;if(r.cancelled&&!has)return '-';
 const txt=!has?'-':k==='pay'?(r.pays.length>1?r.pays.length+' files':r.pays[0].pdf?'PDF':'Photo'):k==='del'?r.dels.length+(r.dels.length===1?' photo':' photos'):(ids[0]||(lf.length?'':'Expiry'))+(ids.length>1?' +'+(ids.length-1):'')+(lf.length?(ids.length?' · ':'')+lf.length+(lf.length>1?' files':' file'):'');
 const tip=(has?(r.cancelled?'View ':'Edit '):'Add ')+DOCT[k].toLowerCase();
 return '<button type="button" class="qt-trkb'+(has?' has':'')+'" data-nq="qdoc-open" data-k="'+k+'" data-id="'+id+'" data-tip="'+esc(tip)+'" aria-label="'+esc(tip)+' for '+esc(r.ref)+'">'+esc(txt)+'</button>'}
function qItemsHTML(r){const its=r.items.filter(i=>i&&typeof i==='object');if(!its.length)return '<p class="qd-empty">No items listed on this quote.</p>';
 const li=its.map(i=>{const q=((i.quantity!=null?i.quantity:i.boxes)||''),u=String(i.unit||'').trim(),qt=String(q+' '+u).trim(),sub=[i.category,i.flavor,i.note].filter(x=>x&&String(x).trim()).join(' | '),has=i.agent_price!=null&&i.agent_price!=='',pr=has?+i.agent_price:0,sh=has?(+i.agent_shipping||0):0,tot=has?(i.line_total!=null?+i.line_total:pr*(+q||0)+sh):0;
  const priced=has?'<dl class="qd-pr"><div><dt>Qty</dt><dd>'+esc(qt)+'</dd></div><div><dt>Price / unit</dt><dd>'+esc(m2(pr))+'</dd></div>'+(sh>0?'<div><dt>Shipping</dt><dd>'+esc(m2(sh))+'</dd></div>':'')+'<div><dt>Total</dt><dd><b>'+esc(m2(tot))+'</b></dd></div></dl>':'';
  return '<li><div><b>'+esc((i.brand&&i.brand!==HB?i.brand+' ':'')+(i.display_name||i.product||'Item'))+'</b>'+(i.custom&&!i.agent_entered?' <em class="nq-badge">Not on website</em>':'')+(sub?'<span>'+esc(sub)+'</span>':'')+priced+'</div>'+(has?'':'<em class="qty">'+esc(qt)+'</em>')+'</li>'}).join('');
 const tot=r.total>0?'<dl class="qd-sum"><div><dt>Items</dt><dd>'+esc(m2(r.itemsTot))+'</dd></div><div><dt>Shipping</dt><dd>'+esc(m2(r.ship))+'</dd></div><div class="t"><dt>Total</dt><dd>'+esc(m2(r.total))+'</dd></div></dl>':'';
 return '<ul class="qd-items">'+li+'</ul>'+tot}
function qDetail(r){return asnBox(r)+qDetail0(r)}
function qDetail0(r){const dd=(k,v)=>v&&String(v).trim()?'<div><dt>'+k+'</dt><dd>'+v+'</dd></div>':'';
 if(r.removed)return '<p class="qd-note qd-sent"><b>Removed</b> on '+esc(fdate(r.removed))+(r.removeBy?' by '+esc(r.removeBy):'')+(r.removeWhy?'. Reason: '+esc(r.removeWhy):'')+'. It is hidden from the list and from the customer. Press Restore quote to bring it back.</p>'+qDetail2(r);return qDetail2(r)}
function qDetail2(r){const dd=(k,v)=>v&&String(v).trim()?'<div><dt>'+k+'</dt><dd>'+v+'</dd></div>':'';
 const mail=r.email?'<a href="mailto:'+esc(r.email)+'">'+esc(r.email)+'</a>':'',tel=r.phone?'<a href="tel:+1'+esc(us10(r.phone))+'">'+esc(fmtUS(r.phone))+'</a>':'';
 return '<dl class="qd-dl">'+dd('Contact',esc(r.name))+dd('Email',mail)+dd('Phone',tel)+dd('Ship to',r.addr?esc(r.addr):'')+dd('State',esc(r.state))+dd('Prefers',esc(r.contactVia))+dd('Heard about us',esc(HEARD_L[r.heard]||r.heard||''))+dd('Submitted',esc(fdate(r.created)))+dd('Units',qUnits(r)==='-'?'':qUnits(r))+dd('Order total',r.total>0?esc(m2(r.total)):'')+dd('Last edited',r.edited?esc(fdate(r.edited))+(r.editBy?'<span class="qd-sub">'+esc(r.editBy)+'</span>':''):'')+dd('Entered by',r.agent?esc(qAgent(r))+'<span class="qd-sub">'+esc(r.agent)+'</span>':'')+'</dl>'
 +'<section><h3 class="qd-sh">Items<span>'+r.items.filter(i=>i&&typeof i==='object').length+'</span></h3>'+qItemsHTML(r)+'</section>'
 +(r.notes?'<section><h3 class="qd-sh">Notes</h3><p class="qd-note">'+esc(r.notes)+'</p></section>':'')
 +qTrack(r)+qInvoice(r)
 +(r.cancelled?'<section><h3 class="qd-sh">Cancelled</h3><p class="qd-note">By '+esc(r.cancelBy||'staff')+' on '+esc(fdate(r.cancelled))+(r.cancelWhy?': '+esc(r.cancelWhy):'')+'</p></section>':'')}
function qTrack(r){if(r.cancelled&&!r.trk)return '';const t=r.trk,id=esc(r.id);
 if(r.cancelled)return '<section id="qd-trk" class="qd-off"><h3 class="qd-sh">Tracking<span>Cancelled order</span></h3><p class="qd-note"><b>'+esc(trkLbl(t))+'</b>'+(r.trkAt?'<span class="qd-sub">Added '+esc(fdate(r.trkAt))+(r.trkBy?' by '+esc(r.trkBy):'')+'</span>':'')+'</p><p class="rq-note">Shipped before it was cancelled. The retailer must refuse or return the package. '+(t.url?'<a href="'+esc(t.url)+'" target="_blank" rel="noopener noreferrer">Track on '+esc(t.name)+'</a>':'')+'</p></section>';
 return '<section id="qd-trk"><h3 class="qd-sh">Tracking</h3><div class="qd-trk"><div class="qd-trk-f"><div class="rq-f"><label for="qt-c">Carrier</label><select class="rq-sel" id="qt-c">'+opt('fedex',!t||t.c==='fedex','FedEx')+opt('ups',t&&t.c==='ups','UPS')+opt('physical',t&&t.c==='physical','Physical delivery')+'</select></div><div class="rq-f"><label for="qt-n" data-qt-l>'+(t&&t.c==='physical'?'Delivery note (optional)':'Tracking number')+'</label><input class="rq-in" id="qt-n" maxlength="40" autocomplete="off" placeholder="e.g. 794612345678" value="'+esc(t&&!(t.c==='physical'&&t.n==='Physical delivery')?t.n:'')+'"></div></div>'
 +'<div class="qd-btns"><button type="button" class="rq-btn" data-nq="trk-save" data-id="'+id+'" data-noico="1">Save tracking</button>'+(t?'<button type="button" class="rq-btn ghost" data-nq="trk-clear" data-id="'+id+'" data-noico="1">Remove</button>':'')+'</div>'
 +'<p class="rq-note">'+(t?(r.guest?'Email the tracking number to the customer from the Tracking tab. ':(t.c==='physical'?'The retailer sees that the order is being delivered in person. ':'The retailer sees a Track order button in their account. '))+(t.url?'<a href="'+esc(t.url)+'" target="_blank" rel="noopener noreferrer">Open on '+esc(t.name)+'</a>':'Marked as delivered in person.')+(r.trkAt?'<span class="qd-sub">Added '+esc(fdate(r.trkAt))+(r.trkBy?' by '+esc(r.trkBy):'')+'</span>':''):(r.guest?'Once saved, you can email it to the customer from the Tracking tab.':'Once saved, the retailer sees a Track order button in their account.'))+'</p></div></section>'}
async function trkSave(id,clear,btn){const q=qAny(id);if(!q||!SESS)return;const pl=Object.assign({},q.payload||{});
 if(clear){delete pl.tracking_carrier;delete pl.tracking_number;delete pl.tracking_added_at;delete pl.tracking_added_by}
 else{let n;const c=String((document.getElementById('qt-c')||{}).value||'').toLowerCase();n=String((document.getElementById('qt-n')||{}).value||'').replace(/\s+/g,'');
  if(!TRK[c]){toast('Choose FedEx, UPS or Physical delivery');return}
  if(c==='physical'){n=String((document.getElementById('qt-n')||{}).value||'').replace(/\s+/g,' ').trim().slice(0,40)||'Physical delivery'}
  else if(!/^[A-Za-z0-9]{8,30}$/.test(n)){toast('Enter a tracking number with 8 to 30 letters or digits');return}
  pl.tracking_carrier=c;pl.tracking_number=n;pl.tracking_added_at=new Date().toISOString();pl.tracking_added_by=SESS.user.email}
 btn.disabled=true;
 try{await qSave(q,pl,+q.total_boxes||0);q.payload=pl;admPaintQ(MAIN(),true);qDrawerPaint();docDlgPaint();toast(clear?'Tracking removed':'Tracking saved')}
 catch(e){btn.disabled=false;toast((e&&(e.status===403||e.code==='42501'))?'Not allowed. Run docs/supabase_agent_quotes.sql in Supabase, then try again.':emsg(e,'admin'))}}
function qInvoice(r){if(r.cancelled&&!r.inv)return '';const v=r.inv,id=esc(r.id);
 if(r.cancelled)return '<section id="qd-inv" class="qd-off"><h3 class="qd-sh">Invoice<span>Cancelled order</span></h3><div class="qd-inv"><p class="qd-invf"><b>'+esc(v.name)+'</b>'+(v.num?'<span class="qd-sub">Invoice number '+esc(v.num)+'</span>':'')+(v.at?'<span class="qd-sub">Uploaded '+esc(fdate(v.at))+(v.by?' by '+esc(v.by):'')+'</span>':'')+'</p><div class="qd-btns"><button type="button" class="rq-btn ghost" data-nq="inv-view" data-id="'+id+'" data-noico="1">View</button><button type="button" class="rq-btn ghost" data-nq="inv-dl" data-id="'+id+'" data-noico="1">Download</button></div></div></section>';
 return '<section id="qd-inv"><h3 class="qd-sh">Invoice</h3><div class="qd-inv">'
 +(v?'<p class="qd-invf"><b>'+esc(v.name)+'</b>'+(v.size?'<span class="qd-sub">'+esc(fsize(v.size))+'</span>':'')+(v.at?'<span class="qd-sub">Uploaded '+esc(fdate(v.at))+(v.by?' by '+esc(v.by):'')+'</span>':'')+'</p>':'')
 +'<label class="qd-invn"><span>Invoice number</span><input type="text" id="qi-n" class="rq-in" maxlength="40" placeholder="e.g. INV-1042" autocomplete="off" data-id="'+id+'" value="'+esc(v&&v.num||'')+'"></label>'
 +'<input type="file" id="qi-f" accept="application/pdf,.pdf" hidden data-id="'+id+'">'
 +'<div class="qd-btns"><button type="button" class="rq-btn" data-nq="inv-pick" data-id="'+id+'" data-noico="1">'+(v?'Replace PDF':'Upload PDF')+'</button>'+(v?'<button type="button" class="rq-btn ghost" data-nq="inv-view" data-id="'+id+'" data-noico="1">View</button><button type="button" class="rq-btn ghost" data-nq="inv-dl" data-id="'+id+'" data-noico="1">Download</button><button type="button" class="rq-btn ghost" data-nq="inv-clear" data-id="'+id+'" data-noico="1">Remove</button>':'')+'</div>'
 +'<p class="rq-note">'+(v?(r.guest?'Use the Invoice tab to email this invoice to the customer. The PDF goes with the email.':'The retailer can download this invoice from their account. Use the Invoice tab to email them.'):'Upload the PDF once payment is received. The retailer can then download it from their account (PDF only, up to 10 MB).')+'</p></div></section>'}
async function invUp(id,file,inp){const q=qAny(id);if(!q||!SESS)return;
 if(!(file.type==='application/pdf'||/\.pdf$/i.test(file.name))){toast('Please choose a PDF file');inp.value='';return}
 if(file.size>10485760){toast('That file is over 10 MB. Please compress it first.');inp.value='';return}
 if(!q.user_id&&(A.guests||[]).indexOf(q)<0){toast('This quote has no retailer account to attach an invoice to');inp.value='';return}
 const nEl=document.getElementById('qi-n'),num=((nEl&&nEl.value)||'').trim()||invGuess(file.name);if(!num){toast('Enter the invoice number first, then choose the PDF');inp.value='';if(nEl)nEl.focus();return}
 const old=invOf(q.payload),nm=String(file.name).replace(/[^\w.\- ()]+/g,'_').slice(0,80)||'invoice.pdf';toast('Uploading invoice...');
 try{const path=await B.uploadInvoice(q.user_id||'guest',q.id,file),pl=Object.assign({},q.payload||{});pl.invoice={path,name:nm,size:file.size,uploaded_at:new Date().toISOString(),uploaded_by:SESS.user.email,number:num};delete pl.invoice_emailed_at;delete pl.invoice_emailed_by;
  await qSave(q,pl,+q.total_boxes||0);q.payload=pl;if(old&&old.path!==path)B.removeInvoice(old.path);admPaintQ(MAIN(),true);qDrawerPaint();docDlgPaint();toast('Invoice uploaded. Open the Invoice tab to email it to the retailer.')}
 catch(e){inp.value='';toast(e&&e.code==='storage'&&(e.status===400||e.status===403||e.status===404)?'Upload not allowed yet. Run docs/supabase_invoices.sql in Supabase.':e&&(e.status===403||e.code==='42501')?'Not allowed. Sign in again as an admin.':'Could not upload the invoice. Please try again.')}}
async function invClear(id,btn){const q=qAny(id),v=q&&invOf(q.payload);if(!q||!v||!SESS)return;
 if(!btn.dataset.sure){btn.dataset.sure='1';btn.textContent='Click again to remove';setTimeout(()=>{if(btn.isConnected){delete btn.dataset.sure;btn.textContent='Remove'}},3500);return}
 btn.disabled=true;const pl=Object.assign({},q.payload||{});delete pl.invoice;delete pl.invoice_emailed_at;delete pl.invoice_emailed_by;
 try{await qSave(q,pl,+q.total_boxes||0);q.payload=pl;B.removeInvoice(v.path);admPaintQ(MAIN(),true);qDrawerPaint();docDlgPaint();toast('Invoice removed')}catch(e){btn.disabled=false;toast('Could not remove the invoice. Please try again.')}}
// ---- quote documents (Admin > Quotes drawer): proof of payment, proof of delivery photos, license IDs. Internal: staff only.
const DOCMAX=12,DOCLIC=[['tax_id','Tax ID'],['store_id','Store ID'],['sale_id','Sales / resale ID'],['other_id','Other license no.']];
const docOne=d=>d&&typeof d==='object'&&d.path?{path:String(d.path),name:String(d.name||'file'),size:+d.size||0,at:d.uploaded_at||'',by:d.uploaded_by||'',pdf:/\.pdf$/i.test(String(d.name||d.path))}:null;
const lfOf=pl=>(Array.isArray(pl&&pl.license_files)?pl.license_files:[]).map(docOne).filter(Boolean),LFMAX=6;
const paysOf=pl=>{const o=docOne(pl&&pl.payment_proof),a=(Array.isArray(pl&&pl.payment_proofs)?pl.payment_proofs:[]).map(docOne).filter(Boolean);return o?[o].concat(a):a},delOf=pl=>(Array.isArray(pl&&pl.delivery_photos)?pl.delivery_photos:[]).map(docOne).filter(Boolean),licOf=pl=>{const l=pl&&pl.license;return l&&typeof l==='object'?l:{}};
const docExt=f=>/pdf/i.test(f.type)||/\.pdf$/i.test(f.name)?'pdf':/png/i.test(f.type)?'png':/webp/i.test(f.type)?'webp':/hei[cf]/i.test(f.type+f.name)?'heic':'jpg';
const docImg=f=>/^image\/(jpeg|png|webp|heic|heif)$/i.test(f.type)||/\.(jpe?g|png|webp|heic|heif)$/i.test(f.name),docPdf=f=>f.type==='application/pdf'||/\.pdf$/i.test(f.name);
function docPrep(file){return new Promise(res=>{if(!/^image\/(jpeg|png|webp)$/i.test(file.type)||file.size<350000){res(file);return}
 const im=new Image(),u=URL.createObjectURL(file);im.onload=()=>{URL.revokeObjectURL(u);const k=Math.min(1,1800/Math.max(im.width,im.height)),c=document.createElement('canvas');c.width=Math.round(im.width*k);c.height=Math.round(im.height*k);c.getContext('2d').drawImage(im,0,0,c.width,c.height);c.toBlob(b=>res(b&&b.size<file.size?new File([b],String(file.name).replace(/\.\w+$/,'')+'.jpg',{type:'image/jpeg'}):file),'image/jpeg',.82)};
 im.onerror=()=>{URL.revokeObjectURL(u);res(file)};im.src=u})}
const DOCC=new Map();
function docThumbs(root){(root||document).querySelectorAll('img[data-dp]').forEach(im=>{const p=im.dataset.dp,c=DOCC.get(p);if(c&&Date.now()-c.t<240000){im.src=c.u;return}
 B.docUrl(p).then(u=>{DOCC.set(p,{u,t:Date.now()});if(im.isConnected)im.src=u},()=>{im.alt='Photo could not load'})})}
function viewDoc(path,btn){const w=window.open('','_blank');if(btn)btn.disabled=true;return B.docUrl(path).then(u=>{if(w)w.location.href=u;else location.href=u},()=>{if(w)w.close();toast('Could not open the file. Please try again.')}).then(()=>{if(btn)btn.disabled=false})}
const docMeta=v=>'<p class="qd-invf"><b>'+esc(v.name)+'</b>'+(v.size?'<span class="qd-sub">'+esc(fsize(v.size))+'</span>':'')+(v.at?'<span class="qd-sub">Added '+esc(fdate(v.at))+(v.by?' by '+esc(v.by):'')+'</span>':'')+'</p>';
const docThumb=(v,lbl)=>'<button type="button" class="qd-ph" data-nq="doc-view" data-path="'+esc(v.path)+'" aria-label="'+esc(lbl)+'">'+(v.pdf?'<span>PDF</span>':'<img alt="" data-dp="'+esc(v.path)+'">')+'</button>';
function qDocs(r,only){const ro=!!r.cancelled,id=esc(r.id),B1=(k,t,x)=>'<button type="button" class="rq-btn'+(x?' ghost':'')+'" data-nq="'+k+'" data-id="'+id+'" data-noico="1">'+t+'</button>';
 const pv=r.pays,dl=r.dels,l=r.lic||{},lf=r.lfs||[],anyL=DOCLIC.some(x=>String(l[x[0]]||'').trim())||l.expiry||lf.length>0;const O={};
 if(pv.length||!ro)O.pay='<section id="qd-pay"'+(ro?' class="qd-off"':'')+'><h3 class="qd-sh">Proof of payment<span>'+(pv.length?pv.length+(pv.length===1?' file':' files'):'Not added')+'</span></h3><div class="qd-inv">'
  +(pv.length?'<div class="qd-grid">'+pv.map(v=>'<figure>'+docThumb(v,'View proof of payment')+(ro?'':'<button type="button" class="rq-btn ghost qd-rm" data-nq="pay-clear" data-id="'+id+'" data-path="'+esc(v.path)+'" data-noico="1">Remove</button>')+'</figure>').join('')+'</div>':'')
  +(ro?'':'<input type="file" id="qp-f" accept="image/*,application/pdf,.pdf,.heic,.heif" multiple hidden data-id="'+id+'"><div class="qd-btns">'+(pv.length<LFMAX?B1('pay-pick',pv.length?'Add more files':'Upload proof of payment'):'')+'</div><p class="rq-note">Photos or PDFs of the cheque, wire or Zelle receipt. Add as many as you need, up to '+LFMAX+' (10 MB each). Only our team can see these.</p>')
  +'</div></section>';
 if(dl.length||!ro)O.del='<section id="qd-del"'+(ro?' class="qd-off"':'')+'><h3 class="qd-sh">Proof of delivery<span>'+(dl.length?dl.length+(dl.length===1?' photo':' photos'):'Not added')+'</span></h3><div class="qd-inv">'
  +(dl.length?'<div class="qd-grid">'+dl.map(v=>'<figure>'+docThumb(v,'View delivery photo')+(ro?'':'<button type="button" class="rq-btn ghost qd-rm" data-nq="dv-clear" data-id="'+id+'" data-path="'+esc(v.path)+'" data-noico="1">Remove</button>')+'</figure>').join('')+'</div>':'')
  +(ro?'':'<input type="file" id="qv-f" accept="image/*,.heic,.heif" multiple hidden data-id="'+id+'"><div class="qd-btns">'+(dl.length<DOCMAX?B1('dv-pick',dl.length?'Add more photos':'Upload photos'):'')+'</div><p class="rq-note">Photos of the packed boxes and the shipment, ready to go. Add as many as you need, up to '+DOCMAX+'. Only our team can see these.</p>')
  +'</div></section>';
 if(anyL||!ro)O.lic='<section id="qd-lic"'+(ro?' class="qd-off"':'')+'><h3 class="qd-sh">License and IDs'+(anyL?'':'<span>Not added</span>')+'</h3><div class="qd-inv">'
  +(lf.length?'<div class="qd-grid">'+lf.map(v=>'<figure>'+docThumb(v,'View license file')+(ro?'':'<button type="button" class="rq-btn ghost qd-rm" data-nq="lic-clear" data-id="'+id+'" data-path="'+esc(v.path)+'" data-noico="1">Remove</button>')+'</figure>').join('')+'</div>':'')
  +(ro?'<dl class="qd-dl">'+DOCLIC.filter(x=>String(l[x[0]]||'').trim()).map(x=>'<div><dt>'+x[1]+'</dt><dd>'+esc(l[x[0]])+'</dd></div>').join('')+(l.expiry?'<div><dt>Expires</dt><dd>'+esc(l.expiry)+'</dd></div>':'')+'</dl>'
   :'<div class="qd-lic">'+DOCLIC.map(x=>'<label class="qd-invn"><span>'+x[1]+'</span><input type="text" class="rq-in" id="ql-'+x[0]+'" maxlength="40" autocomplete="off" value="'+esc(l[x[0]]||'')+'"></label>').join('')+'<label class="qd-invn"><span>Expiry date</span><input type="date" class="rq-in" id="ql-expiry" value="'+esc(l.expiry||'')+'"></label></div><div class="qd-btns">'+B1('lic-save','Save IDs')+(lf.length<LFMAX?B1('lic-pick',lf.length?'Add more files':'Upload license photo or PDF',1):'')+'<input type="file" id="ql-f" accept="image/*,application/pdf,.pdf,.heic,.heif" multiple hidden data-id="'+id+'"></div>'+(l.updated_at?'<p class="rq-note">Last saved '+esc(fdate(l.updated_at))+(l.updated_by?' by '+esc(l.updated_by):'')+'. Only our team can see this.</p>':'<p class="rq-note">Type the IDs, or upload a photo or PDF of the license or certificate (up to '+LFMAX+' files, 10 MB each). Only our team can see this.</p>'))
  +'</div></section>';
 return O[only]||''}
const qSave=(q,pl,b)=>(A.guests||[]).indexOf(q)>-1?B.updateGuest(q.id,pl):B.updateQuote(q.id,pl,b),qFind=id=>(A.quotes||[]).find(x=>x.id===id),qAny=id=>String(id).slice(0,2)==='g-'?(A.guests||[]).find(x=>'g-'+x.id===id):qFind(id);
async function docUp(id,kind,files,inp){const q=qAny(id);if(!q||!SESS){return}
 const pay=kind==='pay',lic=kind==='lic',cur=lic?lfOf(q.payload):pay?paysOf(q.payload):delOf(q.payload),CAP=lic||pay?LFMAX:DOCMAX;let list=files.slice();
 list=list.slice(0,Math.max(0,CAP-cur.length));
 if(!list.length){inp.value='';toast(pay||lic?'You already have '+CAP+' files. Remove one to add another.':'You already have '+CAP+' files. Remove one to add another.');return}
 for(const f of list){if(!(docImg(f)||((pay||lic)&&docPdf(f)))){toast(pay||lic?'Please choose a photo or a PDF':'Please choose photos only');inp.value='';return}}
 toast('Uploading '+list.length+(list.length===1?(pay||lic?' file...':' photo...'):(pay||lic?' files...':' photos...')));
 const done=[];try{for(const f0 of list){const f=await docPrep(f0);if(f.size>10485760){toast('A file is over 10 MB. Please use a smaller photo.');break}
  const path=await B.uploadDoc(q.id,pay?'pay':lic?'lic':'del',f);done.push({path,name:String(f0.name).replace(/[^\w.\- ()]+/g,'_').slice(0,80)||'photo.jpg',size:f.size,uploaded_at:new Date().toISOString(),uploaded_by:SESS.user.email})}
  if(!done.length){inp.value='';return}
  const pl=Object.assign({},q.payload||{});
  if(pay){const raw=[pl.payment_proof].filter(x=>x&&x.path).concat(Array.isArray(pl.payment_proofs)?pl.payment_proofs:[]);delete pl.payment_proof;pl.payment_proofs=raw.concat(done)}else if(lic)pl.license_files=(Array.isArray(pl.license_files)?pl.license_files:[]).concat(done);else pl.delivery_photos=(Array.isArray(pl.delivery_photos)?pl.delivery_photos:[]).concat(done);
  await qSave(q,pl,+q.total_boxes||0);q.payload=pl;inp.value='';admPaintQ(MAIN(),true);qDrawerPaint();docDlgClose();toast(pay?(done.length===1?'Proof of payment saved':done.length+' proof of payment files saved'):lic?'License file saved':done.length+(done.length===1?' photo saved':' photos saved'))}
 catch(e){inp.value='';done.forEach(d=>B.removeDoc(d.path));toast(e&&e.code==='storage'&&(e.status===400||e.status===403||e.status===404)?'Upload not allowed yet. Run docs/supabase_quote_docs.sql in Supabase.':e&&(e.status===403||e.code==='42501')?'Not allowed. Sign in again as staff.':'Could not upload. Please try again.')}}
async function docClear(id,kind,path,btn){const q=qAny(id);if(!q||!SESS)return;
 if(!btn.dataset.sure){btn.dataset.sure='1';const t0=btn.textContent;btn.textContent='Click again to remove';setTimeout(()=>{if(btn.isConnected){delete btn.dataset.sure;btn.textContent=t0}},3500);return}
 btn.disabled=true;const pl=Object.assign({},q.payload||{});let gone='';
 if(kind==='pay'){const raw=[pl.payment_proof].filter(x=>x&&x.path).concat(Array.isArray(pl.payment_proofs)?pl.payment_proofs:[]);gone=path;delete pl.payment_proof;pl.payment_proofs=raw.filter(x=>x&&x.path!==path);if(!pl.payment_proofs.length)delete pl.payment_proofs}else if(kind==='lic'){gone=path;pl.license_files=(Array.isArray(pl.license_files)?pl.license_files:[]).filter(x=>x&&x.path!==path);if(!pl.license_files.length)delete pl.license_files}else{gone=path;pl.delivery_photos=(Array.isArray(pl.delivery_photos)?pl.delivery_photos:[]).filter(x=>x&&x.path!==path);if(!pl.delivery_photos.length)delete pl.delivery_photos}
 try{await qSave(q,pl,+q.total_boxes||0);q.payload=pl;if(gone)B.removeDoc(gone);admPaintQ(MAIN(),true);qDrawerPaint();docDlgPaint();toast('Removed')}catch(e){btn.disabled=false;toast('Could not remove it. Please try again.')}}
async function licSave(id,btn){const q=qFind(id);if(!q||!SESS)return;const g=k=>{const e=document.getElementById('ql-'+k);return e?String(e.value||'').trim().slice(0,40):''};
 const l={};DOCLIC.forEach(x=>{const v=g(x[0]);if(v)l[x[0]]=v});const ex=g('expiry');if(ex&&/^\d{4}-\d{2}-\d{2}$/.test(ex))l.expiry=ex;
 const pl=Object.assign({},q.payload||{});if(Object.keys(l).length){l.updated_at=new Date().toISOString();l.updated_by=SESS.user.email;pl.license=l}else delete pl.license;
 btn.disabled=true;try{await qSave(q,pl,+q.total_boxes||0);q.payload=pl;admPaintQ(MAIN(),true);qDrawerPaint();docDlgClose();toast(pl.license?'IDs saved':'IDs cleared')}catch(e){btn.disabled=false;toast('Could not save. Please try again.')}}
// Table cells open a small editor for one document kind (pay, del, lic) on one quote.
const DOCT={pay:'Proof of payment',del:'Proof of delivery',lic:'License and IDs',inv:'Create invoice'};
function docDlgPaint(){let root=document.getElementById('qdoc-root');const d=A.docDlg,r=d&&qRows().find(x=>x.id===d.id);
 if(!d||!r||state.page!=='admin'||A.tab!=='quotes'){if(root){root.innerHTML='';root.hidden=true}return}
 if(!root){root=document.createElement('div');root.id='qdoc-root';document.body.appendChild(root)}
 root.hidden=false;root.innerHTML='<div class="qdoc-bg" data-nq="qdoc-close"><div class="qdoc'+(d.k==='inv'?' qinv':'')+'" role="dialog" aria-modal="true" aria-label="'+esc(DOCT[d.k])+'" data-stop="1"><div class="qdoc-hd"><div><span>'+esc(r.ref)+(d.k==='inv'?' - Create invoice':'')+'</span><b>'+esc(r.shop||'Quote')+'</b></div><button type="button" class="rq-btn ghost ib" data-nq="qdoc-close" aria-label="Close" data-tip="Close">'+ibIc('x')+'</button></div><div class="qdoc-b">'+(d.k==='inv'?invForm(r):qDocs(r,d.k))+'</div></div></div>';docThumbs(root);if(d.k==='inv')invTotPaint()}
function docDlgOpen(id,k){A.docDlg={id,k};docDlgPaint();const b=document.querySelector('#qdoc-root .qdoc button');if(b)b.focus()}
function docDlgClose(){A.docDlg=null;A.inv=null;docDlgPaint()}
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&A.docDlg){if(A.docDlg.k==='inv'&&A.inv&&A.inv.dirty){toast('You have unsaved changes. Press Cancel to discard them.');return}docDlgClose()}});


// ---- Assign a website (guest) quote to an agent. Owners only. The agent then sees and works on it like their own quotes.
const asnName=e=>{const n=String(e||'').split('@')[0];return n?n.charAt(0).toUpperCase()+n.slice(1):''};
function asnBox(r){if(!r.guest)return '';
 if(!canAcct())return r.asn?'<p class="qd-note qd-sent"><b>Assigned to '+(SESS&&r.asn.toLowerCase()===String(SESS.user.email).toLowerCase()?'you':esc(asnName(r.asn)))+'</b></p>':'';
 const agents=ADMINS.filter(a=>OWNERS.indexOf(a)<0);
 return '<section class="asn-box"><h3 class="qd-sh">Assigned agent</h3>'+(r.asn?'<p class="qd-note qd-sent">Assigned to <b>'+esc(asnName(r.asn))+'</b> ('+esc(r.asn)+')'+(r.asnAt?' on '+esc(fdate(r.asnAt)):'')+(r.asnBy?' by '+esc(asnName(r.asnBy)):'')+'. Only they and the owners can see this quote.</p>':'<p class="qd-empty">Not assigned. Only owners can see this website quote.</p>')
 +'<div class="asn-row"><select class="rq-sel" id="asn-sel" aria-label="Agent"><option value="">Choose an agent</option>'+agents.map(a=>'<option value="'+esc(a)+'"'+(a.toLowerCase()===String(r.asn).toLowerCase()?' selected':'')+'>'+esc(asnName(a))+'</option>').join('')+'</select>'
 +'<button type="button" class="rq-btn" data-nq="asn-go" data-id="'+esc(r.id)+'" data-noico="1">'+(r.asn?'Reassign':'Assign to agent')+'</button>'+(r.asn?'<button type="button" class="rq-btn ghost" data-nq="asn-clear" data-id="'+esc(r.id)+'" data-noico="1">Unassign</button>':'')+'</div></section>'}
async function asnSave(id,btn,clear){const q=qAny(id);if(!q||!SESS||!canAcct()||String(id).slice(0,2)!=='g-')return;const sel=document.getElementById('asn-sel'),v=sel?sel.value:'';
 if(!clear&&(!v||ADMINS.indexOf(v)<0||OWNERS.indexOf(v)>-1)){toast('Choose an agent first');return}
 btn.disabled=true;const pl=Object.assign({},q.payload||{});
 if(clear){delete pl.assigned_to;delete pl.assigned_at;delete pl.assigned_by}else{pl.assigned_to=v;pl.assigned_at=new Date().toISOString();pl.assigned_by=SESS.user.email}
 try{await qSave(q,pl,+q.total_boxes||0);q.payload=pl;admPaintQ(MAIN(),true);qDrawerPaint();toast(clear?'Quote unassigned.':'Assigned to '+asnName(v)+'.')}catch(e){btn.disabled=false;toast(emsg(e,'admin'))}}

// ---- Out of stock email: pick the unavailable items, review the message, send. Works for guest and retailer quotes.
const STK={id:'',sel:[],note:''};
function stkGet(r){if(STK.id!==r.id){STK.id=r.id;STK.sel=[];STK.note=''}return STK}
const stkItems=r=>(r.items||[]).filter(i=>i&&typeof i==='object');
const stkName=i=>((i.brand&&i.brand!==HB?i.brand+' ':'')+(i.display_name||i.product||'Item')).trim()+(i.flavor?' ('+i.flavor+')':'');
function qStkDraft(r){const st=stkGet(r),its=stkItems(r),pick=st.sel.map(n=>its[n]).filter(Boolean),all=its.length>0&&pick.length===its.length,
 lines=pick.map(i=>{const n0=i.quantity!=null?i.quantity:i.boxes,q=Number(n0)>0?qsNum(n0)+' '+qsUnit(i.unit,n0):'';return '- '+stkName(i)+(q?': '+q:'')}),
 one=pick.length===1,note=String(st.note||'').trim();
 const body=['Hi '+qFirst(r)+',','','Thank you for your quote request '+r.ref+(r.shop?' ('+r.shop+')':'')+'. We are sorry, but '+(all?'the items on this quote are':one?'one item on this quote is':'a few items on this quote are')+' not in stock right now:','',lines.length?lines.join('\n'):'- (tick the items above)','',
  note||'We will let you know as soon as '+(one?'it is':'they are')+' available again.',
  '','What would you like to do? We can swap '+(one?'it':'them')+' for a similar product, keep '+(all?'this quote':'the rest of your order')+' open until '+(one?'it returns':'they return')+(all?'':', or send the items that are available now')+'. Just reply to this email or message us on WhatsApp at +1 (502) 616-3671.','','Thank you for your patience,','Red Apple Distribution Sales','sales@redappledistro.com | (347) 937-9103'].join('\n');
 return{subject:'Update on your quote '+r.ref+' - item out of stock',body}}
function qStockView(r){const st=stkGet(r),its=stkItems(r),d=qStkDraft(r);
 if(!its.length)return '<p class="qd-note">This quote has no items to choose from. Add items with the pencil, then come back.</p>';
 return (r.stkEm?'<p class="qd-note qd-sent">Out of stock email already sent on '+esc(fdate(r.stkEm))+'. Sending again emails the '+(r.guest?'customer':'retailer')+' a second time.</p>':'<p class="qd-note">Tick the items that are not available. The email lists them, says we will tell them when they are back, and offers a swap. Edit the message if needed, then press Send.</p>')
 +'<fieldset class="stk-f"><legend>Which items are out of stock?</legend>'+its.map((i,n)=>{const n0=i.quantity!=null?i.quantity:i.boxes,q=Number(n0)>0?qsNum(n0)+' '+qsUnit(i.unit,n0):'';return '<label class="stk-i"><input type="checkbox" data-stk-i="'+n+'"'+(st.sel.indexOf(n)>-1?' checked':'')+'> <span>'+esc(stkName(i))+(q?' <em>'+esc(q)+'</em>':'')+'</span></label>'}).join('')+'</fieldset>'
 +'<div class="rq-f"><label for="stk-n">Restock note for the customer (optional)</label><input class="rq-in" id="stk-n" data-stk-n maxlength="160" autocomplete="off" placeholder="e.g. Expected back in about 2 weeks" value="'+esc(st.note)+'"></div>'
 +'<div class="rq-f"><label for="qc-to">To</label><input class="rq-in" id="qc-to" readonly value="'+esc(r.email)+'"></div>'
 +'<div class="rq-f"><label for="qc-s">Subject</label><input class="rq-in" id="qc-s" data-qc-s maxlength="150" value="'+esc(d.subject)+'"></div>'
 +'<div class="rq-f"><label for="qc-b">Message</label><textarea class="rq-ta qp-ta" id="qc-b" data-qc-b rows="13" maxlength="6000">'+esc(d.body)+'</textarea></div>'
 +'<p class="qd-sub">Ticking items or changing the restock note rewrites the message above. Sent from Red Apple Distribution. Replies go to sales@redappledistro.com.</p>'}
function stkRefresh(){const r=qRows().find(x=>x.id===STK.id);if(!r)return;const b=document.querySelector('[data-qc-b]');if(b)b.value=qStkDraft(r).body;const sb=document.querySelector('[data-aa=q-send]');if(sb)sb.disabled=!STK.sel.length}
document.addEventListener('change',e=>{const cs=e.target.id==='qt-c'&&e.target;if(cs){const ph=cs.value==='physical',l=document.querySelector('[data-qt-l]'),i=document.getElementById('qt-n');if(l)l.textContent=ph?'Delivery note (optional)':'Tracking number';if(i)i.placeholder=ph?'e.g. Hand delivered by our driver':'e.g. 794612345678'}const c=e.target.closest&&e.target.closest('[data-stk-i]');if(!c)return;const n=+c.dataset.stkI,i=STK.sel.indexOf(n);if(c.checked&&i<0)STK.sel.push(n);else if(!c.checked&&i>-1)STK.sel.splice(i,1);STK.sel.sort((a,b)=>a-b);stkRefresh()});
document.addEventListener('input',e=>{const t=e.target.closest&&e.target.closest('[data-stk-n]');if(!t)return;STK.note=t.value;stkRefresh()});
async function qSendStock(r,sj,bd,btn){const q=qAny(r.id);if(!q)return;if(!stkGet(r).sel.length){btn.disabled=false;toast('Tick at least one item that is out of stock');return}
 let sent=null;try{sent=await B.sendConfirmation('stock',r.guest?r.gid:r.id,sj,bd,!!r.guest)}
 catch(e){btn.disabled=false;toast(e&&e.status===404?'Email sending is not set up yet.':e&&(e.status===403||e.status===401)?'Not allowed. Sign in again as an admin.':e&&e.status===400?'The out of stock email is not switched on yet. Ask Claude to deploy the email function update.':e&&e.status===409?'This quote is cancelled.':'Could not send. Nothing was sent, please try again.');return}
 const at=(sent&&sent.sent_at)||new Date().toISOString(),its=stkItems(r),pl=Object.assign({},q.payload||{});pl.stock_emailed_at=at;pl.stock_emailed_by=SESS.user.email;pl.stock_items=STK.sel.map(n=>its[n]).filter(Boolean).map(stkName).slice(0,40);
 try{await qSave(q,pl,+q.total_boxes||0);q.payload=pl;STK.id='';A.qTab='';admPaintQ(MAIN(),true);toast('Out of stock email sent to '+r.email)}
 catch(e){STK.id='';A.qTab='';admPaintQ(MAIN(),true);toast('Email sent to '+r.email+', but it could not be marked as sent.')}}
// ---- Payment status column: Pending by default; click to record that payment was received and on which date.
const psDate=v=>{const m=String(v||'').match(/^(\d{4})-(\d{2})-(\d{2})$/);return m?fdate(m[1]+'-'+m[2]+'-'+m[3]+'T12:00:00.000Z'):''};
function psCell(r){if(r.cancelled&&!r.paidAt)return '-';const id=esc(r.id),ok=!!r.paidAt,tip=r.cancelled?'View payment status':ok?'Payment received. Click to change':'Click to record that payment was received';
 return '<button type="button" class="qt-trkb ps-b '+(ok?'ps-ok has':'ps-due')+'" data-nq="ps-open" data-id="'+id+'" data-tip="'+esc(tip)+'" aria-label="'+esc(tip)+' for '+esc(r.ref)+'">'+(ok?'Received '+esc(psDate(r.paidAt).replace(/,\s*\d{4}$/,'')):'Pending')+'</button>'}
function psPaint(){let root=document.getElementById('ps-root');if(!A.ps){if(root)root.hidden=true;return}
 if(!root){root=document.createElement('div');root.id='ps-root';document.body.appendChild(root)}
 const r=qRows().find(x=>x.id===A.ps.id);if(!r){A.ps=null;root.hidden=true;return}
 const ok=!!r.paidAt,ro=!!r.cancelled,today=new Date().toISOString().slice(0,10);
 root.hidden=false;root.innerHTML='<div class="qdoc-bg" data-nq="ps-close"><div class="qdoc ps-dlg" role="dialog" aria-modal="true" aria-label="Payment status" data-stop="1"><div class="qdoc-hd"><div><span>'+esc(r.ref)+'</span><b>Payment status</b></div><button type="button" class="rq-btn ghost ib" data-nq="ps-close" aria-label="Close" data-tip="Close">'+ibIc('x')+'</button></div><div class="qdoc-b">'
 +'<p class="ps-now">'+(ok?'<span class="qt-st ok">Payment received</span> on <b>'+esc(psDate(r.paidAt))+'</b>':'<span class="qt-st">Pending</span> Payment has not been recorded yet.')+'</p>'
 +(ro?'':'<label class="iv-f"><span>Date payment was received</span><input class="rq-in" type="date" id="ps-d" max="'+today+'" value="'+esc(r.paidAt||'')+'"></label><p class="iv-err" id="ps-err" role="alert" hidden></p><div class="qd-btns"><button type="button" class="rq-btn" data-nq="ps-save" data-noico="1">'+(ok?'Save new date':'Mark payment received')+'</button>'+(ok?'<button type="button" class="rq-btn ghost" data-nq="ps-clear" data-noico="1">Mark as pending</button>':'')+'<button type="button" class="rq-btn ghost" data-nq="ps-close" data-noico="1">Cancel</button></div>')
 +'</div></div></div>';const i=document.getElementById('ps-d');if(i&&!ok)i.focus()}
async function psSave(btn,clear){const q=A.ps&&qAny(A.ps.id);if(!q||!SESS)return;const d=(document.getElementById('ps-d')||{}).value||'',er=document.getElementById('ps-err');
 if(!clear&&(!/^\d{4}-\d{2}-\d{2}$/.test(d)||d>new Date().toISOString().slice(0,10))){if(er){er.textContent=d?'The date cannot be in the future.':'Choose the date the payment was received.';er.hidden=false}return}
 document.querySelectorAll('#ps-root button').forEach(b=>b.disabled=true);const pl=Object.assign({},q.payload||{});
 if(clear){delete pl.paid_at;delete pl.paid_marked_at;delete pl.paid_marked_by}else{pl.paid_at=d;pl.paid_marked_at=new Date().toISOString();pl.paid_marked_by=SESS.user.email}
 try{await qSave(q,pl,+q.total_boxes||0);q.payload=pl;A.ps=null;psPaint();admPaintQ(MAIN(),true);qDrawerPaint();toast(clear?'Payment marked as pending.':'Payment recorded as received on '+psDate(d)+'.')}
 catch(e){document.querySelectorAll('#ps-root button').forEach(b=>b.disabled=false);if(er){er.textContent=(e&&(e.status===403||e.code==='42501'))?'Not allowed on this quote.':'Could not save. Please try again.';er.hidden=false}}}
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&A.ps){A.ps=null;psPaint()}});
// ---- invoice maker (Admin > Quotes > Invoice column): fill in a short form, get the branded invoice PDF attached to the quote.
const IVPAY=[['wire','Wire'],['zelle','Zelle'],['check','Check'],['other','Other']],ivMeths=x=>Array.isArray(x&&x.methods)&&x.methods.length?x.methods.filter(m=>m==='wire'||m==='zelle'||m==='check'||m==='other'):x&&x.method==='zelle'?['zelle']:x&&x.method==='both'?['wire','zelle']:['wire'],ivTerms=m=>IVPAY.filter(p=>m.indexOf(p[0])>-1).map(p=>p[1]).join(' or '),IVMON=['JAN','FEB','MAR','APR','MAY','JUN','JUL','AUG','SEP','OCT','NOV','DEC'];
const ymd=d=>{const z=n=>('0'+n).slice(-2);return d.getFullYear()+'-'+z(d.getMonth()+1)+'-'+z(d.getDate())},ivN=v=>{const n=parseFloat(String(v==null?'':v).replace(/[$,\s]/g,''));return isFinite(n)?n:0};
function invNext(day){const pre='SK'+(IVMON[+String(day).slice(5,7)-1]||'JAN');let mx=0;(A.quotes||[]).concat(A.guests||[]).forEach(q=>{const x=q.payload&&q.payload.invoice,n=String((x&&x.number)||'').toUpperCase();if(n.indexOf(pre)===0){const k=parseInt(n.slice(pre.length),10);if(k>mx)mx=k}});return pre+('00'+(mx+1)).slice(-3)}
function invLast(){let b=null,bt='';(A.quotes||[]).concat(A.guests||[]).forEach(q=>{const pl=q.payload||{},x=pl.invoice,dd=pl.invoice_data;if(dd&&typeof dd==='object'&&x&&String(x.uploaded_at||'')>=bt){b=dd;bt=String(x.uploaded_at||'')}});return b}
function invDefaults(r){const q=qAny(r.id),pl=(q&&q.payload)||{},sv=pl.invoice_data;if(sv&&typeof sv==='object'&&sv.bill){const c=JSON.parse(JSON.stringify(sv));c.methods=ivMeths(c);c.check=Object.assign({payto:'',addr:''},c.check||{});c.other=Object.assign({label:'',details:''},c.other||{});c.wire=Object.assign({bank:'',name:'',acct:'',routing:'',swift:''},c.wire||{});c.zelle=Object.assign({contact:'',name:''},c.zelle||{});c.items=Array.isArray(c.items)&&c.items.length?c.items:[{desc:'Glass',qty:'',rate:''}];return c}
 const prof=(A.rows||[]).find(x=>x.id===r.uid)||{};
 // Only the account number, quote number and customer details are filled in for you. Everything else starts blank for the agent to fill.
 return{vendor:'',number:'',account:r.uid?acctNo({id:r.uid}):'',quote:r.ref||'',date:'',terms:'',due:'',
  bill:{name:r.shop||'',attn:r.name||'',addr:String(r.addr||prof.address||'').replace(/,\s*/,'\n'),phone:r.phone||'',email:r.email||''},same:true,ship:{name:'',attn:'',addr:'',phone:''},
  items:[{desc:'',qty:'',rate:''}],shipping:'',methods:[],check:{payto:'',addr:''},other:{label:'',details:''},
  wire:{bank:'',name:'',acct:'',routing:'',swift:''},zelle:{contact:'',name:''}}}
function invOpen(id){const r=qRows().find(x=>x.id===id);if(!r||r.cancelled){return}const f=invDefaults(r);A.inv={id,f,dueAuto:!f.due||f.due===f.date,termsAuto:!f.terms||f.terms===ivTerms(f.methods),dirty:false,busy:false};docDlgOpen(id,'inv')}
function invSet(p,v){const a=String(p).split('.');if(a.some(x=>x==='__proto__'||x==='constructor'||x==='prototype'))return;let o=A.inv.f;for(let i=0;i<a.length-1;i++){o=o[a[i]];if(o==null)return}o[a[a.length-1]]=v}
const ivF=(l,p,v,x)=>{x=x||{};return '<label class="iv-f'+(x.c?' '+x.c:'')+'"><span>'+l+'</span>'+(x.area?'<textarea class="rq-in" rows="3" maxlength="'+(x.max||160)+'" data-iv="'+p+'" autocomplete="off"'+(x.ph?' placeholder="'+esc(x.ph)+'"':'')+'>'+esc(v)+'</textarea>':'<input class="rq-in" type="'+(x.t||'text')+'"'+(x.dec?' inputmode="decimal"':'')+' maxlength="'+(x.max||60)+'" data-iv="'+p+'" autocomplete="off"'+(x.ph?' placeholder="'+esc(x.ph)+'"':'')+(x.list?' list="'+x.list+'"':'')+' value="'+esc(v)+'">')+'</label>'};
function invTot(){const f=A.inv&&A.inv.f;if(!f)return{sub:0,ship:0,tot:0};let s=0;f.items.forEach(i=>{s+=Math.round(ivN(i.qty)*ivN(i.rate)*100)/100});s=Math.round(s*100)/100;const sh=Math.max(0,ivN(f.shipping));return{sub:s,ship:sh,tot:Math.round((s+sh)*100)/100}}
function invTotPaint(){const t=invTot(),e=document.getElementById('iv-tot');if(e)e.innerHTML='<span>Items <b>'+esc(m2(t.sub))+'</b></span><span>Shipping <b>'+esc(m2(t.ship))+'</b></span><span class="t">Total <b>'+esc(m2(t.tot))+'</b></span>';document.querySelectorAll('#qdoc-root [data-iva]').forEach(el=>{const i=A.inv.f.items[+el.dataset.iva];el.textContent=i?m2(Math.round(ivN(i.qty)*ivN(i.rate)*100)/100):''})}
function invForm(r){const I=A.inv;if(!I||I.id!==r.id)return '';const f=I.f,wire=f.methods.indexOf('wire')>-1,zel=f.methods.indexOf('zelle')>-1,chk=f.methods.indexOf('check')>-1,oth=f.methods.indexOf('other')>-1,b=(k,t,x,ex)=>'<button type="button" class="rq-btn'+(x?' ghost':'')+'" data-nq="'+k+'"'+(I.busy?' disabled':'')+' data-noico="1"'+(ex||'')+'>'+t+'</button>';
 return '<div class="iv">'
 +(r.inv?'<p class="iv-cur">Current invoice: <b>'+esc(r.inv.num||r.inv.name)+'</b>'+(r.inv.at?' - added '+esc(fdate(r.inv.at)):'')+'. Uploading a new one here replaces it.</p>':'')
 +'<section><h4>Invoice</h4><div class="iv-g">'+ivF('Vendor name','vendor',f.vendor,{c:'w2'})+ivF('Invoice number','number',f.number,{max:30})+ivF('Account no.','account',f.account,{max:30})+ivF('Quote no.','quote',f.quote,{max:30})+ivF('Invoice date','date',f.date,{t:'date'})+ivF('Payment terms','terms',f.terms,{list:'iv-terms'})+ivF('Due date','due',f.due,{t:'date'})+'</div><datalist id="iv-terms"><option value="Wire or Zelle"><option value="Due on receipt"><option value="Net 7"><option value="Net 15"><option value="Net 30"></datalist></section>'
 +'<section><h4>Bill to</h4><div class="iv-g iv-g2">'+ivF('Business name','bill.name',f.bill.name)+ivF('Contact person','bill.attn',f.bill.attn)+ivF('Phone','bill.phone',f.bill.phone,{max:30})+ivF('Email','bill.email',f.bill.email,{t:'email',max:80})+ivF('Address','bill.addr',f.bill.addr,{area:1,c:'w3',ph:'Street&#10;City, State ZIP'})+'</div></section>'
 +'<section><h4>Ship to</h4><label class="iv-ck"><input type="checkbox" data-ivck="same"'+(f.same?' checked':'')+'><span>Same as bill to</span></label>'+(f.same?'':'<div class="iv-g iv-g2">'+ivF('Business name','ship.name',f.ship.name)+ivF('Contact person','ship.attn',f.ship.attn)+ivF('Phone','ship.phone',f.ship.phone,{max:30})+ivF('Address','ship.addr',f.ship.addr,{area:1,c:'w3',ph:'Street&#10;City, State ZIP'})+'</div>')+'</section>'
 +'<section><h4>Items</h4><div class="iv-its">'+f.items.map((it,i)=>'<div class="iv-it">'+ivF(i?'':'Description','items.'+i+'.desc',it.desc,{max:80})+ivF(i?'':'Qty','items.'+i+'.qty',it.qty,{dec:1,max:10})+ivF(i?'':'Rate ($)','items.'+i+'.rate',it.rate,{dec:1,max:12})+'<div class="iv-am"><span>'+(i?'':'Amount')+'</span><b data-iva="'+i+'"></b></div>'+(f.items.length>1?'<button type="button" class="rq-btn ghost ib iv-x" data-nq="iv-del" data-i="'+i+'" aria-label="Remove line '+(i+1)+'" data-tip="Remove line">'+ibIc('x')+'</button>':'<span></span>')+'</div>').join('')+'</div>'
 +'<div class="iv-bar"><button type="button" class="rq-btn ghost" data-nq="iv-add" data-noico="1">Add a line</button>'+ivF('Shipping ($)','shipping',f.shipping,{dec:1,max:12,c:'iv-sh'})+'</div><p class="iv-tot" id="iv-tot"></p><p class="rq-note">Every line prints on the invoice as written here. Lines are named Glass by default.</p></section>'
 +'<section><h4>Pay here - how can the customer pay?</h4><div class="iv-seg" role="group" aria-label="Payment methods">'+IVPAY.map(p=>'<label><input type="checkbox" data-ivm="'+p[0]+'"'+(f.methods.indexOf(p[0])>-1?' checked':'')+'><span>'+p[1]+'</span></label>').join('')+'</div><p class="rq-note">Tick one or more. The invoice shows them under Pay here and the customer uses just one.</p>'
 +(wire?'<div class="iv-pb"><h5>Wire transfer details</h5><div class="iv-g iv-g2">'+ivF('Bank name','wire.bank',f.wire.bank)+ivF('Account name','wire.name',f.wire.name)+ivF('Account number','wire.acct',f.wire.acct,{max:34})+ivF('Routing number (ABA)','wire.routing',f.wire.routing,{max:20})+ivF('SWIFT code (optional)','wire.swift',f.wire.swift,{max:20})+'</div></div>':'')
 +(zel?'<div class="iv-pb"><h5>Zelle details</h5><div class="iv-g iv-g2">'+ivF('Zelle email or phone','zelle.contact',f.zelle.contact,{max:80})+ivF('Name on Zelle','zelle.name',f.zelle.name)+'</div></div>':'')
 +(chk?'<div class="iv-pb"><h5>Check details</h5><div class="iv-g iv-g2">'+ivF('Make check payable to','check.payto',f.check.payto)+ivF('Mail the check to','check.addr',f.check.addr,{area:1,ph:'Street&#10;City, State ZIP'})+'</div></div>':'')
 +(oth?'<div class="iv-pb"><h5>Other payment method</h5><div class="iv-g iv-g2">'+ivF('Method name','other.label',f.other.label,{max:40,ph:'e.g. ACH, Credit card, Cash App'})+ivF('How to pay (details or instructions)','other.details',f.other.details,{area:1,ph:'Account, link or steps the customer needs'})+'</div></div>':'')+'<p class="rq-note">These print on the invoice under Pay here. They are saved with the invoice and filled in again the next time you create one.</p></section>'
 +'<p class="iv-err" id="iv-err" role="alert" hidden></p>'
 +'<div class="qd-btns">'+b('iv-save',r.inv?'Upload new invoice and replace':'Upload invoice')+b('iv-prev','Preview',1)+b('qdoc-close','Cancel',1,' data-cancel="1"')+'</div>'
 +'<p class="rq-note">Upload saves the invoice on this quote'+(r.guest?'. Use the eye icon in the Invoice column to open or download it.':'. The retailer can then download it from their account, and you can email it from the Invoice tab.')+'</p></div>'}
function invCollect(){const I=A.inv,f=I&&I.f;if(!f)return{err:'Open the form first'};const t=x=>String(x==null?'':x).trim(),fix=s=>t(s).replace(/hydroxy\w*/ig,'Glass');
 const d={vendor:t(f.vendor),number:t(f.number),account:t(f.account),quote:t(f.quote),date:t(f.date),terms:t(f.terms),due:t(f.due),methods:f.methods.slice(),shipping:ivN(f.shipping)>0?ivN(f.shipping):0,same:!!f.same};
 d.bill={name:t(f.bill.name),attn:t(f.bill.attn),addr:t(f.bill.addr),phone:t(f.bill.phone),email:t(f.bill.email)};
 d.ship=f.same?{name:d.bill.name,attn:d.bill.attn,addr:d.bill.addr,phone:d.bill.phone}:{name:t(f.ship.name),attn:t(f.ship.attn),addr:t(f.ship.addr),phone:t(f.ship.phone)};
 d.wire={bank:t(f.wire.bank),name:t(f.wire.name),acct:t(f.wire.acct),routing:t(f.wire.routing),swift:t(f.wire.swift)};d.zelle={contact:t(f.zelle.contact),name:t(f.zelle.name)};d.check={payto:t(f.check.payto),addr:t(f.check.addr)};d.other={label:t(f.other&&f.other.label).slice(0,40),details:t(f.other&&f.other.details)};
 d.items=f.items.map(i=>({desc:fix(i.desc)||'Glass',qty:t(i.qty),rate:t(i.rate)})).filter(i=>i.qty||i.rate||i.desc!=='Glass');
 if(!d.vendor)return{err:'Enter the vendor name.'};if(!d.number)return{err:'Enter the invoice number.'};if(!/^\d{4}-\d{2}-\d{2}$/.test(d.date))return{err:'Choose the invoice date.'};if(d.due&&!/^\d{4}-\d{2}-\d{2}$/.test(d.due))return{err:'Choose a valid due date.'};
 if(!d.bill.name)return{err:'Enter who the invoice is billed to.'};
 if(!d.items.length||d.items.some(i=>!(ivN(i.qty)>0)||!(ivN(i.rate)>0)))return{err:'Every item needs a quantity and a rate.'};
 if(/red\s*apple/i.test(d.vendor+' '+d.items.map(i=>i.desc).join(' ')))return{err:'Please keep the Red Apple name off the invoice. Use the vendor name.'};
 const ms=d.methods;if(!ms.length)return{err:'Choose at least one way to pay.'};if(ms.indexOf('wire')>-1&&!(d.wire.acct||d.wire.routing))return{err:'Add at least the account number or routing number for the wire.'};if(ms.indexOf('zelle')>-1&&!d.zelle.contact)return{err:'Add the Zelle email or phone.'};if(ms.indexOf('check')>-1&&!d.check.payto)return{err:'Add who the check should be made out to.'};if(ms.indexOf('other')>-1&&!d.other.details)return{err:'Add the details for the other payment method.'};
 d.items=d.items.map(i=>({desc:i.desc,qty:ivN(i.qty),rate:ivN(i.rate)}));return{d}}
let _jp=null,_mk=null;
function invLib(){if(window.jspdf&&window.jspdf.jsPDF)return Promise.resolve(window.jspdf.jsPDF);return _jp||(_jp=new Promise((ok,no)=>{const s=document.createElement('script');s.src='/shop/vendor/jspdf.umd.min.js?v=4.2.1';s.onload=()=>window.jspdf&&window.jspdf.jsPDF?ok(window.jspdf.jsPDF):(_jp=null,no(new Error('pdf')));s.onerror=()=>{_jp=null;no(new Error('pdf'))};document.head.appendChild(s)}))}
function invMark(){return _mk||(_mk=new Promise(ok=>{const im=new Image();im.onload=()=>{try{const c=document.createElement('canvas');c.width=360;c.height=420;c.getContext('2d').drawImage(im,0,0,360,420);ok(c.toDataURL('image/png'))}catch(e){ok('')}};im.onerror=()=>ok('');im.src='/shop/assets/red-apple-mark.svg'}))}
function invPdf(jsPDF,d,mark){
const K=.75,PW=816,PH=1056,MX=57.6,CW=700.8,R=PW-MX;
const doc=new jsPDF({unit:'pt',format:'letter',compress:true});
const hex=h=>[parseInt(h.slice(1,3),16),parseInt(h.slice(3,5),16),parseInt(h.slice(5,7),16)];
const mix=(a,b,t)=>{const x=hex(a),y=hex(b);return '#'+[0,1,2].map(i=>('0'+Math.round(x[i]+(y[i]-x[i])*t).toString(16)).slice(-2)).join('')};
const fill=h=>{const c=hex(h);doc.setFillColor(c[0],c[1],c[2])},stroke=h=>{const c=hex(h);doc.setDrawColor(c[0],c[1],c[2])};
const WIN=/[^\x20-\x7E\xA0-\xFF\u2018\u2019\u201C\u201D\u2022\u20AC]/g;
const cl=s=>String(s==null?'':s).replace(/[\u2013\u2014\u2212]/g,'-').replace(/[\r\t]+/g,' ').replace(WIN,'').replace(/ {2,}/g,' ').trim();
const money=n=>'$'+(Math.round(n*100)/100).toLocaleString('en-US',{minimumFractionDigits:2,maximumFractionDigits:2});
const MON=['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
const fd=s=>{const m=/^(\d{4})-(\d{2})-(\d{2})/.exec(String(s||''));return m?MON[+m[2]-1]+' '+(+m[3])+', '+m[1]:cl(s)};
const INK='#2B1A17',SOFT='#4A3733',MUTE='#8A6F66',RED='#790B13',DEEP='#4E070C',CREAM='#FFF0DC',SAND='#E3CFB0',LINE='#EADBC3',PAGE='#FFFDF9';
// text: top = top of the line box, L = line height, S = font size (px). Returns drawn width in px.
function T(s,x,top,S,o){o=o||{};s=cl(s);if(o.up)s=s.toUpperCase();if(!s)return 0;const L=o.L||S*1.3,f=o.f||'helvetica',st=o.b?'bold':'normal';
 doc.setFont(f,st);doc.setFontSize(S*K);const cs=o.cs?o.cs*S:0,n=s.length,w=doc.getTextWidth(s)/K+cs*n;
 const bl=top+(L-1.117*S)/2+.905*S,xx=o.a==='r'?x-w:o.a==='c'?x-w/2:x;const c=hex(o.c||INK);doc.setTextColor(c[0],c[1],c[2]);
 if(cs)doc.setCharSpace(cs*K);doc.text(s,xx*K,bl*K);if(cs)doc.setCharSpace(0);return w}
function W(s,S,o){o=o||{};s=cl(s);if(o.up)s=s.toUpperCase();doc.setFont(o.f||'helvetica',o.b?'bold':'normal');doc.setFontSize(S*K);return doc.getTextWidth(s)/K+(o.cs?o.cs*S*s.length:0)}
function wrap(s,w,S,o){o=o||{};s=cl(s);if(!s)return [];doc.setFont(o.f||'helvetica',o.b?'bold':'normal');doc.setFontSize(S*K);return doc.splitTextToSize(s,w*K).map(x=>x)}
function fitS(s,S,max,o){let z=S;while(z>9&&W(s,z,o)>max)z-=.5;return z}
function clip(s,S,max,o){s=cl(s);if(W(s,S,o)<=max)return s;while(s.length>1&&W(s+'...',S,o)>max)s=s.slice(0,-1);return s+'...'}
function box(x,y,w,h,r,bg,bd,lw){if(bg)fill(bg);if(bd){stroke(bd);doc.setLineWidth((lw||1)*K)}doc.roundedRect(x*K,y*K,w*K,h*K,r*K,r*K,bg&&bd?'FD':bg?'F':'S')}
function rect(x,y,w,h,bg){fill(bg);doc.rect(x*K,y*K,w*K,h*K,'F')}
function band(h,pageNo){const N=140;for(let i=0;i<N;i++){const t=i/(N-1),c=t<.45?mix('#9B1019','#790B13',t/.45):mix('#790B13','#4E070C',(t-.45)/.55);rect(i*PW/N-.4,0,PW/N+.9,h,c)}rect(0,h-6,PW,6,SAND)}
function foot(){rect(0,PH-59.5,PW,59.5,DEEP);rect(0,PH-59.5,PW,4,RED);T('Thank you for your business',PW/2,PH-59.5+4+(55.5-14)/2,11,{a:'c',c:SAND,cs:.16,L:14,up:1})}
function pageBg(){rect(0,0,PW,PH,PAGE)}
const V=cl(d.vendor)||'HNP Novelty',NUM=cl(d.number),ACC=cl(d.account),QNO=cl(d.quote);
// ---- items and totals
const items=(d.items||[]).map(it=>{const q=+it.qty||0,r=+it.rate||0;return{desc:cl(it.desc)||'Glass',qty:q,rate:r,amt:Math.round(q*r*100)/100}});
const sub=Math.round(items.reduce((a,b)=>a+b.amt,0)*100)/100,ship=Math.max(0,+d.shipping||0),tot=Math.round((sub+ship)*100)/100;
const qtyS=n=>Number.isInteger(n)?String(n):String(Math.round(n*100)/100);
// ---- first page header
function head1(){pageBg();band(196.8);
 const mh=91.2,mw=mh*840/980;if(mark)doc.addImage(mark,'PNG',MX*K,48*K,mw*K,mh*K);
 const vx=MX+(mark?mw+16:0),rW=Math.max(W('INVOICE',10,{cs:.24}),W(NUM,40,{f:'times'}),W('Account '+ACC+'  Quote '+QNO,12)),vmax=Math.max(140,R-vx-Math.min(rW,330)-28);
 const vs=fitS(V,30,vmax,{f:'times'});T(clip(V,vs,vmax,{f:'times'}),vx,48+(mh-62)/2+2,vs,{f:'times',c:CREAM,L:vs*1.05});
 T('Invoice',vx,48+(mh-62)/2+2+vs*1.05+7,10,{c:mix('#790B13',CREAM,.72),cs:.22,L:13,up:1});
 T('INVOICE',R,48,10,{a:'r',c:mix('#790B13',CREAM,.75),cs:.24,L:13});
 const ns=fitS(NUM||'-',40,330,{f:'times'});T(NUM||'-',R,48+13+4,ns,{a:'r',f:'times',c:CREAM,L:ns*1.1});
 let ax=R;[QNO?['Quote',QNO]:null,ACC?['Account',ACC]:null].filter(Boolean).forEach(p=>{const w1=W(p[1],11.5,{b:1}),w0=W(p[0]+' ',11.5);T(p[1],ax,48+13+4+ns*1.1+8,11.5,{a:'r',b:1,c:CREAM,L:15});T(p[0],ax-w1-4,48+13+4+ns*1.1+8,11.5,{a:'r',c:mix('#790B13',CREAM,.75),L:15});ax-=w1+w0+22})}
function headN(){pageBg();band(76);T(V,MX,22,20,{f:'times',c:CREAM,L:24});T('Invoice '+NUM+' (continued)',R,26,11,{a:'r',c:mix('#790B13',CREAM,.85),L:14})}
// ---- parties
function party(lbl,p,x,y,w,mail){let yy=y;T(lbl,x,yy,9.5,{b:1,c:RED,cs:.2,L:12,up:1});yy+=12+8;
 const nm=wrap(p.name,w,14,{b:1});nm.slice(0,2).forEach(l=>{T(l,x,yy,14,{b:1,L:18.2});yy+=18.2});yy+=3;
 const ls=[];if(cl(p.attn))ls.push('Attn: '+cl(p.attn));String(p.addr||'').split(/\n/).forEach(a=>wrap(a,w,12).forEach(z=>ls.push(z)));if(cl(p.phone))ls.push(cl(p.phone));if(mail&&cl(p.email))wrap(p.email,w,12).forEach(z=>ls.push(z));
 ls.slice(0,9).forEach(l=>{T(l,x,yy,12,{c:SOFT,L:18.6});yy+=18.6});return yy-y}
head1();let y0=196.8+40.3;const cw=199.2,x2=MX+cw+28.8,x3=x2+cw+28.8,cardW=R-x3;
const h1=party('Bill to',d.bill||{},MX,y0,cw,true),h2=party('Ship to',d.ship||{},x2,y0,cw,false);
// date card
const rows=[['Date',fd(d.date)],['Payment terms',cl(d.terms)||'-'],['Due date',fd(d.due)||'-']];const rowH=22,cardH=14+rows.length*rowH+8+10+29+14;
box(x3,y0,cardW,cardH,10,CREAM,SAND);let cy=y0+14;
rows.forEach(r=>{T(r[0],x3+16,cy+4,12,{c:MUTE,L:14});const vs=fitS(r[1],12,cardW-32-W(r[0],12)-10);T(clip(r[1],vs,cardW-32-W(r[0],12)-10),R-16,cy+4,vs,{a:'r',c:SOFT,L:14});cy+=rowH});
cy+=8;stroke(SAND);doc.setLineWidth(1*K);doc.line((x3+16)*K,cy*K,(R-16)*K,cy*K);cy+=10;
T('Balance due',x3+16,cy+8,10,{b:1,c:RED,cs:.18,L:12,up:1});const bs=fitS(money(tot),25,cardW-32-W('Balance due',10,{b:1,cs:.18,up:1})-8,{f:'times'});T(money(tot),R-16,cy,bs,{a:'r',f:'times',c:RED,L:29});
let y=y0+Math.max(h1,h2,cardH)+36.5;
// ---- pay block (measured first so the table knows how much room is left)
const meth=Array.isArray(d.methods)&&d.methods.length?['wire','zelle','check','other'].filter(m=>d.methods.indexOf(m)>-1):(d.method==='zelle'?['zelle']:d.method==='both'?['wire','zelle']:['wire']);
const WR=[['Bank name',d.wire&&d.wire.bank],['Account name',d.wire&&d.wire.name],['Account number',d.wire&&d.wire.acct],['Routing number (ABA)',d.wire&&d.wire.routing],['SWIFT code',d.wire&&d.wire.swift]].filter(r=>cl(r[1]));
const ZR=[['Zelle email or phone',d.zelle&&d.zelle.contact],['Name on Zelle',d.zelle&&d.zelle.name]].filter(r=>cl(r[1]));
const CR=[['Payable to',d.check&&d.check.payto]];String(d.check&&d.check.addr||'').split(/\n/).forEach((l,i)=>{if(cl(l))CR.push([i?'':'Mail to',l])});const CRR=CR.filter(r=>cl(r[1]));const OR=[];String(d.other&&d.other.details||'').split(/\n/).forEach((l,i)=>{if(cl(l))OR.push([i?'':'How to pay',l])});const OTL=cl(d.other&&d.other.label)||'Other';
const multi=meth.length>1,PL=multi?CW:380,PR=multi?0:R-MX-PL-28.8;
const payBlocks=meth.map(m=>({m,t:m==='wire'?'Wire transfer':m==='zelle'?'Zelle':m==='other'?OTL:'Check',rows:m==='wire'?WR:m==='zelle'?ZR:m==='other'?OR:CRR}));
const noteL=wrap('Please include invoice # '+NUM+' with your payment.',PL-32,12),qTxt='Questions about this invoice? Reply to the email it came with'+(QNO?' and quote # '+QNO:'')+'.',qL=multi?wrap(qTxt,PL-32,12):[];
const rhm=r=>r[0]?32:18,bh=b=>multi?26+8+(b.rows.length?b.rows.reduce((a,r)=>a+rhm(r),0):19):26+8+(b.rows.length?b.rows.length*19:19);
let payH;if(multi){payH=14+14+10+20+Math.max.apply(null,payBlocks.map(bh))+8+noteL.length*18.6+qL.length*18.6+14}else{payH=14+14+10;payBlocks.forEach(b=>{payH+=bh(b)});payH+=8+noteL.length*18.6+14}
const PAYB=PH-100.8,payTop=PAYB-payH;
function pay(){const top=PAYB-payH;box(MX,top,PL,payH,10,CREAM,SAND);if(PR)box(MX+PL+28.8,top,PR,payH,10,CREAM,SAND);
 let py=top+14;T('Pay here',MX+16,py,9.5,{b:1,c:RED,cs:.2,L:12,up:1});T('Amount due '+money(tot),MX+PL-16,py-2,13,{a:'r',b:1,c:INK,L:16});py+=14+10;
 if(multi){T('Choose one way to pay',MX+16,py-2,12,{c:MUTE,L:16});py+=20;const n=payBlocks.length,gap=24,cwid=(PL-32-(n-1)*gap)/n;let ey=py;
  payBlocks.forEach((b,i)=>{const x=MX+16+i*(cwid+gap);let yy=py;const pw=W(b.t,11,{b:1,cs:.12,up:1})+28;box(x,yy,pw,26,13,RED);T(b.t,x+14,yy+6,11,{b:1,c:CREAM,cs:.12,L:14,up:1});yy+=26+8;
   if(!b.rows.length){T('Details to follow.',x,yy,12,{c:MUTE,L:19});yy+=19}
   b.rows.forEach(r=>{if(r[0])T(r[0],x,yy,10.5,{c:MUTE,L:13});T(clip(r[1],12.5,cwid,{b:1}),x,yy+(r[0]?13:0),12.5,{b:1,c:INK,L:17});yy+=rhm(r)});ey=Math.max(ey,yy)});
  py=ey+8;noteL.forEach(l=>{T(l,MX+16,py,12,{c:SOFT,L:18.6});py+=18.6});qL.forEach(l=>{T(l,MX+16,py,12,{c:SOFT,L:18.6});py+=18.6});return}
 payBlocks.forEach((b,i)=>{const pw=W(b.t,11,{b:1,cs:.12,up:1})+28;box(MX+16,py,pw,26,13,RED);T(b.t,MX+16+14,py+6,11,{b:1,c:CREAM,cs:.12,L:14,up:1});py+=26+8;
  if(!b.rows.length){T('Details to follow.',MX+16,py,12,{c:MUTE,L:19});py+=19}
  b.rows.forEach(r=>{if(r[0])T(r[0],MX+16,py,11.5,{c:MUTE,L:19});const vv=clip(r[1],12.5,PL-32-132,{b:1});T(vv,MX+16+132,py,12.5,{b:1,c:INK,L:19});py+=19})});
 py+=8;noteL.forEach(l=>{T(l,MX+16,py,12,{c:SOFT,L:18.6});py+=18.6});
 const qx=MX+PL+28.8+16,qw=PR-32;let qy=top+14;T('Questions about this invoice?',qx,qy,fitS('QUESTIONS ABOUT THIS INVOICE?',9.5,qw,{b:1,cs:.12}),{b:1,c:RED,cs:.12,L:12,up:1});qy+=12+8;
 wrap('Reply to the email this invoice came with'+(QNO?' and quote # '+QNO:'')+'.',qw,12).forEach(l=>{T(l,qx,qy,12,{c:SOFT,L:19.2});qy+=19.2})}
// ---- table
function thead(yy){box(MX,yy,CW,33,8,RED);const ty=yy+(33-12)/2;T('Item',MX+14,ty,9.5,{b:1,c:CREAM,cs:.18,L:12,up:1});T('Quantity',MX+464.5-14,ty,9.5,{a:'r',b:1,c:CREAM,cs:.18,L:12,up:1});T('Rate',MX+574.5-14,ty,9.5,{a:'r',b:1,c:CREAM,cs:.18,L:12,up:1});T('Amount',R-14,ty,9.5,{a:'r',b:1,c:CREAM,cs:.18,L:12,up:1});return yy+33}
y=thead(y);
const avail=payTop-24-y-110;let pad=15;const need=items.length*(pad*2+16);if(need>avail)pad=Math.max(7,Math.floor((avail/Math.max(1,items.length)-16)/2));
const LIM=PH-59.5-30;
items.forEach(it=>{const dl=wrap(it.desc,336,12.5,{b:1}).slice(0,4),rh=pad*2+dl.length*16;
 if(y+rh>LIM-20){foot();doc.addPage();headN();y=thead(100)}
 dl.forEach((l,i)=>T(l,MX+14,y+pad+i*16,12.5,{b:1,L:16}));
 T(qtyS(it.qty),MX+464.5-14,y+pad,12.5,{a:'r',c:SOFT,L:16});T(money(it.rate),MX+574.5-14,y+pad,12.5,{a:'r',c:SOFT,L:16});T(money(it.amt),R-14,y+pad,12.5,{a:'r',c:SOFT,L:16});
 y+=rh;stroke(LINE);doc.setLineWidth(1*K);doc.line(MX*K,y*K,R*K,y*K)});
// totals
const totH=21+26.4*2+6+2+10+27;if(y+totH>payTop-20){foot();doc.addPage();headN();y=100}
const tx=R-297.6;y+=21;
T('Subtotal',tx+2,y+6,12.5,{c:MUTE,L:14.4});T(money(sub),R-2,y+6,12.5,{a:'r',c:SOFT,L:14.4});y+=26.4;
T('Shipping',tx+2,y+6,12.5,{c:MUTE,L:14.4});T(money(ship),R-2,y+6,12.5,{a:'r',c:SOFT,L:14.4});y+=26.4;
y+=6;rect(tx,y,297.6,2,RED);y+=2+10;T('Total',tx+2,y+8,10,{b:1,c:RED,cs:.2,L:12,up:1});T(money(tot),R-2,y,22,{a:'r',f:'times',c:INK,L:27});
pay();foot();
return doc}
async function invMake(d){const [JP,mk]=await Promise.all([invLib(),invMark()]),doc=invPdf(JP,d,mk);return new File([doc.output('blob')],'Invoice-'+String(d.number).replace(/[^\w.-]+/g,'_').slice(0,40)+'.pdf',{type:'application/pdf'})}
function invErr(m){const e=document.getElementById('iv-err');if(e){e.textContent=m||'';e.hidden=!m;if(m)e.scrollIntoView({block:'nearest'})}}
function invBusy(on,btn,txt){const I=A.inv;if(I)I.busy=on;document.querySelectorAll('#qdoc-root .iv .qd-btns .rq-btn').forEach(x=>{x.disabled=on});if(btn){if(on){btn.dataset.t0=btn.textContent;btn.textContent=txt||'Working...'}else if(btn.dataset.t0)btn.textContent=btn.dataset.t0}}
async function invRun(btn,mode){const I=A.inv;if(!I||I.busy)return;invErr('');const c=invCollect();if(c.err){invErr(c.err);return}
 const w=mode==='prev'?window.open('','_blank'):null;invBusy(true,btn,mode==='save'?'Creating...':'Building...');
 let file;try{file=await invMake(c.d)}catch(e){invBusy(false,btn);if(w)w.close();invErr('Could not build the PDF. Check your connection and try again.');return}
 if(mode==='prev'){const u=URL.createObjectURL(file);let ok=!!w;if(w)w.location.href=u;else{const w2=window.open(u,'_blank');ok=!!w2}setTimeout(()=>URL.revokeObjectURL(u),600000);invBusy(false,btn);if(!ok){const e=document.getElementById('iv-err');if(e){e.textContent='Your browser blocked the new tab. ';const l=document.createElement('a');l.href=u;l.target='_blank';l.rel='noopener';l.textContent='Click here to open the preview';l.style.cssText='color:inherit;font-weight:700;text-decoration:underline';e.appendChild(l);e.hidden=false}}return}
 if(mode==='dl'){const u=URL.createObjectURL(file),l=document.createElement('a');l.href=u;l.download=file.name;l.rel='noopener';document.body.appendChild(l);l.click();l.remove();setTimeout(()=>URL.revokeObjectURL(u),60000);invBusy(false,btn);return}
 const gst=String(I.id).slice(0,2)==='g-',q=qAny(I.id);if(!q||!SESS){invBusy(false,btn);return}if(!gst&&!q.user_id){invBusy(false,btn);invErr('This quote has no retailer account to attach an invoice to.');return}
 try{const old=invOf(q.payload),path=await B.uploadInvoice(gst?'guest':q.user_id,q.id,file),pl=Object.assign({},q.payload||{});
  pl.invoice={path,name:file.name,size:file.size,uploaded_at:new Date().toISOString(),uploaded_by:SESS.user.email,number:c.d.number};pl.invoice_data=c.d;delete pl.invoice_emailed_at;delete pl.invoice_emailed_by;
  if(gst)await B.updateGuest(q.id,pl);else await qSave(q,pl,+q.total_boxes||0);q.payload=pl;if(old&&old.path!==path)B.removeInvoice(old.path);admPaintQ(MAIN(),true);qDrawerPaint();docDlgClose();toast('Invoice '+c.d.number+' uploaded.'+(gst?'':' Open the Invoice tab to email it to the retailer.'))}
 catch(e){invBusy(false,btn);invErr(e&&e.code==='storage'&&(e.status===400||e.status===403||e.status===404)?'Upload not allowed yet. Run docs/supabase_invoices.sql in Supabase.':e&&(e.status===403||e.code==='42501')?(gst?'Guest quotes need one database permission first. Run docs/supabase_guest_invoice.sql in Supabase.':'Not allowed. Sign in again as an admin.'):'Could not save the invoice. Please try again.')}}
function invRepaint(focusSel){const root=document.getElementById('qdoc-root'),sc=root&&root.querySelector('.qdoc-b'),top=sc?sc.scrollTop:0;docDlgPaint();const s2=document.querySelector('#qdoc-root .qdoc-b');if(s2)s2.scrollTop=top;if(focusSel){const el=document.querySelector(focusSel);if(el)el.focus()}}
document.addEventListener('input',e=>{const t=e.target,p=t&&t.dataset&&t.dataset.iv;if(!p||!A.inv)return;A.inv.dirty=true;invErr('');invSet(p,t.value);
 if(p==='date'&&A.inv.dueAuto){A.inv.f.due=t.value;const du=document.querySelector('#qdoc-root [data-iv="due"]');if(du)du.value=t.value}if(p==='due')A.inv.dueAuto=false;if(p==='terms')A.inv.termsAuto=false;
 if(/^items\.\d+\.(qty|rate)$/.test(p)||p==='shipping')invTotPaint()});
document.addEventListener('change',e=>{const t=e.target;if(!t||!A.inv)return;if(t.dataset&&t.dataset.ivm){const m=A.inv.f.methods,k=t.dataset.ivm,i=m.indexOf(k);if(t.checked&&i<0)m.push(k);else if(!t.checked&&i>-1&&m.length>1)m.splice(i,1);A.inv.f.methods=IVPAY.map(p=>p[0]).filter(x=>m.indexOf(x)>-1);if(A.inv.termsAuto)A.inv.f.terms=ivTerms(A.inv.f.methods);A.inv.dirty=true;invRepaint()}else if(t.dataset&&t.dataset.ivck==='same'){A.inv.f.same=!!t.checked;A.inv.dirty=true;invRepaint()}});
function qFirst(r){return String(r.name||'').trim().split(/\s+/)[0]||'there'}
function qTrkDraft(r){const t=r.trk;if(t.c==='physical')return{subject:'Your order is on its way - '+r.ref,body:['Hi '+qFirst(r)+',','','Good news - your order '+r.ref+(r.shop?' ('+r.shop+')':'')+' is ready and will be delivered to you in person.'+(t.n&&t.n!=='Physical delivery'?' '+t.n+'.':''),'','There is no tracking number for this one. If you have a preferred time or any delivery instructions, just reply to this email or message us on WhatsApp.','','Thank you,','Red Apple Distribution Sales'].join('\n')};return{subject:'Your tracking number - '+r.ref,body:['Hi '+qFirst(r)+',','','Good news - your order '+r.ref+(r.shop?' ('+r.shop+')':'')+' has shipped and is on its way to you.','','Tracking number: '+t.n,'Carrier: '+t.name,'','Tracking updates can take a few hours to appear after the label is created. If anything does not look right, just reply to this email or message us on WhatsApp.','','Thank you,','Red Apple Distribution Sales'].join('\n')}}
function qInvDraft(r){return{subject:'Your invoice - '+r.ref,body:['Hi '+qFirst(r)+',','','Your invoice'+(r.inv&&r.inv.num?' '+r.inv.num:'')+' for order '+r.ref+(r.shop?' ('+r.shop+')':'')+' is ready.','',(r.guest?'Your invoice is attached to this email as a PDF. If you need it in a different format or have any questions, just reply to this email.':'You can download it from your account on our website. If you need it in a different format or have any questions, just reply to this email.'),'','Thank you,','Red Apple Distribution Sales'].join('\n')}}
function qCxDraft(r){return{subject:'Sorry to see this one go - '+r.ref,body:['Hi '+qFirst(r)+',','','We are sorry to see order '+r.ref+(r.shop?' ('+r.shop+')':'')+' go. It has been cancelled.'+(r.trk?' Because it had already shipped, please read the return notice below.':' No further action is needed from you.'),'','Not this time, but we would love to earn your next order. If the prices, quantities or timing did not line up, tell us what would have worked and we will build you a fresh quote with the best pricing we can offer.','','Just reply to this email or message us on WhatsApp any time.','','Thank you,','Red Apple Distribution Sales'].join('\n')}}
function qEmailX(r,kind){const tr=kind==='tracking',cx=kind==='cancel',has=cx?true:tr?r.trk:r.inv,sent=cx?r.cxEm:tr?r.trkEm:r.invEm,lbl=cx?'Cancellation':tr?'Tracking':'Invoice';
 if(!has)return '<p class="qd-note">'+(tr?'Save a tracking number in the Details tab first. Then you can email it to the '+(r.guest?'customer':'retailer')+' from here.':'Upload the PDF invoice in the Details tab first. Then you can email the '+(r.guest?'customer':'retailer')+' from here.')+'</p>';
 const d=cx?qCxDraft(r):tr?qTrkDraft(r):qInvDraft(r);
 return (sent?'<p class="qd-note qd-sent">'+lbl+' email already sent on '+esc(fdate(sent))+'. Sending again emails the customer a second time.</p>':'<p class="qd-note">'+(cx?'This email tells the retailer their order is cancelled and invites them to order again with a fresh quote.'+(r.trk?' This order has tracking, so the email also adds a mandatory notice: do not accept the package, and return it to us.':''):tr?'This email shows a Track my order button that opens the carrier page.':(r.guest?'This email sends the invoice PDF to the customer as an attachment.':'This email tells the retailer their invoice is ready to download from their account.'))+' Edit the message if needed, then press Send.</p>')
 +'<div class="rq-f"><label for="qc-to">To</label><input class="rq-in" id="qc-to" readonly value="'+esc(r.email)+'"></div>'
 +'<div class="rq-f"><label for="qc-s">Subject</label><input class="rq-in" id="qc-s" data-qc-s maxlength="150" value="'+esc(d.subject)+'"></div>'
 +'<div class="rq-f"><label for="qc-b">Message</label><textarea class="rq-ta qp-ta" id="qc-b" data-qc-b rows="12" maxlength="6000">'+esc(d.body)+'</textarea></div>'
 +'<p class="qd-sub">Sent from Red Apple Distribution. Replies go to sales@redappledistro.com.</p>'}
async function qSendX(kind,r,sj,bd,btn){const q=qAny(r.id),tr=kind==='tracking',cx=kind==='cancel';if(!q)return;let sent=null;
 try{sent=await B.sendConfirmation(cx?'cancellation':kind,r.guest?r.gid:r.id,sj,bd,!!r.guest)}
 catch(e){btn.disabled=false;toast(e&&e.status===404?'Email sending is not set up yet.':e&&(e.status===403||e.status===401)?'Not allowed. Sign in again as an admin.':e&&e.status===409?(cx?'This quote is not cancelled.':tr?'Save a tracking number first.':'Upload an invoice first.'):'Could not send. Nothing was sent, please try again.');return}
 const at=(sent&&sent.sent_at)||new Date().toISOString(),pl=Object.assign({},q.payload||{});const pk=cx?'cancel':tr?'tracking':'invoice';pl[pk+'_emailed_at']=at;pl[pk+'_emailed_by']=SESS.user.email;
 try{await qSave(q,pl,+q.total_boxes||0);q.payload=pl;A.qTab='';admPaintQ(MAIN(),true);toast((cx?'Cancellation':tr?'Tracking':'Invoice')+' email sent to '+r.email)}
 catch(e){A.qTab='';admPaintQ(MAIN(),true);toast('Email sent to '+r.email+', but it could not be marked as sent.')}}
function qCancelBox(r){const ow=canAcct();return '<div class="nq-cx"><b>'+(ow?'Cancel or remove quote ':'Cancel quote ')+esc(r.ref)+'?</b>'
 +(ow?'<div class="nq-cm" role="radiogroup" aria-label="What to do"><label><input type="radio" name="qcm" value="cancel" checked> <span><b>Cancel the order</b> - it stays in the list marked Cancelled</span></label><label><input type="radio" name="qcm" value="remove"> <span><b>Remove the quote</b> - hides a duplicate or mistake from the list (find it under Show &gt; Removed)</span></label></div>':'')
 +'<p class="rq-note" data-qcn>It stays in the list marked Cancelled. The summary link stops working and the '+(r.guest?'customer':'retailer')+' cannot re-order it. This cannot be undone.</p><div class="rq-f"><label for="q-why">Reason<span data-qcr> (optional)</span></label><input class="rq-in" id="q-why" data-q-why maxlength="200" autocomplete="off" list="q-why-l" placeholder="e.g. wrong quantity entered"><datalist id="q-why-l"><option value="Duplicate quote"><option value="Entered by mistake"><option value="Test quote"><option value="Wrong customer"></datalist></div>'
 +(r.email?'<label class="rq-note nq-cmail" style="display:flex;gap:8px;align-items:center;margin:0 0 12px"><input type="checkbox" data-q-mail checked> Then write the cancellation email to the '+(r.guest?'customer':'retailer')+'</label>':'')+'<div class="qd-btns"><button type="button" class="rq-btn ghost" data-nq="qcancel-no">Keep quote</button><button type="button" class="rq-btn qd-danger" data-nq="qcancel-yes" data-id="'+esc(r.id)+'" data-qcb>Cancel quote</button></div></div>'}
async function qRemoveGo(id,btn,why){const q=qAny(id);if(!q||!SESS||!canAcct())return;if(String(why).trim().length<3){toast('Add a reason for removing this quote');const w=document.getElementById('q-why');if(w)w.focus();return}
 btn.disabled=true;const pl=Object.assign({},q.payload||{},{removed_at:new Date().toISOString(),removed_by:SESS.user.email,remove_reason:String(why).trim().slice(0,200)});
 try{await qSave(q,pl,+q.total_boxes||0);q.payload=pl;A.qCancel='';A.qSel='';A.qTab='';admPaintQ(MAIN(),true);qDrawerPaint();toast('Quote removed. It is under Show > Removed if you need it back.')}catch(e){btn.disabled=false;toast((e&&(e.status===403||e.code==='42501'))?'Not allowed. Sign in again as an owner.':emsg(e,'admin'))}}
async function qRestoreGo(id,btn){const q=qAny(id);if(!q||!SESS||!canAcct())return;btn.disabled=true;const pl=Object.assign({},q.payload||{});delete pl.removed_at;delete pl.removed_by;delete pl.remove_reason;
 try{await qSave(q,pl,+q.total_boxes||0);q.payload=pl;A.qSel='';A.qTab='';admPaintQ(MAIN(),true);qDrawerPaint();toast('Quote restored')}catch(e){btn.disabled=false;toast(emsg(e,'admin'))}}
async function qCancelGo(id,btn){const q=qAny(id),gst=String(id).slice(0,2)==='g-';if(!q||!SESS)return;const why=(document.querySelector('[data-q-why]')||{}).value||'';if(canAcct()&&(document.querySelector('input[name=qcm]:checked')||{}).value==='remove')return qRemoveGo(id,btn,why);const rr=qRows().find(x=>x.id===id),goMail=!!(document.querySelector('[data-q-mail]')||{}).checked&&!!rr&&!!rr.email;btn.disabled=true;const pl=Object.assign({},q.payload||{},{cancelled_at:new Date().toISOString(),cancelled_by:SESS.user.email,cancel_reason:String(why).trim().slice(0,200)});
 try{if(gst)await B.updateGuest(q.id,pl);else await B.cancelQuote(id,pl);q.payload=pl;if(!gst)q.replied_at=null;A.qCancel='';A.qTab=goMail?'cancel':'';admPaintQ(MAIN(),true);toast(goMail?'Quote cancelled. Check the email below, then press Send.':'Quote cancelled')}catch(e){btn.disabled=false;toast((e&&(e.status===403||e.code==='42501'))?'Not allowed yet. Run docs/supabase_agent_quotes.sql in Supabase.':emsg(e,'admin'))}}
function qConfDraft(r){const first=String(r.name||'').trim().split(/\s+/)[0],its=r.items.filter(i=>i&&typeof i==='object'),lines=its.map(i=>{const n0=i.quantity!=null?i.quantity:i.boxes,q=Number(n0)>0?qsNum(n0)+' '+qsUnit(i.unit,n0):'',nm=((i.brand&&i.brand!==HB?i.brand+' ':'')+(i.display_name||i.product||'Item')).trim(),sub=[i.flavor,i.agent_price?'$'+i.agent_price+' each':'',i.agent_price&&+i.agent_shipping>0?'shipping $'+i.agent_shipping:'',i.note].filter(x=>x&&String(x).trim()).join(', ');return '- '+nm+(sub?' ('+sub+')':'')+(q?': '+q:'')});
 const body=['Hi '+(first||'there')+',','','Thank you for your order with Red Apple Distribution. This is your order confirmation for '+r.ref+(r.shop?' ('+r.shop+')':'')+'.','','Order details',(lines.length?lines.join('\n'):'- (add the items here)')+(r.boxes>0?'\nTotal: '+fb(r.boxes):'')+(r.total>0?'\n\nItems: '+m2(r.itemsTot)+'\nShipping: '+m2(r.ship)+'\nOrder total: '+m2(r.total):'')+(r.addr?'\n\nDelivery address: '+r.addr.replace(/\s*\n\s*/g,', '):'')+(r.notes?'\n\nNotes: '+r.notes:''),'','Please reply to this email or message us on WhatsApp at +1 (502) 616-3671 if anything needs to change.','','Thank you,','Red Apple Distribution Sales','sales@redappledistro.com | (347) 937-9103'].join('\n');
 return{subject:'Order confirmation - '+r.ref,body}}
function qRcvDraft(r){const first=String(r.name||'').trim().split(/\s+/)[0];
 return{subject:'We have your quote request - '+r.ref+' | Red Apple Distribution',body:['Hi '+(first||'there')+',','','Thank you for your quote request'+(r.shop?' for '+r.shop:'')+'. We have it, and our team is already working on it. You do not need to do anything else right now.','','Need to add something or change your list? Just reply to this email or message us on WhatsApp at +1 (502) 616-3671.','','Best regards,','Red Apple Distribution Sales','sales@redappledistro.com | (347) 937-9103'].join('\n')}}
function qReceived(r){const d=qRcvDraft(r);
 return (r.rcvEm?'<p class="qd-note qd-sent">Quote received email already sent on '+esc(fdate(r.rcvEm))+(r.rcvBy==='automatic'?', automatically when the request came in':r.rcvBy?' by '+esc(r.rcvBy):'')+'. Sending again emails the customer a second time.</p>':'<p class="qd-note">This email tells the guest we have their quote request, says how we will contact them, and invites them to create an account. Their items, the next steps and the Create account button are added below your message. Edit the message if needed, then press Send.</p>')
 +'<div class="rq-f"><label for="qc-to">To</label><input class="rq-in" id="qc-to" readonly value="'+esc(r.email)+'"></div>'
 +'<div class="rq-f"><label for="qc-s">Subject</label><input class="rq-in" id="qc-s" data-qc-s maxlength="150" value="'+esc(d.subject)+'"></div>'
 +'<div class="rq-f"><label for="qc-b">Message</label><textarea class="rq-ta qp-ta" id="qc-b" data-qc-b rows="11" maxlength="6000">'+esc(d.body)+'</textarea></div>'
 +'<p class="qd-sub">Sent from Red Apple Distribution. Replies go to sales@redappledistro.com.</p>'}
function qConfirm(r){const d=qConfDraft(r);
 return (r.confirmed?'<p class="qd-note qd-sent">Order confirmation already sent on '+esc(fdate(r.confirmed))+(r.confirmedBy?' by '+esc(r.confirmedBy):'')+'. Sending again emails the customer a second time.</p>':'<p class="qd-note">Check the details with the customer, edit the message if needed, then press Send.</p>')
 +'<div class="rq-f"><label for="qc-to">To</label><input class="rq-in" id="qc-to" readonly value="'+esc(r.email)+'"></div>'
 +'<div class="rq-f"><label for="qc-s">Subject</label><input class="rq-in" id="qc-s" data-qc-s maxlength="150" value="'+esc(d.subject)+'"></div>'
 +'<div class="rq-f"><label for="qc-b">Message</label><textarea class="rq-ta qp-ta" id="qc-b" data-qc-b rows="15" maxlength="6000">'+esc(d.body)+'</textarea></div>'
 +'<p class="qd-sub">Sent from Red Apple Distribution. Replies go to sales@redappledistro.com.</p>'}

// ---- edit a saved quote (Admin > Quotes, pencil icon): staff change items, quantities, units, price and shipping (US dollars) and notes.
const qeKey=u=>{let k=String(u||'').trim().toLowerCase();if(k==='boxes')k='box';else if(k.length>3&&k.endsWith('s'))k=k.slice(0,-1);return k||'unit'};
function qeInit(id){const q=qAny(id);if(!q)return;const pl=q.payload||{};
 A.qEdit={id,saving:false,err:'',bad:{},addr:String(pl.address||(qRows().find(x=>x.id===id)||{}).addr||''),ship:pl.shipping_total!=null&&+pl.shipping_total>=0&&pl.order_total!=null?String(pl.shipping_total):'',notes:String(pl.notes||''),items:(Array.isArray(pl.items)?pl.items:[]).filter(i=>i&&typeof i==='object').map(i=>({k:nqKey(),src:i,name:String(i.display_name||i.product||''),flavor:String(i.flavor||''),qty:String(i.quantity!=null?i.quantity:(i.boxes||'')),unit:qeKey(i.unit),price:i.agent_price!=null&&i.agent_price!==''?String(i.agent_price):'',note:String(i.note||'')}))}}
function qeLine(it){const pr=+it.price,q=+it.qty;return pr>0&&q>0?pr*q:0}
function qeTotals(e){let v=0,sh=0;e.items.forEach(it=>{const pr=+it.price,q=+it.qty;if(pr>0&&q>0)v+=pr*q});if(v>0)sh=+e.ship>0?+e.ship:0;return{items:Math.round(v*100)/100,ship:Math.round(sh*100)/100,total:Math.round((v+sh)*100)/100}}
function qeTotHTML(e){const t=qeTotals(e);return t.total>0?'<dl class="qd-sum"><div><dt>Items</dt><dd>'+esc(m2(t.items))+'</dd></div><div><dt>Shipping</dt><dd>'+esc(m2(t.ship))+'</dd></div><div class="t"><dt>Total</dt><dd>'+esc(m2(t.total))+'</dd></div></dl>':'<p class="rq-note">Add a price to see the total.</p>'}
function qEditView(e){
 const cards=e.items.map((it,n)=>{const b=e.bad[it.k]||{},opts=NQUN.includes(it.unit)?NQUN:NQUN.concat([it.unit]),a='data-qe-k="'+it.k+'"';
  return '<div class="qe-card"><div class="qe-top"><b>Item '+(n+1)+'</b><button type="button" class="rq-btn ghost aa-sm" data-nq="qe-rm" data-k="'+it.k+'" data-noico="1" aria-label="Remove item '+(n+1)+'">Remove</button></div>'
   +'<div class="qe-grid">'
   +'<div class="rq-f qe-w2"><label>Item</label><input class="rq-in'+(b.name?' rq-bad':'')+'" '+a+' data-qe="name" maxlength="140" value="'+esc(it.name)+'"></div>'
   +'<div class="rq-f qe-w2"><label>Size / flavor / colour</label><input class="rq-in" '+a+' data-qe="flavor" maxlength="80" value="'+esc(it.flavor)+'"></div>'
   +'<div class="rq-f"><label>Quantity</label><input class="rq-in'+(b.qty?' rq-bad':'')+'" '+a+' data-qe="qty" type="number" min="1" max="9999" step="1" inputmode="numeric" value="'+esc(it.qty)+'"></div>'
   +'<div class="rq-f"><label>Unit</label><select class="rq-sel" '+a+' data-qe="unit">'+opts.map(u=>opt(u,u===it.unit,NQUL(u))).join('')+'</select></div>'
   +'<div class="rq-f"><label>Price per unit ($)</label><input class="rq-in'+(b.price?' rq-bad':'')+'" '+a+' data-qe="price" type="number" min="0" step="0.01" inputmode="decimal" placeholder="0.00" value="'+esc(it.price)+'"></div>'
   +'<div class="rq-f qe-w4"><label>Note</label><input class="rq-in" '+a+' data-qe="note" maxlength="200" value="'+esc(it.note)+'"></div></div>'
   +'<p class="qe-lt">Total <b data-qe-lt="'+it.k+'">'+(qeLine(it)>0?esc(m2(qeLine(it))):'-')+'</b></p></div>'}).join('');
 return '<p class="qd-note">Change the items, quantities, units and prices. Shipping is one amount for the whole quote. All prices are in US dollars. Nothing is emailed to the retailer.</p>'+(cards||'<p class="rq-empty">No items. Add one below.</p>')
  +'<button type="button" class="rq-btn ghost" data-nq="qe-add" data-noico="1">Add item</button>'
  +'<div class="rq-f qe-notes"><label>Shipping for the whole quote ($)</label><input class="rq-in'+(e.bad.ship?' rq-bad':'')+'" data-qe-ship type="number" min="0" step="0.01" inputmode="decimal" placeholder="0.00 if free" value="'+esc(e.ship)+'"></div>'
  +'<div class="rq-f qe-notes"><label>Delivery address</label><input class="rq-in" data-qe-addr maxlength="200" autocomplete="off" placeholder="Street, city, ZIP" value="'+esc(e.addr)+'"></div>'
  +'<div class="rq-f qe-notes"><label>Notes for this quote</label><textarea class="rq-ta" data-qe-notes maxlength="1500">'+esc(e.notes)+'</textarea></div>'
  +'<div data-qe-tot>'+qeTotHTML(e)+'</div>'+(e.err?'<p class="rq-note nq-err" role="alert">'+esc(e.err)+'</p>':'')}
function qeBoxesOf(it){const q=Math.floor(+it.qty);if(!(q>0))return 0;const p=it.src&&it.src.id!=null?byId(it.src.id):null;if(p){return unitsOf(p).includes(it.unit)?q*factor(p,it.unit):0}return it.unit==='box'?q:0}
async function qeSave(btn){const e=A.qEdit,q=e&&qAny(e.id),gst=!!e&&String(e.id).slice(0,2)==='g-';if(!e||!q||e.saving||!SESS)return;
 e.bad={};e.err='';e.items.forEach(it=>{const qt=+it.qty,pr=String(it.price).trim(),f={};if(!String(it.name).trim())f.name=1;if(!(qt>=1)||qt>9999||Math.floor(qt)!==qt)f.qty=1;if(pr!==''&&!(+pr>0))f.price=1;if(Object.keys(f).length)e.bad[it.k]=f});
 const shs=String(e.ship).trim();if(shs!==''&&!(+shs>=0))e.bad.ship=1;
 if(!e.items.length)e.err='A quote needs at least one item.';else if(Object.keys(e.bad).length)e.err='Check the highlighted fields. Quantity is a whole number from 1 to 9999, price is above $0, and shipping is $0 or more.';
 if(e.err){qDrawerPaint();return}
 const items=e.items.map(it=>{const o=Object.assign({},it.src||{custom:true,agent_entered:true}),qt=Math.floor(+it.qty),bx=qeBoxesOf(it),b2=bx>0?Math.round(bx*100)/100:null,nm=String(it.name).trim();
  o.display_name=nm;o.product=nm;o.flavor=it.flavor.trim();o.quantity=qt;o.unit=NQUL(it.unit);o.box_equivalent=b2;o.boxes=b2;if(it.note.trim())o.note=it.note.trim();else delete o.note;
  if(+it.price>0){o.agent_price=+it.price;o.line_total=Math.round(qeLine(it)*100)/100}else{delete o.agent_price;o.line_total=undefined;delete o.line_total}delete o.agent_shipping;return o});
 const t=qeTotals(e),boxes=Math.round(items.reduce((a,x)=>a+(x.boxes||0),0)*10)/10,pl=Object.assign({},q.payload||{});
 pl.items=items;pl.notes=e.notes.trim();if(String(e.addr||'').trim())pl.address=String(e.addr).trim().slice(0,200);else delete pl.address;pl.total_boxes=boxes;pl.items_summary=items.map((x,k)=>(k+1)+'. '+(x.brand?x.brand+' ':'')+x.display_name+(x.flavor?' | '+x.flavor:'')+' | '+x.quantity+' x '+x.unit+(x.agent_price?' @ $'+x.agent_price:'')).join('\n')+(t.ship>0?'\nShipping: $'+t.ship:'');
 if(t.total>0){pl.items_total=t.items;pl.shipping_total=t.ship;pl.order_total=t.total}else{delete pl.items_total;delete pl.shipping_total;delete pl.order_total}
 pl.edited_at=new Date().toISOString();pl.edited_by=SESS.user.email;
 e.saving=true;qDrawerPaint();
 try{if(gst)await B.updateGuest(q.id,pl);else await B.updateQuote(q.id,pl,boxes);q.payload=pl;if(!gst)q.total_boxes=boxes;A.qEdit=null;admPaintQ(MAIN(),true);toast('Quote updated')}
 catch(er){e.saving=false;e.err=(er&&(er.status===403||er.code==='42501'))?(gst?'Not allowed. Run docs/supabase_guest_invoice.sql in Supabase, then try again.':'Not allowed. Run docs/supabase_agent_quotes.sql in Supabase, then try again.'):emsg(er,'admin');qDrawerPaint()}}
document.addEventListener('input',e=>{if(state.page!=='admin'||!A.qEdit||!e.target.closest)return;const t=e.target,f=t.closest('[data-qe]'),n=t.closest('[data-qe-notes]'),E=A.qEdit;
 if(n){E.notes=t.value;return}if(t.closest('[data-qe-addr]')){E.addr=t.value;return}if(t.closest('[data-qe-ship]')){E.ship=t.value;if(E.bad.ship){delete E.bad.ship;t.classList.remove('rq-bad')}const tt2=document.querySelector('[data-qe-tot]');if(tt2)tt2.innerHTML=qeTotHTML(E);return}if(!f)return;const it=E.items.find(x=>x.k===f.dataset.qeK);if(!it)return;const fld=f.dataset.qe;it[fld]=t.value;
 if(E.bad[it.k]&&E.bad[it.k][fld]){delete E.bad[it.k][fld];f.classList.remove('rq-bad');if(!Object.keys(E.bad[it.k]).length)delete E.bad[it.k]}
 const lt=document.querySelector('[data-qe-lt="'+it.k+'"]');if(lt)lt.textContent=qeLine(it)>0?m2(qeLine(it)):'-';const tt=document.querySelector('[data-qe-tot]');if(tt)tt.innerHTML=qeTotHTML(E)});
function qDrawer(){const r=qRows().find(x=>x.id===A.qSel);if(!r)return '';
 const ed=A.qEdit&&A.qEdit.id===r.id&&!r.cancelled&&!r.removed?A.qEdit:null,st=qStatus(r),em=!ed&&!r.cancelled&&!r.removed&&!!r.email,cx=!ed&&!!r.cancelled&&!r.removed&&!!r.email,tab=em&&(A.qTab==='confirm'||A.qTab==='stock'||(r.guest&&A.qTab==='received')||A.qTab==='tracking'||A.qTab==='invoice')?A.qTab:(cx&&A.qTab==='cancel')?'cancel':'details',id=esc(r.id);
 const tabs=(em||cx)?'<div class="qd-tabs" role="tablist">'+(em?(r.guest?[['details','Details'],['received','Quote received'],['confirm','Order'],['stock','Out of stock'],['tracking','Tracking'],['invoice','Invoice']]:[['details','Details'],['confirm','Order'],['stock','Out of stock'],['tracking','Tracking'],['invoice','Invoice']]):[['details','Details'],['cancel','Cancellation email']]).map(t=>'<button type="button" role="tab" aria-selected="'+(tab===t[0])+'" data-nq="qtab" data-t="'+t[0]+'">'+t[1]+'</button>').join('')+'</div>':'';
 let left='',right='',help='';
 if(r.removed&&canAcct())left='<button type="button" class="rq-btn" data-nq="qrestore" data-id="'+id+'" data-noico="1">Restore quote</button>';
 if(!r.cancelled&&!r.removed){
  left=ib('pencil','Edit quote','data-nq="qedit" data-id="'+id+'"',{cls:'qd-quiet'})+ib('ban','Cancel quote','data-nq="qcancel" data-id="'+id+'"',{cls:'qd-quiet'});
  if(em&&tab!=='details'){const ok=tab==='confirm'||tab==='received'||(tab==='stock'?true:tab==='tracking'?!!r.trk:!!r.inv),was=tab==='confirm'?r.confirmed:tab==='received'?r.rcvEm:tab==='stock'?r.stkEm:tab==='tracking'?r.trkEm:r.invEm;right=ok?'<button type="button" class="rq-btn" data-aa="q-send" data-id="'+id+'" data-noico="1"'+(tab==='stock'&&!stkGet(r).sel.length?' disabled':'')+'>'+(was?'Send again':'Send')+'</button>':''}else if(em){if(r.guest){left+=ib('mail',r.confirmed?'Resend order confirmation':'Email order confirmation','data-nq="qtab" data-t="confirm"',{cls:'qd-quiet',label:'Email order confirmation'});right=ib('mail',r.rcvEm?'Resend quote received email':'Email quote received','data-nq="qtab" data-t="received"',{pri:1,label:'Email quote received'})}else right=ib('mail',r.confirmed?'Resend order confirmation':'Email order confirmation','data-nq="qtab" data-t="confirm"',{pri:1,label:'Email order confirmation'})}}
 if(cx&&tab==='cancel')right='<button type="button" class="rq-btn" data-aa="q-send" data-id="'+id+'" data-noico="1">'+(r.cxEm?'Send again':'Send')+'</button>';
 const confirm=!ed&&A.qCancel===r.id&&!r.cancelled;
 if(ed)return '<div class="qd-ov" data-nq="qclose"></div><aside class="qd" role="dialog" aria-modal="true" aria-labelledby="qd-t" tabindex="-1"><header class="qd-hd"><div><p class="qd-ref">'+esc(r.ref)+'</p><h2 id="qd-t">'+esc(r.shop||'Quote')+'</h2><div class="qd-meta"><span class="qt-st">Editing</span></div></div><button type="button" class="qd-x" data-nq="qclose" data-tip="Close" aria-label="Close">'+QI.x+'</button></header><div class="qd-b">'+qEditView(ed)+'</div><footer class="qd-ft"><div class="qd-fr"><div><button type="button" class="rq-btn ghost" data-nq="qe-cancel" data-noico="1">Discard changes</button></div><div class="qd-btns"><button type="button" class="rq-btn" data-nq="qe-save" data-noico="1"'+(ed.saving?' disabled':'')+'>'+(ed.saving?'Saving...':'Save changes')+'</button></div></div></footer></aside>';
 return '<div class="qd-ov" data-nq="qclose"></div><aside class="qd" role="dialog" aria-modal="true" aria-labelledby="qd-t" tabindex="-1"><header class="qd-hd"><div><p class="qd-ref">'+esc(r.ref)+'</p><h2 id="qd-t">'+esc(r.shop||'Quote')+'</h2><div class="qd-meta">'+qTypeTag(r)+'<span class="qt-st '+st.c+'">'+st.t+'</span></div></div><button type="button" class="qd-x" data-nq="qclose" data-tip="Close" aria-label="Close">'+QI.x+'</button></header>'+tabs
  +'<div class="qd-b">'+(confirm?qCancelBox(r):tab==='confirm'?qConfirm(r):tab==='received'?qReceived(r):tab==='stock'?qStockView(r):tab==='tracking'||tab==='invoice'||tab==='cancel'?qEmailX(r,tab):qDetail(r))+'</div>'
  +((left||right)&&!confirm?'<footer class="qd-ft">'+help+'<div class="qd-fr"><div>'+left+'</div><div class="qd-btns">'+right+'</div></div></footer>':'')+'</aside>'}
function qDrawerPaint(){let root=document.getElementById('qd-root');
 const on=!!A.qSel&&state.page==='admin'&&A.tab==='quotes'&&!!SESS&&qRows().some(x=>x.id===A.qSel);
 if(!on){if(root){root.innerHTML='';root.hidden=true}document.documentElement.classList.remove('qd-lock');return}
 if(!root){root=document.createElement('div');root.id='qd-root';document.body.appendChild(root)}
 const old=root.querySelector('.qd-b'),sc=old?old.scrollTop:0,fresh=root.hidden||!root.innerHTML;
 root.hidden=false;root.innerHTML=qDrawer();document.documentElement.classList.add('qd-lock');
 const b=root.querySelector('.qd-b');if(b)b.scrollTop=sc;docThumbs(root);
 if(!fresh)root.querySelectorAll('.qd,.qd-ov').forEach(x=>x.classList.add('no-anim'));
 const t=fresh?root.querySelector('.qd-x'):root.querySelector('.qd');if(t)t.focus({preventScroll:true})}
/* click a clipped cell (ending in ...): its column opens up in place to show the full text, click again to close */
const xpCut=td=>[td,...td.querySelectorAll('*')].some(e=>e.nodeType===1&&(e.scrollWidth>e.clientWidth+1||e.scrollHeight>e.clientHeight+1)&&getComputedStyle(e).display!=='inline');
const xpCell=t=>{const td=t&&t.closest&&t.closest('.adm-acc td');return td&&!td.matches('.adm-act')&&!t.closest('button,.adm-note')&&innerWidth>=900?td:null};
document.addEventListener('mouseover',e=>{const td=xpCell(e.target);if(td&&!td.classList.contains('xp-can')&&xpCut(td))td.classList.add('xp-can')});
document.addEventListener('click',e=>{const td=xpCell(e.target);if(!td)return;
 if(td.classList.contains('xp-open')){e.preventDefault();e.stopPropagation();td.classList.remove('xp-open');return}
 if(td.classList.contains('xp-can')&&xpCut(td)){e.preventDefault();e.stopPropagation();td.classList.add('xp-open')}},true);
document.addEventListener('change',e=>{const f=e.target;if(f&&(f.id==='qp-f'||f.id==='qv-f'||f.id==='ql-f')&&f.files&&f.files.length)docUp(f.dataset.id,f.id==='qp-f'?'pay':f.id==='ql-f'?'lic':'del',Array.from(f.files),f);if(f&&f.id==='qi-f'&&f.files&&f.files[0])invUp(f.dataset.id,f.files[0],f);if(f&&f.id==='qi-n'){const q=(A.quotes||[]).find(x=>x.id===f.dataset.id),v=q&&invOf(q.payload);if(q&&v&&SESS&&f.value.trim()!==v.num){const pl=Object.assign({},q.payload||{});pl.invoice=Object.assign({},pl.invoice,{number:f.value.trim()});qSave(q,pl,+q.total_boxes||0).then(()=>{q.payload=pl;admPaintQ(MAIN(),true);toast('Invoice number saved')},()=>toast('Could not save the invoice number'))}}});
function qClose(){const id=A.qSel;A.qSel='';A.qTab='';A.qCancel='';A.qEdit=null;qDrawerPaint();admPaintQ(MAIN());if(id){const b=document.querySelector('.qt-act [data-id="'+id.replace(/"/g,'')+'"]');if(b)b.focus({preventScroll:true})}}
document.addEventListener('keydown',e=>{if(!A.qSel)return;const root=document.getElementById('qd-root');if(!root||root.hidden)return;
 if(e.key==='Escape'){e.preventDefault();qClose();return}
 if(e.key==='Tab'){const f=[...root.querySelectorAll('button:not([disabled]),a[href],input,textarea,summary,[tabindex="0"]')].filter(x=>x.offsetParent!==null);if(!f.length)return;const a=f[0],z=f[f.length-1];
  if(!root.contains(document.activeElement)||document.activeElement.classList.contains('qd')){e.preventDefault();a.focus();return}
  if(e.shiftKey&&document.activeElement===a){e.preventDefault();z.focus()}else if(!e.shiftKey&&document.activeElement===z){e.preventDefault();a.focus()}}});
(function(){let tip=null,cur=null;
 const mk=()=>{if(!tip){tip=document.createElement('div');tip.id='ib-tip';tip.setAttribute('aria-hidden','true');document.body.appendChild(tip)}return tip};
 const hide=()=>{if(tip)tip.classList.remove('on');cur=null};
 const show=el=>{const t=mk();t.textContent=el.getAttribute('data-tip');t.classList.remove('on');cur=el;const r=el.getBoundingClientRect(),w=t.offsetWidth,h=t.offsetHeight;let x=Math.max(8,Math.min(r.left+r.width/2-w/2,innerWidth-w-8)),y=r.top-h-8,below=false;if(y<8){y=r.bottom+8;below=true}t.style.left=x+'px';t.style.top=y+'px';t.classList.toggle('below',below);requestAnimationFrame(()=>{if(cur===el)t.classList.add('on')})};
 document.addEventListener('mouseover',e=>{const el=e.target.closest&&e.target.closest('[data-tip]');if(!el){if(cur)hide();return}if(el!==cur&&matchMedia('(hover:hover)').matches)show(el)});
 document.addEventListener('focusin',e=>{const el=e.target.closest&&e.target.closest('[data-tip]');if(el&&el.matches(':focus-visible'))show(el)});
 ['focusout','click','scroll','keydown'].forEach(n=>document.addEventListener(n,hide,true))})();
(function(){let pop=null,tmr=null,cur=null;
 const hide=()=>{clearTimeout(tmr);if(pop)pop.classList.remove('on');cur=null},sched=()=>{clearTimeout(tmr);tmr=setTimeout(hide,220)};
 const mk=()=>{if(!pop){pop=document.createElement('div');pop.id='eml-pop';pop.innerHTML='<span class="eml-t"></span><button type="button" class="eml-cp" aria-label="Copy email" title="Copy email"><span class="eml-i">'+ibIc('copy')+'</span></button>';document.body.appendChild(pop);
  pop.addEventListener('mouseenter',()=>clearTimeout(tmr));pop.addEventListener('mouseleave',sched);
  pop.querySelector('.eml-cp').addEventListener('click',e=>{e.stopPropagation();const bt=e.currentTarget,l=bt.querySelector('.eml-i');copyText(pop.querySelector('.eml-t').dataset.v).then(ok=>{l.innerHTML=ibIc(ok?'check':'x');bt.title=ok?'Copied':'Could not copy. Select the email instead.';toast(ok?'Email copied':'Could not copy. Select the email instead.');setTimeout(()=>{l.innerHTML=ibIc('copy');bt.title='Copy email'},1500)})})}return pop};
 const show=el=>{clearTimeout(tmr);const p=mk();{const em=el.getAttribute('data-eml'),t=p.querySelector('.eml-t');t.setAttribute('aria-label',em);t.dataset.v=em;t.innerHTML=[...em].map((c,i)=>'<i aria-hidden="true" style="--i:'+i+'">'+esc(c)+'</i>').join('')}p.classList.remove('on');cur=el;const r=el.getBoundingClientRect(),w=p.offsetWidth,h=p.offsetHeight;
  const x=Math.max(8,Math.min(r.left-8,innerWidth-w-8));let y=r.bottom+2;if(y+h>innerHeight-8)y=Math.max(8,r.top-h-2);p.style.left=x+'px';p.style.top=y+'px';requestAnimationFrame(()=>p.classList.add('on'))};
 document.addEventListener('mouseover',e=>{if(!matchMedia('(hover:hover)').matches)return;const el=e.target.closest&&e.target.closest('[data-eml]');if(el){if(el!==cur)show(el);else clearTimeout(tmr)}else if(cur&&!(e.target.closest&&e.target.closest('#eml-pop')))sched()});
 document.addEventListener('focusin',e=>{const el=e.target.closest&&e.target.closest('[data-eml]');if(el&&el.matches(':focus-visible'))show(el)});
 document.addEventListener('scroll',hide,true);document.addEventListener('keydown',e=>{if(e.key==='Escape')hide()})})();
function admPaintQ(pg,panel){$$('[data-adm-qbody]',pg).forEach(e=>{e.innerHTML=qBody()});$$('[data-adm-qcount]',pg).forEach(e=>{if(!A.quotes){e.innerHTML='';return}const r=qRows(),n=qFiltered().length;
  e.innerHTML='<div class="qx"><div><b>'+r.length+'</b><span>Total quotes</span></div><div><b>'+r.filter(x=>!x.confirmed&&!x.cancelled).length+'</b><span>Not confirmed</span></div><div><b>'+r.filter(x=>x.cancelled).length+'</b><span>Cancelled</span></div><div><b>'+r.filter(x=>x.guest).length+'</b><span>From guests</span></div></div>'+(n!==r.length?'<p class="qx-f">Showing '+n+' of '+r.length+'</p>':'')});
 if(panel)qDrawerPaint()}
async function admQLoad(){const pg=MAIN();A.qloading=true;A.qerr='';admPaintQ(pg);
 const [q,pr,gq]=await Promise.all([B.listAllQuotes().then(x=>({x}),e=>({e})),A.rows?Promise.resolve(A.rows):B.listProfiles().catch(()=>null),B.listGuestQuotes().catch(()=>null)]);
 if(pr)A.rows=pr;A.guests=gq||[];if(q.e){A.qerr=emsg(q.e,'admin');A.quotes=A.quotes||null}else A.quotes=q.x||[];A.qloading=false;if(A.tab==='quotes')admPaintQ(MAIN(),true)}
// Keep the quotes list fresh: other agents and customers change quotes (tracking, payment, new quotes) while this page is open.
let qSyncing=false,qSyncAt=0;
async function admQSync(force){if(CF||qSyncing||!SESS||state.page!=='admin'||A.tab!=='quotes'||A.qloading||!A.quotes)return;if(!force&&Date.now()-qSyncAt<20000)return;
 if(A.qEdit||A.qCancel||A.inv||A.ps)return;
 qSyncing=true;try{const [q,gq]=await Promise.all([B.listAllQuotes(),B.listGuestQuotes().catch(()=>null)]);qSyncAt=Date.now();
  if(!SESS||A.tab!=='quotes'||A.qEdit||A.qCancel||A.inv||A.ps)return;
  const a=document.activeElement,typing=a&&a.closest&&a.closest('.qd')&&/^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName);
  const sig=JSON.stringify([q,gq&&gq.map(x=>[x.id,x.payload,x.replied_at,x.confirmed_at])]),old=A.qSig;A.qSig=sig;
  A.quotes=q||A.quotes;if(gq)A.guests=gq;
  if(old&&old===sig)return;if(typing)return;
  admPaintQ(MAIN(),true);if(A.qSel)qDrawerPaint()}catch(e){}finally{qSyncing=false}}
setInterval(()=>{if(!document.hidden)admQSync()},45000);
document.addEventListener('visibilitychange',()=>{if(!document.hidden)admQSync(true)});addEventListener('focus',()=>admQSync(true));
async function qSend(id,btn){const r=qRows().find(x=>x.id===id);if(!r||!r.email||!SESS)return;const sj=(document.querySelector('[data-qc-s]')||{}).value||'',bd=(document.querySelector('[data-qc-b]')||{}).value||'';if(!sj.trim()||!bd.trim()){toast('Subject and message are required');return}btn.disabled=true;
 if(A.qTab==='received'&&r.guest){try{const u=await B.sendConfirmation('received',r.gid,sj,bd),rec=(A.guests||[]).find(x=>x.id===r.gid);if(rec)rec.payload=Object.assign({},rec.payload||{},{received_emailed_at:(u&&u.sent_at)||new Date().toISOString(),received_emailed_by:SESS.user.email});A.qTab='';admPaintQ(MAIN(),true);toast('Quote received email sent to '+r.email)}catch(e){btn.disabled=false;toast(e&&e.status===404?'Email sending is not set up yet.':e&&(e.status===403||e.status===401)?'Not allowed. Sign in again as an owner.':'Could not send. Nothing was sent, please try again.')}return}
 if(A.qTab==='stock')return qSendStock(r,sj,bd,btn);
 if(A.qTab==='tracking'||A.qTab==='invoice'||A.qTab==='cancel')return qSendX(A.qTab,r,sj,bd,btn);
 try{const u=await B.sendConfirmation(r.guest?'guest':'quote',r.guest?r.gid:r.id,sj,bd),rec=r.guest?(A.guests||[]).find(x=>x.id===r.gid):(A.quotes||[]).find(x=>x.id===r.id);if(rec){rec.confirmed_at=(u&&u.confirmed_at)||new Date().toISOString();rec.confirmed_by=SESS.user.email}A.qTab='';admPaintQ(MAIN(),true);toast('Order confirmation sent to '+r.email)}
 catch(e){btn.disabled=false;toast(e&&e.status===404?'Email sending is not set up yet.':e&&(e.status===403||e.status===401)?'Not allowed. Sign in again as an admin.':e&&e.status===409?'This quote is cancelled.':'Could not send. Nothing was sent, please try again.')}}
async function admLoad(){const pg=MAIN();A.loading=true;A.err='';admPaintBody(pg);
 try{A.rows=await B.listProfiles()}catch(e){A.rows=A.rows||null;A.err=emsg(e,'admin')}if(!canAcct()&&!A.acctMap){try{const m=await B.agentAccounts({action:'acctnos'});A.acctMap=(m&&m.map)||{}}catch(e){}}A.loading=false;admPaintBody(MAIN());if(A.tab==='newquote')nqPaintCust(MAIN())}
function acDraft(r){const first=String(r.name||'').trim().split(/\s+/)[0]||'there',shop=String(r.shop||'').trim(),req=String(admBy(r).req||'').trim().replace(/[.!\s]+$/,''),ask=req&&req.length<=70&&!/hydroxy|hhc/i.test(req)?'You told us you are interested in: '+req+'. We will build your first order around it. ':'';
 const body=['Hi '+first+',','','Welcome to Red Apple Distribution, and thank you for opening an account'+(shop?' for '+shop:'')+'. We have received your request, and your account is approved and ready to go.','',ask+'We supply smoke shops, vape shops and convenience stores across the United States with hemp products at wholesale prices, and we would love to be your trusted supplier. Here is a quick look at what we can supply to your store. Our prices are competitive, exciting and exclusive, so you can stock up and keep strong margins on every shelf.'].join('\n').replace(/\n\n\n/g,'\n\n');
 return{subject:'Welcome to Red Apple Distribution'+(shop?', '+shop:''),body}}
function acDrawer(){const r=(A.rows||[]).find(x=>x.id===A.aSel);if(!r)return '';const d=acDraft(r),id=esc(r.id);
 return '<div class="qd-ov" data-aa="a-close"></div><aside class="qd" role="dialog" aria-modal="true" aria-labelledby="ad-t" tabindex="-1"><header class="qd-hd"><div><p class="qd-ref">'+esc(acctNo(r))+'</p><h2 id="ad-t">'+esc(r.shop||r.email)+'</h2><div class="qd-meta"><span class="qt-st">Welcome email</span></div></div><button type="button" class="qd-x" data-aa="a-close" data-tip="Close" aria-label="Close">'+QI.x+'</button></header>'
  +'<div class="qd-b">'+(r.welcomed_at?'<p class="qd-note qd-sent">A welcome email was already sent on '+esc(fdate(r.welcomed_at))+(r.welcomed_by?' by '+esc(r.welcomed_by):'')+'. Sending again emails the retailer a second time.</p>':'<p class="qd-note">This is the default welcome email, filled in for this account. Edit it if needed, then press Send.</p>')
  +'<div class="rq-f"><label for="ad-to">To</label><input class="rq-in" id="ad-to" readonly value="'+esc(r.email)+'"></div>'
  +'<div class="rq-f"><label for="ad-s">Subject</label><input class="rq-in" id="ad-s" data-ad-s maxlength="150" value="'+esc(d.subject)+'"></div>'
  +'<div class="rq-f"><label for="ad-b">Message</label><textarea class="rq-ta qp-ta" id="ad-b" data-ad-b rows="17" maxlength="6000">'+esc(d.body)+'</textarea></div>'
  +'<p class="qd-sub">This is the opening of the email. It goes out inside the full Red Apple welcome email: a scrolling welcome banner, categories, top sellers, why stores reorder, delivery, and the next step with Reply and WhatsApp buttons. Replies go to sales@redappledistro.com.</p></div>'
  +'<footer class="qd-ft"><div class="qd-fr"><div></div><div class="qd-btns"><button type="button" class="rq-btn" data-aa="a-send" data-id="'+id+'" data-noico="1">'+(r.welcomed_at?'Send again':'Send')+'</button></div></div></footer></aside>'}
function acPaint(){let root=document.getElementById('ad-root');const on=!!A.aSel&&state.page==='admin'&&A.tab==='accounts'&&!!SESS&&(A.rows||[]).some(x=>x.id===A.aSel);
 if(!on){if(root){root.innerHTML='';root.hidden=true}document.documentElement.classList.remove('qd-lock');return}
 if(!root){root=document.createElement('div');root.id='ad-root';document.body.appendChild(root)}
 root.hidden=false;root.innerHTML=acDrawer();document.documentElement.classList.add('qd-lock');const t=root.querySelector('.qd-x');if(t)t.focus({preventScroll:true})}
function acClose(){const id=A.aSel;A.aSel='';acPaint();if(id){const b=document.querySelector('[data-aa="adm-mail"][data-id="'+id.replace(/"/g,'')+'"]');if(b)b.focus({preventScroll:true})}}
document.addEventListener('keydown',e=>{if(!A.aSel)return;const root=document.getElementById('ad-root');if(!root||root.hidden)return;
 if(e.key==='Escape'){e.preventDefault();acClose();return}
 if(e.key==='Tab'){const f=[...root.querySelectorAll('button:not([disabled]),a[href],input,textarea')].filter(x=>x.offsetParent!==null);if(!f.length)return;const a=f[0],z=f[f.length-1];
  if(!root.contains(document.activeElement)){e.preventDefault();a.focus();return}
  if(e.shiftKey&&document.activeElement===a){e.preventDefault();z.focus()}else if(!e.shiftKey&&document.activeElement===z){e.preventDefault();a.focus()}}});
async function acSend(id,btn){const r=(A.rows||[]).find(x=>x.id===id);if(!r||!r.email||!SESS)return;const sj=(document.querySelector('[data-ad-s]')||{}).value||'',bd=(document.querySelector('[data-ad-b]')||{}).value||'';if(!sj.trim()||!bd.trim()){toast('Subject and message cannot be empty');return}
 btn.disabled=true;
 try{const u=await B.sendConfirmation('account',r.id,sj,bd);r.welcomed_at=(u&&u.confirmed_at)||new Date().toISOString();r.welcomed_by=SESS.user.email;A.aSel='';acPaint();admPaintBody(MAIN());toast('Welcome email sent to '+r.email)}
 catch(e){btn.disabled=false;toast(e&&e.status===404?'Email sending is not set up yet.':e&&(e.status===403||e.status===401)?'Not allowed. Sign in again as an admin.':e&&e.status===409?'Approve this account first.':'Could not send. Nothing was sent, please try again.')}}
async function admSet(id,to,btn){const r=(A.rows||[]).find(x=>x.id===id);if(!r)return;const was=r.status;btn.disabled=true;r.status=to;admPaintBody(MAIN());
 try{await B.setStatus(id,to);toast((to==='approved'?'Approved: ':'Revoked: ')+(r.shop||r.email))}catch(e){r.status=was;admPaintBody(MAIN());toast(emsg(e,'admin'))}}
function copyText(t){if(navigator.clipboard&&window.isSecureContext)return navigator.clipboard.writeText(t).then(()=>true,()=>false);return new Promise(r=>{const x=document.createElement('textarea');x.value=t;x.setAttribute('readonly','');x.style.cssText='position:fixed;left:-9999px';document.body.appendChild(x);x.select();let ok=false;try{ok=document.execCommand('copy')}catch(e){}x.remove();r(ok)})}
// ---- agent account creation (Admin > Add account): staff register a retailer; owners approve in Accounts.
const AC={done:null,err:'',busy:false};
const acPw=()=>{const a='ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789!@#$%',u=new Uint32Array(24);crypto.getRandomValues(u);return Array.from(u,x=>a[x%a.length]).join('')+'Aa1!'};
const acWho=()=>{const e=SESS&&SESS.user&&SESS.user.email||'';return e};
const acHTML=s=>{if(AC.done)return '<div class="nq-done"><h2>Account created</h2><p><b>'+esc(AC.done.shop)+'</b> ('+esc(AC.done.email)+') is registered and waiting for approval by our owners.'+(AC.done.bd?' The account date is set to '+esc(fdate(AC.done.bd+'T12:00:00.000Z'))+'.':'')+(AC.done.bdFail?' The account was created, but the date could not be changed. Try again from the Accounts tab or ask for help.':'')+' The retailer will get an email to confirm the address; after that they can use "Forgot password" on the sign in page to choose their password.</p><div class="nq-actions"><button type="button" class="rq-btn" data-ac="again">Add another account</button></div></div>';
 const f=(n,l,ph,t,req)=>'<div class="rq-f"><label for="ac-'+n+'-'+s+'">'+l+(req?' *':'')+'</label><input class="rq-in" id="ac-'+n+'-'+s+'" name="'+n+'" type="'+(t||'text')+'" maxlength="120" autocomplete="off" placeholder="'+ph+'"></div>';
 return '<form class="nq-form ac-form rq-card" data-ac-form novalidate><div class="rq-row2">'+f('shop','Shop name','e.g. Smoke Hub','text',1)+f('name','Contact name','Owner or buyer','text',1)+'</div><div class="rq-row2">'+f('email','Email','name@shop.com','email',1)+f('phone','Phone','(555) 555-5555','tel',1)+'</div><div class="rq-f ac-wide"><label for="ac-address-'+s+'">Shop address *</label><input class="rq-in" id="ac-address-'+s+'" name="address" maxlength="200" autocomplete="off" placeholder="Street, city, ZIP"></div><div class="rq-row2"><div class="rq-f"><label for="ac-state-'+s+'">State *</label><select class="rq-sel" id="ac-state-'+s+'" name="state">'+stateOpts('').replace('Select your state','Select state')+'</select></div>'+f('whatsapp','WhatsApp (if different)','optional','tel')+'</div><div class="rq-f"><label for="ac-req-'+s+'">Notes</label><input class="rq-in" id="ac-req-'+s+'" name="requirements" maxlength="300" autocomplete="off" placeholder="What they buy, how the call went (optional)"></div>'+(canAcct()?'<div class="rq-f ac-wide"><label for="ac-backdate-'+s+'">Account date (owners only)</label><input class="rq-in" id="ac-backdate-'+s+'" name="backdate" type="date" max="'+new Date().toISOString().slice(0,10)+'"><p class="rq-note">Optional. Leave empty to use today. Pick an earlier date if this retailer joined before and you are adding them now.</p></div>':'')+'<p class="nq-ferr" data-ac-ferr role="alert">'+esc(AC.err)+'</p><div class="nq-actions"><button type="submit" class="rq-btn"'+(AC.busy?' disabled':'')+'>'+(AC.busy?'Creating...':'Create account')+'</button></div><p class="adm-sub">Accounts stay pending until Gaurav, Sapna or sales@ approves them in the Accounts tab.</p></form>'};
const acPaintAll=pg=>{pg=pg||MAIN();setH1(pg,'Add account');paint(pg,s=>ADMTAB(s)+acHTML(s))};
// ---- Admin > Edit accounts: agents fix the email and address of the accounts they added (owners: every agent-added account)
const MY={list:null,err:'',busy:false,edit:'',msg:''};
const myPaintAll=pg=>{pg=pg||MAIN();setH1(pg,'Edit accounts');paint(pg,s=>ADMTAB(s)+myHTML(s))};
const myHTML=s=>{const L=MY.list,ow=canAcct();
 const head='<div class="rq-card"><h2 class="rq-h2" style="margin-top:0">'+(ow?'Accounts added by agents':'Accounts you added')+'</h2><p class="rq-note">'+(ow?'You can correct the email or address of any account an agent added.':'You can correct the email or address of the accounts you added. Other changes go through an owner.')+' If a customer gave the wrong email, fix it here and they will get a new confirmation email at the corrected address.</p>'+(MY.msg?'<p class="qd-note qd-sent" role="status">'+esc(MY.msg)+'</p>':'')+'</div>';
 if(MY.err)return head+'<p class="rq-empty">'+esc(MY.err)+' <button type="button" class="rq-btn ghost" data-my="reload" data-noico="1">Try again</button></p>';
 if(L===null)return head+'<p class="rq-empty">Loading accounts...</p>';
 if(!L.length)return head+'<p class="rq-empty">No accounts found yet. Accounts you add under Add account will show up here.</p>';
 return head+'<ul class="my-list">'+L.map(a=>{const ed=MY.edit===a.id,st=a.status==='approved'?'<span class="aa-badge sm is-ok"><i aria-hidden="true"></i>Approved</span>':'<span class="aa-badge sm is-wait"><i aria-hidden="true"></i>Waiting for approval</span>';
  return '<li class="my-it rq-card"><div class="my-hd"><div><b>'+esc(a.shop||'Account')+'</b><span class="qd-sub">'+esc(a.name||'')+(a.phone?' - '+esc(a.phone):'')+(ow&&a.added_by?' - added by '+esc(a.added_by):'')+'</span></div>'+st+'</div>'
  +(ed?'<form class="my-form" data-my-form="'+esc(a.id)+'" novalidate><div class="rq-f"><label for="my-s-'+esc(a.id)+'">Shop name</label><input class="rq-in" id="my-s-'+esc(a.id)+'" name="shop" maxlength="80" autocomplete="off" value="'+esc(a.shop||'')+'"></div><div class="rq-f"><label for="my-e-'+esc(a.id)+'">Email</label><input class="rq-in" id="my-e-'+esc(a.id)+'" name="email" type="email" maxlength="120" autocomplete="off" value="'+esc(a.email||'')+'"></div><div class="rq-f"><label for="my-a-'+esc(a.id)+'">Shop address</label><input class="rq-in" id="my-a-'+esc(a.id)+'" name="address" maxlength="200" autocomplete="off" value="'+esc(a.address||'')+'"></div><p class="nq-ferr" data-my-err role="alert"></p><div class="qd-btns"><button type="submit" class="rq-btn" data-noico="1"'+(MY.busy?' disabled':'')+'>'+(MY.busy?'Saving...':'Save changes')+'</button><button type="button" class="rq-btn ghost" data-my="cancel" data-noico="1">Cancel</button></div></form>'
   :'<dl class="qd-dl"><div><dt>Email</dt><dd>'+esc(a.email||'')+'</dd></div><div><dt>Address</dt><dd>'+esc(a.address||'-')+'</dd></div></dl><div class="qd-btns"><button type="button" class="rq-btn ghost" data-my="edit" data-id="'+esc(a.id)+'" data-noico="1">Edit email or address</button></div>')+'</li>'}).join('')+'</ul>'};
async function myLoad(){MY.busy=true;MY.err='';try{const r=await B.agentAccounts({action:'list'});MY.list=(r&&r.accounts)||[]}catch(e){MY.list=null;MY.err=e&&e.status===404?'Account editing is not set up yet.':'Could not load your accounts. Please try again.'}MY.busy=false;if(A.tab==='myaccts')myPaintAll()}
document.addEventListener('click',e=>{const b=e.target.closest&&e.target.closest('[data-my]');if(!b)return;const k=b.dataset.my;if(k==='edit'){MY.edit=b.dataset.id;MY.msg='';myPaintAll();const i=document.querySelector('.my-form input[name=email]');if(i)i.focus()}else if(k==='cancel'){MY.edit='';myPaintAll()}else if(k==='reload'){MY.list=null;MY.err='';myPaintAll();myLoad()}});
document.addEventListener('submit',async e=>{const f=e.target.closest&&e.target.closest('[data-my-form]');if(!f)return;e.preventDefault();if(MY.busy)return;const id=f.dataset.myForm,a=(MY.list||[]).find(x=>x.id===id),er=f.querySelector('[data-my-err]');if(!a)return;
 const em=String(f.elements.email.value||'').trim().toLowerCase(),ad=String(f.elements.address.value||'').trim(),sh=String(f.elements.shop.value||'').trim().replace(/\s+/g,' ');
 if(sh.length<2){er.textContent='Enter the shop name.';f.elements.shop.focus();return}
 if(!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(em)){er.textContent='Enter a valid email address.';f.elements.email.focus();return}
 if(ad.length<8){er.textContent='Enter the full shop address (street, city, ZIP).';f.elements.address.focus();return}
 const body={action:'update',id};if(em!==String(a.email||'').toLowerCase())body.email=em;if(ad!==String(a.address||''))body.address=ad;if(sh!==String(a.shop||''))body.shop=sh;
 if(!body.email&&body.address==null&&body.shop==null){MY.edit='';myPaintAll();return}
 if(body.email&&!confirm_ok(a.email,em)){return}
 MY.busy=true;myPaintAll();
 try{const r=await B.agentAccounts(body);if(body.email)a.email=em;if(body.address!=null)a.address=ad;if(body.shop!=null)a.shop=sh;MY.edit='';MY.msg=body.email?'Saved. A new confirmation email was sent to '+em+'.':'Saved.';MY.busy=false;myPaintAll()}
 catch(x){MY.busy=false;myPaintAll();const er2=document.querySelector('[data-my-form="'+CSS.escape(id)+'"] [data-my-err]');MY.edit=id;myPaintAll();const e3=document.querySelector('.my-form [data-my-err]');if(e3)e3.textContent=x&&x.status===409?(/active/i.test(String(x.message||''))?'This account is already active, so only an owner can change its email.':'That email already has an account.'):x&&x.status===403?'You can only edit accounts you added.':x&&x.status===422?'Check the email and address and try again.':'Could not save. Nothing was changed, please try again.'}});
const confirm_ok=(o,n)=>true;

document.addEventListener('click',e=>{const b=e.target.closest&&e.target.closest('[data-ac]');if(!b)return;if(b.dataset.ac==='again'){AC.done=null;AC.err='';acPaintAll()}});
document.addEventListener('submit',async e=>{const f=e.target.closest&&e.target.closest('[data-ac-form]');if(!f)return;e.preventDefault();if(AC.busy)return;
 const v=formVals(f),er=$('[data-ac-ferr]',f),shop=String(v.shop||'').trim(),name=String(v.name||'').trim(),email=String(v.email||'').trim().toLowerCase();
 const bad=!shop?['shop','Enter the shop name.']:!name?['name','Enter the contact name.']:!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)?['email','Enter a valid email address.']:us10(v.phone).length!==10?['phone','Enter a 10 digit US phone number.']:String(v.address||'').trim().length<8?['address','Enter the full shop address (street, city, ZIP).']:!v.state?['state','Choose the state.']:null;
 if(bad){er.textContent=bad[1];const i=$('[name='+bad[0]+']',f);if(i)i.focus();return}
 er.textContent='';AC.busy=true;AC.err='';const sb=$('button[type=submit]',f);if(sb){sb.disabled=true;sb.textContent='Creating...'}
 const who=acWho(),meta={name,shop,phone:fmtUS(v.phone),whatsapp:v.whatsapp?fmtUS(v.whatsapp):fmtUS(v.phone),state:v.state,address:String(v.address||'').trim(),requirements:(String(v.requirements||'').trim()+' [Added by agent '+who+']').trim(),payment_pref:'',heard_from:'agent'};
 const bd=canAcct()&&/^\d{4}-\d{2}-\d{2}$/.test(String(v.backdate||''))&&String(v.backdate)<=new Date().toISOString().slice(0,10)?String(v.backdate):'';
 try{await B.createAccountFor(email,acPw(),meta);let bdOk=true;if(bd){try{await B.backdateAccount(email,bd+'T12:00:00.000Z')}catch(e2){bdOk=false}}notifySignup(Object.assign({id:'',email,status:'pending',email_confirmed:'sent, added by '+who},meta));AC.done={shop,email,bd:bd&&bdOk?bd:'',bdFail:!!(bd&&!bdOk)};AC.busy=false;acPaintAll()}
 catch(x){AC.busy=false;AC.err=x&&x.code==='user_already_exists'?'That email already has an account.':emsg(x,'signup');acPaintAll()}});
// ---- agent quote builder (Admin > New quote): the agent types an order on a call for an approved retailer,
// including items that are not on the website. Saved as a normal quote on the retailer's account (payload.source='agent').
const NQK='ra_nq_draft',NQUN=['box','jar','bottle','unit','piece','case','pack','carton'],NQUL=cxUL;
const NQ=Object.assign({uid:'',addr:'',sshop:'',lines:[],notes:'',ship:'',cq:'',sq:'',review:false,saving:false,done:null,err:'',bad:{}},(()=>{const d=ld(NQK,{})||{};return{uid:String(d.uid||''),lines:(Array.isArray(d.lines)?d.lines:[]).filter(l=>l&&l.k&&l.custom),notes:String(d.notes||''),ship:String(d.ship==null?'':d.ship)}})());
const nqSaveDraft=()=>sv(NQK,{uid:NQ.uid,lines:NQ.lines,notes:NQ.notes,ship:NQ.ship});
const nqKey=()=>'l'+Date.now().toString(36)+Math.random().toString(36).slice(2,6);
const nqCust=()=>(A.rows||[]).filter(r=>r.status==='approved'&&!isTestAcc(r)).sort((a,b)=>String(a.shop||a.email).toLowerCase()<String(b.shop||b.email).toLowerCase()?-1:1);
const nqCur=()=>(A.rows||[]).find(r=>r.id===NQ.uid)||null;
function nqBoxes(l){const q=+l.qty;if(!(q>0))return 0;if(l.custom)return l.unit==='box'?q:0;const p=byId(l.id);return p?q*factor(p,l.unit):0}
function nqTotals(){let b=0,v=0,sh=0;NQ.lines.forEach(l=>{b+=nqBoxes(l);const pr=+l.price,q=+l.qty;if(pr>0&&q>0)v+=pr*q});if(v>0)sh=+NQ.ship>0?+NQ.ship:0;return{lines:NQ.lines.length,boxes:Math.round(b*10)/10,items:Math.round(v*100)/100,ship:Math.round(sh*100)/100,value:Math.round((v+sh)*100)/100}}
const nqLineTot=l=>{const pr=+l.price,q=+l.qty;return pr>0&&q>0?m2(pr*q):'-'};
function nqCustOpts(){const k=NQ.cq.toLowerCase().trim();let l=nqCust().filter(r=>!k||[r.shop,r.name,r.email,r.phone].join(' ').toLowerCase().includes(k));const cur=nqCur();if(cur&&!l.includes(cur))l=[cur].concat(l);
 return opt('',!NQ.uid,l.length?'Choose a retailer ('+l.length+')':'No approved retailer matches')+l.map(r=>opt(r.id,r.id===NQ.uid,(r.shop||r.email)+(r.name?' - '+r.name:''))).join('')}
function nqWho(){if(A.loading&&!A.rows)return '<p class="rq-note">Loading retailers...</p>';const r=nqCur();if(!r)return '<p class="rq-note">Pick the retailer on the call. Approved accounts only.</p>';
 return '<div class="nq-who"><b>'+esc(r.shop||r.email)+'</b><span>'+esc([r.name,r.state].filter(Boolean).join(' | '))+'</span><span>'+esc(r.email)+(r.phone?' | '+esc(fmtUS(r.phone)):'')+'</span>'+(r.address?'<span>Saved address: '+esc(r.address)+'</span>':'')+'</div>'}
function nqRes(){const q=NQ.sq.trim();if(q.length<2)return '<p class="rq-note">Type 2 or more letters.</p>';const l=list('all',q).slice(0,8);
 if(!l.length)return '<p class="rq-note">No match in the catalogue.</p>';
 return '<ul class="nq-res">'+l.map(p=>'<li><button type="button" class="nq-pick" data-nq="pickp" data-id="'+esc(p.id)+'" aria-label="Use '+esc(altOf(p))+' in the item form"><span><b>'+esc(altOf(p))+'</b><em>'+esc(p.c)+'</em></span></button></li>').join('')+'</ul>'}
function nqRow(l,i){const p=null,nm=esc((l.brand?l.brand+' ':'')+l.name),units=NQUN,fl=[],bad=NQ.bad[l.k]||{};
 const vr=fl.length?'<select class="rq-sel nq-s" data-nq-line="variant" data-k="'+l.k+'" aria-label="Flavor for '+nm+'">'+opt('',!l.variant,'Any / assorted')+fl.map(f=>opt(f,f===l.variant,f)).join('')+'</select>'
  :'<input class="rq-in nq-s" data-nq-line="variant" data-k="'+l.k+'" maxlength="80" value="'+esc(l.variant)+'" placeholder="Size / flavor" aria-label="Size or flavor for '+nm+'">';
 return '<tr data-nq-row="'+l.k+'"><td data-l="Item"><b>'+nm+'</b><span class="adm-sub">'+esc(l.category||'')+(l.note?' | '+esc(l.note):'')+'</span>'+(p&&p.mq>0?'<span class="adm-sub">'+esc(minText(p,l.unit))+'</span>':'')+'</td>'
  +'<td data-l="Size / flavor">'+vr+'</td>'
  +'<td data-l="Qty"><input class="rq-in nq-s nq-q'+(bad.qty?' rq-bad':'')+'" type="number" min="1" max="9999" step="1" inputmode="numeric" data-nq-line="qty" data-k="'+l.k+'" value="'+esc(l.qty)+'" aria-label="Quantity of '+nm+'"></td>'
  +'<td data-l="Unit"><select class="rq-sel nq-s" data-nq-line="unit" data-k="'+l.k+'" aria-label="Unit for '+nm+'">'+units.map(u=>opt(u,u===l.unit,NQUL(u))).join('')+'</select></td>'
  +'<td data-l="Price / unit ($)"><input class="rq-in nq-s nq-p'+(bad.price?' rq-bad':'')+'" type="number" min="0" step="0.01" inputmode="decimal" data-nq-line="price" data-k="'+l.k+'" value="'+esc(l.price)+'" placeholder="0.00" aria-label="Price per unit in dollars of '+nm+'"></td>'
  +'<td data-l="Total" class="nq-tot" data-nq-tot="'+l.k+'">'+esc(nqLineTot(l))+'</td>'
  +'<td class="adm-act"><button type="button" class="rq-btn ghost aa-sm" data-nq="rm" data-k="'+l.k+'" aria-label="Remove '+nm+'">Remove</button></td></tr>'}
function nqLines(){if(!NQ.lines.length)return '<p class="rq-empty">No items yet. Add an item with the form above.</p>';
 return '<div class="adm-wrap"><table class="adm-tbl adm-nq"><thead><tr><th>Item</th><th>Size / flavor</th><th>Qty</th><th>Unit</th><th>Price / unit ($)</th><th>Total</th><th><span class="sr-only">Remove</span></th></tr></thead><tbody>'+NQ.lines.map(nqRow).join('')+'</tbody></table></div>'
 +'<div class="nq-shiprow"><div class="rq-f"><label for="nq-ship">Shipping for the whole quote ($) *</label><input class="rq-in'+(NQ.bad.ship?' rq-bad':'')+'" id="nq-ship" data-nq-ship type="number" min="0" step="0.01" inputmode="decimal" placeholder="0.00 if free" value="'+esc(NQ.ship)+'"></div></div>'}
function nqFoot(){const t=nqTotals(),r=nqCur(),sum=t.lines+' line'+(t.lines===1?'':'s')+(t.boxes?', '+fb(t.boxes)+' boxes counted':'')+(t.value?', total '+m2(t.value)+' (items '+m2(t.items)+' + shipping '+m2(t.ship)+')':''),err=NQ.err?'<p class="rq-note nq-err" role="alert">'+esc(NQ.err)+'</p>':'';
 if(NQ.review)return '<div class="nq-rev"><h3 class="nq-h3">Review and complete</h3><p>Quote for <b>'+esc(r?r.shop||r.email:'')+'</b>: '+esc(sum)+'.</p>'+(t.boxes>0&&t.boxes<MINB?'<p class="rq-note">That is under the '+MINB+' box minimum. You can still save it.</p>':'')+err
  +'<div class="aa-btns"><button type="button" class="rq-btn" data-nq="confirm"'+(NQ.saving?' disabled':'')+'>'+(NQ.saving?'Saving...':'Confirm and save quote')+'</button><button type="button" class="rq-btn ghost" data-nq="back"'+(NQ.saving?' disabled':'')+'>Keep editing</button></div></div>';
 return '<div class="nq-sum"><p>'+esc(t.lines?sum:'Nothing added yet')+'</p>'+err+'<button type="button" class="rq-btn" data-nq="complete">Complete quote</button></div>'}
function nqForm(s){const cats=Object.values(CATS).concat(['Other']);
 return '<form class="nq-form" data-nq-form novalidate><div class="rq-f nq-w2"><label for="nq-d-'+s+'">Item description *</label><input class="rq-in" id="nq-d-'+s+'" name="name" maxlength="140" autocomplete="off" placeholder="e.g. Raz LTX 25K dual mesh disposable"></div>'
 +'<div class="rq-f"><label for="nq-c-'+s+'">Category</label><select class="rq-sel" id="nq-c-'+s+'" name="category">'+cats.map(c=>opt(c,c==='Vapes',c)).join('')+'</select></div>'
 +'<div class="rq-f"><label for="nq-b-'+s+'">Brand</label><input class="rq-in" id="nq-b-'+s+'" name="brand" maxlength="60" autocomplete="off" placeholder="optional"></div>'
 +'<div class="rq-f"><label for="nq-v-'+s+'">Size / flavor / colour</label><input class="rq-in" id="nq-v-'+s+'" name="variant" maxlength="80" autocomplete="off" placeholder="e.g. 25K puffs, Blue Razz"></div>'
 +'<div class="rq-f"><label for="nq-q-'+s+'">Quantity *</label><input class="rq-in" id="nq-q-'+s+'" name="qty" type="number" min="1" max="9999" step="1" inputmode="numeric" value="1"></div>'
 +'<div class="rq-f"><label for="nq-u-'+s+'">Unit *</label><select class="rq-sel" id="nq-u-'+s+'" name="unit">'+NQUN.map(u=>opt(u,u==='box',NQUL(u))).join('')+'</select></div>'
 +'<div class="rq-f"><label for="nq-p-'+s+'">Price per unit ($) *</label><input class="rq-in" id="nq-p-'+s+'" name="price" type="number" min="0" step="0.01" inputmode="decimal" placeholder="0.00"></div>'
 +'<div class="rq-f nq-w3"><label for="nq-n-'+s+'">Note for the team</label><input class="rq-in" id="nq-n-'+s+'" name="note" maxlength="200" autocomplete="off" placeholder="optional, e.g. customer wants this brand only"></div>'
 +'<p class="rq-note nq-err nq-w3" data-nq-ferr role="alert"></p><div class="nq-w3"><button type="submit" class="rq-btn">Add to quote</button></div></form>'}
function nqDoneHTML(){const d=NQ.done;return '<div class="rq-card nq-card nq-done"><p class="rq-pill">Quote saved</p><h2 class="rq-h2">'+esc(d.ref)+' for '+esc(d.shop)+'</h2><p>'+esc(d.lines)+' line'+(d.lines===1?'':'s')+' saved to the retailer\'s account. It now shows in Quotes as new.</p>'
 +'<div class="aa-btns"><button type="button" class="rq-btn" data-nq="copy">Copy quote text</button><button type="button" class="rq-btn ghost" data-nq="toquotes">Open in Quotes</button><button type="button" class="rq-btn ghost" data-nq="new">Start another quote</button></div></div>'}
function nqHTML(s){if(NQ.done)return nqDoneHTML();
 return '<div class="nq"><div class="rq-card nq-card"><h2 class="rq-h2">1. Retailer</h2><div class="nq-two"><div class="rq-f"><label for="nq-cq-'+s+'">Find a retailer</label><input class="rq-in" id="nq-cq-'+s+'" type="search" data-nq-in="cq" autocomplete="off" placeholder="Shop, name, email, phone" value="'+esc(NQ.cq)+'"></div>'
 +'<div class="rq-f"><label for="nq-u0-'+s+'">Retailer on the call</label><select class="rq-sel" id="nq-u0-'+s+'" data-nq-in="uid" data-nq-opts>'+nqCustOpts()+'</select></div></div><div data-nq-who>'+nqWho()+'</div></div>'
 +'<div class="rq-card nq-card"><h2 class="rq-h2">2. Look up a product</h2><p class="rq-note">Search only, to check what we carry. Nothing is added from here.</p><div class="rq-f"><label for="nq-sq-'+s+'">Search products</label><input class="rq-in" id="nq-sq-'+s+'" type="search" data-nq-in="sq" autocomplete="off" placeholder="Brand or product name" value="'+esc(NQ.sq)+'"></div><div data-nq-res>'+nqRes()+'</div></div>'
 +'<div class="rq-card nq-card"><h2 class="rq-h2">3. Add an item</h2><p class="rq-note">Type every detail: description, quantity, unit and price per unit. Shipping is entered once for the whole quote below. All prices are in US dollars.</p>'+nqForm(s)+'</div>'
 +'<div class="rq-card nq-card"><h2 class="rq-h2">4. Quote items</h2><div data-nq-lines>'+nqLines()+'</div>'
 +'<div class="nq-two"><div class="rq-f"><label for="nq-ss-'+s+'">Shop name for this order <small>only if a different shop</small></label><input class="rq-in" id="nq-ss-'+s+'" data-nq-in="sshop" maxlength="80" autocomplete="off" value="'+esc(NQ.sshop)+'"></div><div class="rq-f"><label for="nq-ad-'+s+'">Delivery address <small>leave blank to use the saved address</small></label><input class="rq-in" id="nq-ad-'+s+'" data-nq-in="addr" maxlength="200" autocomplete="off" placeholder="Street, city, ZIP" value="'+esc(NQ.addr)+'"></div></div>'
 +'<div class="rq-f nq-notes"><label for="nq-nt-'+s+'">Notes for this quote</label><textarea class="rq-ta" id="nq-nt-'+s+'" data-nq-in="notes" maxlength="1500" placeholder="Delivery, payment, anything agreed on the call">'+esc(NQ.notes)+'</textarea></div><div data-nq-foot>'+nqFoot()+'</div></div></div>'}
const nqEach=(pg,sel,fn)=>$$(sel,pg||MAIN()).forEach(fn);
const nqPaintLines=pg=>{nqEach(pg,'[data-nq-lines]',e=>{e.innerHTML=nqLines()});nqPaintFoot(pg)};
const nqPaintFoot=pg=>nqEach(pg,'[data-nq-foot]',e=>{e.innerHTML=nqFoot()});
const nqPaintCust=pg=>{nqEach(pg,'[data-nq-opts]',e=>{e.innerHTML=nqCustOpts()});nqEach(pg,'[data-nq-who]',e=>{e.innerHTML=nqWho()})};
const nqPaintAll=pg=>{pg=pg||MAIN();setH1(pg,'New quote');paint(pg,s=>ADMTAB(s)+nqHTML(s))};
function nqText(r){const l=NQ.lines.map((x,i)=>(i+1)+'. '+(x.brand?x.brand+' ':'')+x.name+(x.variant?' | '+x.variant:'')+' | '+x.qty+' '+NQUL(x.unit)+(+x.price>0?' @ '+m2(+x.price)+' each':'')).join('\n')+(+NQ.ship>=0&&NQ.ship!==''?'\nShipping: '+m2(+NQ.ship):'');return 'Quote '+r.ref+' - '+r.shop+'\n'+l+(NQ.notes?'\nNotes: '+NQ.notes:'')}
function nqPayload(r){const ref='RA-'+String(Math.floor(Math.random()*9000)+1000),t=nqTotals();
 const items=NQ.lines.map(l=>{const p=null,q=Math.floor(+l.qty),bx=nqBoxes(l),b2=bx>0?Math.round(bx*100)/100:null;const it={display_name:l.name,product:l.name,brand:l.brand||'',category:l.category||'',flavor:l.variant||'',unit:NQUL(l.unit),quantity:q,box_equivalent:b2,boxes:b2};
  it.custom=true;it.agent_entered=true;it.agent_price=+l.price;it.line_total=Math.round(+l.price*q*100)/100;if(l.note)it.note=l.note;return it});
 return{ref,payload:{ref,source:'agent',created_by:SESS.user.email,business:NQ.sshop.trim()||r.shop,shop:NQ.sshop.trim()||r.shop,ship_shop:NQ.sshop.trim(),address:(NQ.addr.trim()||String(r.address||'')).slice(0,200),name:r.name,contact:r.name,email:r.email,whatsapp:r.whatsapp,state:r.state,notes:NQ.notes,items,
  items_summary:items.map((x,k)=>(k+1)+'. '+(x.brand?x.brand+' ':'')+x.display_name+(x.flavor?' | '+x.flavor:'')+' | '+x.quantity+' x '+x.unit+' @ $'+x.agent_price).join('\n')+(t.ship>0?'\nShipping: $'+t.ship:''),total_boxes:t.boxes,items_total:t.items,shipping_total:t.ship,order_total:t.value,submitted_at:new Date().toISOString()},total:t.boxes}}
function nqCheck(){NQ.bad={};NQ.err='';if(!nqCur()){NQ.err='Choose the retailer first.';return false}if(!NQ.lines.length){NQ.err='Add at least one item.';return false}
 {const cr=nqCur();if(!(NQ.addr.trim()||String(cr&&cr.address||'').trim()).length){NQ.err='This retailer has no saved address. Type the delivery address above.';return false}}
 NQ.lines.forEach(l=>{const q=+l.qty,pr=+l.price,f={};if(!(q>=1)||q>9999||Math.floor(q)!==q)f.qty=1;if(!(pr>0))f.price=1;if(Object.keys(f).length)NQ.bad[l.k]=f});
 const shs=String(NQ.ship==null?'':NQ.ship).trim();if(shs===''||!(+shs>=0))NQ.bad.ship=1;
 if(Object.keys(NQ.bad).length){NQ.err=NQ.bad.ship&&Object.keys(NQ.bad).length===1?'Enter the shipping for the whole quote in dollars. Use 0 if shipping is free.':'Check the highlighted fields. Quantity is a whole number from 1 to 9999, price is above $0, and shipping is $0 or more.';return false}return true}
async function nqSave(){const r=nqCur();if(!r||NQ.saving||!nqCheck()){nqPaintLines();return}NQ.saving=true;NQ.err='';nqPaintFoot();const built=nqPayload(r);
 try{const q=await B.saveQuoteFor(r.id,built.payload,built.total);const text=nqText({ref:built.ref,shop:r.shop||r.email});NQ.done={ref:built.ref,shop:r.shop||r.email,lines:NQ.lines.length,text,id:q&&q.id};NQ.lines=[];NQ.notes='';NQ.ship='';NQ.addr='';NQ.sshop='';NQ.uid='';NQ.review=false;NQ.saving=false;nqSaveDraft();A.quotes=null;nqPaintAll()}
 catch(e){NQ.saving=false;NQ.err=(e&&(e.status===403||e.code==='42501'))?'The database is not set up for agent quotes yet. Run docs/supabase_agent_quotes.sql once in Supabase, then try again.':emsg(e,'admin');nqPaintFoot()}}
document.addEventListener('input',e=>{if(state.page!=='admin'||!e.target.closest)return;const t=e.target,ln=t.closest('[data-nq-line]'),inp=t.closest('[data-nq-in]');
 if(t.closest('[data-nq-ship]')){NQ.ship=t.value;if(NQ.bad.ship){delete NQ.bad.ship;t.classList.remove('rq-bad')}NQ.err='';NQ.review=false;nqSaveDraft();nqPaintFoot();return}
 if(ln){const l=NQ.lines.find(x=>x.k===ln.dataset.k);if(!l)return;const f=ln.dataset.nqLine;l[f]=ln.value;if(NQ.bad[l.k]&&NQ.bad[l.k][f]){delete NQ.bad[l.k][f];ln.classList.remove('rq-bad');if(!Object.keys(NQ.bad[l.k]).length)delete NQ.bad[l.k]}nqSaveDraft();nqEach(null,'[data-nq-tot="'+l.k+'"]',x=>{x.textContent=nqLineTot(l)});if(f!=='variant'){NQ.err='';NQ.review=false;nqPaintFoot()}return}
 if(inp){const k=inp.dataset.nqIn,pg=MAIN();if(k==='cq'){NQ.cq=inp.value;nqEach(pg,'[data-nq-opts]',x=>{x.innerHTML=nqCustOpts()})}
  else if(k==='uid'){NQ.uid=inp.value;NQ.addr='';NQ.sshop='';NQ.err='';NQ.review=false;nqSaveDraft();nqEach(pg,'[data-nq-who]',x=>{x.innerHTML=nqWho()});nqPaintFoot(pg)}
  else if(k==='sq'){NQ.sq=inp.value;nqEach(pg,'[data-nq-res]',x=>{x.innerHTML=nqRes()})}
  else if(k==='notes'){NQ.notes=inp.value;nqSaveDraft()}else if(k==='addr'){NQ.addr=inp.value}else if(k==='sshop'){NQ.sshop=inp.value}}});
// "Added by": the agent's email appears on hover/focus/tap in a small card you can select or copy from
const abPop=(()=>{let el=null,t=0;const mk=()=>{if(el)return el;el=document.createElement('div');el.className='ab-pop';el.hidden=true;el.innerHTML='<span class="ab-em"></span><button type="button" class="ab-copy" aria-label="Copy email" title="Copy email"><svg class="i-copy" viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="9" y="9" width="11" height="11" rx="2.5"/><path d="M5 15V6.5A2.5 2.5 0 0 1 7.5 4H15"/></svg><svg class="i-ok" viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg></button>';document.body.appendChild(el);
 el.addEventListener('mouseenter',()=>clearTimeout(t));el.addEventListener('mouseleave',()=>hide(120));
 el.querySelector('.ab-copy').addEventListener('click',()=>{const em=el.querySelector('.ab-em').textContent;copyText(em).then(ok=>{toast(ok?'Email copied':'Could not copy. Select the email instead.');if(ok){const b=el.querySelector('.ab-copy');b.classList.add('done');setTimeout(()=>b.classList.remove('done'),1200)}})});return el};
 const show=n=>{clearTimeout(t);const p=mk(),r=n.getBoundingClientRect();p.querySelector('.ab-em').textContent=n.dataset.em;p.hidden=false;const w=p.offsetWidth;let x=Math.min(Math.max(8,r.left),innerWidth-w-8),y=r.bottom+4;if(y+p.offsetHeight>innerHeight-8)y=Math.max(8,r.top-p.offsetHeight-4);p.style.left=x+'px';p.style.top=y+'px';requestAnimationFrame(()=>p.classList.add('on'))};
 const hide=ms=>{clearTimeout(t);t=setTimeout(()=>{if(el){el.classList.remove('on');el.hidden=true}},ms==null?0:ms)};return{show,hide}})();
document.addEventListener('mouseover',e=>{const n=e.target.closest&&e.target.closest('.ab');if(n)abPop.show(n)});
document.addEventListener('mouseout',e=>{const n=e.target.closest&&e.target.closest('.ab');if(n)abPop.hide(160)});
document.addEventListener('focusin',e=>{const n=e.target.closest&&e.target.closest('.ab');if(n)abPop.show(n)});
document.addEventListener('focusout',e=>{const n=e.target.closest&&e.target.closest('.ab');if(n)abPop.hide(200)});
document.addEventListener('click',e=>{const n=e.target.closest&&e.target.closest('.ab');if(n)abPop.show(n)});
addEventListener('scroll',()=>abPop.hide(0),{passive:true});
document.addEventListener('submit',e=>{const f=e.target.closest&&e.target.closest('[data-nq-form]');if(!f)return;e.preventDefault();const v=formVals(f),er=$('[data-nq-ferr]',f),q=+v.qty,name=String(v.name||'').trim();
 const pr=+v.price;
 if(!name||!(q>=1)||q>9999||Math.floor(q)!==q||!(pr>0)){const nm=!name?'name':!(q>=1)||q>9999||Math.floor(q)!==q?'qty':'price';er.textContent={name:'Describe the item first.',qty:'Quantity must be a whole number from 1 to 9999.',price:'Enter the price per unit in dollars.'}[nm];$('[name='+nm+']',f).focus();return}
 er.textContent='';NQ.lines.push({k:nqKey(),custom:true,id:null,brand:String(v.brand||'').trim(),name,category:v.category||'Other',variant:String(v.variant||'').trim(),qty:String(q),unit:NQUN.includes(v.unit)?v.unit:'box',price:String(pr),note:String(v.note||'').trim()});
 NQ.err='';NQ.review=false;nqSaveDraft();['name','brand','variant','price','note'].forEach(n=>{const i=$('[name='+n+']',f);if(i)i.value=''});$('[name=qty]',f).value='1';nqPaintLines();toast('Added: '+name);$('[name=name]',f).focus()});
document.addEventListener('click',e=>{const a=e.target.closest&&e.target.closest('[data-nq]');if(!a||state.page!=='admin')return;const k=a.dataset.nq,pg=MAIN();
 if(k==='addp'){const p=byId(+a.dataset.id);if(!p)return;const un=defUnit(p);NQ.lines.push({k:nqKey(),custom:false,id:p.id,brand:bd(p),name:strip(p),category:p.c,variant:'',qty:String(minQty(p,un)),unit:un,price:'',note:''});NQ.err='';NQ.review=false;nqSaveDraft();nqPaintLines(pg);toast('Added: '+altOf(p))}
 else if(k==='rm'){NQ.lines=NQ.lines.filter(x=>x.k!==a.dataset.k);delete NQ.bad[a.dataset.k];NQ.err='';NQ.review=false;nqSaveDraft();nqPaintLines(pg)}
 else if(k==='complete'){if(nqCheck()){NQ.review=true;nqPaintFoot(pg)}else{nqPaintLines(pg)}}
 else if(k==='back'){NQ.review=false;NQ.err='';nqPaintFoot(pg)}
 else if(k==='confirm')nqSave();
 else if(k==='copy'){copyText(NQ.done.text).then(ok=>toast(ok?'Quote text copied':'Could not copy. Select the text manually.'))}
 else if(k==='toquotes'){NQ.done=null;A.tab='quotes';paintAdmin(pg)}
 else if(k==='new'){NQ.done=null;nqPaintAll(pg)}
 else if(k==='pickp'){const p=byId(+a.dataset.id),f=document.querySelector('form[data-nq-form]');if(p&&f){const set=(n,v)=>{const e=f.elements[n];if(e)e.value=v};set('name',strip(p));set('brand',bd(p)||'');const cs=f.elements.category;if(cs){const lab=String(p.c||'').trim().toLowerCase(),o=[].find.call(cs.options,x=>x.value.toLowerCase()===lab||x.value.toLowerCase()===lab.replace(/s$/,'')||lab.indexOf(x.value.toLowerCase())===0);if(o)cs.value=o.value}const er=f.querySelector('[data-nq-ferr]');if(er)er.textContent='';f.scrollIntoView({block:'center',behavior:'smooth'});const nx=f.elements.variant;if(nx)nx.focus({preventScroll:true})}}
 else if(k==='qedit'){A.qSel=a.dataset.id;A.qTab='';A.qCancel='';qeInit(a.dataset.id);admPaintQ(pg);qDrawerPaint()}
 else if(k==='qe-add'&&A.qEdit){A.qEdit.items.push({k:nqKey(),src:null,name:'',flavor:'',qty:'1',unit:'box',price:'',shipping:'',note:''});qDrawerPaint();const bs=document.querySelectorAll('.qe-card');const l=bs[bs.length-1];if(l){l.scrollIntoView({block:'center'});const i=l.querySelector('input');if(i)i.focus({preventScroll:true})}}
 else if(k==='qe-rm'&&A.qEdit){A.qEdit.items=A.qEdit.items.filter(x=>x.k!==a.dataset.k);qDrawerPaint()}
 else if(k==='qe-save')qeSave(a);
 else if(k==='trkedit'){A.qSel=a.dataset.id;A.qEdit=null;A.qTab='';A.qCancel='';admPaintQ(pg);qDrawerPaint();setTimeout(()=>{const s=document.getElementById('qd-trk'),i=document.getElementById('qt-n');if(s)s.scrollIntoView({block:'center'});if(i)i.focus()},60)}
 else if(k==='trk-save')trkSave(a.dataset.id,false,a);
 else if(k==='trk-clear')trkSave(a.dataset.id,true,a);
 else if(k==='qe-cancel'){A.qEdit=null;qDrawerPaint()}
 else if(k==='qview'){A.qSel=a.dataset.id;A.qEdit=null;A.qTab='';A.qCancel='';admPaintQ(pg);qDrawerPaint();admQSync(true)}
 else if(k==='qclose')qClose();
 else if(k==='qtab'){A.qTab=['confirm','received','stock','tracking','invoice','cancel'].indexOf(a.dataset.t)>-1?a.dataset.t:'';qDrawerPaint()}
 else if(k==='inv-open')invOpen(a.dataset.id);
 else if(k==='ps-open'){A.ps={id:a.dataset.id};psPaint()}
 else if(k==='ps-close'){if(e.target===a||e.target.closest('button')===a){A.ps=null;psPaint()}}
 else if(k==='asn-go')asnSave(a.dataset.id,a,false);
 else if(k==='asn-clear')asnSave(a.dataset.id,a,true);
 else if(k==='ps-save')psSave(a,false);
 else if(k==='ps-clear')psSave(a,true);
 else if(k==='iv-add'){if(A.inv&&A.inv.f.items.length<12){A.inv.f.items.push({desc:'',qty:'',rate:''});A.inv.dirty=true;invRepaint('#qdoc-root [data-iv="items.'+(A.inv.f.items.length-1)+'.qty"]')}}
 else if(k==='iv-del'){if(A.inv&&A.inv.f.items.length>1){A.inv.f.items.splice(+a.dataset.i,1);A.inv.dirty=true;invRepaint()}}
 else if(k==='iv-prev')invRun(a,'prev');else if(k==='iv-dl')invRun(a,'dl');else if(k==='iv-save')invRun(a,'save');
 else if(k==='invedit'||k==='iv-up'){const iid=k==='iv-up'?(A.inv&&A.inv.id):a.dataset.id;if(k==='iv-up')docDlgClose();a.dataset.id=iid||'';A.qSel=a.dataset.id;A.qEdit=null;A.qTab='';A.qCancel='';admPaintQ(pg);qDrawerPaint();setTimeout(()=>{const s=document.getElementById('qd-inv');if(s)s.scrollIntoView({block:'center'})},60)}
 else if(k==='inv-pick'){const f=document.getElementById('qi-f');if(f)f.click()}
 else if(k==='qdoc-open')docDlgOpen(a.dataset.id,a.dataset.k);
 else if(k==='qdoc-close'){const t=e.target,iv=A.docDlg&&A.docDlg.k==='inv';if((t.classList.contains('qdoc-bg')&&!iv)||(a===t.closest('[data-nq]')&&(a.classList.contains('ib')||a.dataset.cancel)))docDlgClose()}
 else if(k==='pay-pick'){const f=document.getElementById('qp-f');if(f)f.click()}
 else if(k==='lic-pick'){const f=document.getElementById('ql-f');if(f)f.click()}
 else if(k==='lic-clear')docClear(a.dataset.id,'lic',a.dataset.path,a);
 else if(k==='dv-pick'){const f=document.getElementById('qv-f');if(f)f.click()}
 else if(k==='doc-view')viewDoc(a.dataset.path,a);
 else if(k==='pay-clear')docClear(a.dataset.id,'pay',a.dataset.path||'',a);
 else if(k==='dv-clear')docClear(a.dataset.id,'dv',a.dataset.path,a);
 else if(k==='lic-save')licSave(a.dataset.id,a);
 else if(k==='inv-view'){const q=qAny(a.dataset.id),v=q&&invOf(q.payload);if(v)viewInvoice(v.path,a)}
 else if(k==='inv-dl'){const q=qAny(a.dataset.id),v=q&&invOf(q.payload);if(v)dlInvoice(v.path,v.name,a)}
 else if(k==='inv-clear')invClear(a.dataset.id,a);
 else if(k==='qcancel'){A.qCancel=A.qCancel===a.dataset.id?'':a.dataset.id;qDrawerPaint()}
 else if(k==='qcancel-no'){A.qCancel='';qDrawerPaint()}
 else if(k==='qremove'){if(canAcct()){A.qSel=a.dataset.id;A.qEdit=null;A.qTab='';A.qCancel=a.dataset.id;admPaintQ(pg);qDrawerPaint()}}
 else if(k==='qrestore'){if(canAcct())qRestoreGo(a.dataset.id,a)}
 else if(k==='qcancel-yes')qCancelGo(a.dataset.id,a)});
document.addEventListener('input',e=>{const i=e.target.closest&&e.target.closest('[data-aa-in]');if(!i||state.page!=='admin')return;const k=i.dataset.aaIn;if(k==='q')A.q=i.value;else if(k==='f')A.f=i.value;else if(k==='qq')A.qq=i.value;else if(k==='qf')A.qf=i.value;else if(k==='qt')A.qt=i.value;else if(k==='qa')A.qa=i.value;const pg=MAIN();$$('[data-aa-in='+k+']',pg).forEach(x=>{if(x!==i)x.value=i.value});if(k==='qq'||k==='qf'||k==='qt'||k==='qa')admPaintQ(pg);else admPaintBody(pg)});
document.addEventListener('change',e=>{const i=e.target.closest&&e.target.closest('[data-aa-in=f],[data-aa-in=qf]');if(i)i.dispatchEvent(new Event('input',{bubbles:true}));const t=e.target;if(t&&t.name==='qcm'){const rm=t.value==='remove',bx=t.closest('.nq-cx');if(!bx)return;const n=bx.querySelector('[data-qcn]'),r=bx.querySelector('[data-qcr]'),m=bx.querySelector('.nq-cmail'),b=bx.querySelector('[data-qcb]');if(n)n.textContent=rm?'The quote is hidden from the list and from the customer\'s account. Use this for duplicates and mistakes. You can restore it from Show > Removed.':'It stays in the list marked Cancelled. The summary link stops working and the customer cannot re-order it. This cannot be undone.';if(r)r.textContent=rm?' (required)':' (optional)';if(m)m.style.display=rm?'none':'flex';if(b)b.textContent=rm?'Remove quote':'Cancel quote'}});
document.addEventListener('click',e=>{const a=e.target.closest('[data-aa]');if(!a)return;const k=a.dataset.aa,pg=a.closest('main');
 if(k==='view'){e.preventDefault();const v=a.dataset.v;paintSignin(pg,v,new URLSearchParams(location.search).get('next')||'')}
 else if(k==='signout')doSignOut();
 else if(k==='resend'){const em=a.dataset.email;if(coolLeft(em))return;a.disabled=true;B.resend(em).then(()=>{markResend(em);toast('Confirmation email sent');tickResend()},e=>{a.disabled=false;toast(emsg(e,'resend'))})}
 else if(k==='restart'){if(state.page==='signin')go('/account/signup');else{setH1(pg,'Create your account');paintSignup(pg)}}
 else if(k==='edit-on'){D.edit=true;paintDash(pg)}else if(k==='edit-off'){D.edit=false;paintDash(pg)}
 else if(k==='reorder')reorder(a.dataset.id);
 else if(k==='dl-inv'){dlInvoice(a.dataset.path,a.dataset.name,a)}
 else if(k==='copy-trk'){copyText(a.dataset.n||'').then(ok=>toast(ok?'Tracking number copied':'Could not copy. Select the number and copy it.'))}
 else if(k==='pq-add'||k==='pq-one'){const q=(D.q||[]).find(x=>String(x.id)===a.dataset.id);if(!q)return;const its=(q.payload&&q.payload.items)||[];toast(addMsg(addItems(k==='pq-one'?[its[+a.dataset.i]].filter(Boolean):its)))}
 else if(k==='adm-set')admSet(a.dataset.id,a.dataset.to,a);
 else if(k==='adm-mail'){A.aSel=a.dataset.id;acPaint()}
 else if(k==='a-close')acClose();
 else if(k==='a-send')acSend(a.dataset.id,a);
 else if(k==='adm-reload'){A.rows=null;admLoad()}
 else if(k==='adm-tab'){A.tab=['quotes','newquote','addacct','myaccts'].includes(a.dataset.tab)?a.dataset.tab:(canAcct()?'accounts':'newquote');paintAdmin(pg)}
 else if(k==='adm-qreload'){A.quotes=null;admQLoad()}
 else if(k==='q-send')qSend(a.dataset.id,a);
 else if(k==='adm-note'){a.classList.toggle('open')}
 else if(k==='adm-copy'){const em=[...new Set(admRows().map(r=>r.email).filter(Boolean))];if(!em.length){toast('No emails to copy');return}copyText(em.join(', ')).then(ok=>toast(ok?'Copied '+em.length+' email'+(em.length>1?'s':''):'Could not copy. Select the emails manually.'))}});

// ---- quote summary: public page /shop/quote-summary/?t=TOKEN. Shown only after the team has replied (the database returns null before that).
// It displays names and quantities only: no prices, no contact details, no internal ids.
const QS={tm:[],tok:'',data:null};
const qsNum=n=>{n=Number(n);return isFinite(n)?(Number.isInteger(n)?String(n):String(Math.round(n*10)/10)):''};
const qsUnit=(u,n)=>{u=String(u||'Box').toLowerCase();if(!/^(piece|box|case|pack|carton|unit)$/.test(u))u='box';return Number(n)===1?u:(u==='box'?'boxes':u+'s')};
const qsQty=it=>{const n=it.quantity!=null?it.quantity:it.boxes;const q=Number(n);return isFinite(q)&&q>0?'x '+qsNum(q)+' '+qsUnit(it.unit,q):''};
function qsItems(d){return ((d&&d.items)||[]).filter(i=>i&&typeof i==='object'&&String(i.display_name||i.product||'').trim())}
function qsTotals(its){let b=0,ok=false;its.forEach(it=>{const q=Number(it.quantity!=null?it.quantity:it.boxes);let x=it.box_equivalent!=null?Number(it.box_equivalent):(String(it.unit||'Box').toLowerCase()==='box'?q:NaN);if(isFinite(x)&&x>0){b+=x;ok=true}});
 const n=its.length,bx=Math.round(b*10)/10;return n+(n===1?' product':' products')+(ok?' - '+qsNum(bx)+(bx===1?' box':' boxes'):'')}
const qsLogo='<img class="qs-logo qs-r" src="/assets/red-apple-logo.svg" alt="Red Apple Distribution" width="198" height="84">';
function qsShell(inner,cls){return '<div class="qs '+(cls||'')+'" data-qs><div class="qs-glow" aria-hidden="true"></div><div class="qs-glow g2" aria-hidden="true"></div><div class="qs-stage">'+inner+'</div></div>'}
function qsHTML(d){const its=qsItems(d),ref=String(d.ref||'').trim(),shop=String(d.shop||'').trim();
 const subj=encodeURIComponent('Quote '+(ref||'summary')+' - reply to Red Apple Distribution');
 return qsShell(qsLogo
 +'<div class="qs-head"><p class="qs-eyebrow qs-r">Wholesale quote</p><h1 class="qs-h1 qs-r">Your quote is ready</h1>'+(shop?'<p class="qs-shop qs-r">'+esc(shop)+'</p>':'')+(ref?'<p class="qs-ref qs-r">Quote ref '+esc(ref)+'</p>':'')+'</div>'
 +'<div class="qs-card qs-r">'+(its.length?'<ol class="qs-list" aria-label="Products in your quote" tabindex="0">'+its.map(it=>{const nm=String(it.display_name||it.product).trim(),fl=String(it.flavor||'').trim(),q=qsQty(it);
   return '<li class="qs-i"><span class="qs-n"><b>'+esc(nm)+'</b>'+(fl?'<small>'+esc(fl)+'</small>':'')+'</span>'+(q?'<em class="qs-q">'+esc(q)+'</em>':'')+'</li>'}).join('')+'</ol>'
   :'<p class="qs-empty">Your quote notes are with our team. Reply to us if you have any questions.</p>')
 +'<p class="qs-total qs-r">'+esc(its.length?qsTotals(its):'Quote summary')+'</p></div>'
 +'<div class="qs-close qs-r"><h2 class="qs-h2">Questions or ready to move forward?</h2><p>Our team has already sent your pricing by email. Reply to us and we will take it from there.</p>'
 +'<div class="qs-btns"><a class="rq-btn" data-qs-reply href="mailto:sales@redappledistro.com?subject='+subj+'">Reply to our team</a><a class="rq-btn ghost" href="/shop/account/">Open my account / quotes</a></div>'
 +'<p class="qs-tools"><button type="button" class="qs-link" data-qs-act="replay">Replay</button></p></div>'
 +'<p class="qs-tools qs-skip"><button type="button" class="qs-link" data-qs-act="skip">Skip animation</button></p>')}
const qsNA=()=>qsShell(qsLogo+'<div class="qs-na qs-r"><p class="rq-pill">Quote summary</p><h1 class="qs-h2">This quote summary is not available yet</h1><p>We share your summary once our team has replied to your quote request with pricing. Please check back soon, or reach out to us and we will help.</p><div class="qs-btns"><a class="rq-btn" href="mailto:sales@redappledistro.com?subject='+encodeURIComponent('My quote summary')+'">Email our team</a><a class="rq-btn ghost" href="/shop/account/">Open my account / quotes</a></div></div>','qs-state')
const qsERR=()=>qsShell(qsLogo+'<div class="qs-na qs-r"><p class="rq-pill">Quote summary</p><h1 class="qs-h2">We could not load your summary</h1><p>Please check your connection and try again in a moment.</p><div class="qs-btns"><button type="button" class="rq-btn" data-qs-act="retry">Try again</button></div></div>','qs-state')
const qsLOAD=()=>qsShell(qsLogo+'<p class="qs-wait qs-r">Loading your quote...</p>','qs-state');
function qsRoots(){return $$('[data-qs-root]',MAIN()||document)}
function qsStop(){QS.tm.forEach(clearTimeout);QS.tm=[]}
const qsAt=(ms,fn)=>{QS.tm.push(setTimeout(fn,ms))};
const qsReduced=()=>{try{return matchMedia('(prefers-reduced-motion: reduce)').matches}catch(e){return false}};
function qsShowAll(r){const q=$('[data-qs]',r);if(!q)return;q.classList.add('is-on','is-done');$$('.qs-r,.qs-i',q).forEach(e=>e.classList.add('in'))}
function qsPlay(r,static_){const q=$('[data-qs]',r);if(!q)return;
 $$('.qs-r,.qs-i',q).forEach(e=>e.classList.remove('in'));q.classList.remove('is-done','is-on','is-static');const L=$('.qs-list',q);if(L)L.scrollTop=0;
 if(static_||qsReduced()){q.classList.add('is-static');qsShowAll(r);return}
 const on=(sel,ms)=>qsAt(ms,()=>{$$(sel,q).forEach(e=>e.classList.add('in'))});
 let user=false;if(L){const stop=()=>{user=true};L.addEventListener('wheel',stop,{passive:true,once:true});L.addEventListener('touchstart',stop,{passive:true,once:true})}
 qsAt(60,()=>q.classList.add('is-on'));on('.qs-logo',250);on('.qs-eyebrow',1100);on('.qs-h1',1300);on('.qs-shop',1900);on('.qs-ref',2250);
 if(!$('.qs-i',q)){on('.qs-card',2500);on('.qs-close',3600);qsAt(3600,()=>q.classList.add('is-done'));return}
 on('.qs-card',2500);const its=$$('.qs-i',q);let t=3100;
 const fast=its.length>40?60:110;
 its.forEach((li,i)=>{qsAt(t,()=>{li.classList.add('in');if(L&&!user){const y=li.offsetTop+li.offsetHeight-L.clientHeight+6;if(y>0)L.scrollTo({top:y,behavior:'smooth'})}});t+=i<7?430:fast});
 on('.qs-total',t+500);on('.qs-close',t+1500);
 qsAt(t+1500,()=>{q.classList.add('is-done');if(!user&&L)L.scrollTo({top:0,behavior:'smooth'});const c=$('.qs-close',q);if(c&&c.getBoundingClientRect().bottom>innerHeight)c.scrollIntoView({behavior:'smooth',block:'end'})})}
function qsPaint(kind,d){qsStop();qsRoots().forEach(r=>{r.innerHTML=kind==='ok'?qsHTML(d):kind==='na'?qsNA():kind==='err'?qsERR():qsLOAD();if(kind==='ok')qsPlay(r);else{const q=$('[data-qs]',r);if(q){q.classList.add('is-on');qsAt(80,()=>{$$('.qs-r',q).forEach(e=>e.classList.add('in'))})}}})}
async function qsLoad(){const tok=(new URLSearchParams(location.search).get('t')||'').trim();QS.tok=tok;qsPaint('load');
 if(!AUTH_ON||!/^[A-Za-z0-9_-]{6,80}$/.test(tok)){qsPaint('na');return}
 let d;try{d=await B.getSummary(tok)}catch(e){if(state.page==='qsum'&&QS.tok===tok)qsPaint(e&&e.status>=400&&e.status<500&&e.status!==429?'na':'err');return}
 if(state.page!=='qsum'||QS.tok!==tok)return;
 if(!d||typeof d!=='object'||!d.replied_at&&!d.items){qsPaint('na');return}
 QS.data=d;qsPaint('ok',d)}
document.addEventListener('click',e=>{const b=e.target.closest('[data-qs-act]');if(!b||state.page!=='qsum')return;const k=b.dataset.qsAct;
 if(k==='retry')qsLoad();else if(k==='replay'){qsStop();window.scrollTo({top:0,behavior:'smooth'});qsRoots().forEach(r=>qsPlay(r))}else if(k==='skip'){qsStop();qsRoots().forEach(r=>qsPlay(r,true))}});

// ---- route hook: returns true when it redirected (the caller stops)
function authRoute(){const p=state.page;closeMenus();acctNav();if(p!=='signin')RECOV='';if(p!=='account')WELCOME=false;
 if(p!=='qsum')qsStop();else{qsLoad();return false}
 if(!['signup','signin','account','admin'].includes(p)){quotePrompt(MAIN());paintPast(MAIN());return false}
 const pg=MAIN(),nx=new URLSearchParams(location.search).get('next')||'';
 if(!AUTH_ON){soonState(pg);return false}
 if(p==='signup'){if(SESS){go(nextPath(nx)||'/account',true);return true}paintSignup(pg);return false}
 if(p==='signin'){if(RECOV){paintSignin(pg,'recovery');return false}if(SESS){go(nextPath(nx)||'/account',true);return true}paintSignin(pg,'in',nx);return false}
 if(p==='account'){if(!SESS){go('/account/signin?next=account',true);return true}D.edit=false;paintDash(pg);loadDash();return false}
 if(p==='admin'){paintAdmin(pg);return false}
 return false}
function formVals(f){const o={};$$('input,select,textarea',f).forEach(i=>{if(!i.name)return;if(i.type==='radio'){if(i.checked)o[i.name]=/^\d+$/.test(i.value)?+i.value:i.value;else if(!(i.name in o))o[i.name]='';return}o[i.name]=i.type==='checkbox'?i.checked:i.value.trim()});return o}
function bad(f,names,msg){const e=$('[data-err]',f);if(e)e.textContent=msg;
 $$('.rq-in,.rq-sel,.rq-ta',f).forEach(i=>{const b=names.includes(i.name);i.classList.toggle('rq-bad',b);if(b)i.setAttribute('aria-invalid','true');else i.removeAttribute('aria-invalid')});
 $$('.rv-q',f).forEach(q=>{const r=$('input[type=radio]',q);q.classList.toggle('rq-bad',!!r&&names.includes(r.name))});
 const first=$('.rq-bad',f);if(first){const t=first.matches('fieldset')?$('input',first):first;try{t.focus()}catch(x){}}return false}
async function submitForm(f,kind){const btn=$('button[type=submit]',f);const v=formVals(f);if(v.website||v._honey)return;
 const miss=[];const need=(k,lbl)=>{if(!v[k])miss.push(k)};
 if(kind==='quote'){['shop','contact','email','whatsapp','state'].forEach(k=>need(k));if(miss.length)return bad(f,miss,'Please fill in the highlighted fields.');
  if(!emailOK(v.email))return bad(f,['email'],'Please enter a valid email address.');if(!phoneOK(v.whatsapp))return bad(f,['whatsapp'],'Please enter a valid WhatsApp or mobile number.');
  if(!v.age)return bad(f,[],'Please confirm you are 21 or older and buying for a retail business.');
  const logged=!!(SESS&&PROF&&String(PROF.address||'').trim().length>=8),mode=logged?(v.ship_mode||'saved'):'new',shipShop=mode==='new'&&logged?String(v.ship_shop||'').trim():'',addr=mode==='saved'?String(PROF.address).trim():String(v.address||'').trim();
  if(mode==='new'){if(logged&&!shipShop)return bad(f,['ship_shop'],'Please enter the shop name for this address.');if(addr.length<8)return bad(f,['address'],'Please enter the full delivery address (street, city, ZIP).')}
  const items=Object.keys(cart).filter(isLine).map(i=>{const x=cxOf(i);if(x){const bx=x.un==='box'?cart[i]:null;return {custom:true,brand:x.b,product:x.n,original_name:x.n,display_name:x.n,category:x.c,flavor:x.v,unit:cxUL(x.un),quantity:cart[i],box_equivalent:bx,boxes:bx}}const q=ck(i),p=byId(q.id);const fx=factor(p,q.un),bx=fx>0?Math.round(cart[i]*fx*100)/100:null;return {id:q.id,brand:p.b,product:p.n,original_name:p.n,display_name:strip(p),flavor:q.fl,unit:UN[q.un],quantity:cart[i],box_equivalent:bx,boxes:bx}});if(!items.length&&!v.notes)return bad(f,['notes'],'Add products to your list, or tell us what you need in the notes.');
  const ref='RA-'+String(Math.floor(Math.random()*9000)+1000);btn.textContent='Sending...';btn.disabled=true;const ok=await send('quote',{ref,business:shipShop||v.shop,address:addr,ship_shop:shipShop,name:v.contact,email:v.email,whatsapp:v.whatsapp,state:v.state,preferred_contact:v.best,heard_from:v.heard_from||'',notes:v.notes,items,items_summary:items.map((x,k)=>(k+1)+'. '+(x.brand&&x.brand!==HB?x.brand+' - ':'')+x.display_name+(x.flavor?' | Flavor: '+x.flavor:'')+' | '+x.quantity+' x '+x.unit+(x.box_equivalent==null?'':' = '+x.box_equivalent+' box')+' | SKU name: '+x.original_name).join('\n'),total_boxes:Math.round(boxes()*10)/10,minimum_boxes:MINB,meets_minimum:Math.round(boxes()*10)/10>=MINB?'yes':'no'});btn.textContent='Request my quote';btn.disabled=false;
  if(!ok)return bad(f,[],'Sorry, we could not send your request. Please try again or email sales@redappledistro.com.');
  saveQuoteAcct(lastSent);qdone=ref;cart={};sv('ra_cart',cart);render();window.scrollTo(0,0);return}
 if(kind==='contact'){['contact','email','whatsapp','message'].forEach(k=>need(k));if(miss.length)return bad(f,miss,'Please fill in the highlighted fields.');
  if(!emailOK(v.email))return bad(f,['email'],'Please enter a valid email address.');if(!phoneOK(v.whatsapp))return bad(f,['whatsapp'],'Please enter a valid WhatsApp or mobile number.');
  if(throttled('contact'))return bad(f,[],'Please wait a few seconds before sending again.');btn.disabled=true;const ok=await send('contact',{name:v.contact,business:v.shop,email:v.email,whatsapp:v.whatsapp,message:v.message});btn.disabled=false;if(!ok)return bad(f,[],'Sorry, we could not send your message. Please try again.');
  bad(f,[],'');$$('input,textarea',f).forEach(i=>{if(i.type!=='checkbox')i.value=''});const o=$('[data-ok]',f);if(o)o.hidden=false;return}
 if(kind==='review'){['name','shop','remark'].forEach(k=>need(k));['overall','rep_rating','service','product'].forEach(k=>{if(!v[k])miss.push(k)});if(miss.length)return bad(f,miss,'Please fill in your name, shop, the star ratings marked with * and your remarks.');
  if(v.remark.length<15)return bad(f,['remark'],'Please write at least 15 characters in your remarks.');
  if(throttled('review'))return bad(f,[],'Please wait a few seconds before sending again.');btn.disabled=true;const ok=await send('review',{name:v.name,shop:v.shop,contact:v.contact,representative:v.rep,ratings:{overall:v.overall,representative:v.rep_rating,service:v.service,product:v.product,delivery:v.delivery},recommend:v.recommend,tenure:v.tenure,remark:v.remark,show_name:v.consent,status:'pending'});
  btn.disabled=false;if(!ok)return bad(f,[],'Sorry, we could not send your review. Please try again.');state.rdone=true;render();window.scrollTo(0,0)}}

// =====================================================================================================
// NEW PRESENTATION LAYER
// =====================================================================================================
const fine=()=>{try{return matchMedia('(hover: hover) and (pointer: fine)').matches&&!reduceMo()}catch(e){return false}};
function go(p,rep){const q=p.indexOf('?'),pa=q<0?p:p.slice(0,q),qs=q<0?'':p.slice(q);let u='/shop'+(pa.charAt(0)==='/'?pa:'/'+pa);if(u.slice(-1)!=='/')u+='/';if(u==='/shop/')u='/shop/c/all/';location[rep?'replace':'assign'](u+qs)}
function closeMenus(){const l=$('#links'),b=$('#burger'),n=$('#nav');if(l)l.classList.remove('is-open');if(n)n.classList.remove('is-open');if(b)b.setAttribute('aria-expanded','false')}
function flash(btn,t){const o=btn.textContent;btn.textContent=t;btn.classList.add('is-done');setTimeout(()=>{btn.textContent=o;btn.classList.remove('is-done')},1100)}
function refresh(){let n=0;if(P.length){n=fb(boxes());try{localStorage.setItem('ra_boxes',n)}catch(e){}}else{try{n=localStorage.getItem('ra_boxes')||0}catch(e){}}
 $$('[data-nav-n]').forEach(e=>{e.hidden=!(+n>0);e.textContent=' ('+n+')'});$$('[data-cart-n]').forEach(e=>{e.textContent=+n>0?' ('+n+')':''})}
function render(){const pg=MAIN();if(!pg)return;
 if(state.page==='quote')renderQuote(pg);
 if(state.page==='quote'||state.page==='review'){const dn=state.page==='quote'?!!qdone:!!state.rdone;$$('[data-view=form]',pg).forEach(v=>v.hidden=dn);$$('[data-view=done]',pg).forEach(v=>v.hidden=!dn);$$('.qlist',pg).forEach(v=>v.hidden=dn)}
 refresh()}
function renderQuote(pg){const ids=Object.keys(cart).filter(isLine);const n=boxes();
 $$('[data-qlist]',pg).forEach(c=>{c.innerHTML=ids.length?'<ul class="rq-items">'+ids.map(i=>{const x=cxOf(i);if(x){const nm=esc(x.n);return '<li class="rq-item"><div class="rq-thumb"><img class="is-mark" src="/assets/red-apple-mark.svg" alt=""></div><div class="rq-info">'+(x.b?'<b>'+esc(x.b)+'</b>':'')+'<span>'+nm+'</span>'+(x.v?'<em class="rq-flv">'+esc(x.v)+'</em>':'')+'<em class="rq-un">'+esc(cxLine(x,cart[i]))+'</em><em class="rq-un">Entered by our team</em></div><div class="rq-qty"><button type="button" data-act="q-dec" data-id="'+esc(i)+'" aria-label="Fewer: '+nm+'">-</button><em aria-live="polite">'+cart[i]+'</em><button type="button" data-act="q-inc" data-id="'+esc(i)+'" aria-label="More: '+nm+'">+</button><button type="button" class="rq-x" data-act="q-rm" data-id="'+esc(i)+'" aria-label="Remove '+nm+'">Remove</button></div></li>'}const q=ck(i),p=byId(q.id),fl=q.fl,un=q.un,nm=esc(strip(p));return '<li class="rq-item"><div class="rq-thumb">'+(p.i?'<img src="/shop/'+esc(p.i)+'" alt="">':'<img class="is-mark" src="/assets/red-apple-mark.svg" alt="">')+'</div><div class="rq-info">'+(bd(p)?'<b>'+esc(bd(p))+'</b>':'')+'<span>'+nm+'</span>'+(fl?'<em class="rq-flv">Flavor: '+esc(fl)+'</em>':'')+'<em class="rq-un">'+esc(unitLine(p,un,cart[i]))+'</em>'+(p.mq>0?'<em class="rq-un">'+esc(minText(p,un))+'</em>':'')+'</div><div class="rq-qty"><button type="button" data-act="q-dec" data-id="'+esc(i)+'" aria-label="Fewer: '+nm+'">-</button><em aria-live="polite">'+cart[i]+'</em><button type="button" data-act="q-inc" data-id="'+esc(i)+'" aria-label="More: '+nm+'">+</button><button type="button" class="rq-x" data-act="q-rm" data-id="'+esc(i)+'" aria-label="Remove '+nm+'">Remove</button></div></li>'}).join('')+'</ul>':'<p class="rq-empty">Your quote list is empty. Add products from the <a href="/shop/c/all/">catalog</a>, or just tell us what you need in the notes and we will take it from there.</p>'});
 $$('[data-f=q-count]',pg).forEach(e=>e.textContent=fb(n));qMin(pg,n);prefillQuote(pg);quotePrompt(pg);paintPast(pg);$$('[data-f=q-ref]',pg).forEach(e=>e.textContent=qdone)}
const stars=n=>'<span class="rv-stars" role="img" aria-label="'+n+' out of 5 stars"><span aria-hidden="true">'+[1,2,3,4,5].map(i=>'<i class="'+(i<=n?'on':'')+'">&#9733;</i>').join('')+'</span></span>';

// ---- cards, grid, filters, reveal, tilt
const cardHTML=p=>{const src=p.i?'/shop/'+p.i:'';
 const im=src?'<img src="'+esc(src)+'" alt="'+esc(altOf(p))+'" loading="lazy" decoding="async">':'<img class="is-mark" src="/assets/red-apple-mark.svg" alt="" loading="lazy" decoding="async">';
 const add=flList(p).length?'<a class="pc__add" href="/shop/p/'+p.id+'/#buy">Choose flavor</a>':'<button class="pc__add" type="button" data-act="card-add" data-id="'+p.id+'">Add to quote</button>';
 return '<li class="pc"><a class="pc__a" href="/shop/p/'+p.id+'/"><span class="pc__art">'+im+'</span><span class="pc__b">'+esc(bd(p))+'</span><span class="pc__n">'+esc(strip(p))+'</span></a>'+add+'</li>'};
const G={base:[],items:[],shown:0};
let io=null;
function reveal(root){const els=$$('.pc:not(.in)',root);if(!('IntersectionObserver' in window)||reduceMo()){els.forEach(x=>x.classList.add('in'));return}
 if(!io)io=new IntersectionObserver(es=>{es.filter(x=>x.isIntersecting).sort((a,b)=>(a.target.compareDocumentPosition(b.target)&2)?1:-1).forEach((x,i)=>{const t=x.target;t.style.transitionDelay=Math.min(i,8)*55+'ms';t.classList.add('in');io.unobserve(t);setTimeout(()=>{t.style.transitionDelay=''},1200)})},{rootMargin:'0px 0px -5% 0px'});
 els.forEach(x=>io.observe(x))}
function renderGrid(reset){const g=$('#grid');if(!g)return;if(reset){g.innerHTML='';G.shown=0}
 const next=G.items.slice(G.shown,G.shown+24);g.insertAdjacentHTML('beforeend',next.map(cardHTML).join(''));G.shown+=next.length;
 if(!G.items.length)g.innerHTML='<li class="empty">No products match. Clear a filter, or <a href="/shop/quote/">tell us what you need</a>.</li>';
 reveal(g);const b=$('[data-act=load-more]');if(b)b.hidden=G.shown>=G.items.length;const c=$('#count');if(c)c.textContent=G.items.length+(G.items.length===1?' product':' products')}
function applyF(){const f=$('#tools');if(!f){G.items=G.base;return}const v=formVals(f),q=(v.q||'').toLowerCase();let l=G.base.slice();
 if(q)l=l.filter(p=>(p.n+' | '+p.b+' | '+(p.dn||'')).replace(/[\u2013\u2014]/g,'-').toLowerCase().includes(q));
 if(v.brand)l=l.filter(p=>p.b===v.brand);if(v.puff)l=l.filter(p=>dk(p.n)>=+v.puff);if(v.newonly){const nw=(PICKS.new||[]);l=l.filter(p=>nw.includes(p.id))}
 if(v.sort==='az')l.sort((a,b)=>strip(a).localeCompare(strip(b)));else if(v.sort==='brand')l.sort((a,b)=>bd(a).localeCompare(bd(b))||strip(a).localeCompare(strip(b)));else if(v.sort==='puff')l.sort((a,b)=>dk(b.n)-dk(a.n));
 G.items=l;renderGrid(true)}
function initGrid(items){G.base=items;const g=$('#grid'),f=$('#tools');if(!g)return;
 if(f){const sel=$('#f-b');[...new Set(items.map(p=>p.b))].filter(b=>b!==HB).sort((a,b)=>a.localeCompare(b)).forEach(b=>{const o=document.createElement('option');o.textContent=b;sel.appendChild(o)});
  const q=new URLSearchParams(location.search).get('q')||'';if(q)$('#f-q').value=q;
  let t=0;f.addEventListener('input',()=>{clearTimeout(t);t=setTimeout(applyF,120)});f.addEventListener('change',applyF);
  if(q){applyF();return}}
 G.items=items;G.shown=g.children.length;if(!G.shown)renderGrid(true);else{const b=$('[data-act=load-more]');if(b)b.hidden=G.shown>=items.length;reveal(g)}}
function loadMore(){renderGrid(false);const g=$('#grid');}
function initCat(){const slug=MAIN().dataset.slug;initGrid(list(slug,''));initPickup()}
function initBrand(){initGrid(P.filter(p=>p.b===state.brand))}
function initBrands(){const by={};P.forEach(p=>{if(p.b!==HB&&p.i&&!by[p.b])by[p.b]=p.i});
 $$('#blist a').forEach(a=>{const n=$('b',a).textContent,src=by[n];a.insertAdjacentHTML('afterbegin','<span class="bl__art"><img src="'+(src?'/shop/'+esc(src):'/assets/red-apple-mark.svg')+'" alt="" loading="lazy"'+(src?'':' class="is-mark"')+'></span>')})}
// pointer 3D tilt on product cards (fine pointers, motion allowed). Transform only.
(function(){if(!fine())return;let cur=null,raf=0,ev=null;
 const apply=()=>{raf=0;if(!cur||!ev)return;const r=cur.getBoundingClientRect(),nx=(ev.clientX-r.left)/r.width-.5,ny=(ev.clientY-r.top)/r.height-.5;cur.style.setProperty('--rx',(-ny*12).toFixed(2)+'deg');cur.style.setProperty('--ry',(nx*14).toFixed(2)+'deg');cur.style.setProperty('--tx',(nx*10).toFixed(1)+'px');cur.style.setProperty('--ty',(ny*8).toFixed(1)+'px')};
 const reset=c=>{if(!c)return;c.classList.remove('is-tilt');['--rx','--ry','--tx','--ty'].forEach(k=>c.style.removeProperty(k))};
 document.addEventListener('pointermove',e=>{const c=e.target.closest&&e.target.closest('.pc');if(c!==cur){reset(cur);cur=c;if(c)c.classList.add('is-tilt')}if(!c)return;ev=e;if(!raf)raf=requestAnimationFrame(apply)},{passive:true});
 document.addEventListener('pointerleave',()=>{reset(cur);cur=null})})();
// arrow pick-up on category cards: hover the arrow and the product flies to it and becomes the arrow
function initPickup(){if(!fine()||!Element.prototype.animate)return;
 $$('.cat').forEach(card=>{const go=$('.cat__go',card),art=$('.cat__art',card),arr=$('.arr',go);if(!go||!art||art.classList.contains('is-mark'))return;let fly=null;
  const rel=r=>{const t=card.getBoundingClientRect();return{x:r.left-t.left,y:r.top-t.top,w:r.width,h:r.height}};
  const D=520,E='cubic-bezier(0.23, 1, 0.32, 1)';
  function up(){if(fly)return;const a=rel(art.getBoundingClientRect()),g=rel(go.getBoundingClientRect());
   fly=document.createElement('img');fly.src=art.currentSrc||art.src;fly.alt='';fly.className='pickfly';fly.style.cssText='left:'+a.x+'px;top:'+a.y+'px;width:'+a.w+'px;height:'+a.h+'px';card.appendChild(fly);art.style.opacity='0';
   const k=Math.min(30/a.w,30/a.h),dx=g.x+g.w/2-(a.x+a.w/2),dy=g.y+g.h/2-(a.y+a.h/2);
   fly.animate([{transform:'none'},{transform:'translate('+dx+'px,'+dy+'px) scale('+k+') rotate(360deg)'}],{duration:D,easing:E,fill:'forwards'});
   arr.animate([{opacity:1,transform:'none'},{opacity:0,transform:'scale(.2) rotate(-90deg)'}],{duration:200,easing:E,fill:'forwards'})}
  function down(){if(!fly)return;const f=fly;fly=null;const an=f.getAnimations()[0];if(an){an.playbackRate=-1.4;an.onfinish=()=>{f.remove();art.style.opacity=''};an.play()}else{f.remove();art.style.opacity=''}
   arr.getAnimations().forEach(x=>{x.playbackRate=-1.4;x.play()})}
  go.addEventListener('pointerenter',up);go.addEventListener('pointerleave',down);card.addEventListener('pointerleave',down);go.addEventListener('focus',up);go.addEventListener('blur',down)})}

// ---- product page
const FI=()=>window.FLAVOR_IMAGES||{};
function updateOb(){const p=byId(state.id);if(!p)return;const pg=MAIN(),un=curUnit(p),q=state.qty||1;
 $$('[data-f=ob-hint]',pg).forEach(e=>e.textContent=obText(p,un,q));$$('[data-f=ob-item]',pg).forEach(e=>{const t=minText(p,un);e.hidden=!t;e.textContent=t});$$('[data-f=qty-label]',pg).forEach(e=>e.textContent='Quantity ('+wd(un,2)+')')}
function setUnit(p,u){if(!unitsOf(p).includes(u)||state.un===u)return;state.un=u;state.qty=minQty(p,u);const i=$('#b-q');if(i)i.value=state.qty;updateOb()}
function showImg(src,dir){const st=$('#stage');if(!st)return;const old=st.querySelector('img');if(old&&old.getAttribute('src')===src)return;
 const im=document.createElement('img');im.src=src;im.alt=old?old.alt:'';if(!src||/red-apple-mark/.test(src))im.className='is-mark';
 if(!old||reduceMo()){st.innerHTML='';st.appendChild(im);return}
 st.appendChild(im);im.style.position='absolute';
 im.animate([{opacity:0,transform:'translateX('+(dir*40)+'px) scale(1.04)'},{opacity:1,transform:'none'}],{duration:520,easing:'cubic-bezier(0.23, 1, 0.32, 1)'});
 old.style.position='absolute';const a=old.animate([{opacity:1,transform:'none'},{opacity:0,transform:'translateX('+(-dir*40)+'px) scale(.96)'}],{duration:360,easing:'cubic-bezier(0.23, 1, 0.32, 1)',fill:'forwards'});a.onfinish=()=>{old.remove();im.style.position=''}}
function initProd(){const pg=MAIN(),p=byId(+pg.dataset.id);if(!p)return;state.id=p.id;state.un=defUnit(p);state.qty=minQty(p,state.un);state.fl='';
 const host=$('#buy'),fl=flList(p),uns=unitsOf(p),imgs=FI()[p.id]||{};
 host.innerHTML='<form class="buyf" novalidate>'
  +(fl.length?'<div class="rq-f"><label for="b-fl">Flavor <span aria-hidden="true">*</span></label><select class="rq-sel" id="b-fl" aria-describedby="b-fl-e"><option value="">Select a flavor</option>'+fl.map(n=>'<option>'+esc(n)+'</option>').join('')+'</select><p class="rq-err" id="b-fl-e" role="alert"></p></div>':'')
  +(uns.length>1?'<div class="rq-f"><label for="b-un">Order by</label><select class="rq-sel" id="b-un">'+uns.map(u=>'<option value="'+u+'"'+(u===state.un?' selected':'')+'>'+UN[u]+'</option>').join('')+'</select></div>':'<p class="ob-one">Sold by the '+UN[uns[0]].toLowerCase()+'.</p>')
  +'<div class="rq-f"><label for="b-q" data-f="qty-label">Quantity</label><div class="stepper"><button type="button" data-act="qty-dec" aria-label="Decrease quantity">-</button><input id="b-q" type="number" inputmode="numeric" min="1" max="9999" value="'+state.qty+'"><button type="button" data-act="qty-inc" aria-label="Increase quantity">+</button></div></div>'
  +'<p class="ob-hint" data-f="ob-hint" aria-live="polite"></p><p class="ob-min" data-f="ob-item" hidden></p>'
  +'<div class="buy__row"><button class="btn btn--red buy__add" type="submit">Add to quote</button><a class="btn btn--line" href="/shop/quote/">View quote list<span data-cart-n></span></a></div></form>';
 const form=$('form',host),sel=$('#b-fl'),un=$('#b-un'),qi=$('#b-q');
 // thumbnails: product photo plus every flavor photo
 const its=[{k:'',src:p.i?'/shop/'+p.i:'/assets/red-apple-mark.svg',l:'Product photo'}];fl.forEach(n=>{if(imgs[n])its.push({k:n,src:'/shop/'+imgs[n],l:n})});
 const th=$('#thumbs');if(its.length>1){th.innerHTML=its.map((t,i)=>'<li><button type="button" class="th'+(i?'':' is-on')+'" data-k="'+esc(t.k)+'" aria-pressed="'+(i?'false':'true')+'" aria-label="Show '+esc(t.l)+'"><img src="'+esc(t.src)+'" alt="" loading="lazy"></button></li>').join('')}else th.hidden=true;
 const mark=()=>$$('.th',th).forEach(b=>{const on=b.dataset.k===(imgs[state.fl]?state.fl:'');b.classList.toggle('is-on',on);b.setAttribute('aria-pressed',on?'true':'false')});
 let idx=0;const setFl=(n,fromThumb)=>{const ni=fl.indexOf(n),dir=ni>=idx?1:-1;if(n&&ni>=0)idx=ni;state.fl=n;if(sel)sel.value=n;const m=$('#b-fl-e');if(m)m.textContent='';if(sel)sel.classList.remove('rq-bad');showImg(imgs[n]?'/shop/'+imgs[n]:(p.i?'/shop/'+p.i:'/assets/red-apple-mark.svg'),dir);mark()};
 if(sel)sel.addEventListener('change',()=>setFl(sel.value));
 th.addEventListener('click',e=>{const b=e.target.closest('.th');if(!b)return;const k=b.dataset.k;if(k)setFl(k,true);else{state.fl=sel?'':'';if(sel)sel.value='';showImg(its[0].src,-1);mark()}});
 if(un)un.addEventListener('change',()=>setUnit(p,un.value));
 qi.addEventListener('input',()=>{const v=Math.floor(+qi.value);if(v>=1)state.qty=Math.min(9999,v);updateOb()});
 qi.addEventListener('blur',()=>{state.qty=Math.min(9999,Math.max(_mq(),Math.floor(+qi.value)||1));qi.value=state.qty;updateOb()});
 form.addEventListener('submit',ev=>{ev.preventDefault();
  if(fl.length&&!state.fl){const m=$('#b-fl-e');m.textContent='Please choose a flavor.';sel.classList.add('rq-bad');sel.focus();return}
  const u=curUnit(p),qn=Math.max(Math.floor(+qi.value)||1,minQty(p,u));state.qty=qn;qi.value=qn;add(mk(p.id,state.fl,u),qn);toast('Added '+qn+' '+wd(u,qn)+' to your quote list'+(state.fl?' - '+state.fl:''));flash($('.buy__add',form),'Added')});
 updateOb();
 // pointer tilt on the stage
 const st=$('#stage');if(fine()&&st){st.addEventListener('pointermove',e=>{const r=st.getBoundingClientRect(),nx=(e.clientX-r.left)/r.width-.5,ny=(e.clientY-r.top)/r.height-.5;st.style.setProperty('--rx',(-ny*8).toFixed(2)+'deg');st.style.setProperty('--ry',(nx*10).toFixed(2)+'deg')});st.addEventListener('pointerleave',()=>{st.style.removeProperty('--rx');st.style.removeProperty('--ry')})}
 refresh()}
function stepQty(d){const qi=$('#b-q');if(!qi)return;state.qty=Math.min(9999,Math.max(_mq(),(Math.floor(+qi.value)||state.qty||1)+d));qi.value=state.qty;updateOb()}

// ---- faq, reviews, subscribe
function initFaq(){const L=$('#faq-list');$$('.fchip').forEach(b=>b.addEventListener('click',()=>{$$('.fchip').forEach(x=>x.setAttribute('aria-pressed',x===b?'true':'false'));const c=b.dataset.cat;$$('[data-faq]',L).forEach(i=>{i.hidden=c!=='all'&&i.dataset.cat!==c})}))}
document.addEventListener('click',e=>{const q=e.target.closest('.faq__q');if(!q)return;const it=q.closest('[data-faq]'),open=!it.classList.contains('is-open');it.classList.toggle('is-open',open);q.setAttribute('aria-expanded',open?'true':'false')});
function initReviews(){const c=$('#rv-list'),l=REVS();if(!c||!l.length)return;c.innerHTML=l.map(r=>'<article class="rv-card"><div class="rv-h"><div><b>'+esc(r.name||'Verified shop owner')+'</b><small>'+esc(r.shop||'')+'</small></div>'+stars(+r.rating||5)+'</div><p>'+esc(r.text)+'</p></article>').join('')}
async function subscribe(f){const inp=$('input[name=contact]',f),hp=$('[name=_honey]',f),msg=$('.sub__msg',f),val=(inp.value||'').trim();
 if(hp&&hp.value)return;
 if(!(emailOK(val)||phoneOK(val))){msg.textContent='Enter a valid email or WhatsApp number.';inp.setAttribute('aria-invalid','true');inp.focus();return}
 inp.removeAttribute('aria-invalid');
 if(throttled('subscribe')){msg.textContent='Please wait a few seconds before sending again.';return}
 const btn=$('button',f);btn.disabled=true;const ok=await send('subscribe',{contact:val,kind:emailOK(val)?'email':'whatsapp'});btn.disabled=false;
 if(ok){inp.value='';msg.textContent='Thanks, you are on the list.';toast('Thanks, you are on the list')}else msg.textContent='Something went wrong. Please try again.'}

// ---- events
document.addEventListener('click',e=>{const a=e.target.closest('[data-act]');if(!a)return;const act=a.dataset.act;
 if(act==='card-add'){const p=byId(a.dataset.id);if(!p)return;const u0=defUnit(p),q=minQty(p,u0);add(mk(p.id,'',u0),q);flash(a,'Added');toast('Added '+q+' '+wd(u0,q)+' to your quote list')}
 else if(act==='load-more')loadMore();
 else if(act==='qty-inc'||act==='qty-dec')stepQty(act==='qty-inc'?1:-1)
 else if(act==='q-inc')add(a.dataset.id,1),render();
 else if(act==='q-dec'){const k_=ck(a.dataset.id),p_=byId(k_.id);if(cxOf(a.dataset.id)){if(cart[a.dataset.id]>1)add(a.dataset.id,-1)}else if(!p_||cart[a.dataset.id]-1>=minQty(p_,k_.un))add(a.dataset.id,-1);render()}
 else if(act==='q-rm'){delete cart[a.dataset.id];sv('ra_cart',cart);render()}});
document.addEventListener('submit',e=>{const f=e.target.closest&&e.target.closest('form[data-form]');if(f){e.preventDefault();submitForm(f,f.dataset.form);return}
 const s=e.target.closest&&e.target.closest('form[data-sub]');if(s){e.preventDefault();subscribe(s)}});

// ---- shell: age gate, nav, page head parallax
function initShell(){const age=$('#age');let ok=false;try{ok=localStorage.getItem('ra-age-ok')==='1'||localStorage.getItem('ra_age')==='true'}catch(e){}
 if(!ok&&age){age.hidden=false;document.documentElement.style.overflow='hidden';$('#age-yes').focus();
  $('#age-yes').addEventListener('click',()=>{try{localStorage.setItem('ra-age-ok','1');localStorage.setItem('ra_age','true')}catch(e){}document.documentElement.style.overflow='';age.hidden=true});
  $('#age-no').addEventListener('click',()=>{$('#age-deny').hidden=false;$('.age__btns').hidden=true})}
 const nav=$('#nav'),burger=$('#burger'),links=$('#links');let lastY=0;
 burger.addEventListener('click',()=>{const o=links.classList.toggle('is-open');nav.classList.toggle('is-open',o);burger.setAttribute('aria-expanded',o)});
 links.addEventListener('click',e=>{if(e.target.closest('a'))closeMenus()});
 const nvs=$$('[data-nv]');const closeNv=x=>nvs.forEach(n=>{if(n!==x)$('.nv__b',n).setAttribute('aria-expanded','false')});
 nvs.forEach(n=>{const b=$('.nv__b',n);b.addEventListener('click',()=>{const o=b.getAttribute('aria-expanded')==='true';closeNv(n);b.setAttribute('aria-expanded',!o)})});
 document.addEventListener('click',e=>{if(!e.target.closest('[data-nv]'))closeNv()});
 document.addEventListener('keydown',e=>{if(e.key==='Escape'){closeMenus();closeNv()}});
 addEventListener('scroll',()=>{const y=scrollY;nav.classList.toggle('is-solid',y>30);if(!links.classList.contains('is-open'))nav.classList.toggle('is-hidden',y>500&&y>lastY+4);if(y<lastY-4)nav.classList.remove('is-hidden');lastY=y},{passive:true});
 nav.classList.toggle('is-solid',scrollY>30);
 const sh=$('.phead__art--show');if(sh){const im=$$('.a',sh),dots=$$('.phead__dot',sh),cap=$('.phead__cap',sh);let k=0,t=0;const go=n=>{im[k].classList.remove('is-on');dots[k].classList.remove('is-on');k=(n+im.length)%im.length;im[k].classList.add('is-on');dots[k].classList.add('is-on');cap.textContent=im[k].dataset.cap};const stop=()=>clearInterval(t);const play=()=>{stop();t=setInterval(()=>go(k+1),3200)};play();sh.addEventListener('pointerenter',stop);sh.addEventListener('pointerleave',play);dots.forEach((d,n)=>d.addEventListener('click',()=>{go(n);play()}));document.addEventListener('visibilitychange',()=>document.hidden?stop():play())}
 }

// ---- boot
(function(){const pg=MAIN();if(!pg)return;
 state={page:pg.dataset.page,slug:pg.dataset.slug,id:pg.dataset.id,brand:pg.dataset.brand||'',q:''};
 initShell();migrateCart();
 $$('select[name=state]',pg).forEach(s=>{if(s.options.length<3)STATES_US.forEach(n=>{const o=document.createElement('option');o.textContent=n;s.appendChild(o)})});
 if(authRoute())return;
 const INIT={cat:initCat,brand:initBrand,brands:initBrands,prod:initProd,faq:initFaq,reviews:initReviews};if(INIT[state.page])INIT[state.page]();
 render();reveal(document);
 setTimeout(async()=>{acctNav();if(!(SESS&&AUTH_ON))return;await loadProfile();await pullMerge(false);flushQuotes(false);retryNotify();if(state.page==='quote')prefillQuote(MAIN());quotePrompt(MAIN())},0);
 addEventListener('storage',e=>{if(e.key==='ra_cart'){cart=ld('ra_cart',{});render()}});
 /* auto update: when a new version of the site is published, refresh by itself 2 seconds after it is noticed (waits while a form or email is being edited) */
 (function(){try{const u=new URL(location.href);if(u.searchParams.has('_r')){u.searchParams.delete('_r');history.replaceState(null,'',u.pathname+u.search+u.hash)}}catch(e){}
  const sig=t=>{const o=[];String(t).replace(/(?:src|href)="(\/shop\/app\.(?:js|css)\?v=[a-z0-9]+)"/g,(m,x)=>{o.push(x)});return o.sort().join('|')},cur=sig(document.documentElement.outerHTML);
  let last=0,pend=false,shown=false;
  const busy=()=>{const e=document.activeElement;return !!(A&&(A.inv||A.qEdit))||!!document.querySelector('[data-qc-b]')||!!(e&&/^(INPUT|TEXTAREA)$/.test(e.tagName)&&e.type!=='checkbox'&&e.type!=='radio'&&String(e.value||'').length>0&&!e.readOnly)};
  const go=()=>{if(busy()){if(!shown){shown=true;toast('A new version is ready. The page will refresh as soon as you finish.')}setTimeout(go,4000);return}
   try{const k='ra_ar',n=+sessionStorage.getItem(k)||0;if(Date.now()-n<30000)return;sessionStorage.setItem(k,String(Date.now()))}catch(e){}
   const t=document.createElement('div');t.className='toast';t.setAttribute('role','status');t.textContent='New version available. Refreshing...';document.body.appendChild(t);
   setTimeout(()=>{try{const u=new URL(location.href);u.searchParams.set('_r',Date.now().toString(36));location.replace(u.href)}catch(e){location.reload()}},2000)};
  const chk=async()=>{if(pend||document.hidden||Date.now()-last<15000)return;pend=true;last=Date.now();
   try{const r=await fetch(location.pathname+'?_c='+Date.now(),{cache:'no-store',credentials:'omit'});if(!r.ok)return;const t=await r.text(),n=sig(t);if(n&&cur&&n!==cur)go()}catch(e){}finally{pend=false}};
  setInterval(chk,45000);document.addEventListener('visibilitychange',()=>{if(!document.hidden)chk()});addEventListener('focus',chk)})();
})();
})();
