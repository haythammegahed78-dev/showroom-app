'use strict';
const KEY='showroom.v1';
const METHODS={cash:'كاش',vodafone:'فودافون كاش',instapay:'إنستاباي',card:'فيزا / كارت',credit:'آجل (أقساط)'};
const PAYM=['cash','vodafone','instapay','card'];
let S=load();let tab='sell';let cart=[];let sellState={cust:'',disc:0,method:'cash',paid:'',count:6,start:addMonths(today(),1),q:'',cat:''};
function load(){try{const d=JSON.parse(localStorage.getItem(KEY));if(d&&d.products)return d}catch(e){}return{products:[],customers:[],sales:[],seq:1,uid:1}}
function save(){try{localStorage.setItem(KEY,JSON.stringify(S))}catch(e){toast('تعذر الحفظ على الجهاز')}}
function uid(){return 'i'+(S.uid++)}
function today(){const d=new Date();return iso(d)}
function iso(d){return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0')}
function addMonths(s,n){const [y,m,d]=s.split('-').map(Number);const t=new Date(y,m-1+n,1);const last=new Date(t.getFullYear(),t.getMonth()+1,0).getDate();t.setDate(Math.min(d,last));return iso(t)}
const $=s=>document.querySelector(s);
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const money=n=>(Math.round(n*100)/100).toLocaleString('en-US')+' ج.م';
const num=v=>{const n=parseFloat(String(v).replace(/[٠-٩]/g,d=>'٠١٢٣٤٥٦٧٨٩'.indexOf(d)));return isNaN(n)?0:n};
function fdate(s){if(!s)return'';const [y,m,d]=s.split('-');return d+'/'+m+'/'+y}
function toast(t){const e=$('#toast');e.textContent=t;e.hidden=false;clearTimeout(toast.t);toast.t=setTimeout(()=>e.hidden=true,2400)}
function paidOf(s){return s.payments.reduce((a,p)=>a+p.amount,0)}
function remOf(s){return Math.max(0,s.total-paidOf(s))}
function overdueInst(s){return s.plan?s.plan.inst.filter(i=>i.paid<i.amount-0.005&&i.due<today()):[]}
function custName(id){const c=S.customers.find(c=>c.id===id);return c?c.name:'عميل نقدي'}
function custBal(id){return S.sales.filter(s=>s.cust===id).reduce((a,s)=>a+remOf(s),0)}
function allOverdue(){const r=[];S.sales.forEach(s=>overdueInst(s).forEach(i=>r.push({s,i})));return r.sort((a,b)=>a.i.due.localeCompare(b.i.due))}

function render(){
  const od=allOverdue().length;
  const tabs=[['sell','🛒','بيع'],['inv','🧾','الفواتير'],['stock','📦','المخزون'],['cust','👥','العملاء'],['rep','📊','التقرير']];
  $('#nav').innerHTML=tabs.map(t=>`<button class="${tab===t[0]?'on':''}" data-t="${t[0]}"><b>${t[1]}</b>${t[2]}${t[0]==='cust'&&od?`<span class="dot">${od}</span>`:''}</button>`).join('');
  $('#nav').onclick=e=>{const b=e.target.closest('button');if(b){tab=b.dataset.t;render();scrollTo(0,0)}};
  $('#sub').textContent=new Date().toLocaleDateString('ar-EG',{weekday:'long',day:'numeric',month:'long'});
  ({sell:vSell,inv:vInv,stock:vStock,cust:vCust,rep:vRep})[tab]();
}
function open(html,on){const s=$('#sheet');s.innerHTML=`<div>${html}</div>`;s.hidden=false;s.onclick=e=>{if(e.target===s)close()};on&&on(s.firstChild)}
function close(){$('#sheet').hidden=true;$('#sheet').innerHTML=''}

/* ---------- البيع ---------- */
const r2=x=>Math.round(x*100)/100;
function lineGross(l){return l.price*l.qty}
function lineDisc(l){const g=lineGross(l),v=Math.max(0,num(l.dv));return r2(l.dt==='pct'?g*Math.min(100,v)/100:Math.min(g,v))}
function lineNet(l){return r2(lineGross(l)-lineDisc(l))}
function saleItemDisc(s){return s.items.reduce((a,l)=>a+(l.disc||0),0)}
function cartSub(){return cart.reduce((a,l)=>a+lineNet(l),0)}
function cartTotal(){return Math.max(0,cartSub()-num(sellState.disc))}
function vSell(){
  const cats=[...new Set(S.products.map(p=>p.cat).filter(Boolean))];
  const q=sellState.q.trim();
  const list=S.products.filter(p=>(!sellState.cat||p.cat===sellState.cat)&&(!q||p.name.includes(q)));
  const total=cartTotal();
  const isCredit=sellState.method==='credit';
  const down=isCredit?num(sellState.paid):total;
  const remain=Math.max(0,total-down);
  const cnt=Math.max(1,Math.floor(num(sellState.count))||1);
  $('#main').innerHTML=`
  <div class="card"><div class="row"><input id="q" class="grow" placeholder="🔍 ابحث عن منتج" value="${esc(sellState.q)}"><button class="btn" id="scan" style="white-space:nowrap">📷 مسح</button></div>
   ${cats.length?`<div class="chips"><button class="chip ${!sellState.cat?'on':''}" data-cat="">الكل</button>${cats.map(c=>`<button class="chip ${sellState.cat===c?'on':''}" data-cat="${esc(c)}">${esc(c)}</button>`).join('')}</div>`:''}
   ${S.products.length?'':`<div class="empty">لسه مفيش منتجات. ضيف منتجاتك من تبويب المخزون.</div>`}
   <div id="plist">${list.map(p=>`<div class="row" style="padding:8px 0;border-bottom:1px solid var(--line)"><div class="grow"><b>${esc(p.name)}</b><div class="mut">${money(p.price)} · المتاح ${p.stock}</div></div><button class="btn sm" data-add="${p.id}" ${p.stock<=0?'disabled':''}>+ إضافة</button></div>`).join('')}</div></div>
  ${cart.length?`<div class="card"><b>السلة</b>${cart.map((l,i)=>`<div style="padding:7px 0;border-bottom:1px solid var(--line)"><div class="row"><div class="grow">${esc(l.name)}<div class="mut">${money(l.price)}${lineDisc(l)?' · بعد الخصم <b class="ok">'+money(lineNet(l))+'</b>':''}</div></div><div class="qty"><button data-q="${i}" data-d="-1">−</button><b>${l.qty}</b><button data-q="${i}" data-d="1">+</button></div></div>
   <div class="row" style="margin-top:6px;gap:6px"><span class="mut">خصم الصنف</span><input class="grow" data-dv="${i}" inputmode="decimal" value="${l.dv||''}" placeholder="0" style="min-width:0"><button class="chip ${l.dt!=='pct'?'on':''}" data-dt="${i}:egp">ج.م</button><button class="chip ${l.dt==='pct'?'on':''}" data-dt="${i}:pct">%</button></div></div>`).join('')}
   <label>خصم على الفاتورة كلها (ج.م)</label><input id="disc" inputmode="decimal" value="${sellState.disc||''}" placeholder="0">
   <div class="row tot"><span>الإجمالي</span><span class="big">${money(total)}</span></div></div>
  <div class="card"><label>العميل ${isCredit?'(مطلوب للآجل)':'(اختياري)'}</label>
   <div class="row"><select id="cust" class="grow"><option value="">عميل نقدي</option>${S.customers.map(c=>`<option value="${c.id}" ${sellState.cust===c.id?'selected':''}>${esc(c.name)}${c.phone?' - '+esc(c.phone):''}</option>`).join('')}</select><button class="btn sm alt" id="newc">+ عميل</button></div>
   <label>طريقة الدفع</label><div class="chips">${Object.entries(METHODS).map(([k,v])=>`<button class="chip ${sellState.method===k?'on':''}" data-m="${k}">${v}</button>`).join('')}</div>
   ${isCredit?`<div class="grid2"><div><label>المقدم (ج.م)</label><input id="paid" inputmode="decimal" value="${sellState.paid}" placeholder="0"></div><div><label>عدد الأقساط (شهري)</label><input id="count" inputmode="numeric" value="${sellState.count}"></div></div>
   <label>تاريخ أول قسط</label><input id="start" type="date" value="${sellState.start}">
   ${isCredit&&down>0?`<label>المقدم اتدفع بإيه؟</label><div class="chips">${PAYM.map(k=>`<button class="chip ${(sellState.dm||'cash')===k?'on':''}" data-dm="${k}">${METHODS[k]}</button>`).join('')}</div>`:''}
   <div class="tot mut">المتبقي ${money(remain)} على ${cnt} قسط، القسط حوالي <b>${money(remain/cnt)}</b></div>`:''}
   <button class="btn full" id="done" style="margin-top:12px">${isCredit?'تسجيل البيع الآجل':'تسجيل البيع وتحصيل '+money(total)}</button>
   <button class="btn alt full" id="clr" style="margin-top:8px">مسح السلة</button></div>`:''}`;
  const m=$('#main');
  $('#q').oninput=e=>{sellState.q=e.target.value;const p=e.target.selectionStart;vSell();const q=$('#q');q.focus();q.setSelectionRange(p,p)};
  m.onclick=e=>{
    const t=e.target.closest('button');if(!t)return;
    if('cat' in t.dataset){sellState.cat=t.dataset.cat;vSell()}
    else if(t.dataset.add){const p=S.products.find(p=>p.id===t.dataset.add);const l=cart.find(l=>l.pid===p.id);if(l){if(l.qty<p.stock)l.qty++;else toast('وصلت لأقصى كمية متاحة')}else cart.push({pid:p.id,name:p.name,price:p.price,qty:1});vSell()}
    else if(t.dataset.q){const l=cart[+t.dataset.q];const p=S.products.find(p=>p.id===l.pid);l.qty+=+t.dataset.d;if(l.qty>p.stock){l.qty=p.stock;toast('وصلت لأقصى كمية متاحة')}if(l.qty<=0)cart.splice(+t.dataset.q,1);vSell()}
    else if(t.dataset.dt){const [i,u]=t.dataset.dt.split(':');cart[+i].dt=u;vSell()}
    else if(t.dataset.m){sellState.method=t.dataset.m;vSell()}
    else if(t.dataset.dm){sellState.dm=t.dataset.dm;vSell()}
    else if(t.id==='newc')custForm(id=>{sellState.cust=id;vSell()});
    else if(t.id==='clr'){cart=[];vSell()}
    else if(t.id==='scan')scanSheet(code=>addByCode(code))
    else if(t.id==='done')finishSale();
  };
  m.querySelectorAll('[data-dv]').forEach(e=>{const l=cart[+e.dataset.dv];e.oninput=()=>{l.dv=e.value};e.onchange=()=>{l.dv=e.value;if(l.dt==='pct'&&num(l.dv)>100){l.dv=100;toast('أقصى خصم 100%')}if(lineDisc(l)<num(l.dv)&&l.dt!=='pct'){l.dv=lineGross(l);toast('الخصم أكبر من سعر الصنف')}vSell()}});
  const bind=(id,k)=>{const e=$('#'+id);if(e)e.onchange=e.oninput=ev=>{sellState[k]=ev.target.value;if(ev.type==='change')vSell()}};
  bind('disc','disc');bind('cust','cust');bind('paid','paid');bind('count','count');bind('start','start');
}
function finishSale(){
  const total=cartTotal();const method=sellState.method;
  if(!cart.length)return;
  if(method==='credit'){
    if(!sellState.cust)return toast('اختار العميل للبيع الآجل');
    const down=num(sellState.paid);if(down<0||down>=total)return toast('المقدم لازم يكون أقل من الإجمالي');
    var count=Math.max(1,Math.floor(num(sellState.count)));if(!sellState.start)return toast('حدد تاريخ أول قسط');
  }
  const sale={id:uid(),no:S.seq++,date:today(),time:new Date().toTimeString().slice(0,5),cust:sellState.cust,items:cart.map(l=>({...l,disc:lineDisc(l)})),discount:Math.min(num(sellState.disc),cartSub()),total,payments:[],plan:null};
  if(method==='credit'){
    const down=num(sellState.paid);
    if(down>0)sale.payments.push({date:today(),method:sellState.dm||'cash',amount:down,note:'مقدم'});
    const rem=total-down;const base=Math.floor(rem/count*100)/100;const inst=[];
    for(let i=0;i<count;i++)inst.push({due:addMonths(sellState.start,i),amount:i===count-1?Math.round((rem-base*(count-1))*100)/100:base,paid:0});
    sale.plan={count,inst};
  }else sale.payments.push({date:today(),method,amount:total});
  sale.items.forEach(l=>{const p=S.products.find(p=>p.id===l.pid);if(p)p.stock-=l.qty});
  S.sales.push(sale);save();
  cart=[];sellState={cust:'',disc:0,method:'cash',paid:'',count:6,start:addMonths(today(),1),q:'',cat:''};
  toast('تم تسجيل الفاتورة رقم '+sale.no);render();showInvoice(sale.id);
}

/* ---------- الفاتورة ---------- */
function invText(s){
  let t=`*فاتورة رقم ${s.no}*\nالتاريخ: ${fdate(s.date)}\nالعميل: ${custName(s.cust)}\n\n`;
  s.items.forEach(l=>{t+=`• ${l.name} × ${l.qty} = ${money(l.price*l.qty)}\n`;if(l.disc)t+=`   خصم الصنف${l.dt==='pct'?' ('+num(l.dv)+'%)':''}: -${money(l.disc)} ← ${money(l.price*l.qty-l.disc)}\n`});
  if(s.discount)t+=`\nخصم على الفاتورة: ${money(s.discount)}`;
  t+=`\n*الإجمالي: ${money(s.total)}*\nالمدفوع: ${money(paidOf(s))}\nالمتبقي: ${money(remOf(s))}\n`;
  if(s.plan){t+='\nجدول الأقساط:\n';s.plan.inst.forEach((i,k)=>t+=`${k+1}) ${fdate(i.due)} - ${money(i.amount)}${i.paid>=i.amount-0.005?' ✅':i.paid>0?' (دفع '+money(i.paid)+')':''}\n`)}
  return t;
}
function showInvoice(id){
  const s=S.sales.find(x=>x.id===id);if(!s)return;
  const c=S.customers.find(c=>c.id===s.cust);
  const wa='https://wa.me/'+(c&&c.phone?waPhone(c.phone):'')+'?text='+encodeURIComponent(invText(s));
  open(`<div class="inv"><h2>فاتورة رقم ${s.no}</h2><div class="mut">${fdate(s.date)} ${s.time||''} · ${esc(custName(s.cust))}</div>
  <table>${s.items.map(l=>`<tr><td>${esc(l.name)} × ${l.qty}</td><td>${money(l.price*l.qty)}</td></tr>`+(l.disc?`<tr><td class="mut">&nbsp;&nbsp;خصم الصنف${l.dt==='pct'?' ('+num(l.dv)+'%)':''}</td><td class="bad">-${money(l.disc)}</td></tr>`:'')).join('')}</table>
  ${s.discount?`<div class="row"><span>خصم على الفاتورة</span><b>${money(s.discount)}</b></div>`:''}
  <div class="row tot"><span>الإجمالي</span><b class="big">${money(s.total)}</b></div>
  <div class="row"><span>المدفوع</span><b class="ok">${money(paidOf(s))}</b></div>
  <div class="row"><span>المتبقي</span><b class="${remOf(s)?'bad':'ok'}">${money(remOf(s))}</b></div>
  ${s.payments.length?`<div class="mut" style="margin-top:8px">الدفعات: ${s.payments.map(p=>`${METHODS[p.method]} ${money(p.amount)} (${fdate(p.date)})`).join('، ')}</div>`:''}
  ${s.plan?`<h3 style="margin:12px 0 4px;font-size:16px">جدول الأقساط</h3><table>${s.plan.inst.map((i,k)=>`<tr><td>${k+1}</td><td>${fdate(i.due)}</td><td>${money(i.amount)}</td><td>${i.paid>=i.amount-0.005?'<span class="tag ok">مدفوع</span>':i.due<today()?'<span class="tag bad">متأخر'+(i.paid?' (دفع '+money(i.paid)+')':'')+'</span>':i.paid?'<span class="tag">دفع '+money(i.paid)+'</span>':'<span class="tag">قادم</span>'}</td></tr>`).join('')}</table>`:''}</div>
  <div class="grid2 noprint" style="margin-top:10px"><a class="btn" href="${wa}" target="_blank" rel="noopener">إرسال واتساب</a><button class="btn alt" onclick="print()">طباعة</button></div>
  ${remOf(s)?`<button class="btn full noprint" style="margin-top:8px" data-pay="${s.id}">تحصيل دفعة</button>`:''}
  <button class="btn alt full noprint" style="margin-top:8px" id="cl">إغلاق</button>`,el=>{
    el.querySelector('#cl').onclick=close;const p=el.querySelector('[data-pay]');if(p)p.onclick=()=>collect(s.id);
  });
}
function waPhone(p){p=p.replace(/\D/g,'');if(p.startsWith('00'))p=p.slice(2);else if(p.startsWith('0'))p='20'+p.slice(1);return p}

/* ---------- تحصيل ---------- */
function collect(id){
  const s=S.sales.find(x=>x.id===id);const rem=remOf(s);let m='cash';
  const nxt=s.plan&&s.plan.inst.find(i=>i.paid<i.amount-0.005);
  open(`<h2>تحصيل دفعة - فاتورة ${s.no}</h2><div class="mut">المتبقي ${money(rem)}</div>
  <label>المبلغ</label><input id="amt" inputmode="decimal" value="${nxt?Math.min(rem,nxt.amount-nxt.paid):rem}">
  <label>طريقة الدفع</label><div class="chips" id="ms">${PAYM.map(k=>`<button class="chip ${k===m?'on':''}" data-m="${k}">${METHODS[k]}</button>`).join('')}</div>
  <button class="btn full" id="ok" style="margin-top:10px">تأكيد التحصيل</button><button class="btn alt full" id="cl" style="margin-top:8px">إلغاء</button>`,el=>{
    el.querySelector('#ms').onclick=e=>{const b=e.target.closest('button');if(!b)return;m=b.dataset.m;el.querySelectorAll('.chip').forEach(c=>c.classList.toggle('on',c===b))};
    el.querySelector('#cl').onclick=()=>showInvoice(id);
    el.querySelector('#ok').onclick=()=>{
      let a=num(el.querySelector('#amt').value);if(a<=0)return toast('اكتب مبلغ صحيح');if(a>rem+0.005)return toast('المبلغ أكبر من المتبقي');
      s.payments.push({date:today(),method:m,amount:a,note:'تحصيل'});
      if(s.plan)for(const i of s.plan.inst){if(a<=0)break;const need=i.amount-i.paid;if(need<=0.005)continue;const x=Math.min(need,a);i.paid=Math.round((i.paid+x)*100)/100;a-=x}
      save();toast('تم التحصيل');render();showInvoice(id)}
  });
}

/* ---------- الفواتير ---------- */
function vInv(){
  const l=[...S.sales].reverse();
  $('#main').innerHTML=l.length?l.map(s=>`<div class="card" data-i="${s.id}"><div class="row"><b>فاتورة ${s.no}</b><span class="mut">${fdate(s.date)}</span></div><div class="row"><span>${esc(custName(s.cust))}</span><b>${money(s.total)}</b></div>${remOf(s)?`<span class="tag bad">متبقي ${money(remOf(s))}</span>`:'<span class="tag ok">مسددة</span>'}</div>`).join(''):'<div class="empty">مفيش فواتير لسه</div>';
  $('#main').onclick=e=>{const c=e.target.closest('[data-i]');if(c)showInvoice(c.dataset.i)};
}

/* ---------- المخزون ---------- */
function vStock(){
  $('#main').innerHTML=`<button class="btn full" id="np" style="margin-bottom:10px">+ منتج جديد</button>`+(S.products.length?S.products.map(p=>`<div class="card" data-p="${p.id}"><div class="row"><b>${esc(p.name)}</b><span class="tag ${p.stock<=0?'bad':''}">${p.stock<=0?'نفد':'المتاح '+p.stock}</span></div><div class="row mut"><span>${esc(p.cat||'بدون قسم')}${p.barcode?' · ▮ '+esc(p.barcode):''}</span><span>${money(p.price)}</span></div></div>`).join(''):'<div class="empty">ضيف أول منتج (مثلاً: غرفة نوم، طقم كنب، مرتبة، تجهيزات عروسة)</div>');
  $('#main').onclick=e=>{if(e.target.closest('#np'))return prodForm();const c=e.target.closest('[data-p]');if(c)prodForm(c.dataset.p)};
}
function prodForm(id,prefill){
  const p=id?S.products.find(p=>p.id===id):{name:'',cat:'',price:'',stock:'',barcode:(prefill||'')};
  const cats=[...new Set(S.products.map(p=>p.cat).filter(Boolean))];
  open(`<h2>${id?'تعديل منتج':'منتج جديد'}</h2><label>الاسم</label><input id="n" value="${esc(p.name)}">
  <label>القسم</label><input id="c" list="cl" value="${esc(p.cat)}" placeholder="غرف نوم، أنتريهات، مراتب، أجهزة..."><datalist id="cl">${cats.map(c=>`<option value="${esc(c)}">`).join('')}</datalist>
  <label>الباركود</label><div class="row"><input id="bc" class="grow" inputmode="numeric" dir="ltr" value="${esc(p.barcode||'')}" placeholder="امسح أو اكتب الرقم"><button class="btn sm alt" id="bcs">📷 مسح</button></div>
  <div class="grid2"><div><label>سعر البيع</label><input id="pr" inputmode="decimal" value="${p.price}"></div><div><label>الكمية بالمخزون</label><input id="st" inputmode="numeric" value="${p.stock}"></div></div>
  <button class="btn full" id="ok" style="margin-top:12px">حفظ</button>${id?'<button class="btn red full" id="del" style="margin-top:8px">حذف المنتج</button>':''}<button class="btn alt full" id="cn" style="margin-top:8px">إلغاء</button>`,el=>{
    el.querySelector('#cn').onclick=close;
    const bc=el.querySelector('#bc');
    el.querySelector('#bcs').onclick=()=>{const k=snap(el);scanSheet(code=>prodForm2(id,k,code),()=>prodForm2(id,k))};
    el.querySelector('#ok').onclick=()=>{const n=el.querySelector('#n').value.trim();const pr=num(el.querySelector('#pr').value);if(!n||pr<=0)return toast('اكتب الاسم والسعر');
      const code=bc.value.trim().replace(/\s/g,'');const dup=code&&S.products.find(x=>x.barcode===code&&x.id!==id);if(dup)return toast('الباركود ده مستخدم في: '+dup.name);
      const o={name:n,cat:el.querySelector('#c').value.trim(),price:pr,stock:Math.floor(num(el.querySelector('#st').value)),barcode:code};
      if(id)Object.assign(p,o);else S.products.push({id:uid(),...o});save();close();render()};
    const d=el.querySelector('#del');if(d)d.onclick=()=>{if(d.dataset.s){S.products=S.products.filter(x=>x.id!==id);save();close();render()}else{d.dataset.s=1;d.textContent='اضغط تاني للتأكيد'}};
  });
}

/* ---------- العملاء ---------- */
function custForm(cb,id){
  const c=id?S.customers.find(c=>c.id===id):{name:'',phone:'',addr:''};
  open(`<h2>${id?'تعديل عميل':'عميل جديد'}</h2><label>الاسم</label><input id="n" value="${esc(c.name)}"><label>رقم الموبايل</label><input id="p" inputmode="tel" value="${esc(c.phone)}"><label>العنوان</label><input id="a" value="${esc(c.addr||'')}">
  <button class="btn full" id="ok" style="margin-top:12px">حفظ</button><button class="btn alt full" id="cn" style="margin-top:8px">إلغاء</button>`,el=>{
    el.querySelector('#cn').onclick=close;
    el.querySelector('#ok').onclick=()=>{const n=el.querySelector('#n').value.trim();if(!n)return toast('اكتب اسم العميل');const o={name:n,phone:el.querySelector('#p').value.trim(),addr:el.querySelector('#a').value.trim()};let i=id;if(id)Object.assign(c,o);else{i=uid();S.customers.push({id:i,...o})}save();close();render();cb&&cb(i)}});
}
function vCust(){
  const od=allOverdue();
  $('#main').innerHTML=`<button class="btn full" id="nc" style="margin-bottom:10px">+ عميل جديد</button>`+
  (od.length?`<div class="card" style="border-color:var(--bad)"><b class="bad">أقساط متأخرة (${od.length})</b>${od.slice(0,8).map(x=>`<div class="row" style="padding:6px 0" data-i="${x.s.id}"><span>${esc(custName(x.s.cust))}<div class="mut">استحق ${fdate(x.i.due)}</div></span><b>${money(x.i.amount-x.i.paid)}</b></div>`).join('')}</div>`:'')+
  (S.customers.length?S.customers.map(c=>{const b=custBal(c.id);return`<div class="card" data-c="${c.id}"><div class="row"><b>${esc(c.name)}</b>${b?`<span class="tag bad">عليه ${money(b)}</span>`:'<span class="tag ok">مفيش مديونية</span>'}</div><div class="mut">${esc(c.phone||'')}</div></div>`}).join(''):'<div class="empty">مفيش عملاء لسه</div>');
  $('#main').onclick=e=>{if(e.target.closest('#nc'))return custForm();const i=e.target.closest('[data-i]');if(i)return showInvoice(i.dataset.i);const c=e.target.closest('[data-c]');if(c)custPage(c.dataset.c)};
}
function custPage(id){
  const c=S.customers.find(c=>c.id===id);const sales=S.sales.filter(s=>s.cust===id).reverse();const b=custBal(id);
  const stmt=`*كشف حساب - ${c.name}*\n`+sales.map(s=>`فاتورة ${s.no} (${fdate(s.date)}): إجمالي ${money(s.total)}، مدفوع ${money(paidOf(s))}، متبقي ${money(remOf(s))}`).join('\n')+`\n\n*إجمالي المتبقي: ${money(b)}*`;
  open(`<h2>${esc(c.name)}</h2><div class="mut">${esc(c.phone||'')} ${esc(c.addr||'')}</div><div class="card" style="margin-top:8px"><div class="row"><span>إجمالي المتبقي</span><b class="big ${b?'bad':'ok'}">${money(b)}</b></div></div>
  ${sales.map(s=>`<div class="card" data-i="${s.id}"><div class="row"><b>فاتورة ${s.no}</b><span class="mut">${fdate(s.date)}</span></div><div class="row"><span>${money(s.total)}</span>${remOf(s)?`<span class="tag bad">متبقي ${money(remOf(s))}</span>`:'<span class="tag ok">مسددة</span>'}</div>${s.plan?`<div class="mut">أقساط: ${s.plan.inst.filter(i=>i.paid>=i.amount-0.005).length}/${s.plan.count} · القادم ${(()=>{const n=s.plan.inst.find(i=>i.paid<i.amount-0.005);return n?fdate(n.due):'-'})()}</div>`:''}</div>`).join('')||'<div class="empty">مفيش فواتير</div>'}
  <div class="grid2"><a class="btn" target="_blank" rel="noopener" href="https://wa.me/${c.phone?waPhone(c.phone):''}?text=${encodeURIComponent(stmt)}">كشف حساب واتساب</a><button class="btn alt" id="ed">تعديل</button></div><button class="btn alt full" style="margin-top:8px" id="cl">إغلاق</button>`,el=>{
    el.querySelector('#cl').onclick=close;el.querySelector('#ed').onclick=()=>custForm(()=>custPage(id),id);
    el.onclick=e=>{const i=e.target.closest('[data-i]');if(i)showInvoice(i.dataset.i)}});
}

/* ---------- التقرير ---------- */
function vRep(){
  const d=today();const day=S.sales.filter(s=>s.date===d);
  const pay={};S.sales.forEach(s=>s.payments.filter(p=>p.date===d).forEach(p=>pay[p.method]=(pay[p.method]||0)+p.amount));
  const coll=Object.values(pay).reduce((a,b)=>a+b,0);const sold=day.reduce((a,s)=>a+s.total,0);
  const debt=S.sales.reduce((a,s)=>a+remOf(s),0);const dsc=day.reduce((a,s)=>a+(s.discount||0)+saleItemDisc(s),0);const od=allOverdue();
  $('#main').innerHTML=`<div class="card"><b>تقرير اليوم · ${fdate(d)}</b><div class="grid2" style="margin-top:8px"><div><div class="mut">المبيعات</div><div class="big">${money(sold)}</div><div class="mut">${day.length} فاتورة${dsc?' · خصومات '+money(dsc):''}</div></div><div><div class="mut">المحصّل اليوم</div><div class="big ok">${money(coll)}</div></div></div>
  <table style="margin-top:8px">${Object.entries(METHODS).filter(([k])=>k!=='credit').map(([k,v])=>`<tr><td>${v}</td><td>${money(pay[k]||0)}</td></tr>`).join('')}<tr><td>آجل (اتباع النهارده)</td><td>${money(day.filter(s=>s.plan).reduce((a,s)=>a+remOf(s)+0,0))}</td></tr></table></div>
  <div class="card"><div class="row"><span>إجمالي المديونيات عند العملاء</span><b class="${debt?'bad':'ok'}">${money(debt)}</b></div><div class="row"><span>أقساط متأخرة</span><b class="${od.length?'bad':''}">${od.length}</b></div><div class="row"><span>أقساط تستحق خلال 7 أيام</span><b>${S.sales.reduce((a,s)=>a+(s.plan?s.plan.inst.filter(i=>i.paid<i.amount-0.005&&i.due>=d&&i.due<=iso(new Date(Date.now()+7*864e5))).length:0),0)}</b></div></div>
  <div class="card"><b>نسخة احتياطية</b><div class="mut">البيانات محفوظة على الموبايل ده بس. خد نسخة احتياطية بشكل دوري.</div><div class="grid2" style="margin-top:8px"><button class="btn alt" id="ex">تصدير</button><button class="btn alt" id="im">استيراد</button></div><input type="file" id="f" accept=".json" hidden>
  ${S.products.length||S.sales.length?'':'<button class="btn full" id="demo" style="margin-top:8px">تحميل بيانات تجريبية</button>'}</div>`;
  $('#main').onclick=e=>{const id=e.target.id;
    if(id==='ex'){const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([JSON.stringify(S)],{type:'application/json'}));a.download='backup-'+d+'.json';a.click()}
    if(id==='im')$('#f').click();if(id==='demo')demo()};
  const f=$('#f');if(f)f.onchange=()=>{const r=new FileReader();r.onload=()=>{try{const x=JSON.parse(r.result);if(!x.products)throw 0;S=x;save();toast('تم الاستيراد');render()}catch(e){toast('ملف غير صالح')}};r.readAsText(f.files[0])};
}
function demo(){
  [['غرفة نوم 6 قطع','غرف نوم',32000,5],['أنتريه ركنة','أنتريهات',24500,4],['مرتبة طبية 160','مراتب',6800,12],['طقم مطبخ','تجهيزات عروسة',9500,8],['ثلاجة 14 قدم','أجهزة',17000,3]].forEach(a=>S.products.push({id:uid(),name:a[0],cat:a[1],price:a[2],stock:a[3]}));
  S.customers.push({id:uid(),name:'أحمد محمود',phone:'01001234567',addr:''});save();render();toast('تم تحميل بيانات تجريبية')}

if('serviceWorker' in navigator&&location.protocol!=='file:')navigator.serviceWorker.register('sw.js').catch(()=>{});
render();


/* ---------- الباركود ---------- */
function findByCode(code){code=String(code).trim();return S.products.find(p=>p.barcode===code)||(code.length===13&&code[0]==='0'?S.products.find(p=>p.barcode===code.slice(1)):null)||(code.length===12?S.products.find(p=>p.barcode==='0'+code):null)}
function addByCode(code){
  const p=findByCode(code);
  if(!p){open(`<h2>باركود جديد</h2><div class="mut" dir="ltr" style="text-align:center;font-size:20px;margin:8px 0">${esc(code)}</div><div class="mut" style="text-align:center">المنتج ده لسه مش مسجل</div><button class="btn full" id="nw" style="margin-top:12px">+ تسجيل المنتج (الاسم والسعر)</button><button class="btn alt full" id="cn" style="margin-top:8px">إلغاء</button>`,el=>{el.querySelector('#cn').onclick=close;el.querySelector('#nw').onclick=()=>prodForm(null,code)});return}
  if(p.stock<=0){toast('نفد من المخزون: '+p.name);return}
  const l=cart.find(l=>l.pid===p.id);
  if(l){if(l.qty<p.stock)l.qty++;else return toast('وصلت لأقصى كمية متاحة')}else cart.push({pid:p.id,name:p.name,price:p.price,qty:1});
  toast('اتضاف: '+p.name);if(tab==='sell')vSell();
}
function snap(el){return{n:el.querySelector('#n').value,c:el.querySelector('#c').value,pr:el.querySelector('#pr').value,st:el.querySelector('#st').value,bc:el.querySelector('#bc').value}}
function prodForm2(id,k,code){prodForm(id);const el=$('#sheet');el.querySelector('#n').value=k.n;el.querySelector('#c').value=k.c;el.querySelector('#pr').value=k.pr;el.querySelector('#st').value=k.st;el.querySelector('#bc').value=code||k.bc}
const loaded={};
function loadScript(src){return loaded[src]||(loaded[src]=new Promise((res,rej)=>{const s=document.createElement('script');s.src=src;s.onload=res;s.onerror=()=>{delete loaded[src];rej()};document.head.appendChild(s)}))}
async function loadZX(){if(window.ZXing)return;if(!loaded.zx)loaded.zx=(async()=>{const [a,b]=await Promise.all(['lib/zxing.a.txt','lib/zxing.b.txt'].map(u=>fetch(u).then(r=>{if(!r.ok)throw 0;return r.text().then(t=>t.replace(/\n$/,''))})));const u=URL.createObjectURL(new Blob([a+b],{type:'text/javascript'}));await loadScript(u)})().catch(e=>{delete loaded.zx;throw e});await loaded.zx}
let scanStop=null;
function stopScan(){if(scanStop){try{scanStop()}catch(e){}scanStop=null}}
const _close=close;close=function(){stopScan();_close()};
function scanSheet(onCode,onCancel){
  let done=false;
  open(`<h2>مسح باركود</h2><div class="scanbox"><video id="vid" playsinline muted autoplay></video><div class="scanline"></div></div><div class="mut" id="smsg" style="text-align:center;margin:6px 0">وجّه الكاميرا ناحية الباركود</div>
  <div class="row"><input id="man" class="grow" inputmode="numeric" dir="ltr" placeholder="أو اكتب رقم الباركود / استخدم جهاز قراءة"><button class="btn sm" id="mok">تأكيد</button></div>
  <button class="btn alt full" id="cn" style="margin-top:8px">إغلاق</button>`,el=>{
    const finish=code=>{if(done)return;done=true;close();if(code!=null)onCode(code);else onCancel&&onCancel()};
    el.querySelector('#cn').onclick=()=>finish(null);
    el.querySelector('#mok').onclick=()=>{const v=el.querySelector('#man').value.trim();if(v)finish(v)};
    el.querySelector('#man').onkeydown=e=>{if(e.key==='Enter'){e.preventDefault();el.querySelector('#mok').click()}};
    startScan(el.querySelector('#vid'),code=>{if(navigator.vibrate)navigator.vibrate(60);finish(code)},m=>{const e=el.querySelector('#smsg');if(e)e.textContent=m});
  });
}
async function startScan(video,found,msg){
  if(!navigator.mediaDevices||!navigator.mediaDevices.getUserMedia)return msg('الكاميرا مش متاحة هنا. اكتب الرقم بإيدك');
  let stream;
  try{stream=await navigator.mediaDevices.getUserMedia({video:{facingMode:{ideal:'environment'},width:{ideal:1280},height:{ideal:720}},audio:false})}
  catch(e){return msg('مفيش إذن للكاميرا. فعّله من إعدادات المتصفح أو اكتب الرقم بإيدك')}
  let alive=true;scanStop=()=>{alive=false;stream.getTracks().forEach(t=>t.stop());video.srcObject=null};
  video.srcObject=stream;try{await video.play()}catch(e){}
  try{
    let det=null;
    if('BarcodeDetector' in window){try{det=new BarcodeDetector({formats:['ean_13','ean_8','upc_a','upc_e','code_128','code_39','itf']})}catch(e){det=null}}
    if(det){
      (async function loop(){while(alive){try{const r=await det.detect(video);if(r.length&&alive){alive=false;return found(r[0].rawValue)}}catch(e){}await new Promise(r=>setTimeout(r,120))}})();
    }else{
      await loadZX();
      const Z=window.ZXing;const hints=new Map();
      hints.set(Z.DecodeHintType.POSSIBLE_FORMATS,[Z.BarcodeFormat.EAN_13,Z.BarcodeFormat.EAN_8,Z.BarcodeFormat.UPC_A,Z.BarcodeFormat.UPC_E,Z.BarcodeFormat.CODE_128,Z.BarcodeFormat.CODE_39,Z.BarcodeFormat.ITF]);
      hints.set(Z.DecodeHintType.TRY_HARDER,true);
      const reader=new Z.MultiFormatReader();reader.setHints(hints);
      const cv=document.createElement('canvas');const cx=cv.getContext('2d',{willReadFrequently:true});
      (async function loop(){while(alive){
        if(video.videoWidth){
          const w=video.videoWidth,h=video.videoHeight;cv.width=w;cv.height=h;cx.drawImage(video,0,0,w,h);
          try{const px=cx.getImageData(0,0,w,h).data;const g=new Uint8ClampedArray(w*h);for(let i=0,j=0;j<g.length;i+=4,j++)g[j]=(px[i]*77+px[i+1]*150+px[i+2]*29)>>8;const lum=new Z.RGBLuminanceSource(g,w,h);
            const r=reader.decodeWithState(new Z.BinaryBitmap(new Z.HybridBinarizer(lum)));if(r&&alive){alive=false;return found(r.getText())}}catch(e){}
        }
        await new Promise(r=>setTimeout(r,90));
      }})();
    }
  }catch(e){msg('تعذر تشغيل القارئ. اكتب الرقم بإيدك')}
}
