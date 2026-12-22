const{createClient}=window.supabase;const XLSX=window.XLSX; // bibliotecas locais, em libs/
const SB_URL='https://liyvselfbeuosdcifybp.supabase.co';
const SB_KEY='sb_publishable_ALciIAXd79y_flcDKvsgzA_t84qYiXz';
const FN_URL=SB_URL+'/functions/v1/gemini';
let CATS=['Outros'];
const PAY_METHODS=['Conta Corrente','Cartão de Crédito','Boleto','Conta','Dinheiro','Acerto','Outro'];
// Conta: conta mensal paga por Pix ou boleto — no Painel segue o MÊS DO PAGAMENTO (a fatura do mês M reúne as Contas pagas no próprio mês M)
function ehConta(t){return (t&&t.payment_method)==='Conta';}
// Acerto: outra pessoa pagou o total e você a reembolsa pela sua parte. A transação é interna e a divisão é negativa (o que você deve a ela)
function ehAcerto(t){return (t&&t.payment_method)==='Acerto';}
const sb=createClient(SB_URL,SB_KEY);
const $=id=>document.getElementById(id);
// ===== ações da tela =====
// O HTML não carrega código: data-click="acao(args)" só chama o que está nesta lista (a política de segurança bloqueia onclick="").
const ACOES=new Set(['acertoCriarDespesa','acertoLinkTx','acertoLinkTxConfirm','delTx','descartarAcertoEmail','editTxDate','editTxValue','exportAcerto','fcMesAtual','fcMesShift','fcRejectSug','fcToggle','fixedCheckEdit','fixedCheckPay','fixedCheckSkip','fixedCheckUndo','fixedEncerrar','fixedLinkConfirm','fixedLinkOpen','linkSplit','linkSplitAll','loteAplicar','loteLimpar','loteValidar','loteVincular','openLinkSplit','openSplit','provDel','quitarSplit','recalcAcerto','restoreAudit','saveTxContas','splitFrac','txRowClick','unlinkAllFromTx','unlinkSplit','usarAcertoEmail','validateTx']);
const LOCAIS={removerLinha:el=>el.parentElement.remove(),fecharModal:id=>$(id).classList.add('hidden'),parar:()=>{}};
function executarAcao(txt,el,ev){
const m=/^(\w+)\((.*)\)$/.exec(txt||'');if(!m)return;
const fn=LOCAIS[m[1]]||(ACOES.has(m[1])?window[m[1]]:null);if(!fn)return;
fn(...(m[2].trim()?m[2].split(',').map(a=>{a=a.trim();return a==='this'?el:a==='event'?ev:a==='true'?true:/^'.*'$/.test(a)?a.slice(1,-1):Number(a);}):[]));
}
document.addEventListener('click',ev=>{
const alvos=[];
for(let el=ev.target;el&&el.dataset;el=el.parentElement)if(el.dataset.click){alvos.push(el);if(el.dataset.click==='parar()')break;}
alvos.forEach(el=>executarAcao(el.dataset.click,el,ev)); // de dentro para fora, como o navegador faria
});
['input','change'].forEach(t=>document.addEventListener(t,ev=>{const el=ev.target.closest?.('[data-'+t+']');if(el)executarAcao(el.dataset[t],el,ev);}));
$('modal-txdetail').onclick=ev=>{if(ev.target===ev.currentTarget)ev.currentTarget.classList.add('hidden');};
document.querySelectorAll('link[media=print]').forEach(l=>{l.media='all';});
if(window.top!==window.self)document.body.textContent=''; // não abre dentro de outro site
// ===== células de cálculo estilo Excel (=0,3*V · =SOMA(10;5) · =ARRED(100/3;2)) =====
function calcExcel(raw, base){
let e=String(raw||'').trim();
if(!e.startsWith('='))return null;
e=e.slice(1);
if(!e||e.length>120)throw new Error('fórmula inválida');
e=e.replace(/(\d),(?=\d)/g,'$1.').replace(/;/g,',');
e=e.replace(/(\d+(?:\.\d+)?)\s*%/g,'($1/100)');
e=e.replace(/\^/g,'@P');
const MAP=[[/(SOMA|SUM)\s*\(/gi,0],[/(M[EÉ]DIA|AVERAGE)\s*\(/gi,1],[/(ARRED|ROUND)\s*\(/gi,2],[/(M[AÁ]X(?:IMO)?|MAX)\s*\(/gi,3],[/(M[IÍ]N(?:IMO)?|MIN)\s*\(/gi,4],[/ABS\s*\(/gi,5],[/(RAIZ|SQRT)\s*\(/gi,6],[/(POT[EÊ]NCIA|POWER)\s*\(/gi,7]];
for(const[rx,i]of MAP)e=e.replace(rx,'@'+i+'(');
e=e.replace(/\b(?:VALOR|V)\b/gi,'@V');
const probe=e.replace(/@[PV0-9]/g,'');
if(/[A-Za-zÀ-ú]/.test(probe))throw new Error('função não reconhecida');
if(!/^[0-9+\-*/().,\s@PV]+$/.test(e))throw new Error('caracteres inválidos');
// interpretador próprio: nada de texto virando código
const F=[(...a)=>a.reduce((s,x)=>s+x,0),(...a)=>a.length?a.reduce((s,x)=>s+x,0)/a.length:0,(x,n=0)=>Math.round(x*Math.pow(10,n))/Math.pow(10,n),Math.max,Math.min,Math.abs,Math.sqrt,Math.pow];
const tk=e.match(/\d+\.?\d*|\.\d+|@P|@V|@\d|\*\*|[-+*/(),]/g)||[];
if(tk.join('')!==e.replace(/\s+/g,''))throw new Error('caracteres inválidos');
let p=0;
const falta=()=>{throw new Error('fórmula incompleta');};
const exige=x=>{if(tk[p++]!==x)falta();};
const soma=()=>{let v=prod();while(tk[p]==='+'||tk[p]==='-')v=tk[p++]==='+'?v+prod():v-prod();return v;};
const prod=()=>{let v=pot();while(tk[p]==='*'||tk[p]==='/')v=tk[p++]==='*'?v*pot():v/pot();return v;};
const pot=()=>{const v=sinal();if(tk[p]==='@P'||tk[p]==='**'){p++;return Math.pow(v,pot());}return v;};
const sinal=()=>tk[p]==='-'?(p++,-sinal()):tk[p]==='+'?(p++,sinal()):atomo();
const atomo=()=>{
const t=tk[p++];if(t===undefined)falta();
if(t==='@V')return Number(base)||0;
if(t==='('){const v=soma();exige(')');return v;}
if(/^@\d$/.test(t)){exige('(');const a=[];if(tk[p]!==')'){a.push(soma());while(tk[p]===','){p++;a.push(soma());}}exige(')');return F[Number(t[1])](...a);}
if(/^[\d.]/.test(t))return Number(t);
falta();
};
const r=soma();
if(p!==tk.length)falta();
if(typeof r!=='number'||!isFinite(r))throw new Error('resultado inválido');
return r;
}
document.addEventListener('change',e=>{
const el=e.target;
if(!el||el.tagName!=='INPUT'||el.getAttribute('inputmode')!=='decimal')return;
const v=(el.value||'').trim();
if(v.startsWith('=')){
try{
let base=Number(el.dataset.base||el.closest('[data-base]')?.dataset.base||0);
// lançamento manual: V é o valor digitado no campo Valor do formulário
if(!base&&el.closest('#split-fields'))base=Number(String(document.getElementById('f-valor')?.value||'').replace(',','.'))||0;
const r=calcExcel(v,base);
el.value=(Math.round(r*100)/100).toFixed(2);
el.dataset.formula=v; // histórico da fórmula: focar no campo traz ela de volta pra edição
el.title='ƒ '+v;
}catch(err){alert('Fórmula inválida: '+err.message+'\nExemplos: =0,3*V · =SOMA(10;5) · =130/3');el.focus();}
}else{
if(/^-?\d+,\d+$/.test(v))el.value=v.replace(',','.'); // vírgula decimal digitada vira ponto
delete el.dataset.formula;el.removeAttribute('title'); // valor digitado à mão substitui a fórmula
}
},true);
document.addEventListener('focusin',e=>{
const el=e.target;
if(el&&el.tagName==='INPUT'&&el.dataset&&el.dataset.formula){
el.value=el.dataset.formula;
setTimeout(()=>{try{el.select();}catch(_){}} ,0);
}
},true);
const fmt=n=>'R$ '+Number(n).toLocaleString('pt-BR',{minimumFractionDigits:2});
const hoje=()=>new Date().toISOString().slice(0,10);
let TX=[],GOALS={},FC=[],INC=[],PEOPLE=[],SPLITS={},AUDIT=[],PENDING=[],INVESTMENTS=[],BILLS=[],SNAPSHOTS=[],ACERTO_EMAILS=[],FIXED_CHECKS=[],INVEST_INCOMES=[],INVEST_PLAN=null,SUG_REJECTS=[],LINKS={},CDI_PROMISE=null,SHOW_INACTIVE_INV=false,form={type:'expense',category:'Outros',nature:'variavel'};
function freshFilters(){return{desc:'',date:{from:'',to:''},value:{min:'',max:''},saldo:{min:'',max:''},type:new Set(),nature:new Set(),category:new Set(),payment_method:new Set(),split:'',internal:'',account:''};}
let FILTERS=freshFilters();
const SEL={tx:new Set(),val:new Set()}; // seleção em lote: Painel e Validação
let SORT={key:'date',dir:'desc'};
let FC_MONTH=null;
const MESES_PT=['Janeiro','Fevereiro','Março','Abril','Maio','Junho','Julho','Agosto','Setembro','Outubro','Novembro','Dezembro'];
function mesDe(dateStr){
const[y,m]=dateStr.split('-').map(Number);
const last=new Date(y,m,0).getDate();
return{from:`${y}-${String(m).padStart(2,'0')}-01`,to:`${y}-${String(m).padStart(2,'0')}-${String(last).padStart(2,'0')}`,label:MESES_PT[m-1]+'/'+y};
}
// compras no CARTÃO pertencem ao mês do pagamento da fatura: ciclo 11/(M-1) → 10/M
function fcJanelaCartao(mesFrom){
const[y,m]=mesFrom.split('-').map(Number);
const fy=m===1?y-1:y,fm=m===1?12:m-1;
return{from:`${fy}-${String(fm).padStart(2,'0')}-11`,to:`${mesFrom.slice(0,8)}10`};
}
function ehTxCartao(t){return t.source==='cartao_sync'||t.source==='fatura_email'||/cart[aã]o|bandeirado/i.test(t.payment_method||'');}
function shiftMes(fromStr,n){
const[y,m]=fromStr.split('-').map(Number);
const d=new Date(y,(m-1)+n,1);
return mesDe(`${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-01`);
}
let FC_PERIOD=null;
let CURRENT_MTX=[];
function hasActiveFilters(){
return !!(FILTERS.desc||FILTERS.date.from||FILTERS.date.to||FILTERS.value.min!==''||FILTERS.value.max!==''||FILTERS.saldo.min!==''||FILTERS.saldo.max!==''||FILTERS.type.size||FILTERS.nature.size||FILTERS.category.size||FILTERS.payment_method.size||FILTERS.split||FILTERS.internal||FILTERS.account);
}
function applyFilters(rows){
return rows.filter(t=>{
if(FILTERS.desc&&!(t.desc||'').toLowerCase().includes(FILTERS.desc.toLowerCase()))return false;
if(FILTERS.date.from&&(t.date||'')<FILTERS.date.from)return false;
if(FILTERS.date.to&&(t.date||'')>FILTERS.date.to)return false;
const val=Number(t.value)||0;
if(FILTERS.value.min!==''&&val<Number(FILTERS.value.min))return false;
if(FILTERS.value.max!==''&&val>Number(FILTERS.value.max))return false;
const sal=saldoOf(t);
if(FILTERS.saldo.min!==''&&sal<Number(FILTERS.saldo.min))return false;
if(FILTERS.saldo.max!==''&&sal>Number(FILTERS.saldo.max))return false;
if(FILTERS.type.size&&!FILTERS.type.has(t.type))return false;
if(FILTERS.nature.size&&!FILTERS.nature.has(t.nature||'variavel'))return false;
if(FILTERS.category.size&&!FILTERS.category.has(t.category))return false;
if(FILTERS.payment_method.size&&!FILTERS.payment_method.has(t.payment_method||''))return false;
if(FILTERS.split){const sp=SPLITS[t.id]||[];if(FILTERS.split==='none'){if(sp.length)return false;}else if(!sp.some(s=>s.person_id===FILTERS.split))return false;}
if(FILTERS.internal==='hide'&&t.internal)return false;
if(FILTERS.internal==='only'&&!t.internal)return false;
if(FILTERS.account){const co=contaOrigem(t),cd=contaDestino(t);if(FILTERS.account==='none'){if(co||cd)return false;}else if(co!==FILTERS.account&&cd!==FILTERS.account)return false;}
return true;
});
}
function sortVal(t,key){
if(key==='saldo')return saldoOf(t);
if(key==='value')return Number(t.value)||0;
if(key==='type')return t.type==='income'?'Receita':'Despesa';
if(key==='nature')return t.nature==='fixa'?'Fixa':'Variável';
return t[key]||'';
}
function applySort(rows){
const{key,dir}=SORT,mul=dir==='asc'?1:-1;
return rows.slice().sort((a,b)=>{
const av=sortVal(a,key),bv=sortVal(b,key);
if(av<bv)return -1*mul;if(av>bv)return 1*mul;
// desempate estável: horário de registro (created_at) e, por fim, id — a ordem nunca muda entre atualizações
const ac=a.created_at||'',bc=b.created_at||'';
if(ac<bc)return -1*mul;if(ac>bc)return 1*mul;
return (a.id||'')<(b.id||'')?-1:1;
});
}
const COL_TYPE={date:'date',desc:'text',value:'number',saldo:'number',type:'enum',nature:'enum',category:'enum',payment_method:'enum'};
const ENUM_OPTS={
type:()=>[['expense','Despesa'],['income','Receita']],
nature:()=>[['fixa','Fixa'],['variavel','Variável']],
category:()=>CATS.map(c=>[c,c]),
payment_method:()=>{const vals=[...new Set(CURRENT_MTX.map(t=>t.payment_method||'').filter(v=>v!==''))].sort((a,b)=>a.localeCompare(b,'pt-BR'));return vals.map(v=>[v,v]);},
};
function closeColPopup(){$('col-filter-popup').classList.add('hidden');}
function openColPopup(colKey,anchor){
const pop=$('col-filter-popup');
const type=COL_TYPE[colKey];
let html=`<div style="display:flex;gap:6px;margin-bottom:8px">
<button class="btn-sm" data-sort="${colKey}" data-dir="asc" style="flex:1">▲ Menor/A-Z</button>
<button class="btn-sm" data-sort="${colKey}" data-dir="desc" style="flex:1">▼ Maior/Z-A</button>
</div>`;
if(type==='text'){
html+=`<div class="label" style="margin-top:0">Contém</div><input id="popup-desc-input" placeholder="Texto..." value="${(FILTERS.desc||'').replace(/"/g,'&quot;')}" style="margin-top:2px">`;
}else if(type==='date'){
html+=`<div class="label" style="margin-top:0">De</div><input id="popup-date-from" type="date" value="${FILTERS.date.from}" style="margin-top:2px">
<div class="label" style="margin-top:8px">Até</div><input id="popup-date-to" type="date" value="${FILTERS.date.to}" style="margin-top:2px">`;
}else if(type==='number'){
html+=`<div class="label" style="margin-top:0">Mínimo</div><input id="popup-num-min" inputmode="decimal" value="${FILTERS[colKey].min}" style="margin-top:2px">
<div class="label" style="margin-top:8px">Máximo</div><input id="popup-num-max" inputmode="decimal" value="${FILTERS[colKey].max}" style="margin-top:2px">`;
}else if(type==='enum'){
const opts=ENUM_OPTS[colKey]();
const set=FILTERS[colKey];
html+=`<div style="max-height:220px;overflow-y:auto;margin-top:4px">`+
(opts.length?opts.map(([v,l])=>`<label style="display:flex;align-items:center;gap:6px;padding:4px 0;font-size:12px"><input type="checkbox" class="popup-chk" data-col="${colKey}" data-val="${v.replace(/"/g,'&quot;')}" ${set.has(v)?'checked':''} style="width:auto;margin-top:0">${escH(l)}</label>`).join(''):'<div class="msg">Sem valores neste período.</div>')
+`</div>`;
}
html+=`<div class="row" style="margin-top:8px;gap:6px">
<button class="btn-sm" id="popup-clear">Limpar</button>
<button class="btn-sm" id="popup-close" style="border-color:var(--gold);color:var(--gold)">Fechar</button>
</div>`;
pop.innerHTML=html;
const r=anchor.getBoundingClientRect();
pop.style.left=Math.max(6,Math.min(r.left,window.innerWidth-236))+'px';
pop.style.top=(r.bottom+4)+'px';
pop.classList.remove('hidden');
pop.querySelectorAll('[data-sort]').forEach(b=>b.onclick=()=>{SORT={key:b.dataset.sort,dir:b.dataset.dir};closeColPopup();render();});
if(type==='text'){const inp=pop.querySelector('#popup-desc-input');inp.oninput=()=>{FILTERS.desc=inp.value;render();};}
if(type==='date'){
const f=pop.querySelector('#popup-date-from'),t2=pop.querySelector('#popup-date-to');
f.onchange=()=>{FILTERS.date.from=f.value;render();};
t2.onchange=()=>{FILTERS.date.to=t2.value;render();};
}
if(type==='number'){
const mn=pop.querySelector('#popup-num-min'),mx=pop.querySelector('#popup-num-max');
mn.oninput=()=>{FILTERS[colKey].min=mn.value;render();};
mx.oninput=()=>{FILTERS[colKey].max=mx.value;render();};
}
if(type==='enum'){
pop.querySelectorAll('.popup-chk').forEach(c=>c.onchange=()=>{
if(c.checked)FILTERS[c.dataset.col].add(c.dataset.val);else FILTERS[c.dataset.col].delete(c.dataset.val);
render();
});
}
pop.querySelector('#popup-clear').onclick=()=>{
if(type==='text')FILTERS.desc='';
else if(type==='date')FILTERS.date={from:'',to:''};
else if(type==='number')FILTERS[colKey]={min:'',max:''};
else if(type==='enum')FILTERS[colKey].clear();
closeColPopup();render();
};
pop.querySelector('#popup-close').onclick=closeColPopup;
}
document.addEventListener('click',e=>{
const th=e.target.closest('.th-filter-cell');
if(th){e.stopPropagation();openColPopup(th.dataset.col,th);return;}
if(!e.target.closest('#col-filter-popup'))closeColPopup();
});
$('btn-clear-filters').onclick=()=>{FILTERS=freshFilters();closeColPopup();render();};
$('btn-open-lancar').onclick=()=>$('modal-lancar').classList.remove('hidden');
$('btn-close-lancar').onclick=()=>$('modal-lancar').classList.add('hidden');
$('btn-toggle-inv-inactive').onclick=()=>{SHOW_INACTIVE_INV=!SHOW_INACTIVE_INV;$('btn-toggle-inv-inactive').textContent=SHOW_INACTIVE_INV?'Ocultar resgatados':'Mostrar resgatados';renderInvestments();};
const CYCLE=11;
// ===== ciclos por cartão =====
// start = dia em que começa a janela de compras do cartão (a fatura fecha no dia anterior):
// BTG fecha dia 11 com compras até o dia 10 (janela 11→10); C6 fecha dia 09 com compras até o dia 08 (janela 09→08)
const CARD_CYCLES=[{key:'C6',nome:'C6 (Bandeirado)',match:/bandeirado|\bc6\b/i,start:9},{key:'BTG',nome:'BTG',match:/btg/i,start:11}];
const CARD_PADRAO={key:'BTG',start:11};
let CYCLE_REFS={}; // 'YYYY-MM-01' (mês da fatura) -> chave do cartão de referência
const __CICLO_MEMO=new Map();
function isoD(x){return new Date(x.getTime()-x.getTimezoneOffset()*60000).toISOString().slice(0,10);}
function addDiasStr(s,n){const d=new Date(s+'T12:00:00');d.setDate(d.getDate()+n);return isoD(d);}
function mesKeyShift(mes,n){const[y,m]=mes.split('-').map(Number);const d=new Date(y,m-1+n,1,12);return isoD(d).slice(0,8)+'01';}
function cartaoPorNome(txt){return CARD_CYCLES.find(c=>c.match.test(txt||''))||null;}
function cartaoDaTx(t){if(!ehTxCartao(t))return null;return cartaoPorNome(t.payment_method)||CARD_PADRAO;}
function cartaoPorKey(k){return CARD_CYCLES.find(c=>c.key===k)||CARD_PADRAO;}
// janela de compras de um cartão para a fatura do mês M: start/(M-1) → (start-1)/M
function janelaCartaoMes(mes,start){const prev=mesKeyShift(mes,-1);return{from:prev.slice(0,8)+String(start).padStart(2,'0'),to:addDiasStr(mes.slice(0,8)+String(start).padStart(2,'0'),-1)};}
// mês da fatura em que cai uma compra feita na data, num cartão com esse start
function mesFaturaCartao(date,start){const d=Number(date.slice(8,10));const m=date.slice(0,8)+'01';return d>=start?mesKeyShift(m,1):m;}
// cartão de referência do ciclo: o escolhido pra ele ou o último escolhido antes (padrão BTG)
function refDoMes(mes){let k=null,best='';for(const[m,c]of Object.entries(CYCLE_REFS)){if(m<=mes&&m>best){best=m;k=c;}}return k||'BTG';}
// janela das transações fora do cartão: começa no dia seguinte ao fim do ciclo anterior e vai até o fim da janela do cartão de referência
function periodoDoMes(mes){
const ref=refDoMes(mes);
const to=janelaCartaoMes(mes,cartaoPorKey(ref).start).to;
const prevTo=janelaCartaoMes(mesKeyShift(mes,-1),cartaoPorKey(refDoMes(mesKeyShift(mes,-1))).start).to;
return{mes,ref,from:addDiasStr(prevTo,1),to,custom:false};
}
function mesDaData(date){const m=date.slice(0,8)+'01';for(const k of[0,1,-1,2]){const c=mesKeyShift(m,k);const p=periodoDoMes(c);if(date>=p.from&&date<=p.to)return c;}return m;}
// mês (ciclo) a que a transação pertence: compra no cartão segue o ciclo do próprio cartão; o resto segue a janela do ciclo
function mesDaTx(t,dateOverride){
const date=dateOverride||t.date;if(!date)return null;
const conta=ehConta(t);
const c=conta?null:cartaoDaTx(t);
const key=date+'|'+(conta?'conta':(c?c.start:'x'));
if(__CICLO_MEMO.has(key))return __CICLO_MEMO.get(key);
const r=conta?date.slice(0,8)+'01':(c?mesFaturaCartao(date,c.start):mesDaData(date));
__CICLO_MEMO.set(key,r);return r;
}
// dias desde o início da janela própria da transação (pra comparar "mesmo ponto" entre ciclos)
function offsetNoCiclo(t,mes){const c=ehConta(t)?null:cartaoDaTx(t);const ini=ehConta(t)?mes:(c?janelaCartaoMes(mes,c.start).from:periodoDoMes(mes).from);return Math.round((new Date(t.date+'T12:00:00')-new Date(ini+'T12:00:00'))/86400000);}
function noPeriodo(t,P){P=P||PERIOD;if(P.custom)return (t.date||'')>=P.from&&(t.date||'')<=P.to;return mesDaTx(t)===P.mes;}
function cicloAtual(){return periodoDoMes(mesDaData(isoD(new Date())));}
const MES_ABR=['jan','fev','mar','abr','mai','jun','jul','ago','set','out','nov','dez'];
function rotuloMes(mes){return 'fatura '+MES_ABR[Number(mes.slice(5,7))-1]+'/'+mes.slice(2,4);}
function ddmm(s){return s.split('-').reverse().join('/').slice(0,5);}
let PERIOD=cicloAtual();
let MY_ROLE='member';
async function boot(){const{data:{session}}=await sb.auth.getSession();if(session)showApp();else showLogin();}
function showLogin(){$('view-login').classList.remove('hidden');$('view-app').classList.add('hidden');}
function applyRoleUI(){
const ownerOnly=document.querySelectorAll('.owner-only');
ownerOnly.forEach(el=>el.classList.toggle('hidden',MY_ROLE!=='owner'));
if(MY_ROLE!=='owner'){
['validacao','gestao'].forEach(t=>document.querySelector(`.tab[data-tab="${t}"]`).classList.add('hidden'));
if(document.querySelector('.tab.on[data-tab="validacao"]')||document.querySelector('.tab.on[data-tab="gestao"]')){
document.querySelector('.tab[data-tab="painel"]').click();
}
}
}
async function showApp(){
$('view-login').classList.add('hidden');$('view-app').classList.remove('hidden');
const{data:{session}}=await sb.auth.getSession();
if(session){
const{data:profile}=await sb.from('profiles').select('role').eq('id',session.user.id).single();
MY_ROLE=profile?.role||'member';
if(profile&&!['owner','member'].includes(profile.role)){ // conta criada sem convite: o banco também não entrega nada a ela
await sb.auth.signOut();showLogin();$('login-msg').textContent='Esta conta ainda não foi liberada pelo proprietário.';return;
}
}
applyRoleUI();
await load();doSync();
startAutoRefresh();
}
let AUTO_REFRESH_TIMER=null;
function startAutoRefresh(){
if(AUTO_REFRESH_TIMER)clearInterval(AUTO_REFRESH_TIMER);
// Só relê o nosso banco (leve, sem chamar a Pluggy) — os dados novos já chegam sozinhos via webhook.
AUTO_REFRESH_TIMER=setInterval(()=>{if(document.visibilityState==='visible')load();},5*60*1000);
document.addEventListener('visibilitychange',()=>{
if(document.visibilityState==='visible'&&!$('view-app').classList.contains('hidden'))load();
});
}
$('btn-login').onclick=async()=>{$('login-msg').textContent='Entrando…';const{error}=await sb.auth.signInWithPassword({email:$('login-email').value.trim(),password:$('login-pass').value});if(error){$('login-msg').textContent='E-mail ou senha incorretos.';return;}showApp();};
$('btn-logout').onclick=async()=>{await sb.auth.signOut();location.reload();};
$('btn-refresh').onclick=()=>{PERIOD=cicloAtual();render();};
async function doSync(){
const ss=$('sync-status');ss.classList.remove('hidden');ss.textContent='Sincronizando com Open Finance...';
$('btn-sync').disabled=true;
try{
const{data:{session}}=await sb.auth.getSession();
const res=await fetch(SB_URL+'/functions/v1/pluggy-sync',{method:'POST',headers:{'Content-Type':'application/json','Authorization':'Bearer '+session.access_token},body:'{}'});
const data=await res.json();
if(data.ok){ss.innerHTML='<span class="green">✓ '+data.totalNew+' novas transações</span><br>'+data.details.map(escH).join('<br>');await load();}
else{ss.innerHTML='<span class="red">Erro: '+escH(data.error||'desconhecido')+'</span>';}
}catch(e){ss.innerHTML='<span class="red">Falha: '+escH(e.message)+'</span>';}
$('btn-sync').disabled=false;
setTimeout(()=>ss.classList.add('hidden'),15000);
}
$('btn-sync').onclick=doSync;
async function load(){
const[t,g,f,ic,p,sp,c,au,inv,bl,snp,ace,fck,pin,ipl,fsr,prf,spp]=await Promise.all([
sb.from('transactions').select('*').order('date',{ascending:false}).order('created_at',{ascending:false}).limit(3000),
sb.from('goals').select('*'),
sb.from('forecasts').select('*'),
sb.from('income_forecasts').select('*'),
sb.from('people').select('*'),
sb.from('transaction_splits').select('*,people(name)'),
sb.from('categories').select('*').order('name'),
sb.from('audit_log').select('*,transactions(desc,date,value,type,category,payment_method)').order('created_at',{ascending:false}).limit(300),
sb.from('investments').select('*').order('balance',{ascending:false}),
sb.from('credit_card_bills').select('*').order('due_date',{ascending:false}),
sb.from('investment_snapshots').select('*').order('snap_date'),
sb.from('acerto_emails').select('*').order('email_date',{ascending:false}),
sb.from('fixed_checks').select('*'),
sb.from('investment_incomes').select('*').order('date',{ascending:false}),
sb.from('invest_plan').select('*').limit(1),
sb.from('fixed_suggestion_rejects').select('*'),
sb.from('period_refs').select('*'),
sb.from('split_payments').select('*'),
]);
TX=t.data||[];GOALS={};(g.data||[]).forEach(x=>GOALS[x.category]=Number(x.amount));
FC=f.data||[];INC=ic.data||[];PEOPLE=p.data||[];
CATS=(c.data||[]).map(x=>x.name);if(!CATS.length)CATS=['Outros'];
AUDIT=au.data||[];
INVESTMENTS=inv.data||[];
BILLS=bl.data||[];
SNAPSHOTS=snp.data||[];
ACERTO_EMAILS=ace.data||[];
FIXED_CHECKS=fck.data||[];
INVEST_INCOMES=pin.data||[];
INVEST_PLAN=(ipl.data&&ipl.data[0])||null;
SUG_REJECTS=fsr.data||[];
CYCLE_REFS={};(prf.data||[]).forEach(r=>{CYCLE_REFS[r.mes]=r.cartao;});__CICLO_MEMO.clear();
if(!PERIOD.custom)PERIOD=periodoDoMes(PERIOD.mes);
await checarRefCicloNovo();
PENDING=TX.filter(t=>!t.deleted&&t.validated===false);
const vc=$('val-count');if(PENDING.length&&MY_ROLE==='owner'){vc.textContent=PENDING.length;vc.classList.remove('hidden');}else{vc.classList.add('hidden');}
SPLITS={};(sp.data||[]).forEach(s=>{if(!SPLITS[s.transaction_id])SPLITS[s.transaction_id]=[];SPLITS[s.transaction_id].push(s);});
montarVinculos(spp.data||[]);
renderCatChips();
render();
loadChatHistory();
}
function renderCatChips(){
$('f-cat').innerHTML=CATS.map(c=>`<button class="chip ${c===form.category?'on':''}" data-v="${escH(c)}">${escH(c)}</button>`).join('');
}
function render(){
$('p-de').value=PERIOD.from;$('p-ate').value=PERIOD.to;
$('periodo').textContent='PERÍODO '+PERIOD.from.split('-').reverse().join('/')+' → '+PERIOD.to.split('-').reverse().join('/')+(PERIOD.custom?' (datas livres)':' · '+rotuloMes(PERIOD.mes)+' · ref. '+cartaoPorKey(PERIOD.ref).key);
renderPeriodRef();
const mtx=TX.filter(t=>!t.deleted&&t.validated!==false&&noPeriodo(t));
CURRENT_MTX=mtx;
// filtro por divisão (pessoa)
const fs=$('f-split');
if(fs){fs.innerHTML='<option value="">Todas</option><option value="none"'+(FILTERS.split==='none'?' selected':'')+'>Sem divisão</option>'+PEOPLE.map(p=>`<option value="${p.id}"${FILTERS.split===p.id?' selected':''}>${escH(p.name)}</option>`).join('');fs.onchange=()=>{FILTERS.split=fs.value;render();};}
const fi=$('f-internal');
if(fi){fi.value=FILTERS.internal;fi.onchange=()=>{FILTERS.internal=fi.value;render();};}
const fa=$('f-account');
if(fa){const contas=[...new Set(mtx.flatMap(t=>[contaOrigem(t),contaDestino(t)]).filter(Boolean))].sort();fa.innerHTML='<option value="">Todas</option>'+contas.map(n=>`<option value="${n.replace(/"/g,'&quot;')}"${FILTERS.account===n?' selected':''}>${escH(n)}</option>`).join('')+'<option value="none"'+(FILTERS.account==='none'?' selected':'')+'>Sem conta</option>';fa.onchange=()=>{FILTERS.account=fa.value;render();};}
const ss=$('split-summary');
if(ss){
if(FILTERS.split&&FILTERS.split!=='none'){
const pessoa=PEOPLE.find(p=>p.id===FILTERS.split);
const spts=applyFilters(mtx).flatMap(t=>(SPLITS[t.id]||[]).filter(s=>s.person_id===FILTERS.split));
const tot=spts.reduce((s,x)=>s+Number(x.amount),0);
const abertas=spts.filter(s=>!recebida(s));
const pagas=spts.filter(s=>recebida(s));
const emAberto=abertas.reduce((s,x)=>s+abertoDe(x),0);
ss.innerHTML=`Divisões de <b>${escH(pessoa?.name||'?')}</b> no período filtrado: ${spts.length} · total <span class="mono gold">${fmt(tot)}</span> · em aberto <span class="mono red">${fmt(emAberto)}</span> (${abertas.length}) · recebido <span class="mono green">${fmt(tot-emAberto)}</span> (${pagas.length})`;
}else ss.innerHTML='';
}
const realTx=mtx.filter(t=>t.category!=='Investimento'&&(!t.internal||ehAcerto(t)));
const rec=realTx.filter(t=>t.type==='income').reduce((s,t)=>s+saldoOf(t),0);
const desp=realTx.filter(t=>t.type==='expense').reduce((s,t)=>s+saldoOf(t),0);
const saldo=rec-desp;
$('saldo').textContent=fmt(saldo);$('saldo').className='big mono '+(saldo>=0?'green':'red');
$('receitas').textContent=fmt(rec);$('despesas').textContent=fmt(desp);
const porCat={};applyFilters(realTx).filter(t=>t.type==='expense').forEach(t=>porCat[t.category]=(porCat[t.category]||0)+saldoOf(t));
const entries=Object.entries(porCat).sort((a,b)=>b[1]-a[1]);const max=entries.length?entries[0][1]:1;
$('cats').innerHTML=entries.length?entries.map(([c,v])=>`<div style="margin-top:10px"><div class="row" style="font-size:13px"><span>${escH(c)}</span><span class="mono dim">${fmt(v)}</span></div><div class="bar-track"><div class="bar-fill" style="width:${(v/max*100).toFixed(1)}%"></div></div></div>`).join(''):'<div class="msg">Sem despesas no período.</div>';
$('btn-clear-filters').classList.toggle('hidden',!hasActiveFilters());
const allSorted=applySort(applyFilters(mtx));
podarSel('tx',allSorted);
$('tx-table').innerHTML=allSorted.length?buildTxTable(allSorted,mtx):'<div class="msg">Nenhuma transação no período.</div>';
renderForecasts();
renderHistorico();
renderValidation();
renderBillAudit();
renderRitmo();
renderCompras();
renderAlertDivisoes();
populateFaturaCardSelect();
populateAcertoPessoa();
renderAcertoEmails();
renderInvestments();
renderLoteBar();
}
function renderInvEvolucao(){
const el=$('inv-evolucao');if(!el)return;
const byDate={};
SNAPSHOTS.forEach(s=>{
if(Number(s.balance||0)<=0)return; // posições resgatadas não entram na curva
if(!byDate[s.snap_date])byDate[s.snap_date]={saldo:0,investido:0};
byDate[s.snap_date].saldo+=Number(s.balance||0);
byDate[s.snap_date].investido+=Number(s.invested||0);
});
const pts=Object.entries(byDate).map(([date,v])=>({date,saldo:v.saldo,investido:v.investido})).sort((a,b)=>a.date.localeCompare(b.date));
if(pts.length<2){
el.innerHTML='<div class="msg">O histórico do patrimônio começou a ser registrado agora. O gráfico se desenha sozinho a cada dia.</div>';
return;
}
const vals=pts.map(p=>p.saldo);
const min=Math.min(...vals),max=Math.max(...vals);
const pad=(max-min)*0.12||max*0.05||1;
const lo=Math.max(0,min-pad),hi=max+pad;
const W=320,H=110;
const xy=pts.map((p,i)=>[i/(pts.length-1)*W,H-((p.saldo-lo)/(hi-lo))*H]);
const line=xy.map(p=>p[0].toFixed(1)+','+p[1].toFixed(1)).join(' ');
const area=`0,${H} `+line+` ${W},${H}`;
const dots=xy.map((p,i)=>`<circle cx="${p[0].toFixed(1)}" cy="${p[1].toFixed(1)}" r="3" fill="var(--gold)"/>`).join('');
const aportes=pts[pts.length-1].investido-pts[0].investido;
const variacao=pts[pts.length-1].saldo-pts[0].saldo;
const rendimento=variacao-aportes;
el.innerHTML=`<div id="evo-wrap" style="position:relative;margin-top:6px">
<svg id="evo-svg" viewBox="0 0 ${W} ${H+18}" style="width:100%;display:block;touch-action:pan-y">
<polygon points="${area}" fill="rgba(212,175,55,.15)"/>
<polyline points="${line}" fill="none" stroke="var(--gold)" stroke-width="2"/>
<line id="evo-guide" x1="0" y1="0" x2="0" y2="${H}" stroke="var(--dim,#889)" stroke-width="1" stroke-dasharray="3,3" style="display:none"/>
${dots}
<text x="0" y="${H+14}" fill="var(--dim,#889)" font-size="9">${pts[0].date.split('-').reverse().join('/')}</text>
<text x="${W}" y="${H+14}" fill="var(--dim,#889)" font-size="9" text-anchor="end">${pts[pts.length-1].date.split('-').reverse().join('/')}</text>
</svg>
<div id="evo-tip" class="card" style="display:none;position:absolute;top:0;left:0;padding:8px 10px;font-size:11px;pointer-events:none;z-index:5;min-width:140px"></div>
</div>
<div class="msg" style="margin-top:4px">Toque no gráfico pra ver os valores de cada ponto.</div>
<div class="row" style="font-size:12px;margin-top:6px"><span class="dim">Aportes no período</span><span class="mono">${fmt(aportes)}</span></div>
<div class="row" style="font-size:12px;margin-top:2px"><span class="dim">Rendimento no período</span><span class="mono ${rendimento>=0?'green':'red'}">${rendimento>=0?'+':''}${fmt(rendimento)}</span></div>`;
const wrap=document.getElementById('evo-wrap');
const svg=document.getElementById('evo-svg');
const tip=document.getElementById('evo-tip');
const guide=document.getElementById('evo-guide');
function showPoint(clientX){
const r=svg.getBoundingClientRect();
const frac=Math.min(1,Math.max(0,(clientX-r.left)/r.width));
const idx=Math.round(frac*(pts.length-1));
const p=pts[idx];
guide.setAttribute('x1',xy[idx][0]);guide.setAttribute('x2',xy[idx][0]);guide.style.display='';
const rendAcum=p.saldo-p.investido;
tip.innerHTML=`<b>${p.date.split('-').reverse().join('/')}</b><br>Saldo: <span class="mono gold">${fmt(p.saldo)}</span><br>Investido: <span class="mono dim">${fmt(p.investido)}</span><br>Rendimento: <span class="mono ${rendAcum>=0?'green':'red'}">${fmt(rendAcum)}</span>`;
tip.style.display='block';
const tipW=tip.offsetWidth;
const px=xy[idx][0]/W*r.width;
tip.style.left=Math.min(r.width-tipW-4,Math.max(4,px-tipW/2))+'px';
}
function hidePoint(){tip.style.display='none';guide.style.display='none';}
svg.addEventListener('pointerdown',e=>{showPoint(e.clientX);});
svg.addEventListener('pointermove',e=>{if(e.buttons>0||e.pointerType==='mouse')showPoint(e.clientX);});
svg.addEventListener('touchmove',e=>{if(e.touches.length)showPoint(e.touches[0].clientX);},{passive:true});
document.addEventListener('pointerdown',e=>{if(!wrap.contains(e.target))hidePoint();});
}
async function loadCDI(fromDate){
if(CDI_PROMISE)return CDI_PROMISE;
CDI_PROMISE=(async()=>{
const [y,m,d]=fromDate.split('-');
const hoje=new Date();
const df=`${d}/${m}/${y}`;
const dt=`${String(hoje.getDate()).padStart(2,'0')}/${String(hoje.getMonth()+1).padStart(2,'0')}/${hoje.getFullYear()}`;
const res=await fetch(`https://api.bcb.gov.br/dados/serie/bcdata.sgs.12/dados?formato=json&dataInicial=${df}&dataFinal=${dt}`);
if(!res.ok)throw new Error('BCB '+res.status);
const serie=await res.json();
// fator acumulado do CDI até cada data
const cum=[];let f=1;
serie.forEach(pt=>{const[dd,mm,yy]=pt.data.split('/');f*=(1+Number(pt.valor)/100);cum.push({date:`${yy}-${mm}-${dd}`,factor:f});});
return cum;
})();
return CDI_PROMISE;
}
function cdiFactorBetween(cum,from,to){
let fFrom=1,fTo=1;
for(const p of cum){if(p.date<=from)fFrom=p.factor;if(p.date<=to)fTo=p.factor;}
return fTo/fFrom;
}
async function renderInvAnalise(){
const el=$('inv-analise');if(!el)return;
const rows=INVESTMENTS.filter(i=>Number(i.balance)>0);
if(!rows.length){el.innerHTML='<div class="msg">Nenhum investimento ativo.</div>';return;}
const total=rows.reduce((s,i)=>s+Number(i.balance||0),0);
const enriched=rows.map(i=>{
const invested=Number(i.amount_original||i.balance||0);
const rend=Number(i.balance||0)-invested;
const rendPct=invested>0?rend/invested*100:0;
return{...i,invested,rend,rendPct,pctCarteira:total>0?Number(i.balance)/total*100:0};
}).sort((a,b)=>b.rendPct-a.rendPct);
el.innerHTML=enriched.map((i,idx)=>{
const badge=enriched.length>1?(idx===0?' <span style="font-size:10px">🏆</span>':(idx===enriched.length-1?' <span class="dim" style="font-size:10px">▼ menor</span>':'')):'';
const dias=i.purchase_date?Math.round((Date.now()-new Date(i.purchase_date+'T12:00:00').getTime())/86400000):null;
return `<div style="margin-top:12px;padding-top:10px;border-top:1px solid var(--line)">
<div class="row" style="font-size:13px"><b>${escH(i.name||'—')}</b>${badge}</div>
<div class="row" style="font-size:12px;margin-top:4px"><span class="dim">% na carteira</span><span class="mono">${i.pctCarteira.toFixed(1)}%</span></div>
<div class="bar-track"><div class="bar-fill" style="width:${i.pctCarteira.toFixed(1)}%"></div></div>
<div class="row" style="font-size:12px;margin-top:4px"><span class="dim">Rent. acumulada${dias!=null?' ('+dias+' dias)':''}</span><span class="mono ${i.rendPct>=0?'green':'red'}">${i.rendPct>=0?'+':''}${i.rendPct.toFixed(2)}% (${fmt(i.rend)})</span></div>
<div class="row" style="font-size:12px;margin-top:2px"><span class="dim">% do CDI no período</span><span class="mono dim" id="cdi-${i.id}">calculando…</span></div>
</div>`;
}).join('');
// comparação com CDI oficial (BCB)
try{
const earliest=enriched.filter(i=>i.purchase_date).map(i=>i.purchase_date).sort()[0];
if(!earliest)return;
const hoje=new Date().toISOString().slice(0,10);
const cum=await loadCDI(earliest);
let expTotal=0,rendTotal=0;
enriched.forEach(i=>{
const cell=document.getElementById('cdi-'+i.id);
if(!i.purchase_date||i.invested<=0){if(cell)cell.textContent='—';return;}
const fator=cdiFactorBetween(cum,i.purchase_date,hoje);
const esperado=i.invested*(fator-1);
expTotal+=esperado;rendTotal+=i.rend;
const pct=esperado>0?i.rend/esperado*100:0;
if(cell){cell.textContent=pct.toFixed(0)+'% do CDI';cell.className='mono '+(pct>=95?'green':(pct>=70?'':'red'));}
});
const cart=$('inv-cdi-carteira');
if(cart&&expTotal>0)cart.textContent='Carteira: '+(rendTotal/expTotal*100).toFixed(0)+'% do CDI no período';
}catch(e){
enriched.forEach(i=>{const cell=document.getElementById('cdi-'+i.id);if(cell)cell.textContent='CDI indisponível';});
}
}
function renderInvestments(){
const rows=SHOW_INACTIVE_INV?INVESTMENTS:INVESTMENTS.filter(i=>Number(i.balance)>0);
const total=rows.reduce((s,i)=>s+Number(i.balance||0),0);
const totalInvested=rows.reduce((s,i)=>s+Number(i.amount_original||i.balance||0),0);
const rendimento=total-totalInvested;
const rendPct=totalInvested>0?(rendimento/totalInvested*100):0;
$('inv-total-patrimonio').textContent=fmt(total);
if($('inv-total-investido'))$('inv-total-investido').textContent=fmt(totalInvested);
const cut12=new Date(Date.now()-365*86400000).toISOString().slice(0,10);
const prov12=INVEST_INCOMES.filter(x=>x.date>=cut12).reduce((s,x)=>s+Number(x.amount),0);
if($('inv-kpi-proventos'))$('inv-kpi-proventos').textContent=fmt(prov12);
$('inv-total-rendimento').textContent=fmt(rendimento);
$('inv-total-rendimento').className='med mono '+(rendimento>=0?'green':'red');
$('inv-rendimento-pct').textContent=totalInvested>0?(rendimento>=0?'+':'')+rendPct.toFixed(2)+'% sobre o valor investido':'';
$('inv-count-msg').textContent=rows.length+' posição(ões) ativa(s)'+(INVESTMENTS.length>rows.length?' — '+(INVESTMENTS.length-rows.length)+' resgatada(s) oculta(s)':'');
const SUB_LABEL={CDB:'CDB',TREASURY:'Tesouro Direto',LCA:'LCA',LCI:'LCI',STOCK:'Ações',MUTUAL_FUND:'Fundo',COE:'COE',SECURITY:'Título'};
const byIssuer={};
rows.forEach(i=>{const key=i.issuer||(i.subtype==='TREASURY'?'Tesouro Nacional':(i.subtype||'Outros'));byIssuer[key]=(byIssuer[key]||0)+Number(i.balance||0);});
const issuerEntries=Object.entries(byIssuer).sort((a,b)=>b[1]-a[1]);const maxIssuer=issuerEntries.length?issuerEntries[0][1]:1;
$('inv-by-issuer').innerHTML=issuerEntries.length?issuerEntries.map(([k,v])=>`<div style="margin-top:10px"><div class="row" style="font-size:13px"><span>${escH(k)}</span><span class="mono dim">${fmt(v)}</span></div><div class="bar-track"><div class="bar-fill" style="width:${(v/maxIssuer*100).toFixed(1)}%"></div></div></div>`).join(''):'<div class="msg">Nenhum investimento ativo.</div>';
const byType={};
rows.forEach(i=>{const key=SUB_LABEL[i.subtype]||i.subtype||i.type||'Outros';byType[key]=(byType[key]||0)+Number(i.balance||0);});
const typeEntries=Object.entries(byType).sort((a,b)=>b[1]-a[1]);const maxType=typeEntries.length?typeEntries[0][1]:1;
$('inv-by-type').innerHTML=typeEntries.length?typeEntries.map(([k,v])=>`<div style="margin-top:10px"><div class="row" style="font-size:13px"><span>${escH(k)}</span><span class="mono dim">${fmt(v)}${total>0?` <span class="dim">(${(v/total*100).toFixed(0)}%)</span>`:''}</span></div><div class="bar-track"><div class="bar-fill" style="width:${(v/maxType*100).toFixed(1)}%"></div></div></div>`).join(''):'<div class="msg">Nenhum investimento ativo.</div>';
const sorted=rows.slice().sort((a,b)=>Number(b.balance||0)-Number(a.balance||0));
let h='<table class="tx-table"><tr><th>Nome</th><th>Instituição</th><th>Tipo</th><th>Investido</th><th>Saldo</th><th>Rendimento</th><th>Taxa</th><th>Vencimento</th><th>Status</th></tr>';
sorted.forEach(i=>{
const inst=i.issuer||(i.subtype==='TREASURY'?'Tesouro Nacional':'—');
const tipo=SUB_LABEL[i.subtype]||i.subtype||i.type||'—';
const taxa=i.rate?(Number(i.rate).toFixed(0)+'% '+(i.rate_type||'')):(i.fixed_annual_rate?Number(i.fixed_annual_rate).toFixed(2)+'% a.a.':'—');
const venc=i.due_date?i.due_date.split('-').reverse().join('/'):'—';
const statusLabel=i.status==='ACTIVE'?'Ativo':(i.status==='TOTAL_WITHDRAWAL'?'Resgatado':(i.status||'—'));
const invested=Number(i.amount_original||i.balance||0);
const rend=Number(i.balance||0)-invested;
h+=`<tr>
<td>${escH(i.name||'—')}</td>
<td>${escH(inst)}</td>
<td>${escH(tipo)}</td>
<td class="mono dim">${fmt(invested)}</td>
<td class="mono ${i.status==='ACTIVE'?'green':'dim'}">${fmt(i.balance||0)}</td>
<td class="mono ${rend>=0?'green':'red'}">${fmt(rend)}</td>
<td class="mono dim">${escH(taxa)}</td>
<td class="mono dim">${venc}</td>
<td>${escH(statusLabel)}</td>
</tr>`;
});
h+='</table>';
$('inv-table').innerHTML=sorted.length?h:'<div class="msg">Nenhum investimento encontrado.</div>';
renderInvEvolucao();
renderInvAnalise();
renderProventos();
renderInvMetas();
}
// ---- navegação entre seções do Investir ----
document.querySelectorAll('.inv-nav-btn').forEach(b=>{
b.onclick=()=>{
document.querySelectorAll('.inv-nav-btn').forEach(x=>{x.style.color='';x.style.borderColor='';});
b.style.color='var(--gold)';b.style.borderColor='var(--gold)';
['visao','proventos','metas','noticias'].forEach(s=>$('inv-sec-'+s).classList.toggle('hidden',s!==b.dataset.sec));
if(b.dataset.sec==='noticias'&&!window.__NEWS_LOADED)loadNoticias();
};
});
// ---- Proventos ----
function renderProventos(){
if(!$('prov-list'))return;
const cut=new Date(Date.now()-365*86400000).toISOString().slice(0,10);
const last12=INVEST_INCOMES.filter(x=>x.date>=cut);
const tot12=last12.reduce((s,x)=>s+Number(x.amount),0);
$('prov-12m').textContent=fmt(tot12);
$('prov-media').textContent=fmt(tot12/12);
// barras mensais (últimos 12 meses)
const byMonth={};
for(let k=11;k>=0;k--){const d=new Date();d.setMonth(d.getMonth()-k);byMonth[d.toISOString().slice(0,7)]=0;}
last12.forEach(x=>{const m=x.date.slice(0,7);if(byMonth[m]!=null)byMonth[m]+=Number(x.amount);});
const maxM=Math.max(...Object.values(byMonth),1);
$('prov-chart').innerHTML=Object.entries(byMonth).map(([m,v])=>`<div style="margin-top:6px"><div class="row" style="font-size:11px"><span class="dim">${m.split('-').reverse().join('/')}</span><span class="mono dim">${v?fmt(v):'—'}</span></div><div class="bar-track"><div class="bar-fill" style="width:${(v/maxM*100).toFixed(1)}%;background:var(--green)"></div></div></div>`).join('');
// datalist com nomes dos ativos
$('prov-assets-list').innerHTML=[...new Set(INVESTMENTS.map(i=>i.name).filter(Boolean))].map(n=>`<option value="${escH(n)}">`).join('');
if(!$('prov-date').value)$('prov-date').value=new Date().toISOString().slice(0,10);
$('prov-list').innerHTML=INVEST_INCOMES.length?INVEST_INCOMES.slice(0,60).map(x=>`<div class="row" style="font-size:12px;margin-top:8px;align-items:center">
<span style="flex:1;min-width:0"><b>${escH(x.asset)}</b> <span class="dim" style="font-size:10px">${escH(x.type)}</span><br><span class="dim">${x.date.split('-').reverse().join('/')}${x.obs?' · '+escH(x.obs):''}</span></span>
<span class="mono green">${fmt(x.amount)}</span>
<button class="btn-sm" style="color:var(--red)" data-click="provDel('${x.id}')">✕</button>
</div>`).join(''):'<div class="msg">Nenhum provento lançado ainda.</div>';
}
$('btn-prov-add').onclick=async()=>{
const date=$('prov-date').value,asset=$('prov-asset').value.trim(),type=$('prov-type').value,amount=Number($('prov-amount').value),obs=$('prov-obs').value.trim();
if(!date||!asset||!amount){alert('Preencha data, ativo e valor.');return;}
const inv=INVESTMENTS.find(i=>i.name===asset);
await sb.from('investment_incomes').insert({date,asset,type,amount,obs:obs||null,investment_id:inv?.id||null});
$('prov-asset').value='';$('prov-amount').value='';$('prov-obs').value='';
await load();
};
window.provDel=async(id)=>{
if(!confirm('Excluir este provento?'))return;
await sb.from('investment_incomes').delete().eq('id',id);
await load();
};
// ---- Metas & Simulação ----
function fvComAportes(pv,aporteMes,taxaAnual,meses){
const i=Math.pow(1+taxaAnual/100,1/12)-1;
return pv*Math.pow(1+i,meses)+(i>0?aporteMes*((Math.pow(1+i,meses)-1)/i):aporteMes*meses);
}
function renderInvMetas(){
if(!$('meta-result'))return;
const p=INVEST_PLAN||{};
if(p.meta_valor&&!$('meta-valor').value)$('meta-valor').value=p.meta_valor;
if(p.meta_ano&&!$('meta-ano').value)$('meta-ano').value=p.meta_ano;
if(p.taxa_anual&&!$('meta-taxa').value)$('meta-taxa').value=p.taxa_anual;
if(p.aporte_mensal&&!$('sim-aporte').value)$('sim-aporte').value=p.aporte_mensal;
if(p.dy_anual&&!$('sim-dy').value)$('sim-dy').value=p.dy_anual;
const atual=INVESTMENTS.filter(i=>Number(i.balance)>0).reduce((s,i)=>s+Number(i.balance),0);
if(!p.meta_valor||!p.meta_ano){$('meta-result').innerHTML='<div class="msg">Defina a meta acima pra ver o plano.</div>';return;}
const hoje=new Date();
const meses=Math.max(1,(p.meta_ano-hoje.getFullYear())*12+(11-hoje.getMonth()));
const taxa=Number(p.taxa_anual||10);
const i=Math.pow(1+taxa/100,1/12)-1;
const fvSemAporte=atual*Math.pow(1+i,meses);
const falta=Math.max(0,p.meta_valor-fvSemAporte);
const aporteNecessario=i>0?falta/(((Math.pow(1+i,meses)-1)/i)):falta/meses;
const prog=Math.min(100,atual/p.meta_valor*100);
$('meta-result').innerHTML=`
<div class="row" style="font-size:13px;margin-top:12px"><span class="dim">Você tem hoje</span><span class="mono gold">${fmt(atual)}</span></div>
<div class="row" style="font-size:13px;margin-top:4px"><span class="dim">Faltam</span><span class="mono">${fmt(Math.max(0,p.meta_valor-atual))}</span></div>
<div class="row" style="font-size:13px;margin-top:4px"><span class="dim">Prazo</span><span class="mono">${meses} meses (dez/${p.meta_ano})</span></div>
<div class="row" style="font-size:13px;margin-top:4px"><span class="dim">Aporte mensal necessário</span><span class="mono gold"><b>${fmt(Math.max(0,aporteNecessario))}</b></span></div>
<div style="margin-top:8px"><div class="row" style="font-size:11px"><span class="dim">Progresso</span><span class="mono dim">${prog.toFixed(1)}%</span></div><div class="bar-track"><div class="bar-fill" style="width:${prog.toFixed(1)}%"></div></div></div>`;
}
$('btn-meta-save').onclick=async()=>{
const row={id:1,meta_valor:Number($('meta-valor').value)||null,meta_ano:Number($('meta-ano').value)||null,taxa_anual:Number($('meta-taxa').value)||10,updated_at:new Date().toISOString()};
await sb.from('invest_plan').upsert(row,{onConflict:'id'});
await load();
};
$('btn-sim-run').onclick=async()=>{
const aporte=Number($('sim-aporte').value)||0;
const anos=Number($('sim-anos').value)||0;
const taxa=Number($('sim-taxa').value)||Number($('meta-taxa').value)||10;
const dy=Number($('sim-dy').value)||6;
if(!anos){alert('Informe o horizonte em anos.');return;}
const atual=INVESTMENTS.filter(i=>Number(i.balance)>0).reduce((s,i)=>s+Number(i.balance),0);
const fv=fvComAportes(atual,aporte,taxa,anos*12);
const rendaMes=fv*(dy/100)/12;
const investidoTotal=atual+aporte*anos*12;
$('sim-result').innerHTML=`
<div class="row" style="font-size:13px;margin-top:12px"><span class="dim">Patrimônio em ${anos} anos</span><span class="mono gold"><b>${fmt(fv)}</b></span></div>
<div class="row" style="font-size:13px;margin-top:4px"><span class="dim">Total aportado</span><span class="mono dim">${fmt(investidoTotal)}</span></div>
<div class="row" style="font-size:13px;margin-top:4px"><span class="dim">Juros no período</span><span class="mono green">${fmt(fv-investidoTotal)}</span></div>
<div class="row" style="font-size:13px;margin-top:4px"><span class="dim">Renda mensal futura (${dy}% a.a.)</span><span class="mono green"><b>${fmt(rendaMes)}</b></span></div>`;
await sb.from('invest_plan').upsert({id:1,aporte_mensal:aporte,dy_anual:dy,taxa_anual:taxa,updated_at:new Date().toISOString()},{onConflict:'id'});
};
// ---- Notícias ----
async function loadNoticias(){
window.__NEWS_LOADED=true;
$('news-list').innerHTML='<div class="msg">Buscando notícias…</div>';
try{
const issuers=[...new Set(INVESTMENTS.filter(i=>Number(i.balance)>0).map(i=>i.issuer).filter(Boolean))].slice(0,4);
const queries=[...issuers.map(x=>x+' banco investimentos'),'mercado financeiro brasil CDI selic'];
const{data:{session}}=await sb.auth.getSession();
const res=await fetch(SB_URL+'/functions/v1/noticias',{method:'POST',headers:{'Content-Type':'application/json','Authorization':'Bearer '+session.access_token},body:JSON.stringify({queries})});
const data=await res.json();
if(!data.items||!data.items.length){$('news-list').innerHTML='<div class="msg">Nenhuma notícia encontrada agora.</div>';return;}
$('news-list').innerHTML=data.items.map(n=>{
const d=n.pub?new Date(n.pub).toLocaleDateString('pt-BR',{day:'2-digit',month:'2-digit'}):'';
return `<a href="${/^https?:\/\//i.test(n.link||'')?escH(n.link):'#'}" target="_blank" rel="noopener" style="display:block;text-decoration:none;color:inherit;margin-top:10px;padding:8px;border:1px solid var(--line);border-radius:8px">
<div style="font-size:13px;line-height:1.35">${escH(n.title)}</div>
<div class="dim" style="font-size:10px;margin-top:4px">${escH(n.source||'')}${d?' · '+d:''}</div>
</a>`;
}).join('');
}catch(e){$('news-list').innerHTML='<div class="msg red">Erro ao buscar notícias: '+escH(e.message)+'</div>';}
}
$('btn-news-refresh').onclick=()=>loadNoticias();
function renderForecasts(){
const incTotal=INC.reduce((s,i)=>s+Number(i.amount),0);
$('inc-view').innerHTML=INC.length?INC.map(i=>`<div class="row" style="font-size:13px;margin-top:8px"><span>${escH(i.desc)}</span><span class="mono green">${fmt(i.amount)}</span></div>`).join('')+`<div class="row" style="font-size:13px;margin-top:12px;padding-top:10px;border-top:1px solid var(--line)"><span><b>Total previsto</b></span><span class="mono green">${fmt(incTotal)}</span></div>`:'<div class="msg">Sem previsão.</div>';
const fcTotal=FC.reduce((s,f)=>s+Number(f.amount),0);
const mtx=TX.filter(t=>!t.deleted&&t.validated!==false&&noPeriodo(t));
const hoje=new Date(Date.now()-new Date().getTimezoneOffset()*60000).toISOString().slice(0,10);
// fixas por MÊS-CALENDÁRIO (competência): navegação própria, padrão = mês atual
if(!FC_MONTH)FC_MONTH=mesDe(new Date(Date.now()-new Date().getTimezoneOffset()*60000).toISOString().slice(0,10));
FC_PERIOD=FC_MONTH;
if($('fc-mes-label')){
const mesAtualFrom=mesDe(new Date(Date.now()-new Date().getTimezoneOffset()*60000).toISOString().slice(0,10)).from;
$('fc-mes-label').textContent=FC_MONTH.label+(FC_MONTH.from===mesAtualFrom?' (atual)':'');
}
// plano vigente NESTE ciclo (vigência: mudanças no plano valem do ciclo da edição em diante)
const FCa=FC.filter(f=>(!f.valid_from||f.valid_from<=FC_PERIOD.to)&&(!f.valid_until||f.valid_until>=FC_PERIOD.from));
window.__FCA=FCa;

const mtxFC=TX.filter(t=>{
if(t.deleted||t.validated===false)return false;
const d=t.date||'';
{const cc=cartaoDaTx(t);if(cc){const jc=janelaCartaoMes(FC_PERIOD.from,cc.start);return d>=jc.from&&d<=jc.to;}} // cartão: fatura do próprio cartão paga neste mês
return d>=addDaysStr(FC_PERIOD.from,-6)&&d<=addDaysStr(FC_PERIOD.to,6); // à vista: mês-calendário
});
const hojeFC=(hoje>=FC_PERIOD.from&&hoje<=FC_PERIOD.to)?hoje:FC_PERIOD.from;
let pagoTotal=0,abertoTotal=0,abertoQtd=0,previstoEfetivo=0,pagasQtd=0,dispQtd=0;
// detecção contextual: usa o histórico da própria conta (último ciclo pago: valor, forma de pagamento e dia do mês)
// e EXIGE evidência de nome — valor parecido sozinho não sugere mais nada
function detectFixedTx(f,previstoCiclo){
// mapa de frequência: em quantos PAGADORES DISTINTOS cada palavra aparece (palavra comum a muitos = não identifica ninguém)
if(!window.__DFMAP||window.__DFMAP.n!==TX.length){
const m=new Map();const seen=new Set();
TX.forEach(t=>{const toks=normTxt(t.desc);const key=toks.join(' ');if(!key||seen.has(key))return;seen.add(key);new Set(toks).forEach(w=>m.set(w,(m.get(w)||0)+1));});
window.__DFMAP={n:TX.length,m};
}
const DF=window.__DFMAP.m;
const temTokenRaro=(a,b)=>{const A=normTxt(a),B=new Set(normTxt(b));return A.some(w=>B.has(w)&&(DF.get(w)||0)<=3);};
const hist=FIXED_CHECKS.filter(k=>k.forecast_desc===f.desc&&k.status==='pago'&&k.cycle_from<FC_PERIOD.from).sort((a,b)=>(b.cycle_from||'').localeCompare(a.cycle_from||''));
const last=hist[0]||null;
const lastTx=last&&last.tx_id?TX.find(t=>t.id===last.tx_id):null;
const alvoValor=last?Number(last.valor):previstoCiclo;
const alvoDia=last&&last.paid_date?Number(last.paid_date.slice(8,10)):null;
let best=null,bestScore=0,bestSaldo=0,bestWhy='';
const REJ=new Set(SUG_REJECTS.map(r=>r.forecast_desc+'|'+r.tx_id));
mtxFC.filter(t=>t.type==='expense'&&(!t.internal||ehAcerto(t))).forEach(t=>{
if(REJ.has(f.desc+'|'+t.id))return; // sugestão recusada pelo usuário pra esta conta
if(FIXED_CHECKS.some(k=>k.tx_id===t.id&&k.status==='pago'))return; // já vinculada a alguma conta fixa (de qualquer mês)
const saldoT=Math.max(0,saldoOf(t));
const simF=descSim(t.desc,f.desc);
const simL=lastTx?descSim(t.desc,lastTx.desc):0;
const nameSim=Math.max(simF,simL);
const valExato=Math.abs(saldoT-alvoValor)<0.01;
const pmIgual=!!(lastTx&&t.payment_method&&t.payment_method===lastTx.payment_method);
// nome só é evidência se compartilhar uma palavra RARA (que identifica o credor) — cidade/genéricos não contam
const nomeForte=nameSim>=0.4&&(temTokenRaro(t.desc,f.desc)||(lastTx&&temTokenRaro(t.desc,lastTx.desc)));
if(!nomeForte&&!(valExato&&pmIgual))return;
let score=nameSim*3;const why=[];
if(nameSim>=0.4)why.push('nome');
if(alvoValor>0&&Math.abs(saldoT-alvoValor)<=alvoValor*0.10){score+=1;why.push('valor');}
if(valExato)score+=1;
if(pmIgual){score+=0.7;why.push('mesma forma');}
if(alvoDia&&t.date&&Math.abs(Number(t.date.slice(8,10))-alvoDia)<=5){score+=0.5;why.push('dia do mês');}
if(score>bestScore){bestScore=score;best=t;bestSaldo=saldoT;bestWhy=why.join(' + ');}
});
return (best&&bestScore>=2.4)?{t:best,saldo:bestSaldo,why:bestWhy}:null;
}
const linhas=FCa.map((f,i)=>{
const checks=FIXED_CHECKS.filter(k=>k.cycle_from===FC_PERIOD.from&&k.forecast_desc===f.desc);
const meta=checks.find(k=>Number(k.ocorrencia||0)===0)||null;
const pagos=checks.filter(k=>k.status==='pago'&&Number(k.ocorrencia||0)>0).sort((a,b)=>(a.ocorrencia||1)-(b.ocorrencia||1));
const vezes=Math.max(1,Number(f.vezes||1));
const mensal=Number(meta?.valor_previsto??f.amount);
const sumPago=pagos.reduce((s,k)=>s+Number(k.valor||0),0);
const dispensada=!!(meta&&meta.status==='dispensado');
const abertoRow=window.__FC_OPEN===i;
const obsDot=meta&&meta.obs?' 📝':'';
const naoParciais=pagos.filter(p=>!p.parcial);
const completa=!dispensada&&(sumPago>=mensal-0.009||(naoParciais.length>=vezes&&!pagos.some(p=>p.parcial)));
let statusIcon,valHtml,sub='',det='';
const pagosList=pagos.map(p=>`<div class="row" style="font-size:11px;margin-top:6px;align-items:center"><span class="dim">✓ ${vezes>1?(p.ocorrencia+'ª · '):''}pago em ${(p.paid_date||'').split('-').reverse().join('/')}${p.tx_id?' · da transação':''}${p.parcial?' · <b>parcial</b>':''}</span><span style="white-space:nowrap"><span class="mono green">${fmt(p.valor)}</span> <button class="btn-sm" data-click="fixedCheckUndo('${p.id}')">✕</button></span></div>`).join('');
if(dispensada){
dispQtd++;
statusIcon='<span class="dim">🚫</span>';
valHtml='<span class="dim mono" style="text-decoration:line-through;font-size:12px">'+fmt(mensal)+'</span>';
sub='dispensada neste mês';
det=`<div class="row" style="margin-top:8px"><span class="dim" style="font-size:11px">${escH(meta.obs||'')}</span><button class="btn-sm" data-click="fixedCheckUndo('${meta.id}')">reativar</button></div>`;
}else if(completa){
pagasQtd++;pagoTotal+=sumPago;previstoEfetivo+=mensal;
const acima=sumPago>mensal+0.009;
const ultimoPago=Number((pagos[pagos.length-1]||{}).valor||mensal/vezes);
const sugC=detectFixedTx(f,ultimoPago);
statusIcon=acima?'<span class="gold">✓</span>':'<span class="green">✓</span>';
valHtml=acima?('<span class="mono gold">'+fmt(sumPago)+'</span> <span class="dim mono" style="font-size:10px">/ prev '+fmt(mensal)+'</span>'):('<span class="mono green">'+fmt(sumPago)+'</span>');
sub=(vezes>1||pagos.length>1?(pagos.length+'× pagas'):'pago em '+((pagos[0]||{}).paid_date||'').split('-').reverse().join('/'))+(acima?' · acima do previsto':'')+(sugC?' · ⚡ há mais uma candidata':'');
const valPreC=(sugC?sugC.saldo:ultimoPago).toFixed(2);
const datePreC=sugC?(sugC.t.date||hojeFC):hojeFC;
const temDivSugC=sugC&&Math.abs(sugC.saldo-Number(sugC.t.value))>0.009;
det=pagosList+`<div class="row" style="margin-top:8px;font-size:11px"><span class="dim">${acima?('<b>'+fmt(sumPago-mensal)+' acima do previsto ('+fmt(mensal)+')</b>'):(Math.abs(sumPago-mensal)>0.009?'previsto era '+fmt(mensal):'')}${meta&&meta.obs?' · 📝 '+escH(meta.obs):''}</span><button class="btn-sm" data-click="fixedCheckEdit(${i})">✏️</button></div>
${sugC?`<div style="font-size:11px;margin-top:8px;padding:6px 8px;border:1px solid rgba(231,188,85,.35);border-radius:8px"><div class="row" style="align-items:flex-start;gap:6px"><span style="flex:1;min-width:0"><span class="gold">⚡</span> ${escH(sugC.t.desc)} · ${(sugC.t.date||'').split('-').reverse().join('/')} · <b class="mono">${fmt(sugC.saldo)}</b>${temDivSugC?' <span class="dim">(total '+fmt(sugC.t.value)+' — sua parte após divisão)</span>':''}<br><span class="dim">bateu por: ${escH(sugC.why)}${sugC.t.payment_method?' · '+escH(sugC.t.payment_method):''}</span></span><button class="btn-sm" style="flex:none;color:var(--red)" title="Recusar esta sugestão" data-click="fcRejectSug(${i},'${sugC.t.id}')">✕ não é esta</button></div></div>`:''}
<input type="hidden" id="fcv-tx-${i}" value="${sugC?sugC.t.id:''}">
<div class="row" style="font-size:11px;margin-top:8px;gap:6px;align-items:center">
<input type="text" inputmode="decimal" step="0.01" id="fcv-val-${i}" value="${valPreC}" data-base="${mensal}" class="mono" style="width:90px;margin-top:0;text-align:right">
<input type="date" id="fcv-date-${i}" value="${datePreC}" style="flex:1;margin-top:0">
</div>
<div class="row" style="gap:6px;margin-top:8px">
<button class="btn-sm" style="flex:2" data-click="fixedCheckPay(${i})">➕ Lançar mais um pagamento</button>
<button class="btn-sm" title="Vincular mais uma transação" data-click="fixedLinkOpen(${i})">🔗</button>
</div>`;
}else{
// em aberto ou parcialmente paga
pagoTotal+=sumPago;previstoEfetivo+=mensal;
const resta=Math.max(0,mensal-sumPago);
abertoTotal+=resta;abertoQtd++;
const ocorrRestantes=Math.max(1,vezes-naoParciais.length);
const proxValor=resta/ocorrRestantes;
const sug=detectFixedTx(f,proxValor);
statusIcon=pagos.length?'<span class="gold">◐</span>':(sug?'<span class="gold">⚡</span>':'<span class="dim">○</span>');
valHtml='<span class="mono dim" style="font-size:12px">'+(pagos.length?fmt(sumPago)+' / ':'')+fmt(mensal)+'</span>';
sub=pagos.length?(vezes>1?(pagos.length+' de '+vezes+' pagas · faltam '+fmt(resta)):('parcial: '+fmt(sumPago)+' de '+fmt(mensal)+' · faltam '+fmt(resta))):(sug?'⚡ sugestão encontrada — toque pra conferir':(vezes>1?('0 de '+vezes+' pagas'):'em aberto'));
const valPre=(sug?sug.saldo:proxValor).toFixed(2);
const datePre=sug?(sug.t.date||hojeFC):hojeFC;
const temDivSug=sug&&Math.abs(sug.saldo-Number(sug.t.value))>0.009;
det=`
${pagosList}
${sug?`<div style="font-size:11px;margin-top:8px;padding:6px 8px;border:1px solid rgba(231,188,85,.35);border-radius:8px"><div class="row" style="align-items:flex-start;gap:6px"><span style="flex:1;min-width:0"><span class="gold">⚡</span> ${escH(sug.t.desc)} · ${(sug.t.date||'').split('-').reverse().join('/')} · <b class="mono">${fmt(sug.saldo)}</b>${temDivSug?' <span class="dim">(total '+fmt(sug.t.value)+' — sua parte após divisão)</span>':''}<br><span class="dim">bateu por: ${escH(sug.why)}${sug.t.payment_method?' · '+escH(sug.t.payment_method):''}</span></span><button class="btn-sm" style="flex:none;color:var(--red)" title="Recusar esta sugestão — não oferecer esta transação pra esta conta" data-click="fcRejectSug(${i},'${sug.t.id}')">✕ não é esta</button></div></div>`:''}
${meta&&meta.obs?`<div class="dim" style="font-size:11px;margin-top:4px">📝 ${escH(meta.obs)}</div>`:''}
<input type="hidden" id="fcv-tx-${i}" value="${sug?sug.t.id:''}">
<div class="row" style="font-size:11px;margin-top:8px;gap:6px;align-items:center">
<input type="text" inputmode="decimal" step="0.01" id="fcv-val-${i}" value="${valPre}" data-base="${mensal}" class="mono" style="width:90px;margin-top:0;text-align:right">
<input type="date" id="fcv-date-${i}" value="${datePre}" style="flex:1;margin-top:0">
</div>
<div class="row" style="gap:6px;margin-top:8px">
<button class="btn-sm" style="color:var(--green);border-color:var(--green);flex:2" data-click="fixedCheckPay(${i})">✓ Confirmar${vezes>1?' ('+(pagos.length+1)+'ª de '+vezes+')':''}</button>
<button class="btn-sm" title="Vincular a transação" data-click="fixedLinkOpen(${i})">🔗</button>
<button class="btn-sm" title="Editar previsão/observação" data-click="fixedCheckEdit(${i})">✏️</button>
<button class="btn-sm" title="Dispensar neste mês" style="color:var(--red)" data-click="fixedCheckSkip(${i})">🚫</button>
</div>`;
}
det+=`<div style="margin-top:8px;text-align:right"><button class="logout" data-click="fixedEncerrar(${i})">⛔ encerrar esta conta do plano…</button></div>`;
return `<div style="border-bottom:1px solid var(--line);padding:9px 2px;cursor:pointer" data-click="fcToggle(${i})">
<div class="row" style="font-size:13px;align-items:center;gap:8px">
<span style="width:18px;text-align:center;flex:none">${statusIcon}</span>
<span style="flex:1;min-width:0"><b>${escH(f.desc)}</b>${vezes>1?' <span class="dim" style="font-size:10px">'+vezes+'×/mês</span>':''}${obsDot}${f.vencimento?(()=>{const hj=isoD(new Date());const vencida=!dispensada&&!completa&&hj>=FC_PERIOD.from&&hj<=FC_PERIOD.to&&Number(hj.slice(8,10))>Number(f.vencimento);return ` <span style="font-size:10px;color:${vencida?'var(--red)':'var(--dim)'}">· ${vencida?'vencida':'vence'} dia ${String(f.vencimento).padStart(2,'0')}</span>`;})():''}<br><span class="dim" style="font-size:10px">${sub}</span>${f.obs_fixa?`<br><span style="font-size:10px;color:var(--gold)">📌 ${escH(f.obs_fixa)}</span>`:''}</span>
${valHtml}
</div>
<div class="fc-det" style="display:${abertoRow?'block':'none'}" data-click="parar()">${det}</div>
</div>`;
}).join('');
const totalContas=FCa.length;
const pctPagas=totalContas-dispQtd>0?pagasQtd/(totalContas-dispQtd)*100:0;
$('fc-view').innerHTML=FCa.length?`<div style="margin-bottom:8px">
<div class="row" style="font-size:12px"><span class="dim">Pagas <b>${pagasQtd}</b> de ${totalContas-dispQtd}${dispQtd?' · '+dispQtd+' dispensada(s)':''}</span><span class="mono dim">${pctPagas.toFixed(0)}%</span></div>
<div class="bar-track" style="margin-top:4px"><div class="bar-fill" style="width:${pctPagas.toFixed(0)}%;background:linear-gradient(90deg,var(--green),#7CEDB6)"></div></div>
<div class="row" style="font-size:12px;margin-top:8px"><span class="dim">Previsto no ciclo</span><span class="mono gold">${fmt(previstoEfetivo)}</span></div>
<div class="row" style="font-size:12px;margin-top:2px"><span class="dim">Pago</span><span class="mono green">${fmt(pagoTotal)}</span></div>
<div class="row" style="font-size:12px;margin-top:2px"><span class="dim">Em aberto</span><span class="mono ${abertoQtd?'red':'green'}">${abertoQtd?fmt(abertoTotal)+' ('+abertoQtd+')':'✓ tudo pago'}</span></div>
</div>`+linhas:'<div class="msg">Sem plano de contas fixas — use "editar plano" pra criar.</div>';
}
window.fixedEncerrar=async(i)=>{
const f=(window.__FCA||FC)[i];if(!f)return;
const mesAtual=FC_MONTH.label;
const proxMes=shiftMes(FC_MONTH.from,1).label;
const escolha=prompt(`Encerrar "${f.desc}" a partir de qual mês?\n\n1 = a partir DESTE mês (${mesAtual} — a conta some já neste checklist)\n2 = a partir do PRÓXIMO (${proxMes} — este mês ainda conta)\n\nO histórico dos meses anteriores fica preservado.`, '2');
if(escolha===null)return;
let validUntil;
if(escolha.trim()==='1')validUntil=addDaysStr(FC_MONTH.from,-1);
else if(escolha.trim()==='2')validUntil=FC_MONTH.to;
else{alert('Opção inválida — nada foi alterado.');return;}
if(!confirm(`Confirmar: "${f.desc}" deixa de existir no plano a partir de ${escolha.trim()==='1'?mesAtual:proxMes}?`))return;
await sb.from('forecasts').update({valid_until:validUntil}).eq('desc',f.desc);
await load();
};
window.fcMesAtual=()=>{
FC_MONTH=mesDe(new Date(Date.now()-new Date().getTimezoneOffset()*60000).toISOString().slice(0,10));
window.__FC_OPEN=null;
renderForecasts();
};
window.fcMesShift=(n)=>{
if(!FC_MONTH)return;
FC_MONTH=shiftMes(FC_MONTH.from,n);
window.__FC_OPEN=null;
renderForecasts();
};
window.fcRejectSug=async(i,txId)=>{
const f=(window.__FCA||FC)[i];if(!f)return;
await sb.from('fixed_suggestion_rejects').upsert({forecast_desc:f.desc,tx_id:txId},{onConflict:'forecast_desc,tx_id'});
await load();
};
window.fcToggle=(i)=>{
window.__FC_OPEN=window.__FC_OPEN===i?null:i;
renderForecasts();
};
window.fixedCheckSkip=async(i)=>{
const f=(window.__FCA||FC)[i];if(!f)return;
const pagos=FIXED_CHECKS.filter(k=>k.cycle_from===FC_PERIOD.from&&k.forecast_desc===f.desc&&k.status==='pago'&&Number(k.ocorrencia||0)>0);
if(pagos.length){alert('Esta conta já tem pagamento registrado no mês — desfaça os pagamentos antes de dispensar.');return;}
if(!confirm(`Dispensar "${f.desc}" neste mês? Ela sai do previsto e do em aberto — só neste mês.`))return;
const meta=FIXED_CHECKS.find(k=>k.cycle_from===FC_PERIOD.from&&k.forecast_desc===f.desc&&Number(k.ocorrencia||0)===0);
if(meta)await sb.from('fixed_checks').update({status:'dispensado'}).eq('id',meta.id);
else await sb.from('fixed_checks').insert({cycle_from:FC_PERIOD.from,forecast_desc:f.desc,status:'dispensado',ocorrencia:0});
await load();
};
window.fixedCheckEdit=async(i)=>{
const f=(window.__FCA||FC)[i];if(!f)return;
const meta=FIXED_CHECKS.find(k=>k.cycle_from===FC_PERIOD.from&&k.forecast_desc===f.desc&&Number(k.ocorrencia||0)===0);
const valAtual=Number(meta?.valor_previsto??f.amount);
const novoValStr=prompt('Valor previsto TOTAL neste mês (R$)'+(Number(f.vezes||1)>1?' — soma das '+f.vezes+' vezes':'')+':',valAtual.toFixed(2));
if(novoValStr===null)return;
const novoVal=Number(novoValStr.replace(',','.'));
if(isNaN(novoVal)){alert('Valor inválido');return;}
const novaObs=prompt('Observação FIXA — aparece em todos os meses (ex: inscrição do IPTU). Deixe vazio pra limpar:',f.obs_fixa??(meta?.obs||''));
if(novaObs===null)return;
const vencStr=prompt('Vencimento: dia do mês (1 a 31). Deixe vazio se não tiver:',f.vencimento||'');
if(vencStr===null)return;
const venc=vencStr.trim()?parseInt(vencStr,10):null;
if(venc!==null&&(isNaN(venc)||venc<1||venc>31)){alert('Dia de vencimento inválido.');return;}
if(Math.abs(novoVal-valAtual)>0.009){
if(meta)await sb.from('fixed_checks').update({valor_previsto:novoVal}).eq('id',meta.id);
else await sb.from('fixed_checks').insert({cycle_from:FC_PERIOD.from,forecast_desc:f.desc,status:'previsto',valor_previsto:novoVal,ocorrencia:0});
}
await sb.from('forecasts').update({obs_fixa:novaObs.trim()||null,vencimento:venc}).eq('desc',f.desc);
// a observação deste mês que virou fixa não precisa mais ficar repetida no mês
if(meta&&meta.obs&&meta.obs===novaObs.trim())await sb.from('fixed_checks').update({obs:null}).eq('id',meta.id);
await load();
};
window.fixedCheckPay=async(i)=>{
const f=(window.__FCA||FC)[i];if(!f)return;
const val=Number(document.getElementById('fcv-val-'+i)?.value||f.amount);
const dt=document.getElementById('fcv-date-'+i)?.value||new Date().toISOString().slice(0,10);
const txId=document.getElementById('fcv-tx-'+i)?.value||null;
const checks=FIXED_CHECKS.filter(k=>k.cycle_from===FC_PERIOD.from&&k.forecast_desc===f.desc);
const meta=checks.find(k=>Number(k.ocorrencia||0)===0)||null;
const pagos=checks.filter(k=>k.status==='pago'&&Number(k.ocorrencia||0)>0);
const mensal=Number(meta?.valor_previsto??f.amount);
const sumPago=pagos.reduce((s,k)=>s+Number(k.valor||0),0);
const vezes=Math.max(1,Number(f.vezes||1));
const naoParciais=pagos.filter(k=>!k.parcial).length;
let parcial=false;
if(val+sumPago<mensal-0.009&&(naoParciais+1)>=vezes){
parcial=confirm(`O valor cobre só parte do que falta (${fmt(Math.max(0,mensal-sumPago))}).\n\nOK = pagamento PARCIAL — a conta continua em aberto pelo restante\nCancelar = considerar a conta quitada com este valor`);
}
if(!parcial&&val+sumPago<mensal-0.009){
for(const p of pagos.filter(k=>k.parcial))await sb.from('fixed_checks').update({parcial:false}).eq('id',p.id);
}
const prox=pagos.reduce((m,k)=>Math.max(m,Number(k.ocorrencia||1)),0)+1;
await sb.from('fixed_checks').insert({cycle_from:FC_PERIOD.from,forecast_desc:f.desc,valor:val,paid_date:dt,tx_id:txId||null,status:'pago',ocorrencia:prox,parcial});
await load();
};
function renderFixedLinkList(i,termo){
const f=(window.__FCA||FC)[i];if(!f)return;
const esgotada=t=>usoFixas(t.id)>=Math.max(0,saldoOf(t))-0.009;
const buscando=(termo||'').trim().length>=2;

const tNorm=normTxt(termo||'').join(' ');
let mtx2=TX.filter(t=>{
if(t.deleted||t.validated===false||t.type!=='expense'||(t.internal&&!ehAcerto(t))||(usoFixas(t.id)>0&&esgotada(t)))return false;
const d=t.date||'';
if(buscando)return d>=addDaysStr(FC_PERIOD.from,-120)&&d<=addDaysStr(FC_PERIOD.to,6); // busca: janela ampla
{const cc=cartaoDaTx(t);if(cc){const jc=janelaCartaoMes(FC_PERIOD.from,cc.start);return d>=jc.from&&d<=jc.to;}} // cartão: fatura do próprio cartão paga neste mês
return d>=addDaysStr(FC_PERIOD.from,-6)&&d<=addDaysStr(FC_PERIOD.to,6); // à vista: mês-calendário
});
if(buscando)mtx2=mtx2.filter(t=>normTxt(t.desc).join(' ').includes(tNorm)||t.desc.toLowerCase().includes(termo.toLowerCase().trim()));
const cands=mtx2.map(t=>{const saldo=saldoOf(t);return{t,saldo,score:descSim(t.desc,f.desc)*2+(t.nature==='fixa'?0.5:0)-Math.abs(saldo-Number(f.amount))/Math.max(Number(f.amount),1)*0.3};}).sort((a,b)=>buscando?(b.t.date||'').localeCompare(a.t.date||''):(b.score-a.score)).slice(0,buscando?20:12);
const ocultas=[...new Set(FIXED_CHECKS.filter(k=>k.tx_id&&k.status==='pago').map(k=>k.tx_id))].filter(id=>{const tt=TX.find(x=>x.id===id);return !tt||usoFixas(id)>=Math.max(0,saldoOf(tt))-0.009;}).length;
$('fixedlink-list').innerHTML='<div class="msg" style="margin-top:0">Conta: <b>'+escH(f.desc)+'</b> (previsto '+fmt(f.amount)+') — o vínculo usa o <b>saldo após divisões</b> (sua parte).</div>'+(cands.length?cands.map(cd=>{
const temDiv=Math.abs(cd.saldo-Number(cd.t.value))>0.009;
return `<div class="row" style="font-size:12px;margin-top:8px;align-items:center;gap:6px">
<span style="flex:1;min-width:0"><b>${escH(cd.t.desc)}</b><br><span class="dim">${(cd.t.date||'').split('-').reverse().join('/')} · ${temDiv?`total ${fmt(cd.t.value)} · <b>sua parte ${fmt(cd.saldo)}</b>`:fmt(cd.t.value)}${cd.t.nature==='fixa'?' · fixa':''}</span>${usoFixas(cd.t.id)>0?'<br><span style="font-size:11px;color:var(--gold)">já usada em '+vinculosFixas(cd.t.id).map(k=>escH(k.forecast_desc)+' ('+MESES_PT[Number(k.cycle_from.slice(5,7))-1].slice(0,3).toLowerCase()+'/'+k.cycle_from.slice(2,4)+')').join(', ')+' · sobra '+fmt(Math.max(0,cd.saldo-usoFixas(cd.t.id)))+'</span>':''}</span>
<button class="btn-sm" data-click="fixedLinkConfirm(${i},'${cd.t.id}')">Vincular</button>
</div>`;
}).join(''):'<div class="msg">'+(buscando?'Nada encontrado com esse termo nos últimos 120 dias.':'Nenhuma despesa no período.')+'</div>')+(ocultas?'<div class="dim" style="font-size:10px;margin-top:10px">'+ocultas+' transação(ões) já usada(s) em contas fixas (de qualquer mês) ficam ocultas. As usadas só em parte aparecem com o que sobra.</div>':'');
}
window.fixedLinkOpen=(i)=>{
$('fixedlink-search').value='';
$('fixedlink-search').oninput=()=>renderFixedLinkList(i,$('fixedlink-search').value);
renderFixedLinkList(i,'');
$('modal-fixedlink').classList.remove('hidden');
};
window.fixedLinkConfirm=async(i,txId)=>{
const f=(window.__FCA||FC)[i];const t=TX.find(x=>x.id===txId);
if(!f||!t)return;
$('modal-fixedlink').classList.add('hidden');
const jaUsado=usoFixas(t.id);
const valorLiq=Math.max(0,Math.round((saldoOf(t)-jaUsado)*100)/100); // sua parte após divisões, menos o que já pagou outras contas
const checks=FIXED_CHECKS.filter(k=>k.cycle_from===FC_PERIOD.from&&k.forecast_desc===f.desc);
const meta=checks.find(k=>Number(k.ocorrencia||0)===0)||null;
const pagos=checks.filter(k=>k.status==='pago'&&Number(k.ocorrencia||0)>0);
const mensal=Number(meta?.valor_previsto??f.amount);
const sumPago=pagos.reduce((s,k)=>s+Number(k.valor||0),0);
const vezes=Math.max(1,Number(f.vezes||1));
// valor editável: só parte da transação pode ser desta conta
const valStr=prompt(`Quanto desta transação quita "${f.desc}"?\n(disponível nesta transação: ${fmt(valorLiq)}${jaUsado>0?' — já usou '+fmt(jaUsado)+' em outras contas':''} · falta na conta: ${fmt(Math.max(0,mensal-sumPago))})`,valorLiq.toFixed(2));
if(valStr===null)return;
const val=Number(valStr.replace(',','.'));
if(isNaN(val)||val<=0){alert('Valor inválido — nada foi vinculado.');return;}
const naoParciais=pagos.filter(k=>!k.parcial).length;
let parcial=false;
if(val+sumPago<mensal-0.009&&(naoParciais+1)>=vezes){
parcial=confirm(`O valor cobre só parte do que falta (${fmt(Math.max(0,mensal-sumPago))}).\n\nOK = pagamento PARCIAL — a conta continua em aberto pelo restante\nCancelar = considerar a conta quitada com este valor`);
}
if(!parcial&&val+sumPago<mensal-0.009){
// escolheu "quitada" mesmo abaixo do previsto: parciais anteriores deixam de travar o fechamento
for(const p of pagos.filter(k=>k.parcial))await sb.from('fixed_checks').update({parcial:false}).eq('id',p.id);
}
const prox=pagos.reduce((m,k)=>Math.max(m,Number(k.ocorrencia||1)),0)+1;
await sb.from('fixed_checks').insert({cycle_from:FC_PERIOD.from,forecast_desc:f.desc,valor:val,paid_date:t.date,tx_id:txId,status:'pago',ocorrencia:prox,parcial});
await load();
};
$('btn-close-fixedlink').onclick=()=>$('modal-fixedlink').classList.add('hidden');
window.fixedCheckUndo=async(id)=>{
const chk=FIXED_CHECKS.find(k=>k.id===id);
if(chk&&Number(chk.ocorrencia||0)===0&&(chk.obs||chk.valor_previsto!=null)){
// linha-meta com ajuste/observação: volta pra previsto sem perder as anotações
await sb.from('fixed_checks').update({status:'previsto'}).eq('id',id);
}else{
await sb.from('fixed_checks').delete().eq('id',id);
}
await load();
};
function renderHistorico(){
$('historico-view').innerHTML=AUDIT.length?AUDIT.map(a=>{
const t=a.transactions;
const desc=t?t.desc:'(transação removida)';
const txDate=t&&t.date?t.date.split('-').reverse().join('/'):'—';
const txValue=t?fmt(t.value):'';
const txMeta=t?`${t.type==='income'?'Receita':'Despesa'} · ${t.category||''}${t.payment_method?' · '+t.payment_method:''}`:'';
const label=a.action==='delete'?'Exclusão':('Edição de '+(a.field||''));
const detail=a.action==='delete'?'':`${a.old_value||''} → ${a.new_value||''}`;
const when=a.created_at?new Date(a.created_at).toLocaleString('pt-BR'):'';
return `<div class="hist-row row">
<div style="flex:1">
<b style="font-size:12px">${escH(desc)}</b> <span class="mono dim" style="font-size:11px">${txValue}</span><br>
<span class="dim" style="font-size:11px">Data da transação: ${txDate}${txMeta?' · '+escH(txMeta):''}</span><br>
<span class="dim" style="font-size:11px">${escH(label)}${detail?': '+escH(detail):''}</span><br>
<span class="dim" style="font-size:10px">Ação em: ${when}</span>
</div>
<button class="btn-sm" data-click="restoreAudit('${a.id}')">Reverter</button>
</div>`;
}).join(''):'<div class="msg">Nenhuma alteração registrada ainda.</div>';
}
window.restoreAudit=async(auditId)=>{
const a=AUDIT.find(x=>x.id===auditId);
if(!a)return;
if(!confirm('Reverter esta alteração?'))return;
if(a.action==='delete'){
await sb.from('transactions').update({deleted:false}).eq('id',a.transaction_id);
}else{
let val=a.old_value;
if(val==='true')val=true;else if(val==='false')val=false;
await sb.from('transactions').update({[a.field]:val}).eq('id',a.transaction_id);
}
await sb.from('audit_log').insert({transaction_id:a.transaction_id,action:'restore',field:a.field,old_value:a.new_value,new_value:a.old_value});
load();
};
// uso de uma transação em contas fixas de qualquer mês (uma transação não pode pagar a mesma coisa duas vezes)
function usoFixas(txId){return FIXED_CHECKS.filter(k=>k.tx_id===txId&&k.status==='pago').reduce((s,k)=>s+Number(k.valor||0),0);}
function vinculosFixas(txId){return FIXED_CHECKS.filter(k=>k.tx_id===txId&&k.status==='pago');}
// ===== recebimentos das divisões =====
// paid_tx_id = um recebimento só quitou a divisão. split_payments (s.pays) = um ou mais recebimentos parciais.
const c2=n=>Math.round(Number(n)*100)/100;
const escH=s=>String(s??'').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');
const TOL_DIV=0.05; // sobra de arredondamento que não deixa a divisão em aberto
// o que ainda falta receber da divisão (negativa = acerto: vale o próprio valor até ser vinculada)
function abertoDe(s){
if(s.paid_tx_id)return 0;
if(!s.pays||!s.pays.length)return Number(s.amount);
const f=c2(Number(s.amount)-s.pays.reduce((a,p)=>a+Number(p.amount),0));
return f<=TOL_DIV+0.001?0:f;
}
function recebida(s){return !!s.paid_tx_id||!!(s.pays&&s.pays.length&&abertoDe(s)===0);}
// LINKS: recebimento -> divisões que ele pagou
function montarVinculos(pays){
const porSplit={};pays.forEach(p=>{(porSplit[p.split_id]=porSplit[p.split_id]||[]).push(p);});
const txPorId=new Map(TX.map(t=>[t.id,t]));
LINKS={};
Object.values(SPLITS).flat().forEach(s=>{
s.pays=porSplit[s.id]||[];
const parent=txPorId.get(s.transaction_id);
const add=(rid,amount)=>{(LINKS[rid]=LINKS[rid]||[]).push({split:s,parent,amount:Number(amount)});};
if(s.paid_tx_id)add(s.paid_tx_id,s.amount);
s.pays.forEach(p=>add(p.receipt_tx_id,p.amount));
});
}
// quanto do recebimento ainda não foi usado em divisões
function sobraDe(tx){return Math.max(0,c2(Number(tx.value)-(LINKS[tx.id]||[]).reduce((a,l)=>a+l.amount,0)));}
function splitBadgesHtml(t){
return (SPLITS[t.id]||[]).map(s=>`<span class="split-badge">${escH(s.people?.name||'?')}: ${fmt(s.amount)}${recebida(s)?' ✓':((s.pays||[]).length?` · <span class="gold">falta ${fmt(abertoDe(s))}</span>`:'')}</span>`).join(' ');
}
function linkBadgeHtml(t){
const ls=LINKS[t.id];if(!ls||!ls.length)return'';
const pessoas=[...new Set(ls.map(l=>l.split.people?.name||'?'))].join(', ');
const nome=ls[0].parent?.desc||'transação';
const txt=ls.length===1?(nome.length>38?nome.slice(0,37)+'…':nome):ls.length+' divisões';
const dica=ls.slice(0,15).map(l=>`${l.parent?.desc||'transação'} (${l.split.people?.name||'?'}): ${fmt(l.amount)}`).join('\n')+(ls.length>15?`\n… e mais ${ls.length-15}`:'');
return `<button type="button" class="link-badge" title="${escH('Recebimento vinculado a:\n'+dica)}" data-click="openLinkSplit('${t.id}')">🔗 ${escH(txt)} · ${escH(pessoas)}</button>`;
}
function saldoOf(t){const sp=SPLITS[t.id]||[];if(ehAcerto(t))return sp.reduce((s,x)=>s-Math.min(0,Number(x.amount)),0);const splitTotal=sp.reduce((s,x)=>s+Number(x.amount),0);return Number(t.value)-splitTotal;}
// gasto de um ciclo: cada transação no ciclo do seu cartão; dLimit = só os primeiros N dias de cada janela (comparar "mesmo ponto")
function gastoMes(mes,nature,dLimit){
return TX.filter(t=>{
if(t.deleted||t.validated===false||(t.internal&&!ehAcerto(t))||t.type!=='expense'||!t.date)return false;
if(mesDaTx(t)!==mes)return false;
if(nature==='fixa'&&t.nature!=='fixa')return false;
if(nature==='var'&&t.nature==='fixa')return false;
if(dLimit!=null&&offsetNoCiclo(t,mes)>=dLimit)return false;
return true;
}).reduce((s,t)=>s+Math.max(0,saldoOf(t)),0);
}
function gastoLiquido(from,to,nature){
return TX.filter(t=>{
if(t.deleted||t.validated===false||(t.internal&&!ehAcerto(t))||t.type!=='expense')return false;
if((t.date||'')<from||(t.date||'')>to)return false;
if(nature==='fixa'&&t.nature!=='fixa')return false;
if(nature==='var'&&t.nature==='fixa')return false;
return true;
}).reduce((s,t)=>s+Math.max(0,saldoOf(t)),0);
}
function shiftPeriodStr(fromStr,months){
const[y,m,d]=fromStr.split('-').map(Number);
const f=new Date(y,(m-1)+months,d);
const t=new Date(y,(m-1)+months+1,d-1);
const iso=x=>new Date(x.getTime()-x.getTimezoneOffset()*60000).toISOString().slice(0,10);
return{from:iso(f),to:iso(t)};
}
function addDaysStr(dateStr,n){
const d=new Date(dateStr+'T12:00:00');d.setDate(d.getDate()+n);
return new Date(d.getTime()-d.getTimezoneOffset()*60000).toISOString().slice(0,10);
}
function renderPeriodRef(){
const sel=$('p-ref'),jan=$('p-janelas');if(!sel||!jan)return;
if(PERIOD.custom){sel.innerHTML='<option>—</option>';sel.disabled=true;jan.textContent='Datas livres: tudo é filtrado pela data da transação. Use os botões de ciclo pra voltar ao modo por fatura.';return;}
sel.disabled=false;
sel.innerHTML=CARD_CYCLES.map(c=>`<option value="${escH(c.key)}"${c.key===PERIOD.ref?' selected':''}>${escH(c.nome)} · fecha dia ${String(c.start).padStart(2,'0')}</option>`).join('');
sel.onchange=()=>trocarRefCiclo(sel.value);
jan.innerHTML=CARD_CYCLES.map(c=>{const j=janelaCartaoMes(PERIOD.mes,c.start);return `Compras ${escH(c.key)}: ${ddmm(j.from)}→${ddmm(j.to)}`;}).join(' · ')+` · Pix, débito e receitas: ${ddmm(PERIOD.from)}→${ddmm(PERIOD.to)} · Contas: ${MESES_PT[Number(PERIOD.mes.slice(5,7))-1].toLowerCase()} (mês do pagamento)`;
}
async function trocarRefCiclo(key){
const novo=cartaoPorKey(key);
if(!confirm(`Usar ${novo.nome} como cartão de referência da ${rotuloMes(PERIOD.mes)}?\n\nPix, débito e receitas deste ciclo passam a seguir as datas desse cartão, e os ciclos seguintes mantêm a escolha até você trocar de novo.`)){renderPeriodRef();return;}
await sb.from('period_refs').upsert({mes:PERIOD.mes,cartao:key},{onConflict:'mes'});
CYCLE_REFS[PERIOD.mes]=key;__CICLO_MEMO.clear();
PERIOD=periodoDoMes(PERIOD.mes);
render();
}
// primeira abertura de um ciclo novo: confirma o cartão de referência (padrão = o do ciclo anterior)
async function checarRefCicloNovo(){
const mes=mesDaData(isoD(new Date()));
if(CYCLE_REFS[mes]||window.__REF_PERGUNTADO===mes)return;
window.__REF_PERGUNTADO=mes;
const atual=cartaoPorKey(refDoMes(mes));
const manter=confirm(`Novo ciclo: ${rotuloMes(mes)}.\n\nCartão de referência: ${atual.nome} (fecha dia ${String(atual.start).padStart(2,'0')}).\n\nOK = manter · Cancelar = trocar no card Período do Painel`);
if(manter){await sb.from('period_refs').upsert({mes,cartao:atual.key},{onConflict:'mes'});CYCLE_REFS[mes]=atual.key;__CICLO_MEMO.clear();}
}
function renderAlertDivisoes(){
const el=$('alert-divisoes');if(!el)return;
const atual=cicloAtual();
// divisões em aberto de ciclos JÁ ENCERRADOS (anteriores ao ciclo atual real) = dinheiro a receber ou vínculo esquecido
const pend=Object.entries(SPLITS).flatMap(([tid,arr])=>arr.map(s=>({...s,parent:TX.find(t=>t.id===tid)}))).filter(s=>s.parent&&!s.parent.deleted&&!recebida(s)&&s.parent.date&&mesDaTx(s.parent)<atual.mes);
if(!pend.length){el.innerHTML='';return;}
const porPessoa={};
pend.forEach(s=>{const k=s.people?.name||'?';if(!porPessoa[k])porPessoa[k]={n:0,total:0,antiga:'9999-12-31'};porPessoa[k].n++;porPessoa[k].total+=abertoDe(s);if((s.parent.date||'')<porPessoa[k].antiga)porPessoa[k].antiga=s.parent.date||'';});
el.innerHTML=`<div class="card" style="border:1px solid var(--gold)">
<div class="label" style="color:var(--gold)">⚠ Divisões a receber (ciclos encerrados)</div>
<div class="msg" style="margin-top:0">Divisões de ciclos já fechados ainda sem recebimento vinculado — ou falta receber, ou falta vincular o Pix (÷↩ na transação do recebimento).</div>
${Object.entries(porPessoa).map(([nome,g])=>`<div class="row" style="font-size:13px;margin-top:8px"><span><b>${escH(nome)}</b> <span class="dim" style="font-size:11px">· ${g.n} divisão(ões) · mais antiga ${g.antiga.split('-').reverse().join('/')}</span></span><span class="mono gold">${fmt(g.total)}</span></div>`).join('')}
</div>`;
}
function renderRitmo(){
const el=$('ritmo');if(!el)return;
const hoje=new Date(Date.now()-new Date().getTimezoneOffset()*60000).toISOString().slice(0,10);
const dTot=Math.round((new Date(PERIOD.to+'T12:00:00')-new Date(PERIOD.from+'T12:00:00'))/86400000)+1;
if(hoje<PERIOD.from){el.innerHTML='<div class="msg">Este período ainda não começou.</div>';return;}
const encerrado=hoje>PERIOD.to;
const ref=encerrado?PERIOD.to:hoje;
const dPass=Math.round((new Date(ref+'T12:00:00')-new Date(PERIOD.from+'T12:00:00'))/86400000)+1;
const dRest=dTot-dPass;
// gasto do período inteiro: o que está registrado já é compromisso (parcelas futuras contam)
const G=(nat)=>PERIOD.custom?gastoLiquido(PERIOD.from,PERIOD.to,nat):gastoMes(PERIOD.mes,nat);
const gasto=G();
const gastoFix=G('fixa');
const gastoVar=G('var');
const mediaVar=dPass>0?Math.round(gastoVar/dPass*100)/100:0;
const projecao=Math.round((gastoFix+mediaVar*dTot)*100)/100;
// dados confiáveis só a partir do ciclo 11/07→10/08 (início do controle validado)
const RITMO_MIN='2026-07-11';
// mesmo ponto do ciclo anterior
const RITMO_MIN_MES='2026-08-01';
let gastoPrev=0;
if(PERIOD.custom){const prev=shiftPeriodStr(PERIOD.from,-1);gastoPrev=prev.from>=RITMO_MIN?gastoLiquido(prev.from,addDaysStr(prev.from,dPass-1),'var'):0;}
else{const pm=mesKeyShift(PERIOD.mes,-1);gastoPrev=pm>=RITMO_MIN_MES?gastoMes(pm,'var',dPass):0;}
// média dos ciclos anteriores no mesmo ponto (só ciclos validados)
let somaCiclos=0,nCiclos=0;
for(let k=1;k<=11;k++){
let g;
if(PERIOD.custom){const pk=shiftPeriodStr(PERIOD.from,-k);if(pk.from<RITMO_MIN)continue;g=gastoLiquido(pk.from,addDaysStr(pk.from,dPass-1),'var');}
else{const pk=mesKeyShift(PERIOD.mes,-k);if(pk<RITMO_MIN_MES)continue;g=gastoMes(pk,'var',dPass);}
if(g>0){somaCiclos+=g;nCiclos++;}
}
const mediaCiclos=nCiclos?somaCiclos/nCiclos:null;
const pct=(a,b)=>b>0?((a/b-1)*100):null;
const fmtDelta=(p)=>{
if(p==null)return'<span class="dim">sem base</span>';
const cls=p<=0?'green':'red';
const arrow=p<=0?'▼':'▲';
return`<span class="${cls} mono">${arrow} ${Math.abs(p).toFixed(0)}%</span>`;
};
const dPrev=pct(gastoVar,gastoPrev);
const dMed=mediaCiclos!=null?pct(gastoVar,mediaCiclos):null;
// veredito
let veredito='';
if(dPrev==null&&dMed==null)veredito='<div class="msg">Ainda sem ciclos anteriores pra comparar — o veredito aparece a partir do próximo ciclo.</div>';
else{
const abaixo=(dPrev==null||dPrev<=0)&&(dMed==null||dMed<=0);
const acima=(dPrev==null||dPrev>5)&&(dMed==null||dMed>5);
if(abaixo)veredito=`<div style="margin-top:10px;padding:8px;border:1px solid var(--green);border-radius:8px;font-size:13px"><span class="green">✓ Bom caminho:</span> suas despesas variáveis estão ${dPrev!=null?Math.abs(dPrev).toFixed(0)+'% menores que no mesmo ponto do ciclo passado':'abaixo da sua média'} — mantendo esse ritmo, o fechamento fica em ~${fmt(projecao)}.</div>`;
else if(acima)veredito=`<div style="margin-top:10px;padding:8px;border:1px solid var(--red);border-radius:8px;font-size:13px"><span class="red">⚠ Vale segurar:</span> as variáveis estão acima do seu histórico — se continuar assim, o ciclo fecha em ~${fmt(projecao)}. Cada dia a ~${fmt(mediaVar)} de variáveis pesa.</div>`;
else veredito=`<div style="margin-top:10px;padding:8px;border:1px solid var(--line);border-radius:8px;font-size:13px">Ritmo próximo do seu histórico — fechamento projetado em ~${fmt(projecao)}.</div>`;
}
const pctDias=Math.min(100,dPass/dTot*100);
el.innerHTML=`
<div class="row" style="font-size:13px"><span>Dia <b>${dPass}</b> de ${dTot}${encerrado?' (encerrado)':''}</span><span class="dim">${encerrado?'':'restam '+dRest+' dias'}</span></div>
<div class="bar-track" style="margin-top:4px"><div class="bar-fill" style="width:${pctDias.toFixed(0)}%"></div></div>
<div class="row" style="font-size:13px;margin-top:10px"><span class="dim">Gasto ${encerrado?'do período':'até hoje'} (líquido, incl. comprometido)</span><span class="mono red">${fmt(gasto)}</span></div>
<div class="row" style="font-size:12px;margin-top:4px"><span class="dim">· Fixas</span><span class="mono dim">${fmt(gastoFix)}</span></div>
<div class="row" style="font-size:12px;margin-top:2px"><span class="dim">· Variáveis</span><span class="mono">${fmt(gastoVar)}</span></div>
<div class="row" style="font-size:13px;margin-top:8px"><span class="dim">Média por dia (variáveis)</span><span class="mono">${fmt(mediaVar)}</span></div>
${encerrado?'':`<div class="row" style="font-size:13px;margin-top:4px"><span class="dim">Projeção de fechamento (fixas + ritmo das variáveis)</span><span class="mono gold">${fmt(projecao)}</span></div>`}
<div style="margin-top:10px;padding-top:8px;border-top:1px solid var(--line)">
<div class="row" style="font-size:13px"><span class="dim">Variáveis · ciclo passado, mesmo ponto (dia ${dPass})</span><span class="mono">${gastoPrev>0?fmt(gastoPrev):'—'} ${fmtDelta(dPrev)}</span></div>
<div class="row" style="font-size:13px;margin-top:4px"><span class="dim">Variáveis · média dos últimos ${nCiclos||0} ciclos, mesmo ponto</span><span class="mono">${mediaCiclos!=null?fmt(mediaCiclos):'—'} ${fmtDelta(dMed)}</span></div>
</div>
${veredito}`;
}
function thCell(key,label){
const type=COL_TYPE[key];
let active=false;
if(type==='text')active=!!FILTERS.desc;
else if(type==='date')active=!!(FILTERS.date.from||FILTERS.date.to);
else if(type==='number')active=!!(FILTERS[key].min!==''||FILTERS[key].max!=='');
else if(type==='enum')active=FILTERS[key].size>0;
const arrow=SORT.key===key?(SORT.dir==='asc'?' ▲':' ▼'):'';
return `<th class="th-filter-cell" data-col="${key}"${active?' style="color:var(--gold)"':''}>${label}${arrow} ⌄</th>`;
}
function buildTxTable(rows,allRows){
let h='<table class="tx-table"><tr>'+thSel('tx',rows)+thCell('date','Data')+thCell('desc','Descrição')+thCell('value','Valor')+thCell('saldo','Saldo')+thCell('type','Tipo')+thCell('nature','Nat.')+thCell('category','Categoria')+thCell('payment_method','Forma')+'<th></th></tr>';
let sumValor=0,sumSaldo=0,sumSplitDiscount=0;
rows.forEach(t=>{
const splitBadges=[splitBadgesHtml(t),linkBadgeHtml(t)].filter(Boolean).join(' ');
const descVal=escH(t.desc||'');
const sign=t.type==='income'?1:-1;
const sal=saldoOf(t);
sumValor+=sign*Number(t.value);
sumSaldo+=sign*sal;
sumSplitDiscount+=(Number(t.value)-sal);
h+=`<tr${SEL.tx.has(t.id)?' class="sel"':''} style="cursor:pointer" title="Toque pra ver os detalhes" data-click="txRowClick(event,'${t.id}')">
<td><input type="checkbox" class="sel-chk" data-sel="tx" data-id="${t.id}" aria-label="Selecionar" ${SEL.tx.has(t.id)?'checked':''}></td>
<td class="mono dim" style="cursor:pointer;text-decoration:underline dotted" title="Corrigir data (ex: compra que caiu na fatura seguinte)" data-click="editTxDate('${t.id}')">${(t.date||'').split('-').reverse().join('/')}</td>
<td><input class="row-edit-text desc-input" data-id="${t.id}" data-f="desc" value="${descVal}">${splitBadges?'<br>'+splitBadges:''}</td>
<td class="mono ${t.internal?'':(t.type==='income'?'green':'red')}" ${!t.pluggy_id?` style="cursor:pointer;text-decoration:underline dotted${t.internal?';color:#e8e8e8':''}" title="Lançamento manual: toque pra corrigir o valor" data-click="editTxValue('${t.id}')"`:(t.internal?'style="color:#e8e8e8"':'')}>${fmt(t.value)}${t.internal?'<br><span class="dim" style="font-size:9px">'+(ehAcerto(t)?'acerto · interna':(LINKS[t.id]?'interna · vinculada':'interna'))+'</span>':''}</td>
<td class="mono dim">${fmt(sal)}</td>
<td><select data-id="${t.id}" data-f="type" class="row-edit"><option value="expense" ${t.type==='expense'?'selected':''}>Desp.</option><option value="income" ${t.type==='income'?'selected':''}>Rec.</option></select></td>
<td><select data-id="${t.id}" data-f="nature" class="row-edit"><option value="fixa" ${t.nature==='fixa'?'selected':''}>Fixa</option><option value="variavel" ${t.nature!=='fixa'?'selected':''}>Var.</option></select></td>
<td><select data-id="${t.id}" data-f="category" class="row-edit">${CATS.map(c=>`<option value="${escH(c)}" ${c===t.category?'selected':''}>${escH(c)}</option>`).join('')}<option value="__new__">+ Nova...</option></select></td>
<td><select data-id="${t.id}" data-f="payment_method" class="row-edit"><option value="" ${!t.payment_method?'selected':''}>—</option>${PAY_METHODS.map(p=>`<option value="${escH(p)}" ${p===t.payment_method?'selected':''}>${escH(p)}</option>`).join('')}${t.payment_method&&!PAY_METHODS.includes(t.payment_method)?`<option value="${escH(t.payment_method)}" selected>${escH(t.payment_method)}</option>`:''}</select></td>
<td style="white-space:nowrap"><button class="btn-sm" data-click="openSplit('${t.id}')">÷</button>${t.type==='income'?` <button class="btn-sm" title="Vincular a divisão" data-click="openLinkSplit('${t.id}')">÷↩</button>`:''} <button class="btn-sm" style="color:var(--red)" data-click="delTx('${t.id}')">✕</button></td>
</tr>`;
});
const filtrado=allRows&&allRows.length>rows.length;
h+=`<tr style="border-top:2px solid var(--gold)">
<td></td><td></td>
<td><b style="font-size:11px">Subtotal (${rows.length}${filtrado?' de '+allRows.length:''})</b><br><span class="dim" style="font-size:10px">Descontado em divisões: ${fmt(sumSplitDiscount)}</span>${filtrado?'<br><span style="font-size:10px;color:var(--gold)">⚠ filtros ativos — '+(allRows.length-rows.length)+' transação(ões) fora da soma</span>':''}</td>
<td class="mono ${sumValor>=0?'green':'red'}"><b>${fmt(sumValor)}</b></td>
<td class="mono ${sumSaldo>=0?'green':'red'}"><b>${fmt(sumSaldo)}</b></td>
<td></td><td></td><td></td><td></td><td></td>
</tr>`;
if(filtrado){
let tv=0,ts=0;
allRows.forEach(t=>{const sign=t.type==='income'?1:-1;tv+=sign*Number(t.value);ts+=sign*saldoOf(t);});
h+=`<tr>
<td></td><td></td>
<td><span class="dim" style="font-size:10px">Período completo (${allRows.length}, sem filtros)</span></td>
<td class="mono dim" style="font-size:11px">${fmt(tv)}</td>
<td class="mono dim" style="font-size:11px">${fmt(ts)}</td>
<td></td><td></td><td></td><td></td><td></td>
</tr>`;
}
return h+'</table>';
}
function buildValidationTable(rows){
let h='<table class="tx-table"><tr>'+thSel('val',rows)+'<th>Data</th><th>Descrição</th><th>Valor</th><th>Saldo</th><th>Tipo</th><th>Nat.</th><th>Categoria</th><th>Forma</th><th>Interna</th><th>Sigiloso</th><th></th></tr>';
rows.forEach(t=>{
const splitBadges=[splitBadgesHtml(t),linkBadgeHtml(t)].filter(Boolean).join(' ');
const descVal=escH(t.desc||'');
h+=`<tr${SEL.val.has(t.id)?' class="sel"':''} style="cursor:pointer" title="Toque pra ver os detalhes" data-click="txRowClick(event,'${t.id}')">
<td><input type="checkbox" class="sel-chk" data-sel="val" data-id="${t.id}" aria-label="Selecionar" ${SEL.val.has(t.id)?'checked':''}></td>
<td class="mono dim" style="cursor:pointer;text-decoration:underline dotted" title="Corrigir data (ex: compra que caiu na fatura seguinte)" data-click="editTxDate('${t.id}')">${(t.date||'').split('-').reverse().join('/')}</td>
<td><input class="row-edit-text desc-input" data-id="${t.id}" data-f="desc" value="${descVal}">${splitBadges?'<br>'+splitBadges:''}</td>
<td class="mono ${t.type==='income'?'green':'red'}" ${!t.pluggy_id?` style="cursor:pointer;text-decoration:underline dotted" title="Lançamento manual: toque pra corrigir o valor" data-click="editTxValue('${t.id}')"`:''}>${fmt(t.value)}</td>
<td class="mono dim">${fmt(saldoOf(t))}</td>
<td><select data-id="${t.id}" data-f="type" class="row-edit"><option value="expense" ${t.type==='expense'?'selected':''}>Desp.</option><option value="income" ${t.type==='income'?'selected':''}>Rec.</option></select></td>
<td><select data-id="${t.id}" data-f="nature" class="row-edit"><option value="fixa" ${t.nature==='fixa'?'selected':''}>Fixa</option><option value="variavel" ${t.nature!=='fixa'?'selected':''}>Var.</option></select></td>
<td><select data-id="${t.id}" data-f="category" class="row-edit">${CATS.map(c=>`<option value="${escH(c)}" ${c===t.category?'selected':''}>${escH(c)}</option>`).join('')}<option value="__new__">+ Nova...</option></select></td>
<td><select data-id="${t.id}" data-f="payment_method" class="row-edit"><option value="" ${!t.payment_method?'selected':''}>—</option>${PAY_METHODS.map(p=>`<option value="${escH(p)}" ${p===t.payment_method?'selected':''}>${escH(p)}</option>`).join('')}${t.payment_method&&!PAY_METHODS.includes(t.payment_method)?`<option value="${escH(t.payment_method)}" selected>${escH(t.payment_method)}</option>`:''}</select></td>
<td style="text-align:center"><input type="checkbox" data-id="${t.id}" data-f="internal" class="row-edit-chk" ${t.internal?'checked':''}></td>
<td style="text-align:center"><input type="checkbox" data-id="${t.id}" data-f="confidential" class="row-edit-chk" ${t.confidential?'checked':''}></td>
<td style="white-space:nowrap"><button class="btn-sm" data-click="openSplit('${t.id}')">÷</button>${t.type==='income'?` <button class="btn-sm" title="Vincular a divisão" data-click="openLinkSplit('${t.id}')">÷↩</button>`:''} <button class="btn-sm" data-click="validateTx('${t.id}')" style="color:var(--green);border-color:var(--green)">✓ Validar</button> <button class="btn-sm" style="color:var(--red)" data-click="delTx('${t.id}')">✕</button></td>
</tr>`;
});
return h+'</table>';
}
function billCardPrefix(accountName){
// bills account_name (ex: "Cartão BTG BLACK") vs payment_method (ex: "Cartão BTG BLACK - 0538")
return (accountName||'').trim().toLowerCase();
}
function populateFaturaCardSelect(){
const sel=$('fatura-card');if(!sel)return;
const cards=[...new Set(BILLS.map(b=>(b.account_name||'').trim()).filter(Boolean))];
const fromTx=[...new Set(TX.filter(t=>t.source==='cartao_sync'&&t.payment_method).map(t=>t.payment_method.split(' - ')[0].trim()))];
const all=[...new Set([...cards,...fromTx])].sort((a,b)=>a.localeCompare(b,'pt-BR'));
sel.innerHTML=all.map(c=>`<option value="${c.replace(/"/g,'&quot;')}">${escH(c)}</option>`).join('');
}
function dateDiffDays(a,b){return Math.abs((new Date(a+'T12:00:00')-new Date(b+'T12:00:00'))/86400000);}
$('btn-fatura-pdf').onclick=()=>$('file-fatura').click();
$('file-fatura').onchange=async()=>{
const file=$('file-fatura').files[0];if(!file)return;
const cardPrefix=$('fatura-card').value;
if(!cardPrefix){alert('Selecione o cartão da fatura.');return;}
const isXlsx=/\.xlsx?$/i.test(file.name);
$('fatura-msg').textContent='Lendo a fatura'+(isXlsx?' (planilha)':' (PDF)')+' com IA... (pode levar ~30s)';
try{
let out;
if(isXlsx){
const buf=await file.arrayBuffer();
const wb=XLSX.read(buf,{type:'array'});
let csv='';wb.SheetNames.forEach(n=>{csv+='--- Aba: '+n+' ---\n'+XLSX.utils.sheet_to_csv(wb.Sheets[n])+'\n';});
out=await callFn({mode:'fatura_texto',csv:csv.slice(0,100000)});
}else{
const base64=await new Promise((res,rej)=>{const r=new FileReader();r.onload=()=>res(r.result.split(',')[1]);r.onerror=()=>rej(new Error('Falha ao ler arquivo'));r.readAsDataURL(file);});
out=await callFn({mode:'fatura',pdf:base64,mime:'application/pdf'});
}
const extraidas=(out.transacoes||[]).filter(t=>t.data&&t.valor>0);
if(!extraidas.length){$('fatura-msg').innerHTML='<span class="red">Nenhuma transação encontrada no arquivo. Confere se é a fatura certa?</span>';$('file-fatura').value='';return;}
// compara com o registrado desse cartão (validadas e pendentes), tolerância de 3 dias na data e 1 centavo no valor
const prefix=cardPrefix.toLowerCase();
const cardTx=TX.filter(t=>!t.deleted&&(t.payment_method||'').toLowerCase().startsWith(prefix)).map(t=>({...t,__used:false}));
const faltantes=[];
extraidas.forEach(e=>{
const tipo=e.tipo==='estorno'?'income':'expense';
const found=cardTx.find(t=>!t.__used&&t.type===tipo&&Math.abs(Number(t.value)-Number(e.valor))<0.011&&dateDiffDays(t.date,e.data)<=3);
if(found)found.__used=true;else faltantes.push({...e,tipo});
});
if(!faltantes.length){$('fatura-msg').innerHTML=`<span class="green">✓ Conferido: todas as ${extraidas.length} transações da fatura já estão registradas.</span>`;$('file-fatura').value='';return;}
const lista=faltantes.map(f=>`• ${f.data.split('-').reverse().join('/')} — ${f.descricao} — ${fmt(f.valor)}${f.parcela?' ('+f.parcela+')':''}`).join('\n');
if(!confirm(`${extraidas.length} transações na fatura, ${extraidas.length-faltantes.length} já registradas.\n\n${faltantes.length} NÃO encontradas:\n${lista}\n\nEnviar essas para a aba de Validação?`)){$('fatura-msg').textContent='Conferência concluída — nada foi importado.';$('file-fatura').value='';return;}
let inseridas=0;
for(const f of faltantes){
const desc=f.descricao+(f.parcela?' ('+f.parcela+')':'')+' [fatura]';
const{error}=await sb.from('transactions').insert({desc,value:Number(f.valor),type:f.tipo,category:'Outros',date:f.data,source:'fatura_import',payment_method:cardPrefix.includes(' - ')?cardPrefix:cardPrefix,validated:false});
if(!error)inseridas++;
}
$('fatura-msg').innerHTML=`<span class="green">✓ ${inseridas} transação(ões) enviada(s) para Validação (marcadas com [fatura]).</span>`;
$('file-fatura').value='';
await load();
}catch(e){$('fatura-msg').innerHTML='<span class="red">Erro: '+escH(e.message)+'</span>';$('file-fatura').value='';}
};
function populateAcertoPessoa(){
const sel=$('acerto-pessoa');if(!sel)return;
sel.innerHTML=PEOPLE.map(p=>`<option value="${p.id}"${/d[eé]bora/i.test(p.name)?' selected':''}>${escH(p.name)}</option>`).join('');
}
const NORM_STOP=new Set(['pix','ted','doc','transferencia','transf','pagamento','pgto','pagto','debito','credito','boleto','bankslip','slip','compra','cartao','banco','conta','corrente','ltda','eireli','via','juiz','fora','sao','rua','avenida']);
function normTxt(s){return (s||'').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/[^a-z0-9 ]/g,' ').split(/\s+/).filter(w=>w.length>2&&!NORM_STOP.has(w));}
function descSim(a,b){const ta=normTxt(a),tb=normTxt(b);if(!ta.length||!tb.length)return 0;const setB=new Set(tb);const inter=ta.filter(w=>setB.has(w)).length;return inter/Math.min(ta.length,tb.length);}
let ACERTO=null;
$('btn-acerto-upload').onclick=()=>$('file-acerto').click();
async function processAcertoConteudo(csv){
const out=await callFn({mode:'acerto',csv:(csv||'').slice(0,100000)});
const itens=(out.itens||[]).filter(i=>i.descricao&&i.valor>0);
if(!itens.length)throw new Error('Nenhum item encontrado no conteúdo.');
const pessoaId=$('acerto-pessoa').value;
const pessoa=PEOPLE.find(p=>p.id===pessoaId);
const mySplits=Object.entries(SPLITS).flatMap(([tid,arr])=>arr.filter(s=>!recebida(s)).map(s=>({...s,amount:abertoDe(s),parent:TX.find(t=>t.id===tid)}))).filter(s=>s.parent&&!s.parent.deleted&&s.person_id===pessoaId);
const usados=new Set();
const casados=[],soDela=[],euDevo=[];
itens.forEach(it=>{
if(it.direcao==='eu_devo'){euDevo.push(it);return;}
let best=null,bestScore=0;
mySplits.forEach(s=>{
if(usados.has(s.id))return;
let score=0;
const dv=Math.abs(Number(s.amount)-Number(it.valor));
if(dv<0.01)score+=2;else if(dv/Number(it.valor)<=0.01)score+=1;
if(descSim(s.parent.desc,it.descricao)>=0.4)score+=1;
if(it.data&&s.parent.date){const dd=Math.abs((new Date(s.parent.date+'T12:00:00')-new Date(it.data+'T12:00:00'))/86400000);if(dd<=6)score+=0.5;}
if(score>bestScore){bestScore=score;best=s;}
});
if(best&&bestScore>=2){usados.add(best.id);casados.push({dela:it,meu:best});}
else soDela.push(it);
});
const esquecidas=mySplits.filter(s=>!usados.has(s.id));
ACERTO={pessoa:pessoa?.name||'?',casados,soDela,euDevo,esquecidas};
renderAcerto();
$('acerto-msg').innerHTML=`<span class="green">✓ ${itens.length} itens lidos.</span> ${casados.length} casados com divisões, ${soDela.length} só no relatório, ${esquecidas.length} divisões que faltaram nele.`;
}
$('file-acerto').onchange=async()=>{
const file=$('file-acerto').files[0];if(!file)return;
$('acerto-msg').textContent='Lendo a planilha com IA...';
try{
const buf=await file.arrayBuffer();
const wb=XLSX.read(buf,{type:'array'});
let csv='';wb.SheetNames.forEach(n=>{csv+='--- Aba: '+n+' ---\n'+XLSX.utils.sheet_to_csv(wb.Sheets[n])+'\n';});
await processAcertoConteudo(csv);
}catch(e){$('acerto-msg').innerHTML='<span class="red">Erro: '+escH(e.message)+'</span>';}
$('file-acerto').value='';
};
function renderAcertoEmails(){
const el=$('acerto-emails');if(!el)return;
const pend=ACERTO_EMAILS.filter(a=>a.status==='pendente');
const outros=ACERTO_EMAILS.filter(a=>a.status!=='pendente');
let h='';
if(pend.length){
h+='<div class="label" style="margin-top:8px">📬 Relatórios recebidos por e-mail</div><div class="msg" style="margin-top:0">Mais de uma versão? Analise a mais recente e descarte as demais — nada é processado sem a sua confirmação.</div>'+pend.map(a=>{
const dt=a.email_date?new Date(a.email_date).toLocaleString('pt-BR',{day:'2-digit',month:'2-digit',hour:'2-digit',minute:'2-digit'}):'';
const preview=(a.conteudo||'').replace(/\s+/g,' ').slice(0,90);
return `<div style="margin-top:10px;padding:8px;border:1px solid var(--line);border-radius:8px">
<div class="row" style="font-size:12px"><b>${escH(a.subject||'(sem assunto)')}</b><span class="dim">${dt}</span></div>
<div class="dim" style="font-size:11px;margin-top:2px">${escH(a.origem)} — "${escH(preview)}..."</div>
<div class="row" style="gap:6px;margin-top:8px">
<button class="btn-sm" style="color:var(--green);border-color:var(--green)" data-click="usarAcertoEmail('${a.id}')">✓ Analisar este</button>
<button class="btn-sm" style="color:var(--red)" data-click="descartarAcertoEmail('${a.id}')">Descartar</button>
</div>
</div>`;
}).join('');
}
if(outros.length){
h+='<div class="label" style="margin-top:10px;font-size:10px">Relatórios anteriores</div>'+outros.map(a=>{
const dt=a.email_date?new Date(a.email_date).toLocaleString('pt-BR',{day:'2-digit',month:'2-digit',hour:'2-digit',minute:'2-digit'}):'';
return `<div class="row" style="font-size:11px;margin-top:6px;align-items:center">
<span class="dim" style="flex:1;min-width:0">${escH(a.subject||'(sem assunto)')} · ${dt} · ${escH(a.origem)} <i>(${escH(a.status)})</i></span>
<button class="btn-sm" data-click="usarAcertoEmail('${a.id}')">Reanalisar</button>
</div>`;
}).join('');
}
el.innerHTML=h;
}
window.usarAcertoEmail=async(id)=>{
const a=ACERTO_EMAILS.find(x=>x.id===id);if(!a)return;
$('acerto-msg').textContent='Analisando o relatório com IA...';
try{
await processAcertoConteudo(a.conteudo);
await sb.from('acerto_emails').update({status:'usado'}).eq('id',id);
a.status='usado';renderAcertoEmails();
}catch(e){$('acerto-msg').innerHTML='<span class="red">Erro: '+escH(e.message)+'</span>';}
};
window.descartarAcertoEmail=async(id)=>{
await sb.from('acerto_emails').update({status:'descartado'}).eq('id',id);
const a=ACERTO_EMAILS.find(x=>x.id===id);if(a)a.status='descartado';
renderAcertoEmails();
};
function acertoRow(group,idx,titulo,sub,valorDela,valorFinal,incluido,extra){
return `<div style="margin-top:10px;padding:10px;border:1px solid var(--line);border-radius:8px">
<div style="display:flex;gap:10px;align-items:flex-start">
<input type="checkbox" class="ac-inc" data-g="${group}" data-i="${idx}" ${incluido?'checked':''} data-change="recalcAcerto()" style="margin-top:2px;width:auto">
<div style="flex:1;min-width:0;font-size:13px;line-height:1.35"><b>${titulo}</b><br><span class="dim" style="font-size:11px">${escH(sub)}</span></div>
</div>
<div style="display:flex;justify-content:space-between;align-items:center;gap:8px;margin-top:8px">
<span class="dim mono" style="font-size:11px">${valorDela!=null?'no relatório: '+fmt(valorDela):''}</span>
<input type="text" inputmode="decimal" step="0.01" class="ac-final mono" data-g="${group}" data-i="${idx}" value="${Number(valorFinal).toFixed(2)}" style="width:110px;margin-top:0;text-align:right;flex:none" data-input="recalcAcerto()">
</div>
${extra||''}
</div>`;
}
function renderAcerto(){
if(!ACERTO)return;
const a=ACERTO;
// lista única em ordem cronológica, com etiqueta de tipo por item
const TAGS={c:'<span style="font-size:10px;color:var(--green)">✔ casado</span>',d:'<span style="font-size:10px;color:var(--gold)">❓ só no relatório</span>',e:'<span style="font-size:10px;color:#6cf">➕ faltou no relatório</span>',x:'<span style="font-size:10px;color:var(--red)">↩ eu devo</span>'};
const entries=[];
a.casados.forEach((c,i)=>entries.push({g:'c',i,date:c.meu.parent.date||c.dela.data||null,titulo:c.dela.descricao,sub:`minha divisão: ${c.meu.parent.desc} · ${(c.meu.parent.date||'').split('-').reverse().join('/')} · ${fmt(c.meu.amount)}`,valorDela:c.dela.valor,valorFinal:c.meu.amount,valorNum:Number(c.meu.amount)}));
a.soDela.forEach((it,i)=>entries.push({g:'d',i,date:it.data||null,titulo:it.descricao,sub:(it.data?it.data.split('-').reverse().join('/'):'sem data'),valorDela:null,valorFinal:it.valor,valorNum:Number(it.valor)}));
a.esquecidas.forEach((s,i)=>entries.push({g:'e',i,date:s.parent.date||null,titulo:s.parent.desc,sub:(s.parent.date||'').split('-').reverse().join('/')+' · divisão de '+fmt(s.amount),valorDela:null,valorFinal:s.amount,valorNum:Number(s.amount)}));
a.euDevo.forEach((it,i)=>entries.push({g:'x',i,date:it.data||null,titulo:it.descricao,sub:(it.data?it.data.split('-').reverse().join('/'):'sem data'),valorDela:null,valorFinal:-Number(it.valor),valorNum:Number(it.valor)}));
entries.sort((p,q)=>((p.date||'9999-12-31').localeCompare(q.date||'9999-12-31')));
// detecção de possível duplicidade: valores iguais/próximos (≤2% ou ≤R$1) em datas próximas (≤3 dias)
for(let i=0;i<entries.length;i++){
for(let j=i+1;j<entries.length;j++){
const A=entries[i],B=entries[j];
if(!A.date||!B.date)continue;
const dd=Math.abs((new Date(A.date+'T12:00:00')-new Date(B.date+'T12:00:00'))/86400000);
if(dd>3)continue;
const dv=Math.abs(A.valorNum-B.valorNum);
if(dv<=Math.max(1,A.valorNum*0.02)){A.dup=true;B.dup=true;}
}
}
let h='<div class="msg" style="margin-top:10px">Lista única em ordem cronológica. Valor cinza = o que veio no relatório; campo editável = valor final. Itens com <span style="color:var(--red)">⚠</span> têm valor e data próximos de outro item — confira se não é duplicidade. <b>Nada vem pré-selecionado: marque o checkbox de cada item para incluí-lo no acerto</b> (depois de conferir/ajustar o valor) — só os marcados entram nos totais e no relatório.</div>';
h+=entries.map(e=>{
let extra='';
if(e.g==='d')extra=`<div style="margin-top:8px"><button class="btn-sm" id="ac-act-d-${e.i}" data-click="acertoLinkTx(${e.i})">🔗 Vincular a uma transação do período</button></div>`;
if(e.g==='x')extra=`<div style="margin-top:8px"><button class="btn-sm" id="ac-act-x-${e.i}" data-click="acertoCriarDespesa(${e.i})">➕ Lançar como despesa no período</button></div>`;
return acertoRow(e.g,e.i,(e.dup?'<span style="color:var(--red)">⚠</span> ':'')+escH(e.titulo)+' '+TAGS[e.g],e.sub,e.valorDela,e.valorFinal,false,extra);
}).join('');
h+=`<div style="margin-top:14px;padding-top:10px;border-top:1px solid var(--line)">
<div class="row" style="font-size:13px"><span>${escH(a.pessoa)} me deve</span><span class="mono green" id="ac-tot-recebe">—</span></div>
<div class="row" style="font-size:13px;margin-top:4px"><span>Eu devo</span><span class="mono red" id="ac-tot-devo">—</span></div>
<div class="row" style="font-size:14px;margin-top:8px"><span><b>Líquido a receber</b></span><span class="mono gold" id="ac-tot-liq">—</span></div>
<button class="btn-outline" id="btn-acerto-export" style="margin-top:12px" data-click="exportAcerto()">⬇ Gerar relatório corrigido (xlsx)</button>
</div>`;
$('acerto-area').innerHTML=h;
recalcAcerto();
}
window.acertoCriarDespesa=async(i)=>{
const it=ACERTO?.euDevo?.[i];if(!it)return;
const inp=document.querySelector(`.ac-final[data-g="x"][data-i="${i}"]`);
const valor=Math.abs(Number(inp?.value||it.valor));
if(!valor)return;
if(!confirm(`Lançar despesa de ${fmt(valor)} — "${it.descricao}" (pago por ${ACERTO.pessoa}, acertado na divisão)?`))return;
const{error}=await sb.from('transactions').insert({desc:it.descricao+' (pago por '+ACERTO.pessoa+')',value:valor,type:'expense',category:'Outros',date:it.data||new Date().toISOString().slice(0,10),source:'acerto',payment_method:'Acerto '+ACERTO.pessoa,validated:true});
const btn=document.getElementById('ac-act-x-'+i);
if(error){alert('Erro: '+error.message);return;}
if(btn){btn.textContent='✓ Lançada no período';btn.disabled=true;}
};
window.acertoLinkTx=(i)=>{
const it=ACERTO?.soDela?.[i];if(!it)return;
const candidatos=TX.filter(t=>!t.deleted&&t.type==='expense').map(t=>{
const sim=descSim(t.desc,it.descricao);
const dd=(it.data&&t.date)?Math.abs((new Date(t.date+'T12:00:00')-new Date(it.data+'T12:00:00'))/86400000):999;
return{t,score:sim*2+(dd<=6?1:0)-Math.min(dd,60)/100};
}).sort((a,b)=>b.score-a.score).slice(0,12);
$('acertolink-list').innerHTML=candidatos.map(cd=>{
const sp=SPLITS[cd.t.id]||[];
const spInfo=sp.length?` · já tem ${sp.length} divisão(ões)`:'';
return `<div class="row" style="font-size:12px;margin-top:8px;align-items:center;gap:6px">
<span style="flex:1;min-width:0"><b>${escH(cd.t.desc)}</b><br><span class="dim">${(cd.t.date||'').split('-').reverse().join('/')} · ${fmt(cd.t.value)}${spInfo}</span></span>
<button class="btn-sm" data-click="acertoLinkTxConfirm(${i},'${cd.t.id}')">Vincular</button>
</div>`;
}).join('')||'<div class="msg">Nenhuma despesa encontrada.</div>';
$('modal-acertolink').classList.remove('hidden');
};
window.acertoLinkTxConfirm=async(i,txId)=>{
const it=ACERTO?.soDela?.[i];if(!it)return;
const inp=document.querySelector(`.ac-final[data-g="d"][data-i="${i}"]`);
const valor=Math.abs(Number(inp?.value||it.valor));
const personId=$('acerto-pessoa').value;
const{data:ins,error}=await sb.from('transaction_splits').insert({transaction_id:txId,person_id:personId,amount:valor}).select('*,people(name)');
$('modal-acertolink').classList.add('hidden');
if(error){alert('Erro: '+error.message);return;}
if(!SPLITS[txId])SPLITS[txId]=[];
if(ins&&ins.length)SPLITS[txId].push(ins[0]);
const btn=document.getElementById('ac-act-d-'+i);
if(btn){btn.textContent='✓ Divisão vinculada à transação';btn.disabled=true;}
};
$('btn-close-acertolink').onclick=()=>$('modal-acertolink').classList.add('hidden');
window.recalcAcerto=()=>{
let recebe=0,devo=0;
document.querySelectorAll('.ac-inc').forEach(chk=>{
if(!chk.checked)return;
const g=chk.dataset.g,i=chk.dataset.i;
const inp=document.querySelector(`.ac-final[data-g="${g}"][data-i="${i}"]`);
const v=Number(inp?.value||0);
if(v<0)devo+=-v;else recebe+=v;
});
const liq=recebe-devo;
if($('ac-tot-recebe'))$('ac-tot-recebe').textContent=fmt(recebe);
if($('ac-tot-devo'))$('ac-tot-devo').textContent=fmt(devo);
if($('ac-tot-liq'))$('ac-tot-liq').textContent=fmt(liq);
};
window.exportAcerto=()=>{
if(!ACERTO)return;
const a=ACERTO;
const itens=[];
a.casados.forEach((c,i)=>itens.push({g:'c',i,tipo:'Ela deve',date:c.meu.parent.date||c.dela.data||null,desc:c.dela.descricao+' (÷ '+c.meu.parent.desc+')',vInf:Number(c.dela.valor)}));
a.soDela.forEach((it,i)=>itens.push({g:'d',i,tipo:'Ela deve',date:it.data||null,desc:it.descricao,vInf:Number(it.valor)}));
a.esquecidas.forEach((s,i)=>itens.push({g:'e',i,tipo:'Ela deve (faltou no relatório)',date:s.parent.date||null,desc:s.parent.desc,vInf:null}));
a.euDevo.forEach((it,i)=>itens.push({g:'x',i,tipo:'Eu devo',date:it.data||null,desc:it.descricao,vInf:-Number(it.valor)}));
itens.sort((p,q)=>((p.date||'9999-12-31').localeCompare(q.date||'9999-12-31')));
const rows=[['Tipo','Data','Descrição','Valor final','Situação']];
let recebe=0,devo=0;
itens.forEach(it=>{
const chk=document.querySelector(`.ac-inc[data-g="${it.g}"][data-i="${it.i}"]`);
const inp=document.querySelector(`.ac-final[data-g="${it.g}"][data-i="${it.i}"]`);
const vf=Number(inp?.value||0);
const inc=chk?.checked;
const sit=!inc?'EXCLUÍDO':(it.vInf!=null&&Math.abs(vf-it.vInf)>0.009?'AJUSTADO':'CONFIRMADO');
rows.push([it.tipo,it.date?it.date.split('-').reverse().join('/'):'',it.desc,inc?vf:0,sit]);
if(inc){if(vf<0)devo+=-vf;else recebe+=vf;}
});
const nData=rows.length;
rows.push([]);
rows.push(['','','TOTAL a receber',recebe,'']);
rows.push(['','','TOTAL que devo',-devo,'']);
rows.push(['','','LÍQUIDO',recebe-devo,'']);
const ws=XLSX.utils.aoa_to_sheet(rows);
// fórmula viva de subtotal (coluna D), como no modelo do Carlos
ws['D'+(rows.length+1)]={t:'n',f:'SUBTOTAL(9,D2:D'+nData+')'};
ws['!ref']=ws['!ref'].replace(/:\D+\d+$/,':E'+(rows.length+1));
ws['!cols']=[{wch:26},{wch:11},{wch:44},{wch:12},{wch:12}];
const wb2=XLSX.utils.book_new();
XLSX.utils.book_append_sheet(wb2,ws,'Acerto');
XLSX.writeFile(wb2,'acerto_'+a.pessoa.toLowerCase()+'_'+new Date().toISOString().slice(0,10)+'.xlsx');
};
function renderBillAudit(){
const el=$('bill-audit');if(!el)return;
if(!BILLS.length){el.innerHTML='<div class="msg">Nenhuma fatura sincronizada ainda. Rode o Sync no Painel.</div>';return;}
const hoje=new Date().toISOString().slice(0,10);
const rows=[];
BILLS.forEach(b=>{
// fechamento: usa o oficial; se o banco não informa (ex: C6), estima dia 11 do mês do vencimento (ciclo conhecido)
let closing=b.closing_date;
const cbill=cartaoPorNome(b.account_name)||CARD_PADRAO;
// sem fechamento oficial, ou fatura lida do e-mail (que grava sempre dia 11): estima pelo dia de fechamento do próprio cartão
if((!closing||String(b.id||'').startsWith('email:'))&&b.due_date){closing=b.due_date.slice(0,8)+String(cbill.start).padStart(2,'0');}
if(!closing||closing>hoje)return; // só fatura fechada
const d=new Date(closing+'T12:00:00');
// corte real do banco: compra feita no próprio dia do fechamento (11) já cai na fatura seguinte
// então a fatura que fecha dia 11/M cobre compras de 11/(M-1) até 10/M
const start=new Date(d);start.setMonth(start.getMonth()-1);
const endD=new Date(d);endD.setDate(endD.getDate()-1);
const iso2=x=>new Date(x.getTime()-x.getTimezoneOffset()*60000).toISOString().slice(0,10);
const from=iso2(start);
const to=iso2(endD);
const prefix=billCardPrefix(b.account_name);
const txs=TX.filter(t=>!t.deleted&&(t.payment_method||'').toLowerCase().startsWith(prefix)&&(t.date||'')>=from&&(t.date||'')<=to);
const gastos=txs.filter(t=>t.type==='expense').reduce((s,t)=>s+Number(t.value),0);
const estornos=txs.filter(t=>t.type==='income'&&!/pagamento/i.test(t.desc||'')).reduce((s,t)=>s+Number(t.value),0);
const nosso=gastos-estornos;
const oficial=Number(b.total_amount||0)-Number(b.finance_charges||0);
const diff=oficial-nosso;
rows.push({card:(b.account_name||'').trim(),closing,due:b.due_date,oficial:Number(b.total_amount||0),charges:Number(b.finance_charges||0),nosso,diff,estimado:!b.closing_date});
});
if(!rows.length){el.innerHTML='<div class="msg">Nenhuma fatura fechada pra conferir ainda.</div>';return;}
// fatura fechada mais recente de cada cartão
const latestByCard={};
rows.forEach(r=>{if(!latestByCard[r.card]||r.closing>latestByCard[r.card].closing)latestByCard[r.card]=r;});
// último ciclo esperado (fecha dia 11)
const hj=new Date();
const lastExpectedClosing=(hj.getDate()>=11)?`${hj.getFullYear()}-${String(hj.getMonth()+1).padStart(2,'0')}-11`:(()=>{const p=new Date(hj);p.setMonth(p.getMonth()-1);return `${p.getFullYear()}-${String(p.getMonth()+1).padStart(2,'0')}-11`;})();
// só mostra a comparação se a fatura for do último ciclo; anteriores ficam só no aviso
const all=Object.values(latestByCard);
const recent=all.filter(r=>r.closing>=lastExpectedClosing).sort((a,b)=>(b.closing||'').localeCompare(a.closing||''));
const awaiting=all.filter(r=>r.closing<lastExpectedClosing).map(r=>r.card);
const awaitingNote=awaiting.length?`<div class="msg" style="margin-top:6px">⏳ Fatura do último ciclo (fechamento ${lastExpectedClosing.split('-').reverse().join('/')}) ainda não publicada pelo banco via Open Finance: ${awaiting.map(escH).join(', ')}. Costuma levar alguns dias — aparecerá aqui automaticamente.</div>`:'';
if(!recent.length){el.innerHTML=awaitingNote||'<div class="msg">Nenhuma fatura do último ciclo pra conferir ainda.</div>';return;}
el.innerHTML='<table class="tx-table"><tr><th>Cartão</th><th>Fechamento</th><th>Fatura oficial</th><th>Registrado aqui</th><th>Diferença</th></tr>'+recent.map(r=>{
const ok=Math.abs(r.diff)<1;
const chargeNote=r.charges>0?`<br><span class="dim" style="font-size:10px">encargos: ${fmt(r.charges)}</span>`:'';
return `<tr>
<td>${escH(r.card)}${r.estimado?' <span class="dim" style="font-size:10px">(fech. estimado)</span>':''}</td>
<td class="mono dim">${(r.closing||'').split('-').reverse().join('/')}</td>
<td class="mono">${fmt(r.oficial)}${chargeNote}</td>
<td class="mono">${fmt(r.nosso)}</td>
<td class="mono ${ok?'green':'red'}">${ok?'✓ OK':fmt(r.diff)+' faltando'}</td>
</tr>`;
}).join('')+'</table>'+awaitingNote;
}
function renderValidation(){
const rows=PENDING.slice().sort((a,b)=>(b.date||'').localeCompare(a.date||''));
podarSel('val',rows);
$('validation-table').innerHTML=rows.length?buildValidationTable(rows):'<div class="msg">Nenhuma transação pendente de validação. 🎉</div>';
}
window.validateTx=async(id)=>{
await logAndUpdate(id,'validated',true);
load();
};
function cicloDeData(dateStr){
const[y,m,d]=dateStr.split('-').map(Number);
const f=d>=CYCLE?new Date(y,m-1,CYCLE):new Date(y,m-2,CYCLE);
const t=new Date(f.getFullYear(),f.getMonth()+1,CYCLE-1);
const iso=x=>new Date(x.getTime()-x.getTimezoneOffset()*60000).toISOString().slice(0,10);
return{from:iso(f),to:iso(t)};
}
// fluxo ao marcar uma despesa como Fixa: oferece incluir no plano de Previsões,
// como conta perene ou parcelada (vigência limitada às parcelas restantes)
async function fixaFlow(txId){
const t=TX.find(x=>x.id===txId);
if(!t||t.type!=='expense'||t.internal)return;
if(!confirm('Adicionar "'+t.desc+'" ao plano de contas fixas (Previsões)?\n\nOK = sim · Cancelar = só marcar como fixa, sem previsão'))return;
const descPadrao=t.desc.replace(/\s*\(\d+\/\d+\)\s*/,' ').replace(/\s*\[fatura\]\s*/,' ').trim();
const nome=(prompt('Nome da conta no plano:',descPadrao)||'').trim();
if(!nome)return;
const valor=Math.max(0,saldoOf(t));
const parcTxt=(prompt('É parcelada com fim definido?\n\nDigite no formato ATUAL/TOTAL (ex: 1/6 — esta é a 1ª de 6 parcelas).\nDeixe VAZIO se for uma fixa perene (sem fim).','')||'').trim();
const cicloTx=mesDe(t.date||new Date().toISOString().slice(0,10)); // fixas: competência = mês-calendário
let validUntil=null,obs=null;
if(parcTxt){
const m=/^(\d+)\s*\/\s*(\d+)$/.exec(parcTxt);
if(!m){alert('Formato inválido — use ATUAL/TOTAL, ex: 1/6. Nada foi criado no plano.');return;}
const atual=Number(m[1]),total=Number(m[2]);
if(atual<1||total<atual){alert('Parcelas inconsistentes. Nada foi criado no plano.');return;}
const restantes=total-atual; // meses APÓS o atual
const ultimoMes=restantes>0?shiftMes(cicloTx.from,restantes):cicloTx;
validUntil=ultimoMes.to;
obs='parcela '+atual+'/'+total;
}
// evita duplicar conta existente no plano
if(FC.find(x=>x.desc===nome)){alert('Já existe uma conta "'+nome+'" no plano — nada foi criado. Ajuste pelo "editar plano" se necessário.');return;}
await sb.from('forecasts').insert({desc:nome,amount:valor,valid_from:cicloTx.from,valid_until:validUntil});
// a parcela que motivou a marcação já está paga neste ciclo, vinculada à transação
await sb.from('fixed_checks').insert({cycle_from:cicloTx.from,forecast_desc:nome,valor,paid_date:t.date,tx_id:t.id,status:'pago',obs});
alert(parcTxt?('✓ "'+nome+'" no plano até '+validUntil.split('-').reverse().join('/')+' ('+obs+' já marcada como paga). As próximas parcelas aparecem em aberto nas Previsões, mês a mês.'):('✓ "'+nome+'" adicionada ao plano como conta perene, e o pagamento deste mês já está marcado.'));
await load();
}
// valor só é editável em lançamento manual (o que vem do banco/fatura é a verdade do extrato)
window.editTxValue=async(id)=>{
const t=TX.find(x=>x.id===id);if(!t||t.pluggy_id)return;
const r=prompt(`Corrigir o valor de "${t.desc}"\n\nValor atual: ${fmt(t.value)}\nNovo valor (aceita fórmula, ex: =66+40):`,Number(t.value).toFixed(2));
if(r===null)return;
let novo;const s=r.trim();
try{novo=s.startsWith('=')?calcExcel(s,Number(t.value)):(s.includes(',')?Number(s.replace(/\./g,'').replace(',','.')):Number(s));}catch(e){alert('Fórmula inválida: '+e.message);return;}
novo=Math.round(Math.abs(novo)*100)/100;
if(!novo||isNaN(novo)){alert('Valor inválido. Nada foi alterado.');return;}
if(Math.abs(novo-Number(t.value))<0.005)return;
const sp=SPLITS[id]||[];
const somaPos=sp.filter(s=>Number(s.amount)>0).reduce((s,x)=>s+Number(x.amount),0);
let aviso='';
if(ehAcerto(t)&&sp.length)aviso='\n\nAcerto: a parte da pessoa é mantida e o reembolso é recalculado.';
else if(somaPos>novo)aviso='\n\n⚠ As divisões ('+fmt(somaPos)+') passam a ser maiores que o novo valor. Revise no ÷ depois.';
if(!confirm(`Confirmar o novo valor de "${t.desc}"?\n\n${fmt(t.value)} → ${fmt(novo)}${aviso}`))return;
if(ehAcerto(t)){
// mantém a parte dela (total antigo − reembolso) e recalcula o reembolso sobre o total novo
for(const s of sp)if(Number(s.amount)<0){const parte=Number(t.value)-Math.abs(Number(s.amount));await sb.from('transaction_splits').update({amount:-Math.max(0,Math.round((novo-parte)*100)/100)}).eq('id',s.id);}
}
await logAndUpdate(id,'value',novo);
await load();
};
window.editTxDate=async(id)=>{
const t=TX.find(x=>x.id===id);if(!t)return;
const atualBr=(t.date||'').split('-').reverse().join('/');
const novoBr=(prompt(`Corrigir a data de "${t.desc}"\n\nÚtil quando a compra foi feita na véspera do fechamento mas só entrou na fatura seguinte.\n\nNova data (DD/MM/AAAA):`,atualBr)||'').trim();
if(!novoBr||novoBr===atualBr)return;
const m=/^(\d{2})\/(\d{2})\/(\d{4})$/.exec(novoBr);
if(!m){alert('Data inválida — use o formato DD/MM/AAAA. Nada foi alterado.');return;}
const iso=`${m[3]}-${m[2]}-${m[1]}`;
const dt=new Date(iso+'T12:00:00');
if(isNaN(dt.getTime())||dt.getFullYear()<2020||dt.getFullYear()>2035){alert('Data fora do intervalo esperado. Nada foi alterado.');return;}
const cicloDe=d=>{const[y,mo,dd]=d.split('-').map(Number);const f=dd>=CYCLE?new Date(y,mo-1,CYCLE):new Date(y,mo-2,CYCLE);return `${f.getFullYear()}-${String(f.getMonth()+1).padStart(2,'0')}-${String(f.getDate()).padStart(2,'0')}`;};
const mudouCiclo=mesDaTx(t,t.date||iso)!==mesDaTx(t,iso);
if(!confirm(`Confirmar a alteração da data?\n\n"${t.desc}" — ${fmt(t.value)}\n${atualBr} → ${novoBr}${mudouCiclo?'\n\n⚠ A transação MUDA DE CICLO (afeta Painel, Ritmo e conferência de fatura).':''}`))return;
await logAndUpdate(id,'date',iso);
render();
};
function contaOrigem(t){return t.conta_origem||(t.type==='expense'?t.account_name:null)||'';}
function contaDestino(t){return t.conta_destino||(t.type==='income'?t.account_name:null)||'';}
window.txRowClick=(e,id)=>{
if(e.target.closest('input,select,button,textarea,a,td[data-click]'))return; // campos e ações da linha seguem funcionando
openTxDetail(id);
};
const SRC_TXT={conta_sync:'Open Finance (conta)',cartao_sync:'Open Finance (cartão)',fatura_email:'Fatura por e-mail',manual:'Lançamento manual'};
const FIELD_TXT={desc:'Descrição',value:'Valor',date:'Data',type:'Tipo',nature:'Natureza',category:'Categoria',payment_method:'Forma',internal:'Interna',validated:'Validada',account_name:'Conta',conta_origem:'Conta de origem',conta_destino:'Conta de destino'};
window.openTxDetail=async(id)=>{
const t=TX.find(x=>x.id===id);if(!t)return;
const esc=s=>String(s??'').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/"/g,'&quot;');
const sp=SPLITS[t.id]||[];
const fixas=FIXED_CHECKS.filter(k=>k.tx_id===t.id&&k.status==='pago');
const contas=[...new Set(TX.flatMap(x=>[x.account_name,x.conta_origem,x.conta_destino]).filter(Boolean))].sort();
const linha=(k,v)=>`<div class="row" style="font-size:12px;margin-top:6px;gap:10px;align-items:flex-start"><span class="dim" style="flex:none">${k}</span><span style="text-align:right;min-width:0;overflow-wrap:anywhere">${v}</span></div>`;
const recebDe=s=>{
const rs=s.paid_tx_id?[{id:s.paid_tx_id,v:s.amount}]:(s.pays||[]).map(p=>({id:p.receipt_tx_id,v:p.amount}));
if(!rs.length)return'';
return rs.map(r=>{const x=TX.find(y=>y.id===r.id);return `<div class="row dim" style="font-size:11px;margin-top:3px;padding-left:10px"><span style="min-width:0;overflow-wrap:anywhere">🔗 ${esc(x?.desc||'recebimento')}${x?.date?' · '+x.date.split('-').reverse().join('/'):''}</span><span class="mono" style="white-space:nowrap">${fmt(r.v)} <button class="btn-sm" style="padding:2px 7px;font-size:10px;color:var(--red)" title="Desvincular este recebimento" data-click="unlinkSplit('${s.id}','${r.id}')">✕</button></span></div>`;}).join('');
};
$('txd-body').innerHTML=`
<div style="font-size:15px;font-weight:700;margin-top:4px">${esc(t.desc)}</div>
<div class="mono ${t.type==='income'?'green':'red'}" style="font-size:22px;font-weight:800;margin-top:2px">${t.type==='income'?'+':'−'} ${fmt(t.value)}</div>
${linha('Data',(t.date||'').split('-').reverse().join('/'))}
${linha('Tipo',t.type==='income'?'Receita':'Despesa')}
${linha('Natureza',t.nature==='fixa'?'Fixa':'Variável')}
${linha('Categoria',esc(t.category||'—'))}
${linha('Forma de pagamento',esc(t.payment_method||'—'))}
${linha('Sua parte (após divisões)','<span class="mono">'+fmt(saldoOf(t))+'</span>')}
${linha('Interna',t.internal?'Sim':'Não')}
${linha('Validada',t.validated===false?'Pendente':'Sim')}
${linha('Origem do registro',esc(SRC_TXT[t.source]||t.source||'—'))}
<div style="border-top:1px solid var(--line);margin-top:12px;padding-top:10px">
<div class="label" style="margin:0">Contas</div>
<datalist id="txd-contas">${contas.map(n=>`<option value="${esc(n)}">`).join('')}</datalist>
<div style="font-size:11px;margin-top:8px" class="dim">Conta de origem (de onde o dinheiro saiu)</div>
<input id="txd-origem" list="txd-contas" value="${esc(contaOrigem(t))}" placeholder="—" style="margin-top:4px">
<div style="font-size:11px;margin-top:8px" class="dim">Conta de destino (onde o dinheiro entrou)</div>
<input id="txd-destino" list="txd-contas" value="${esc(contaDestino(t))}" placeholder="—" style="margin-top:4px">
<button class="btn-outline" style="margin-top:8px" data-click="saveTxContas('${t.id}')">Salvar contas</button>
</div>
${sp.length?`<div style="border-top:1px solid var(--line);margin-top:12px;padding-top:10px"><div class="label" style="margin:0">Divisões</div>${sp.map(s=>linha(esc(s.people?.name||'?')+(s.formula?' <span class="dim mono" style="font-size:10px">ƒ '+esc(s.formula)+'</span>':''),'<span class="mono">'+fmt(s.amount)+'</span> '+(recebida(s)?'<span class="green">✓ recebida</span>':((s.pays||[]).length?'<span class="gold">falta '+fmt(abertoDe(s))+'</span>':'<span class="dim">em aberto</span>')))+recebDe(s)).join('')}</div>`:''}
${(LINKS[t.id]||[]).length?`<div style="border-top:1px solid var(--line);margin-top:12px;padding-top:10px"><div class="label" style="margin:0">🔗 Recebimento vinculado a</div>${LINKS[t.id].map(l=>linha(esc(l.parent?.desc||'transação')+' <span class="dim">· '+esc(l.split.people?.name||'?')+' · '+esc((l.parent?.date||'').split('-').reverse().join('/'))+'</span>','<span class="mono">'+fmt(l.amount)+'</span>')).join('')}</div>`:''}
${fixas.length?`<div style="border-top:1px solid var(--line);margin-top:12px;padding-top:10px"><div class="label" style="margin:0">Conta fixa vinculada</div>${fixas.map(k=>linha(esc(k.forecast_desc),'<span class="mono">'+fmt(k.valor)+'</span> · '+esc(MESES_PT[Number(k.cycle_from.slice(5,7))-1]||'')+'/'+k.cycle_from.slice(0,4))).join('')}</div>`:''}
<div style="border-top:1px solid var(--line);margin-top:12px;padding-top:10px"><div class="label" style="margin:0">Histórico de edições</div><div id="txd-hist" class="dim" style="font-size:11px;margin-top:6px">Carregando…</div></div>`;
$('modal-txdetail').classList.remove('hidden');
const{data:hist}=await sb.from('audit_log').select('*').eq('transaction_id',id).order('created_at',{ascending:false}).limit(30);
$('txd-hist').innerHTML=(hist&&hist.length)?hist.map(h=>`<div style="margin-top:4px">${new Date(h.created_at).toLocaleDateString('pt-BR')} · <b>${esc(FIELD_TXT[h.field]||h.field||h.action)}</b>: ${esc(h.old_value)} → ${esc(h.new_value)}</div>`).join(''):'Nenhuma edição manual.';
};
window.saveTxContas=async(id)=>{
const t=TX.find(x=>x.id===id);if(!t)return;
const o=$('txd-origem').value.trim(),d=$('txd-destino').value.trim();
const mud=[];
if(o!==contaOrigem(t))mud.push(['conta_origem',o,contaOrigem(t)]);
if(d!==contaDestino(t))mud.push(['conta_destino',d,contaDestino(t)]);
if(!mud.length){$('modal-txdetail').classList.add('hidden');return;}
if(!confirm('Confirmar as contas de "'+t.desc+'"?\n\n'+mud.map(([f,n,a])=>(f==='conta_origem'?'Origem: ':'Destino: ')+(a||'—')+' → '+(n||'—')).join('\n')))return;
for(const[f,n]of mud)await logAndUpdate(id,f,n||null);
$('modal-txdetail').classList.add('hidden');
render();
};
async function acertoFlow(id,vira){
const t=TX.find(x=>x.id===id);if(!t)return false;
const sp=SPLITS[id]||[];
if(vira){
if(!confirm(`Acerto: a pessoa da divisão pagou "${t.desc}" (${fmt(t.value)}) e você a reembolsa pela sua parte.\n\nA transação passa a ser interna (o valor total não entra no seu gasto) e a divisão fica negativa: desconta do que a pessoa te deve e entra no seu gasto do período.${sp.length?'\n\nA parte dela já lançada continua a mesma, e o app grava o reembolso (total − parte dela) como negativo.':'\n\nDepois, use ÷ na transação e informe a parte dela, como numa divisão normal.'}\n\nConfirmar?`))return false;
if(!t.internal)await logAndUpdate(id,'internal',true);
for(const s of sp)if(Number(s.amount)>0)await sb.from('transaction_splits').update({amount:-Math.max(0,Math.round((Number(t.value)-Number(s.amount))*100)/100)}).eq('id',s.id);
}else{
if(!confirm(`Tirar "${t.desc}" do modo Acerto?\n\nA transação deixa de ser interna e a divisão volta a ser a parte dela (positiva: a pessoa te deve).`))return false;
if(t.internal)await logAndUpdate(id,'internal',false);
for(const s of sp)if(Number(s.amount)<0)await sb.from('transaction_splits').update({amount:Math.max(0,Math.round((Number(t.value)-Math.abs(Number(s.amount)))*100)/100)}).eq('id',s.id);
}
await load();
return true;
}
async function logAndUpdate(id,field,newVal){
const row=TX.find(t=>t.id===id);
const oldVal=row?row[field]:null;
if(String(oldVal)===String(newVal))return;
await sb.from('audit_log').insert({transaction_id:id,action:'edit',field,old_value:String(oldVal),new_value:String(newVal)});
const upd={[field]:newVal};
if(field==='desc'||field==='payment_method'||field==='account_name'||field==='conta_origem'||field==='conta_destino'){
const lf=new Set((row&&row.locked_fields)||[]);
lf.add(field);
upd.locked_fields=[...lf];
}
await sb.from('transactions').update(upd).eq('id',id);
if(row){row[field]=newVal;if(upd.locked_fields)row.locked_fields=upd.locked_fields;}
}
document.addEventListener('change',async e=>{
if(e.target.classList.contains('row-edit')){
const id=e.target.dataset.id,f=e.target.dataset.f,v=e.target.value;
if(f==='category'&&v==='__new__'){
const name=(prompt('Nome da nova categoria:')||'').trim();
if(!name){render();return;}
await sb.from('categories').insert({name}).select();
const{data}=await sb.from('categories').select('*').order('name');
CATS=(data||[]).map(x=>x.name);
await logAndUpdate(id,'category',name);
render();
return;
}
const antesPM=f==='payment_method'?(TX.find(x=>x.id===id)||{}).payment_method:null;
if(f==='payment_method'&&(v==='Acerto')!==(antesPM==='Acerto')){if(!(await acertoFlow(id,v==='Acerto'))){render();return;}}
await logAndUpdate(id,f,v);
if(f==='nature'&&v==='fixa'){await fixaFlow(id);}
render();
}
if(e.target.classList.contains('row-edit-chk')){
const id=e.target.dataset.id,f=e.target.dataset.f,v=e.target.checked;
await logAndUpdate(id,f,v);
render();
}
});
// ===== edição em lote =====
let SEL_ULTIMO=null; // última caixa marcada, para o Shift+clique
function abaSel(){const t=document.querySelector('.tab.on')?.dataset.tab;return t==='painel'?'tx':t==='validacao'?'val':null;}
function selTxs(k){return[...SEL[k]].map(id=>TX.find(t=>t.id===id)).filter(Boolean);}
// só continua selecionado o que está visível: o lote nunca atinge uma linha escondida por filtro ou período
function podarSel(k,rows){const v=new Set(rows.map(t=>t.id));SEL[k].forEach(id=>{if(!v.has(id))SEL[k].delete(id);});}
function thSel(k,rows){return `<th style="width:22px"><input type="checkbox" class="sel-all" data-sel="${k}" aria-label="Selecionar todas as visíveis" title="Selecionar todas as visíveis" ${rows.length&&rows.every(t=>SEL[k].has(t.id))?'checked':''}></th>`;}
const LOTE_CAMPOS={
category:{nome:'Categoria',ops:()=>CATS.map(c=>[c,c])},
nature:{nome:'Natureza',ops:()=>[['variavel','Variável'],['fixa','Fixa']]},
payment_method:{nome:'Forma',ops:()=>PAY_METHODS.filter(p=>p!=='Acerto').map(p=>[p,p])},
internal:{nome:'Interna',ops:()=>[['true','Sim'],['false','Não']]},
};
let LOTE_CAMPO='category';
function renderLoteBar(){
const el=$('lote-bar'),k=abaSel();
const txs=k?selTxs(k):[];
if(!txs.length){el.classList.add('hidden');el.innerHTML='';document.body.style.paddingBottom='';return;}
const soma=c2(txs.reduce((a,t)=>a+(t.type==='income'?1:-1)*Number(t.value),0));
const nRec=txs.filter(t=>t.type==='income').length;
el.innerHTML=`<div>
<span style="font-size:12px"><b>${txs.length}</b> selecionada${txs.length>1?'s':''} · <span class="mono ${soma>=0?'green':'red'}">${fmt(soma)}</span></span>
${nRec?`<button class="btn-sm" style="color:var(--green);border-color:var(--green)" data-click="loteVincular()">🔗 Vincular a divisão</button>`:''}
<span style="display:inline-flex;gap:4px;align-items:center;flex-wrap:wrap"><select id="lote-campo" aria-label="Campo">${Object.entries(LOTE_CAMPOS).map(([f,c])=>`<option value="${f}"${f===LOTE_CAMPO?' selected':''}>${escH(c.nome)}</option>`).join('')}</select><select id="lote-valor" aria-label="Novo valor">${LOTE_CAMPOS[LOTE_CAMPO].ops().map(([v,l])=>`<option value="${escH(v)}">${escH(l)}</option>`).join('')}</select><button class="btn-sm" data-click="loteAplicar()">Aplicar</button></span>
${k==='val'?'<button class="btn-sm" style="color:var(--green);border-color:var(--green)" data-click="loteValidar()">✓ Validar</button>':''}
<button class="btn-sm" data-click="loteLimpar()">Limpar</button>
</div>`;
el.classList.remove('hidden');
document.body.style.paddingBottom='140px'; // a barra não pode cobrir as últimas linhas
$('lote-campo').onchange=e=>{LOTE_CAMPO=e.target.value;renderLoteBar();};
}
document.addEventListener('click',e=>{
const c=e.target;if(!c.classList)return;
if(c.classList.contains('sel-all')){
const k=c.dataset.sel;
document.querySelectorAll(`.sel-chk[data-sel="${k}"]`).forEach(x=>marcarSel(x,c.checked));
SEL_ULTIMO=null;renderLoteBar();
}else if(c.classList.contains('sel-chk')){
const k=c.dataset.sel,todas=[...document.querySelectorAll(`.sel-chk[data-sel="${k}"]`)];
const de=todas.findIndex(x=>SEL_ULTIMO&&x.dataset.id===SEL_ULTIMO),ate=todas.indexOf(c);
if(e.shiftKey&&de>=0)todas.slice(Math.min(de,ate),Math.max(de,ate)+1).forEach(x=>marcarSel(x,c.checked));
else marcarSel(c,c.checked);
SEL_ULTIMO=c.dataset.id;
const all=document.querySelector(`.sel-all[data-sel="${k}"]`);if(all)all.checked=todas.every(x=>x.checked);
renderLoteBar();
}
});
function marcarSel(x,on){x.checked=on;x.closest('tr').classList.toggle('sel',on);SEL[x.dataset.sel][on?'add':'delete'](x.dataset.id);}
window.loteLimpar=()=>{const k=abaSel();if(k)SEL[k].clear();render();};
window.loteVincular=()=>{
const recs=selTxs(abaSel()).filter(t=>t.type==='income');
if(!recs.length)return;
if(recs.length>1&&recs.every(r=>sobraDe(r)<0.01)){alert('Os recebimentos selecionados já estão totalmente vinculados.');return;}
openLinkSplit(recs.length>1?recs.map(r=>r.id):recs[0].id);
};
// grava um campo em várias transações, com uma linha no Histórico para cada (dá pra reverter uma a uma)
async function gravarLote(txs,field,val){
const mud=txs.filter(t=>String(t[field])!==String(val));
if(!mud.length)return 0;
if(field==='payment_method'){for(const t of mud)await logAndUpdate(t.id,field,val);return mud.length;} // trava o campo linha a linha
const ids=mud.map(t=>t.id);
const{error}=await sb.from('transactions').update({[field]:val}).in('id',ids);if(error)throw error;
const a=await sb.from('audit_log').insert(mud.map(t=>({transaction_id:t.id,action:'edit',field,old_value:String(t[field]),new_value:String(val)})));if(a.error)throw a.error;
return mud.length;
}
async function rodarLote(txs,field,val){
document.querySelectorAll('#lote-bar button').forEach(b=>b.disabled=true);
try{await gravarLote(txs,field,val);}catch(e){alert('Erro na edição em lote: '+(e.message||e));}
await load();
}
window.loteAplicar=async()=>{
let txs=selTxs(abaSel());
const f=LOTE_CAMPO,bruto=$('lote-valor').value,val=f==='internal'?bruto==='true':bruto;
const rot=$('lote-valor').selectedOptions[0]?.textContent||bruto;
let aviso='';
if(f==='payment_method'||f==='internal'){const n=txs.filter(ehAcerto).length;if(n){txs=txs.filter(t=>!ehAcerto(t));aviso+=`\n\n${n} em modo Acerto não entram: mude essas uma a uma.`;}}
if(f==='internal'&&!val){const n=txs.filter(t=>LINKS[t.id]).length;if(n)aviso+=`\n\n⚠ ${n} estão vinculadas a divisões e voltariam a contar como receita.`;}
if(f==='nature'&&val==='fixa')aviso+='\n\nElas não são incluídas no plano de contas fixas. Para isso, marque como Fixa uma a uma.';
if(!txs.length){alert('Nenhuma transação selecionada pode receber essa alteração.'+aviso);return;}
if(!confirm(`Mudar ${LOTE_CAMPOS[f].nome} para "${rot}" em ${txs.length} transação(ões)?${aviso}`))return;
await rodarLote(txs,f,val);
};
window.loteValidar=async()=>{
const txs=selTxs('val');
if(!txs.length||!confirm(`Validar ${txs.length} transação(ões)? Elas passam a entrar nos totais do Painel.`))return;
await rodarLote(txs,'validated',true);
};
document.addEventListener('blur',async e=>{
if(e.target.classList&&e.target.classList.contains('row-edit-text')){
const id=e.target.dataset.id,f=e.target.dataset.f,v=e.target.value;
await logAndUpdate(id,f,v);
}
},true);
$('p-de').addEventListener('change',()=>{PERIOD={...PERIOD,from:$('p-de').value,custom:true};render();});
$('p-ate').addEventListener('change',()=>{PERIOD={...PERIOD,to:$('p-ate').value,custom:true};render();});
$('btn-ciclo').addEventListener('click',()=>{PERIOD=cicloAtual();render();});
function shiftCycle(dir){
// desloca o ciclo selecionado em ±1 mês, mantendo o padrão do app (dia 11 → dia 10)
const base=PERIOD.custom?mesDaData(PERIOD.from):PERIOD.mes;
PERIOD=periodoDoMes(mesKeyShift(base,dir));
render();
}
$('btn-ciclo-prev').addEventListener('click',()=>shiftCycle(-1));
$('btn-ciclo-next').addEventListener('click',()=>shiftCycle(1));
$('btn-export').addEventListener('click',()=>{
const mtxFull=TX.filter(t=>!t.deleted&&t.validated!==false&&noPeriodo(t));
// exporta exatamente o que a tabela mostra: mesmos filtros e mesma ordenação
const mtx=applySort(applyFilters(mtxFull));
if(!mtx.length){alert(mtxFull.length?'Nenhuma transação visível com os filtros atuais — ajuste os filtros ou limpe-os pra exportar.':'Não há transações no período selecionado.');return;}
const exportFiltrado=mtx.length<mtxFull.length;
const ACC_FMT='_-"R$" * #,##0.00_-;-"R$" * #,##0.00_-;_-"R$" * "-"??_-;_-@_-';
const headerCols=['Data','Descrição','Valor','Divisão','Saldo','Sinal','Tipo','Natureza','Categoria','Forma de Pagamento','Conta de origem','Conta de destino','Investimento','Interna','Divisão (detalhe)'];
const colIdx={};headerCols.forEach((h,i)=>colIdx[h]=i);
const colLetter=i=>XLSX.utils.encode_col(i);
const rows=mtx.map(t=>{
const sp=SPLITS[t.id]||[];
const splitTotal=sp.reduce((s,x)=>s+Number(x.amount),0);
const splitTxt=sp.map(s=>`${s.people?.name||'?'}: ${Number(s.amount).toFixed(2)}`).join('; ');
const[y,m,d]=(t.date||'2000-01-01').split('-').map(Number);
return{
'Data':new Date(y,m-1,d),
'Descrição':t.desc||'',
'Valor':Number(t.value),
'Divisão':splitTotal,
'Saldo':0,
'Sinal':t.type==='income'?Number(t.value):-Number(t.value),
'Tipo':t.type==='income'?'Receita':'Despesa',
'Natureza':t.nature==='fixa'?'Fixa':'Variável',
'Categoria':t.category||'',
'Forma de Pagamento':t.payment_method||'',
'Investimento':t.category==='Investimento'?'Sim':'Não',
'Conta de origem':contaOrigem(t),
'Conta de destino':contaDestino(t),
'Interna':t.internal?'Sim':'Não',
'Divisão (detalhe)':splitTxt,
};
});
const ws=XLSX.utils.json_to_sheet(rows,{header:headerCols});
const firstDataRow=2;
const lastDataRow=firstDataRow+rows.length-1;
for(let r=0;r<rows.length;r++){
const sheetRow=firstDataRow+r;
const valorRef=colLetter(colIdx['Valor'])+sheetRow;
const divisaoRef=colLetter(colIdx['Divisão'])+sheetRow;
const saldoRef=colLetter(colIdx['Saldo'])+sheetRow;
ws[saldoRef]={t:'n',f:`${valorRef}-${divisaoRef}`};
const dataRef=colLetter(colIdx['Data'])+sheetRow;
if(ws[dataRef])ws[dataRef].z='dd-mm-yyyy';
[valorRef,divisaoRef,saldoRef].forEach(ref=>{if(ws[ref])ws[ref].z=ACC_FMT;});
}
const subtotalRow=lastDataRow+1;
ws[colLetter(colIdx['Descrição'])+subtotalRow]={t:'s',v:'SUBTOTAL'};
['Valor','Divisão','Saldo'].forEach(h=>{
const col=colLetter(colIdx[h]);
ws[col+subtotalRow]={t:'n',f:`SUM(${col}${firstDataRow}:${col}${lastDataRow})`,z:ACC_FMT};
});
const range=XLSX.utils.decode_range(ws['!ref']);
range.e.r=subtotalRow-1;
ws['!ref']=XLSX.utils.encode_range(range);
ws['!cols']=[{wch:12},{wch:36},{wch:12},{wch:12},{wch:12},{wch:12},{wch:10},{wch:10},{wch:16},{wch:18},{wch:24},{wch:24},{wch:12},{wch:10},{wch:30}];
const wb=XLSX.utils.book_new();
XLSX.utils.book_append_sheet(wb,ws,'Transações');
XLSX.writeFile(wb,`transacoes_${PERIOD.from}_a_${PERIOD.to}${exportFiltrado?'_filtrado_'+mtx.length+'de'+mtxFull.length:''}.xlsx`);
});
// aceita um recebimento ou vários (lote)
window.openLinkSplit=(txIds)=>{
const recs=(Array.isArray(txIds)?txIds:[txIds]).map(id=>TX.find(t=>t.id===id)).filter(Boolean);
if(!recs.length)return;
const lote=recs.length>1,tx=recs[0],txId=tx.id;
const disp=c2(recs.reduce((a,r)=>a+sobraDe(r),0));
window.__LINK_RECS=recs.map(r=>r.id);
const modal=$('modal-linksplit');
$('linksplit-titulo').textContent=lote?`Vincular ${recs.length} recebimentos a uma divisão`:'Vincular a uma divisão';
const allSplits=Object.entries(SPLITS).flatMap(([tid,arr])=>arr.map(s=>({...s,parent:TX.find(t=>t.id===tid)}))).filter(s=>s.parent&&!s.parent.deleted);
const linked=lote?[]:(LINKS[txId]||[]);
const unpaid=allSplits.filter(s=>!recebida(s)).sort((a,b)=>(b.parent.date||'').localeCompare(a.parent.date||''));
const jaLigados=lote?recs.filter(r=>LINKS[r.id]).length:0;
$('linksplit-atual').innerHTML=lote?`<div class="row" style="font-size:13px;margin-top:8px"><span>Soma disponível</span><b class="mono green">${fmt(disp)}</b></div>${jaLigados?`<div class="msg gold">Já vinculados antes: ${jaLigados}. Desses só entra o que ainda não foi usado.</div>`:''}`
:linked.length?'<div class="label" style="margin-top:8px">Já vinculado a:</div>'+linked.map(l=>`<div class="row" style="font-size:12px;margin-top:6px"><span>${escH(l.split.people?.name||'?')} — ${fmt(l.amount)}${Math.abs(l.amount-Number(l.split.amount))>0.009?` de ${fmt(l.split.amount)}`:''} <span class="dim">(${escH(l.parent?.desc||'transação')}, ${(l.parent?.date||'').split('-').reverse().join('/')})</span></span><button class="btn-sm" style="color:var(--red)" data-click="unlinkSplit('${l.split.id}','${txId}')">Desvincular</button></div>`).join('')+`<div style="margin-top:6px"><button class="btn-sm" style="color:var(--red)" data-click="unlinkAllFromTx('${txId}')">Desvincular todas (${linked.length}) deste recebimento</button></div>`:'';
// vínculo em lote por pessoa E ciclo (11→10): o Pix do acerto quita o pacote do ciclo fechado
function cicloDe(tx){
if(!tx||!tx.date)return{key:'sem-data',label:'sem data'};
const mes=mesDaTx(tx);const p=periodoDoMes(mes);
return{key:mes,label:rotuloMes(mes)+' ('+ddmm(p.from)+'→'+ddmm(p.to)+')'};
}
window.__LINK_GROUPS={};
const grupos={};
unpaid.forEach(s=>{
const cic=cicloDe(s.parent);
const k=(s.person_id||'?')+'|'+cic.key;
if(!grupos[k])grupos[k]={name:s.people?.name||'?',ciclo:cic.label,cicloKey:cic.key,ids:[],itens:[],total:0};
grupos[k].ids.push(s.id);grupos[k].itens.push({id:s.id,amount:abertoDe(s),date:s.parent.date||''});grupos[k].total+=abertoDe(s);
});
const gList=Object.values(grupos).sort((a,b)=>a.name.localeCompare(b.name,'pt-BR')||b.cicloKey.localeCompare(a.cicloKey));
window.__LINK_GROUPS=gList;
const bulk=gList.map((g,gi)=>{
const diff=c2(g.total-disp);
const diffNote=Math.abs(diff)<0.05?'<span class="green" style="font-size:10px">soma igual ao recebido ✓</span>':`<span class="dim" style="font-size:10px">disponível ${fmt(disp)} · diferença ${fmt(diff)}</span>`;
// pagamento parcial: recebido cobre só parte do grupo -> vincula as mais antigas até o valor, deixa o resto em aberto pro próximo recebimento
const parcial=diff>0.05;
const btns=parcial?`<button class="btn-sm" style="margin-top:6px;color:var(--green);border-color:var(--green)" data-click="linkSplitAll('${txId}',${gi},true)">✓ Vincular até ${fmt(disp)} (parcial, mais antigas primeiro)</button> <button class="btn-sm" style="margin-top:6px" data-click="linkSplitAll('${txId}',${gi})">vincular todas mesmo assim</button>`:`<button class="btn-sm" style="margin-top:6px;color:var(--green);border-color:var(--green)" data-click="linkSplitAll('${txId}',${gi})">✓ Vincular estas ${g.ids.length}</button>`;
return `<div style="margin-top:8px;padding:8px;border:1px solid var(--line);border-radius:8px">
<div class="row" style="font-size:12px"><b>${escH(g.name)} · ciclo ${escH(g.ciclo)}</b><span class="mono">${g.ids.length} divisões · ${fmt(g.total)}</span></div>
<div style="margin-top:2px">${diffNote}</div>
${btns}
</div>`;
}).join('');
const usado=disp<0.01;
const igual=s=>Math.abs(abertoDe(s)-disp)<=TOL_DIV;
if(lote)unpaid.sort((a,b)=>igual(b)-igual(a)); // estável: mantém a data como segundo critério
const individuais=unpaid.map(s=>{
const falta=abertoDe(s),parcial=(s.pays||[]).length>0;
const cobre=disp+TOL_DIV>=falta;
return `<div class="row" style="font-size:12px;margin-top:8px;align-items:center">
<span style="flex:1;min-width:0;overflow-wrap:anywhere">${escH(s.people?.name||'?')} — <b class="mono">${fmt(falta)}</b>${parcial?` <span class="gold" style="font-size:10px">falta, de ${fmt(s.amount)} (${s.pays.length} receb.)</span>`:''}${!usado&&igual(s)?' <span class="green" style="font-size:10px">valor igual</span>':''}<br><span class="dim">${escH(s.parent.desc)} · ${(s.parent.date||'').split('-').reverse().join('/')}</span></span>
<span style="display:inline-flex;flex-direction:column;gap:4px;align-items:flex-end">${usado?'':`<button class="btn-sm" data-click="linkSplit('${s.id}')">${cobre?'Vincular':'Vincular parte'}</button>`}${!lote&&!cobre?`<button class="btn-sm" style="padding:3px 8px;font-size:10px" title="Considera a divisão paga mesmo com valor menor" data-click="quitarSplit('${s.id}','${txId}')">quitar assim mesmo</button>`:''}</span>
</div>`;
}).join('');
$('linksplit-list').innerHTML='<div class="label" style="margin-top:10px">Divisões em aberto ('+fmt(disp)+' a vincular):</div>'+(usado?'<div class="msg">O valor recebido já foi todo usado nos vínculos acima.</div>':'')+(unpaid.length?(lote||usado?'':bulk+'<div class="msg" style="margin-top:8px">Ou vincule individualmente:</div>')+individuais:'<div class="msg">Nenhuma divisão em aberto. Se a transação original ainda não chegou, valide este recebimento como Interna e vincule depois.</div>');
modal.classList.remove('hidden');
};
let GRAVANDO_VINCULO=false;
// executa a gravação, marca os recebimentos como internos e recarrega; avisa se o banco recusar
async function gravarVinculo(fn,internos){
if(GRAVANDO_VINCULO)return;GRAVANDO_VINCULO=true;
try{
const r=await fn();if(r&&r.error)throw r.error;
if(internos&&internos.length){const{error}=await sb.from('transactions').update({internal:true}).in('id',internos);if(error)throw error;}
$('modal-linksplit').classList.add('hidden');
}catch(e){alert('Não consegui gravar o vínculo: '+(e.message||e));}
finally{GRAVANDO_VINCULO=false;}
await load();
}
function acharSplit(id){return Object.values(SPLITS).flat().find(s=>s.id===id);}
function pagamentoDe(s,recId,valor){ // soma ao que este recebimento já pagou da mesma divisão
const ja=(s.pays||[]).find(p=>p.receipt_tx_id===recId);
return{split_id:s.id,receipt_tx_id:recId,amount:c2(Number(ja?.amount||0)+valor)};
}
// um recebimento quita as divisões inteiras (ou o que falta delas)
async function quitarCom(ids,txId){
const sps=ids.map(acharSplit).filter(Boolean);
const parciais=sps.filter(s=>(s.pays||[]).length),limpas=sps.filter(s=>!(s.pays||[]).length).map(s=>s.id);
if(limpas.length){const r=await sb.from('transaction_splits').update({paid_tx_id:txId}).in('id',limpas);if(r.error)return r;}
if(parciais.length)return sb.from('split_payments').upsert(parciais.map(s=>pagamentoDe(s,txId,abertoDe(s))),{onConflict:'split_id,receipt_tx_id'});
}
window.linkSplitAll=async(txId,gi,parcial)=>{
const g=(window.__LINK_GROUPS||[])[gi];
if(!g||!g.ids.length)return;
const tx=TX.find(t=>t.id===txId);
let ids=g.ids,soma=g.total;
if(parcial&&tx){
// encontra a COMBINAÇÃO de divisões que melhor fecha com o valor recebido (subset-sum exato em centavos)
const disp=sobraDe(tx);
const cap=Math.round((disp+0.05)*100);
const its=g.itens.slice();
ids=[];soma=0;
if(its.length<=40&&cap<=2000000){
const from=new Int32Array(cap+1).fill(-1);
// sentinela: soma 0 alcançável
const START=-2;from[0]=START;
for(let i=0;i<its.length;i++){
const ci=Math.round(its[i].amount*100);
if(ci<=0||ci>cap)continue;
for(let s=cap;s>=ci;s--){
if(from[s]===-1&&from[s-ci]!==-1)from[s]=i;
}
}
let best=0;
for(let s=cap;s>0;s--){if(from[s]!==-1){best=s;break;}}
let s=best;
while(s>0&&from[s]>=0){const i=from[s];ids.push(its[i].id);s-=Math.round(its[i].amount*100);}
soma=Math.round(ids.reduce((t,id)=>t+Number(its.find(x=>x.id===id).amount)*100,0))/100;
}else{
// fallback pra listas enormes: mais antigas primeiro
const orden=its.sort((a,b)=>(a.date||'').localeCompare(b.date||''));
for(const it of orden){if(soma+it.amount<=disp+0.05){ids.push(it.id);soma+=it.amount;}}
}
if(!ids.length){alert('Nenhuma combinação de divisões cabe no valor recebido — vincule individualmente.');return;}
}
const resto=g.total-soma;
if(!confirm(`Vincular ${ids.length} divisões de ${g.name} (${fmt(soma)}) a este recebimento?${resto>0.01?` Ficam em aberto ${fmt(resto)} pra vincular ao próximo recebimento.`:''} A transação vira Interna.`))return;
await gravarVinculo(()=>quitarCom(ids,txId),[txId]);
};
window.unlinkAllFromTx=async(txId)=>{
if(!confirm('Desvincular TODAS as divisões deste recebimento? Elas voltam pra "em aberto" (útil pra redistribuir entre dois recebimentos parciais).'))return;
await gravarVinculo(async()=>{
const r=await sb.from('transaction_splits').update({paid_tx_id:null}).eq('paid_tx_id',txId);if(r.error)return r;
return sb.from('split_payments').delete().eq('receipt_tx_id',txId);
});
};
// vincula os recebimentos abertos no modal (um ou vários) a UMA divisão; o que faltar continua em aberto
window.linkSplit=async(splitId)=>{
const s=acharSplit(splitId);if(!s)return;
const recs=(window.__LINK_RECS||[]).map(id=>TX.find(t=>t.id===id)).filter(Boolean).sort((a,b)=>(a.date||'').localeCompare(b.date||''));
const falta=abertoDe(s);
let resto=falta;const pays=[];let sobraram=0;
for(const r of recs){
const d=sobraDe(r);
if(d<0.01)continue;
if(resto<0.01){sobraram++;continue;}
const v=c2(Math.min(d,resto));
pays.push(pagamentoDe(s,r.id,v));resto=c2(resto-v);
}
// negativa (acerto) ou um recebimento só que cobre tudo: quitação simples, como sempre foi
if(falta<=0||(recs.length===1&&resto<=TOL_DIV&&!(s.pays||[]).length)){await gravarVinculo(()=>quitarCom([splitId],recs[0].id),[recs[0].id]);return;}
if(!pays.length)return;
const quitou=resto<=TOL_DIV;
const usados=pays.map(p=>p.receipt_tx_id);
if(recs.length>1||!quitou){
const parent=TX.find(t=>t.id===s.transaction_id);
if(!confirm(`Vincular ${usados.length} recebimento(s), ${fmt(falta-resto)}, à divisão de ${s.people?.name||'?'} em "${parent?.desc||''}"?\n\n${quitou?'A divisão fica quitada.':'Ficam em aberto '+fmt(resto)+', e a divisão continua na lista para os próximos recebimentos.'}${sobraram?`\n\n${sobraram} recebimento(s) não cabem nesta divisão e ficam sem vínculo.`:''}\n\nOs recebimentos viram Internos.`))return;
}
await gravarVinculo(()=>sb.from('split_payments').upsert(pays,{onConflict:'split_id,receipt_tx_id'}),usados);
};
window.quitarSplit=async(splitId,txId)=>{
const s=acharSplit(splitId),tx=TX.find(t=>t.id===txId);if(!s||!tx)return;
if(!confirm(`Quitar a divisão de ${fmt(abertoDe(s))} com este recebimento de ${fmt(tx.value)}?\n\nA diferença não fica em aberto.`))return;
await gravarVinculo(()=>quitarCom([splitId],txId),[txId]);
};
window.unlinkSplit=async(splitId,txId)=>{
const s=acharSplit(splitId);if(!s)return;
if(!confirm('Desvincular este recebimento da divisão?'))return;
$('modal-txdetail').classList.add('hidden');
await gravarVinculo(()=>s.paid_tx_id===txId?sb.from('transaction_splits').update({paid_tx_id:null}).eq('id',splitId):sb.from('split_payments').delete().eq('split_id',splitId).eq('receipt_tx_id',txId));
};
$('btn-close-linksplit').onclick=()=>$('modal-linksplit').classList.add('hidden');
function setSplitBase(){
const txId=$('modal-split').dataset.txid;
const tx=TX.find(t=>t.id===txId);
$('modal-split').dataset.base=tx?Number(tx.value):0;
}
window.splitFrac=(el,n)=>{
let total;
if(el.closest('#split-fields'))total=Number(String($('f-valor').value||'').replace(',','.'))||0; // lançamento manual
else{const tx=TX.find(t=>t.id===$('modal-split').dataset.txid);if(!tx)return;total=Number(tx.value);}
const inp=el.closest('.split-row').querySelector('input[inputmode=decimal]');
if(inp){inp.value=(total/n).toFixed(2);delete inp.dataset.formula;inp.removeAttribute('title');}
};
window.openSplit=async(txId)=>{
const tx=TX.find(t=>t.id===txId);if(!tx)return;
$('modal-split-desc').innerHTML=ehAcerto(tx)?`${escH(tx.desc)} — ${fmt(tx.value)}<br><span style="color:var(--gold)">Acerto: a pessoa pagou o total. Informe a parte dela, como numa divisão normal. O app calcula o que você reembolsa (total − parte dela), grava negativo na divisão dela e lança no seu gasto.</span>`:`${escH(tx.desc)} — ${fmt(tx.value)}`;
$('modal-split').dataset.txid=txId;
setSplitBase();
const existing=SPLITS[txId]||[];
renderSplitRows(existing);
renderPeopleManageList();
$('modal-split').classList.remove('hidden');
};
function renderSplitRows(rows){
$('modal-split-rows').innerHTML=rows.map((r,i)=>`<div class="split-row" data-sid="${r.id||''}">
<select data-i="${i}" style="min-width:0;flex:1">${PEOPLE.map(p=>`<option value="${p.id}" ${p.id===r.person_id?'selected':''}>${escH(p.name)}</option>`).join('')}</select>
<input type="text" inputmode="decimal" data-i="${i}" value="${Number(r.amount)<0?Math.round((Number((TX.find(x=>x.id===$('modal-split').dataset.txid)||{}).value||0)-Math.abs(Number(r.amount)))*100)/100:r.amount}" ${r.formula?`data-formula="${escH(r.formula)}" title="ƒ ${escH(r.formula)}"`:''} style="width:84px" step="0.01">
<span style="display:inline-flex;gap:3px"><button class="btn-sm" style="padding:4px 7px;font-size:10px" title="metade" data-click="splitFrac(this,2)">÷2</button><button class="btn-sm" style="padding:4px 7px;font-size:10px" title="um terço" data-click="splitFrac(this,3)">÷3</button><button class="btn-sm" style="padding:4px 7px;font-size:10px" title="um quarto" data-click="splitFrac(this,4)">÷4</button></span>
<button class="btn-sm" data-click="removerLinha(this)">✕</button>
${r.formula?`<span class="dim" style="flex-basis:100%;font-size:10px;margin-top:-2px">ƒ ${escH(r.formula)}</span>`:''}
</div>`).join('');
}
$('modal-add-person').onclick=()=>{
if(!PEOPLE.length)return;
const div=document.createElement('div');div.className='split-row';
div.innerHTML=`<select style="min-width:0;flex:1">${PEOPLE.map(p=>`<option value="${p.id}">${escH(p.name)}</option>`).join('')}</select><input type="text" inputmode="decimal" value="0" style="width:84px" step="0.01"><span style="display:inline-flex;gap:3px"><button class="btn-sm" style="padding:4px 7px;font-size:10px" title="metade" data-click="splitFrac(this,2)">÷2</button><button class="btn-sm" style="padding:4px 7px;font-size:10px" title="um terço" data-click="splitFrac(this,3)">÷3</button><button class="btn-sm" style="padding:4px 7px;font-size:10px" title="um quarto" data-click="splitFrac(this,4)">÷4</button></span><button class="btn-sm" data-click="removerLinha(this)">✕</button>`;
$('modal-split-rows').appendChild(div);
};
function renderPeopleManageList(){
const el=$('people-manage-list');if(!el)return;
if(!PEOPLE.length){el.innerHTML='<div class="msg">Nenhuma pessoa cadastrada.</div>';return;}
el.innerHTML=PEOPLE.map(p=>`<div class="row" style="margin-top:4px;align-items:center">
<span style="flex:1">${escH(p.name)}</span>
<button class="btn-sm del-person" data-pid="${p.id}" data-pname="${escH(p.name)}" style="margin-top:0">✕</button>
</div>`).join('');
el.querySelectorAll('.del-person').forEach(btn=>{
btn.onclick=async()=>{
const pid=btn.dataset.pid,pname=btn.dataset.pname;
if(!confirm('Excluir "'+pname+'" da lista de pessoas?'))return;
const{error}=await sb.from('people').delete().eq('id',pid);
if(error){
if(error.code==='23503')alert('Não foi possível excluir "'+pname+'": essa pessoa ainda está usada em divisões de transações existentes. Remova ou reatribua essas divisões primeiro.');
else alert('Erro ao excluir: '+error.message);
return;
}
const{data}=await sb.from('people').select('*');PEOPLE=data||[];
renderPeopleManageList();
};
});
}
$('btn-new-person').onclick=async()=>{
const name=$('new-person').value.trim();if(!name)return;
await sb.from('people').insert({name});$('new-person').value='';
const{data}=await sb.from('people').select('*');PEOPLE=data||[];
renderPeopleManageList();
};
$('btn-save-split').onclick=async()=>{
const txId=$('modal-split').dataset.txid;
const rows=[...$('modal-split-rows').querySelectorAll('.split-row')];
const txA=TX.find(t=>t.id===txId);const acertoTx=ehAcerto(txA);
if(acertoTx&&rows.length>1){alert('No Acerto, informe só a pessoa que pagou o total (uma linha).');return;}
// atualiza no lugar: apagar e recriar perderia os recebimentos já vinculados
const antes=SPLITS[txId]||[];
const linhas=rows.map(r=>{const sel=r.querySelector('select');const inp=r.querySelector('input[inputmode="decimal"]');const v=Math.abs(parseFloat(inp.value)||0);
// acerto: v é a parte dela; o que você reembolsa é o total menos a parte dela, gravado negativo
return{sid:r.dataset.sid||'',person_id:sel.value,amount:acertoTx?-Math.max(0,Math.round((Number(txA.value)-v)*100)/100):v,formula:inp.dataset.formula||null};}).filter(r=>r.amount!==0);
const ficam=new Set(linhas.map(l=>l.sid).filter(Boolean));
const saem=antes.filter(s=>!ficam.has(s.id));
const comVinculo=saem.filter(s=>s.paid_tx_id||(s.pays||[]).length);
if(comVinculo.length&&!confirm(`${comVinculo.length} divisão(ões) removida(s) já têm recebimento vinculado. O vínculo será perdido. Continuar?`))return;
const erros=[];
if(saem.length){const{error}=await sb.from('transaction_splits').delete().in('id',saem.map(s=>s.id));if(error)erros.push(error.message);}
for(const l of linhas.filter(l=>l.sid)){
const o=antes.find(s=>s.id===l.sid);
if(o&&o.person_id===l.person_id&&Number(o.amount)===l.amount&&(o.formula||null)===l.formula)continue;
const{error}=await sb.from('transaction_splits').update({person_id:l.person_id,amount:l.amount,formula:l.formula}).eq('id',l.sid);if(error)erros.push(error.message);
}
const novas=linhas.filter(l=>!l.sid).map(({sid,...l})=>({transaction_id:txId,...l}));
if(novas.length){const{error}=await sb.from('transaction_splits').insert(novas);if(error)erros.push(error.message);}
if(erros.length)alert('Erro ao salvar a divisão: '+erros.join('; '));
$('modal-split').classList.add('hidden');load();
};
window.delTx=async(id)=>{
if(!confirm('Excluir este lançamento? Você pode reverter depois na aba Histórico.'))return;
const tx=TX.find(t=>t.id===id);
await sb.from('audit_log').insert({transaction_id:id,action:'delete',field:null,old_value:tx?(tx.desc+' | '+tx.value):null,new_value:null});
await sb.from('transactions').update({deleted:true}).eq('id',id);
load();
};
function setupEditableTable(viewId,editId,btnId,table){
$(btnId).onclick=()=>{
const ed=$(editId);if(!ed.classList.contains('hidden')){ed.classList.add('hidden');return;}
const cycNow=table==='forecasts'?mesDe(new Date(Date.now()-new Date().getTimezoneOffset()*60000).toISOString().slice(0,10)).from:cicloAtual().from;
const data=table==='forecasts'?FC.filter(f=>(!f.valid_from||f.valid_from<=cycNow)&&(!f.valid_until||f.valid_until>=cycNow)):INC;
const removed=[];
const isFc=table==='forecasts';
ed.innerHTML=(isFc?'<div class="dim" style="font-size:10px;margin-top:4px">descrição · valor mensal (sua parte) · × vezes/mês</div>':'')+data.map((r,i)=>`<div class="row fc-row" data-orig="${escH(r.desc)}" style="margin-top:6px"><input data-i="${i}" data-f="desc" value="${escH(r.desc)}" style="flex:2;margin-top:0;font-size:12px"><input data-i="${i}" data-f="amt" inputmode="decimal" value="${r.amount}" style="flex:1;margin-top:0;font-size:12px">${isFc?`<input data-i="${i}" data-f="vz" inputmode="numeric" value="${r.vezes||1}" title="vezes por mês" style="width:44px;margin-top:0;font-size:12px;text-align:center">`:''}<button class="btn-sm fc-del" style="color:var(--red)">✕</button></div>`).join('')+
`<div class="row" style="margin-top:6px"><input id="${editId}-nd" placeholder="Nova descrição" style="flex:2;margin-top:0;font-size:12px"><input id="${editId}-na" placeholder="Valor" inputmode="decimal" style="flex:1;margin-top:0;font-size:12px">${isFc?`<input id="${editId}-nv" placeholder="×" inputmode="numeric" style="width:44px;margin-top:0;font-size:12px;text-align:center">`:''}</div>`+
`<button class="btn" id="${editId}-save">Salvar</button>`;
ed.classList.remove('hidden');
ed.querySelectorAll('.fc-del').forEach(btn=>btn.onclick=()=>{const row=btn.closest('.fc-row');removed.push(row.dataset.orig);row.remove();});
document.getElementById(`${editId}-save`).onclick=async()=>{
const rows=[...ed.querySelectorAll('[data-i]')].reduce((acc,el)=>{const i=el.dataset.i;if(!acc[i])acc[i]={};acc[i][el.dataset.f]=el.value;return acc;},{});
const updates=Object.values(rows).filter(r=>r.desc&&r.amt).map(r=>{const o={desc:r.desc,amount:parseFloat((r.amt||'0').replace(',','.'))||0};if(table==='forecasts')o.vezes=Math.max(1,parseInt(r.vz)||1);return o;});
const nd=document.getElementById(`${editId}-nd`).value.trim();const na=document.getElementById(`${editId}-na`).value;
if(nd&&na){const o={desc:nd,amount:parseFloat(na.replace(',','.'))||0};if(table==='forecasts')o.vezes=Math.max(1,parseInt(document.getElementById(`${editId}-nv`)?.value)||1);updates.push(o);}
if(table==='forecasts'){
// versionamento: edições valem do ciclo ATUAL em diante; ciclos passados preservam o plano da época
const ontem=addDaysStr(cycNow,-1);
for(const desc of removed)await sb.from('forecasts').update({valid_until:ontem}).eq('desc',desc);
for(const u of updates){
const oldRow=FC.find(x=>x.desc===u.desc);
if(oldRow&&Math.abs(Number(oldRow.amount)-u.amount)>0.009){
// congela o previsto antigo nos ciclos passados que ainda não têm snapshot
await sb.from('fixed_checks').update({valor_previsto:Number(oldRow.amount)}).eq('forecast_desc',u.desc).is('valor_previsto',null).lt('cycle_from',cycNow);
}
}
const novos=updates.filter(u=>!FC.find(x=>x.desc===u.desc)).map(u=>({...u,valid_from:cycNow}));
const existentes=updates.filter(u=>FC.find(x=>x.desc===u.desc));
if(existentes.length)await sb.from('forecasts').upsert(existentes,{onConflict:'desc'});
if(novos.length)await sb.from('forecasts').upsert(novos,{onConflict:'desc'});
// reativação de conta que estava encerrada e voltou pro plano
for(const u of updates){const oldRow=FC.find(x=>x.desc===u.desc);if(oldRow&&oldRow.valid_until&&oldRow.valid_until<cycNow)await sb.from('forecasts').update({valid_until:null,valid_from:oldRow.valid_from||null}).eq('desc',u.desc);}
}else{
for(const desc of removed)await sb.from(table).delete().eq('desc',desc);
if(updates.length)await sb.from(table).upsert(updates,{onConflict:'desc'});
}
ed.classList.add('hidden');load();
};
};
}
setupEditableTable('fc-view','fc-edit','btn-fc-edit','forecasts');
setupEditableTable('inc-view','inc-edit','btn-inc-edit','income_forecasts');
$('f-data').value=hoje();
$('f-pay').innerHTML=PAY_METHODS.map(p=>`<option value="${escH(p)}" ${p==='PIX'?'selected':''}>${escH(p)}</option>`).join('');
form.paymentMethod='PIX';
$('f-pay').onchange=()=>{form.paymentMethod=$('f-pay').value;};
$('f-tipo').onclick=e=>{if(!e.target.dataset.v)return;form.type=e.target.dataset.v;[...$('f-tipo').children].forEach(c=>c.classList.toggle('on',c===e.target));};
$('f-cat').onclick=e=>{if(!e.target.dataset.v)return;form.category=e.target.dataset.v;[...$('f-cat').children].forEach(c=>c.classList.toggle('on',c.dataset.v===form.category));};
$('f-nature').onchange=()=>{form.nature=$('f-nature').value;};
$('btn-newcat').onclick=async()=>{
const name=$('new-cat').value.trim();if(!name)return;
await sb.from('categories').insert({name}).select();
$('new-cat').value='';
const{data}=await sb.from('categories').select('*').order('name');
CATS=(data||[]).map(x=>x.name);
form.category=name;
renderCatChips();
};
$('btn-add-split').onclick=()=>{
const div=document.createElement('div');div.className='split-row';
div.innerHTML=`<select style="flex:2">${PEOPLE.map(p=>`<option value="${p.id}">${escH(p.name)}</option>`).join('')}</select><input type="text" inputmode="decimal" placeholder="Valor ou =V/2" style="flex:1" step="0.01"><span style="display:inline-flex;gap:3px"><button type="button" class="btn-sm" style="padding:4px 7px;font-size:10px" data-click="splitFrac(this,2)">÷2</button><button type="button" class="btn-sm" style="padding:4px 7px;font-size:10px" data-click="splitFrac(this,3)">÷3</button><button type="button" class="btn-sm" style="padding:4px 7px;font-size:10px" data-click="splitFrac(this,4)">÷4</button></span><button class="btn-sm" data-click="removerLinha(this)">✕</button>`;
$('split-fields').appendChild(div);
};
$('btn-save').onclick=async()=>{
const valor=parseFloat(($('f-valor').value||'').replace(',','.'));
if(!$('f-desc').value||isNaN(valor)||valor<=0){$('save-msg').textContent='Preencha descrição e valor válidos.';return;}
$('btn-save').disabled=true;
const{data:inserted,error}=await sb.from('transactions').insert({desc:$('f-desc').value,value:valor,type:form.type,category:form.category,nature:form.nature,date:$('f-data').value||hoje(),source:'pwa',payment_method:form.paymentMethod,internal:form.paymentMethod==='Acerto'}).select();
$('btn-save').disabled=false;
if(error){$('save-msg').textContent='Erro: '+error.message;return;}
const splitRows=[...$('split-fields').querySelectorAll('.split-row')];
if(splitRows.length&&inserted&&inserted[0]){
const txId=inserted[0].id;
const splits=splitRows.map(r=>{const sel=r.querySelector('select');const inp=r.querySelector('input[inputmode="decimal"]');return{transaction_id:txId,person_id:sel.value,amount:form.paymentMethod==='Acerto'?-Math.max(0,Math.round((valor-Math.abs(parseFloat(inp.value)||0))*100)/100):Math.abs(parseFloat(inp.value)||0),formula:inp.dataset.formula||null};}).filter(s=>s.amount!==0);
if(splits.length)await sb.from('transaction_splits').insert(splits);
}
$('f-desc').value='';$('f-valor').value='';$('f-data').value=hoje();$('split-fields').innerHTML='';
$('save-msg').textContent='Lançado. ✓';load();
};
$('btn-cam').onclick=()=>$('file-cam').click();$('btn-gal').onclick=()=>$('file-gal').click();
$('file-cam').onchange=e=>scanFile(e.target.files[0]);$('file-gal').onchange=e=>scanFile(e.target.files[0]);
async function scanFile(file){if(!file)return;$('scan-spin').classList.remove('hidden');$('scan-msg').textContent='';try{const b64=await new Promise((res,rej)=>{const r=new FileReader();r.onload=()=>res(r.result.split(',')[1]);r.onerror=rej;r.readAsDataURL(file);});const out=await callFn({mode:'receipt',image:b64,mime:file.type||'image/jpeg'});$('f-desc').value=out.estabelecimento||'';$('f-valor').value=out.valor!=null?String(out.valor):'';$('f-data').value=out.data||hoje();if(CATS.includes(out.categoria)){form.category=out.categoria;[...$('f-cat').children].forEach(c=>c.classList.toggle('on',c.dataset.v===out.categoria));}$('scan-msg').textContent='Dados lidos — confira e clique em Lançar.';}catch(err){$('scan-msg').textContent='Não consegui ler. Tente outra ou lance manualmente.';}$('scan-spin').classList.add('hidden');$('file-cam').value='';$('file-gal').value='';}
// ===== Assistente de compras =====
const COMPRAS_MIN='2026-07-11';
let COMPRA_CAT='Outros';
const r2=n=>Math.round(n*100)/100;
function parseValorBR(s){s=String(s||'').trim().replace(/[^\d.,-]/g,'');if(s.indexOf(',')>=0)s=s.replace(/\./g,'').replace(',','.');return parseFloat(s);}
function comprasCtx(){
const cyc=cicloAtual();
const hj=new Date(Date.now()-new Date().getTimezoneOffset()*60000).toISOString().slice(0,10);
const dias=(a,b)=>Math.round((new Date(b+'T12:00:00')-new Date(a+'T12:00:00'))/86400000);
const dTot=dias(cyc.from,cyc.to)+1;
const dPass=Math.min(dTot,Math.max(1,dias(cyc.from,hj)+1));
const dRest=Math.max(0,dTot-dPass);
const receitaPrev=INC.reduce((s,i)=>s+Number(i.amount||0),0);
const receitaReal=TX.filter(t=>!t.deleted&&t.validated!==false&&!t.internal&&t.type==='income'&&t.category!=='Investimento'&&(t.date||'')>=cyc.from&&(t.date||'')<=cyc.to).reduce((s,t)=>s+saldoOf(t),0);
const receita=receitaPrev>0?receitaPrev:receitaReal;
const fixPlano=FC.reduce((s,f)=>s+Number(f.amount||0),0);
let fixCiclo=0;
FC.forEach(f=>{
const chk=FIXED_CHECKS.find(k=>k.cycle_from===cyc.from&&k.forecast_desc===f.desc);
if(chk&&chk.status==='dispensado')return;
fixCiclo+=(chk&&chk.status==='pago')?Number(chk.valor||0):Number(chk&&chk.valor_previsto!=null?chk.valor_previsto:f.amount);
});
// gastos ja registrados no ciclo (parcelas futuras do periodo ja contam como compromisso)
const gastoVar=gastoLiquido(cyc.from,cyc.to,'var');
const gastoFix=gastoLiquido(cyc.from,cyc.to,'fixa');
const mediaVar=dPass>0?gastoVar/dPass:0;
const varProj=gastoVar+mediaVar*dRest;
// fixas: o maior entre o que ja caiu em transacoes e o previsto no checklist do ciclo (evita contar duas vezes)
const fixProj=FC.length?Math.max(gastoFix,fixCiclo):gastoFix;
let soma=0,n=0;
for(let k=1;k<=6;k++){const pk=shiftPeriodStr(cyc.from,-k);if(pk.from<COMPRAS_MIN)continue;const g=gastoLiquido(pk.from,pk.to,'var');if(g>0){soma+=g;n++;}}
const varMedia=n?soma/n:varProj;
const folga=receita-fixProj-varProj;
const folgaMensal=receita-(FC.length?fixPlano:fixProj)-varMedia;
return{cyc,dTot,dPass,dRest,receita:r2(receita),receitaPrev:r2(receitaPrev),receitaReal:r2(receitaReal),fixPlano:r2(fixPlano),fixProj:r2(fixProj),gastoVar:r2(gastoVar),gastoFix:r2(gastoFix),mediaVar:r2(mediaVar),varProj:r2(varProj),varMedia:r2(varMedia),nCiclos:n,folga:r2(folga),folgaMensal:r2(folgaMensal)};
}
function mediaCategoria(cat){
const cyc=cicloAtual();let s=0,n=0;
for(let k=1;k<=6;k++){
const pk=shiftPeriodStr(cyc.from,-k);if(pk.from<COMPRAS_MIN)continue;
s+=TX.filter(t=>!t.deleted&&t.validated!==false&&!t.internal&&t.type==='expense'&&t.category===cat&&(t.date||'')>=pk.from&&(t.date||'')<=pk.to).reduce((a,t)=>a+Math.max(0,saldoOf(t)),0);
n++;
}
return n?{media:r2(s/n),ciclos:n}:null;
}
function renderCompras(){
const el=$('compras-ciclo');if(!el)return;
const sel=$('c-parcelas');
if(sel&&!sel.options.length)sel.innerHTML=Array.from({length:24},(_,i)=>`<option value="${i+1}">${i===0?'À vista (1x)':(i+1)+'x'}</option>`).join('');
const cc=$('c-cat');
if(cc){
if(!CATS.includes(COMPRA_CAT))COMPRA_CAT=CATS[0]||'Outros';
cc.innerHTML=CATS.map(c=>`<button class="chip${c===COMPRA_CAT?' on':''}" data-v="${escH(c)}">${escH(c)}</button>`).join('');
cc.onclick=e=>{const b=e.target.closest('.chip');if(!b)return;COMPRA_CAT=b.dataset.v;[...cc.children].forEach(k=>k.classList.toggle('on',k===b));};
}
const x=comprasCtx();
const fonte=x.receitaPrev>0?'previsão mensal':'receitas já lançadas';
el.innerHTML=`
<div class="row" style="font-size:13px;margin-top:10px"><span class="dim">Ciclo</span><span class="mono">${x.cyc.from.split('-').reverse().join('/')} → ${x.cyc.to.split('-').reverse().join('/')}</span></div>
<div class="row" style="font-size:13px;margin-top:4px"><span class="dim">Dia <b>${x.dPass}</b> de ${x.dTot}</span><span class="dim">restam ${x.dRest} dias</span></div>
<div class="row" style="font-size:13px;margin-top:10px"><span class="dim">Receita do ciclo <span style="font-size:10px">(${fonte})</span></span><span class="mono green">${fmt(x.receita)}</span></div>
<div class="row" style="font-size:13px;margin-top:4px"><span class="dim">− Contas fixas do ciclo</span><span class="mono red">${fmt(x.fixProj)}</span></div>
<div class="row" style="font-size:13px;margin-top:4px"><span class="dim">− Variáveis projetadas <span style="font-size:10px">(${fmt(x.gastoVar)} gastos + ${fmt(x.mediaVar)}/dia × ${x.dRest})</span></span><span class="mono red">${fmt(x.varProj)}</span></div>
<div class="row" style="font-size:14px;margin-top:10px;padding-top:8px;border-top:1px solid var(--line)"><span><b>Sobra prevista no fim do ciclo</b></span><span class="mono ${x.folga>=0?'gold':'red'}">${fmt(x.folga)}</span></div>
<div class="msg">Folga mensal típica: <span class="mono">${fmt(x.folgaMensal)}</span> — receita menos as fixas do plano e a média das variáveis${x.nCiclos?' de '+x.nCiclos+' ciclo(s) anterior(es)':' (sem histórico ainda: usa o ritmo deste ciclo)'}. É essa a régua para as parcelas dos próximos meses.</div>
${x.receita>0?'':'<div class="msg" style="color:var(--red)">⚠ Sem previsão de receita cadastrada e sem receita lançada neste ciclo — cadastre a previsão na aba <b>Previsões</b> pra o veredito fazer sentido.</div>'}`;
}
function avaliarCompra(){
const el=$('compras-result');if(!el)return;
const valor=parseValorBR($('c-valor').value);
if(!valor||isNaN(valor)||valor<=0){el.innerHTML='<div class="card"><div class="msg">Informe um valor válido pra simular.</div></div>';return;}
const nPar=Number($('c-parcelas').value)||1;
const parcela=r2(valor/nPar);
const x=comprasCtx();
if(x.receita<=0){el.innerHTML='<div class="card"><div class="msg">Não consigo avaliar: não há previsão de receita cadastrada (aba <b>Previsões</b>) nem receita lançada neste ciclo.</div></div>';return;}
const sobraDepois=r2(x.folga-parcela);
const sobraMensalDepois=r2(x.folgaMensal-parcela);
const pctFolga=x.folga>0?parcela/x.folga*100:null;
let sugestao=null;
for(let k=1;k<=24;k++){const p=r2(valor/k);if(p<=x.folga*0.9&&(k===1||p<=x.folgaMensal*0.9)){sugestao=k;break;}}
let cor,titulo,texto;
if(sobraDepois<0){
cor='var(--red)';titulo='<span class="red">✕ Não cabe agora</span>';
texto=`${nPar>1?'A primeira parcela de '+fmt(parcela):fmt(r2(valor))+' à vista'} estoura a sobra do ciclo em <b>${fmt(r2(Math.abs(sobraDepois)))}</b>.`;
}else if(nPar>1&&sobraMensalDepois<0){
cor='var(--red)';titulo='<span class="red">⚠ A primeira parcela cabe, as próximas não</span>';
texto=`Neste ciclo ainda sobra ${fmt(sobraDepois)}, mas ${fmt(parcela)} por mês supera a folga mensal típica (${fmt(x.folgaMensal)}) em ${fmt(r2(Math.abs(sobraMensalDepois)))}.`;
}else if(pctFolga!=null&&pctFolga>60){
cor='var(--gold)';titulo='<span class="gold">≈ Cabe, mas aperta</span>';
texto=`Consome ${pctFolga.toFixed(0)}% da sobra do ciclo e deixa apenas <b>${fmt(sobraDepois)}</b> pra ${x.dRest} dia(s) de imprevisto.`;
}else{
cor='var(--green)';titulo='<span class="green">✓ Dá pra comprar</span>';
texto=`Depois da compra ainda sobram <b>${fmt(sobraDepois)}</b> no ciclo${pctFolga!=null?' ('+pctFolga.toFixed(0)+'% da folga)':''}.`;
}
const prox=shiftPeriodStr(x.cyc.from,1);
const cat=mediaCategoria(COMPRA_CAT);
const linhas=[];
linhas.push(`<div class="row" style="font-size:13px;margin-top:8px"><span class="dim">Compra</span><span class="mono">${fmt(r2(valor))}${nPar>1?' em '+nPar+'x de '+fmt(parcela):' à vista'}</span></div>`);
linhas.push(`<div class="row" style="font-size:13px;margin-top:4px"><span class="dim">Sobra do ciclo</span><span class="mono" style="white-space:nowrap">${fmt(x.folga)} → <span class="${sobraDepois>=0?'gold':'red'}">${fmt(sobraDepois)}</span></span></div>`);
if(nPar>1)linhas.push(`<div class="row" style="font-size:13px;margin-top:4px"><span class="dim">Folga mensal típica depois da parcela <span style="font-size:10px">(mais ${nPar-1} ciclo(s))</span></span><span class="mono ${sobraMensalDepois>=0?'gold':'red'}">${fmt(sobraMensalDepois)}</span></div>`);
linhas.push(`<div class="row" style="font-size:13px;margin-top:4px"><span class="dim">Teto à vista hoje, sem furar o ciclo</span><span class="mono gold">${fmt(r2(Math.max(0,x.folga)))}</span></div>`);
linhas.push(`<div class="row" style="font-size:13px;margin-top:4px"><span class="dim">Se esperar o próximo ciclo (${prox.from.split('-').reverse().join('/')})</span><span class="mono ${x.folgaMensal>=0?'gold':'red'}">${fmt(x.folgaMensal)}</span></div>`);
if(cat&&cat.media>0)linhas.push(`<div class="msg">Em <b>${escH(COMPRA_CAT)}</b> você gasta em média ${fmt(cat.media)} por ciclo (${cat.ciclos} ciclo(s)): ${nPar>1?'a parcela':'esta compra'} equivale a ${(parcela/cat.media*100).toFixed(0)}% disso.</div>`);
let dica='';
if(sugestao&&sugestao>nPar)dica=`<div class="msg">Em <b>${sugestao}x</b> (${fmt(r2(valor/sugestao))} por ciclo) a compra caberia com folga.</div>`;
else if(!sugestao)dica=`<div class="msg">Nem parcelando em 24x essa compra cabe na folga atual — daria pra ir juntando ${fmt(r2(Math.max(0,x.folgaMensal)))} por ciclo e comprar à vista depois.</div>`;
else if(sugestao<nPar)dica=`<div class="msg">Cabe até em <b>${sugestao}x</b> (${fmt(r2(valor/sugestao))} por ciclo) se quiser encurtar o compromisso.</div>`;
el.innerHTML=`<div class="card">
<div class="label">Veredito</div>
<div style="margin-top:10px;padding:10px;border:1px solid ${cor};border-radius:8px;font-size:14px"><b>${titulo}</b><br><span style="font-size:13px">${texto}</span></div>
${linhas.join('')}
${dica}
<div class="row" style="gap:6px;margin-top:12px;flex-wrap:wrap;justify-content:flex-start">
<button class="btn-sm" id="btn-compra-lancar">+ Lançar essa compra</button>
<button class="btn-sm" id="btn-compra-ia">🤖 Pedir opinião ao assistente</button>
</div>
<div id="compra-ia-spin" class="spinner hidden"></div>
<div id="compra-ia"></div>
</div>`;
$('btn-compra-lancar').onclick=()=>lancarCompra(valor);
$('btn-compra-ia').onclick=()=>opiniaoCompra(x,valor,nPar,parcela);
}
function lancarCompra(valor){
$('f-desc').value=$('c-desc').value.trim()||'Compra';
$('f-valor').value=valor.toFixed(2).replace('.',',');
$('f-data').value=hoje();
form.type='expense';form.nature='variavel';
[...$('f-tipo').children].forEach(c=>c.classList.toggle('on',c.dataset.v==='expense'));
$('f-nature').value='variavel';
if(CATS.includes(COMPRA_CAT)){form.category=COMPRA_CAT;[...$('f-cat').children].forEach(c=>c.classList.toggle('on',c.dataset.v===COMPRA_CAT));}
$('save-msg').textContent='';
$('modal-lancar').classList.remove('hidden');
}
async function opiniaoCompra(x,valor,nPar,parcela){
const alvo=$('compra-ia');const spin=$('compra-ia-spin');
alvo.innerHTML='';spin.classList.remove('hidden');
const item=$('c-desc').value.trim()||'esta compra';
const q=`Estou pensando em comprar: ${item} (categoria ${COMPRA_CAT}) por ${fmt(valor)}${nPar>1?` em ${nPar}x de ${fmt(parcela)}`:' à vista'}.
Situação do ciclo atual (${x.cyc.from} a ${x.cyc.to}, dia ${x.dPass} de ${x.dTot}):
- receita do ciclo: ${fmt(x.receita)}
- contas fixas do ciclo: ${fmt(x.fixProj)}
- variáveis já gastas: ${fmt(x.gastoVar)} (média ${fmt(x.mediaVar)}/dia), projeção até o fim: ${fmt(x.varProj)}
- sobra prevista no fim do ciclo: ${fmt(x.folga)}
- folga mensal típica: ${fmt(x.folgaMensal)}
Diga em até 5 linhas se vale comprar agora, parcelar ou esperar, considerando minhas metas e o histórico. Seja direto e use os números acima.`;
try{
const out=await callFn({mode:'ask',question:q,history:'',transactions:TX.filter(t=>!t.deleted&&t.validated!==false).slice(0,800).map(t=>`${t.date}|${t.desc}|${t.type==='income'?'+':'-'}${t.value}|${t.category}|${t.payment_method||'—'}`).join('\n'),goals:GOALS,currentPeriodFrom:x.cyc.from,currentPeriodTo:x.cyc.to});
alvo.innerHTML=`<div class="bubble b-bot" style="max-width:100%;margin-top:10px">${mdToHtml(out.text||'Sem resposta.')}</div>`;
}catch(err){alvo.innerHTML='<div class="msg red">Não consegui consultar o assistente agora.</div>';}
spin.classList.add('hidden');
}
$('btn-avaliar').onclick=avaliarCompra;
$('c-valor').onkeydown=e=>{if(e.key==='Enter')avaliarCompra();};
$('btn-ask').onclick=ask;$('ask-input').onkeydown=e=>{if(e.key==='Enter')ask();};
let CHAT_HISTORY=[];
function escapeHtml(s){return (s||'').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;');}
function mdToHtml(s){
let h=escapeHtml(s||'');
h=h.replace(/\*\*(.+?)\*\*/g,'<b>$1</b>');
h=h.replace(/(^|\s)\*(\S(?:.*?\S)?)\*(?=\s|$)/g,'$1<i>$2</i>');
h=h.replace(/^#{1,4}\s*(.+)$/gm,'<b>$1</b>');
h=h.replace(/^[-*]\s+(.+)$/gm,'• $1');
h=h.replace(/\n/g,'<br>');
return h;
}
async function loadChatHistory(){
try{
const{data}=await sb.from('chat_messages').select('*').order('created_at',{ascending:true}).limit(60);
CHAT_HISTORY=data||[];
if(CHAT_HISTORY.length){
$('chat-empty').classList.add('hidden');
$('chat').innerHTML=CHAT_HISTORY.map(m=>`<div class="bubble ${m.role==='user'?'b-user':'b-bot'}">${m.role==='user'?escapeHtml(m.content):mdToHtml(m.content)}</div>`).join('');
}
}catch(e){}
}
async function ask(){const q=$('ask-input').value.trim();if(!q)return;$('ask-input').value='';$('chat-empty').classList.add('hidden');$('chat').insertAdjacentHTML('beforeend','<div class="bubble b-user"></div>');$('chat').lastChild.textContent=q;$('ask-spin').classList.remove('hidden');try{const historyText=CHAT_HISTORY.slice(-10).map(m=>`${m.role==='user'?'Usuário':'Assistente'}: ${m.content}`).join('\n');const out=await callFn({mode:'ask',question:q,history:historyText,transactions:TX.filter(t=>!t.deleted&&t.validated!==false).slice(0,1500).map(t=>`${t.date}|${escH(t.desc)}|${t.type==='income'?'+':'-'}${t.value}|${escH(t.category)}|${escH(t.payment_method||'—')}`).join('\n'),goals:GOALS,currentPeriodFrom:PERIOD.from,currentPeriodTo:PERIOD.to});const answer=out.text||'Sem resposta.';$('chat').insertAdjacentHTML('beforeend','<div class="bubble b-bot"></div>');$('chat').lastChild.innerHTML=mdToHtml(answer);sb.from('chat_messages').insert([{role:'user',content:q},{role:'assistant',content:answer}]).then(()=>{});CHAT_HISTORY.push({role:'user',content:q},{role:'assistant',content:answer});}catch(err){$('chat').insertAdjacentHTML('beforeend','<div class="bubble b-bot">Erro ao consultar.</div>');}$('ask-spin').classList.add('hidden');window.scrollTo(0,document.body.scrollHeight);}
async function callFn(body){const{data:{session}}=await sb.auth.getSession();const res=await fetch(FN_URL,{method:'POST',headers:{'Content-Type':'application/json','Authorization':'Bearer '+session.access_token},body:JSON.stringify(body)});if(!res.ok)throw new Error('fn '+res.status);return res.json();}
async function callAdminUsers(action,extra){
const{data:{session}}=await sb.auth.getSession();
const res=await fetch(SB_URL+'/functions/v1/admin-users',{method:'POST',headers:{'Content-Type':'application/json','Authorization':'Bearer '+session.access_token},body:JSON.stringify({action,...extra})});
const data=await res.json();
if(!res.ok||data.error)throw new Error(data.error||('HTTP '+res.status));
return data;
}
async function callPluggyConnect(action,extra){
const{data:{session}}=await sb.auth.getSession();
const res=await fetch(SB_URL+'/functions/v1/pluggy-connect',{method:'POST',headers:{'Content-Type':'application/json','Authorization':'Bearer '+session.access_token},body:JSON.stringify({action,...extra})});
const data=await res.json();
if(!res.ok||data.error)throw new Error(data.error||('HTTP '+res.status));
return data;
}
// o programa da Pluggy só entra na página quando você vai conectar um banco
function carregarPluggy(){
if(window.PluggyConnect)return Promise.resolve();
return new Promise((ok,erro)=>{const s=document.createElement('script');s.src='https://cdn.pluggy.ai/pluggy-connect/latest/pluggy-connect.js';s.onload=ok;s.onerror=()=>erro(new Error('não consegui carregar a tela da Pluggy'));document.head.appendChild(s);});
}
async function openPluggyWidget(accessToken,updateItemId,onDone){
await carregarPluggy();
const widget=new window.PluggyConnect({
connectToken:accessToken,
includeSandbox:false,
updateItem:updateItemId||undefined,
onSuccess:async(itemData)=>{
try{
await callPluggyConnect('registerItem',{itemId:itemData.item.id,label:itemData.item.connector?.name,connectorName:itemData.item.connector?.name});
$('connection-msg').innerHTML='<span class="green">Conta conectada ✓</span> Sincronizando...';
await renderConnectionsList();
await doSync();
$('connection-msg').innerHTML='<span class="green">Conta conectada e sincronizada ✓</span>';
}catch(e){$('connection-msg').innerHTML='<span class="red">Conectado, mas erro ao registrar: '+escH(e.message)+'</span>';}
if(onDone)onDone();
},
onError:(error)=>{$('connection-msg').innerHTML='<span class="red">Erro na conexão: '+escH(error?.message||'desconhecido')+'</span>';},
});
widget.init();
}
$('btn-add-connection').onclick=async()=>{
$('connection-msg').textContent='Abrindo conexão...';
try{
const{accessToken}=await callPluggyConnect('getToken',{});
await openPluggyWidget(accessToken,null);
}catch(e){$('connection-msg').innerHTML='<span class="red">Erro: '+escH(e.message)+'</span>';}
};
async function renderConnectionsList(){
const el=$('connections-list');
el.innerHTML='<div class="msg">Carregando...</div>';
try{
const data=await callPluggyConnect('listItems',{});
el.innerHTML=data.items.length?data.items.map(i=>`<div class="row" style="margin-top:8px;align-items:center">
<span style="flex:1;font-size:13px">${escH(i.label||i.connector_name||i.item_id.slice(0,8))}</span>
<button class="btn-sm btn-reconnect" data-iid="${escH(i.item_id)}">Reconectar</button>
</div>`).join(''):'<div class="msg">Nenhuma conexão registrada.</div>';
el.querySelectorAll('.btn-reconnect').forEach(b=>b.onclick=async()=>{
$('connection-msg').textContent='Abrindo reconexão...';
try{const{accessToken}=await callPluggyConnect('getToken',{itemId:b.dataset.iid});await openPluggyWidget(accessToken,b.dataset.iid);}catch(e){$('connection-msg').innerHTML='<span class="red">Erro: '+escH(e.message)+'</span>';}
});
}catch(e){el.innerHTML='<div class="msg">Erro ao carregar: '+escH(e.message)+'</div>';}
}
async function renderUsersList(){
const el=$('users-list');
el.innerHTML='<div class="msg">Carregando...</div>';
try{
const{data:{session}}=await sb.auth.getSession();
const data=await callAdminUsers('list');
el.innerHTML=data.users.map(u=>`<div class="row" style="margin-top:8px;align-items:center">
<span style="flex:1;font-size:13px">${escH(u.email||'(sem e-mail)')} ${u.role==='owner'?'<span class="gold" style="font-size:10px">★ proprietário</span>':'<span class="dim" style="font-size:10px">'+(u.role==='pendente'?'sem acesso, aguardando liberação':'membro')+'</span>'}</span>
${u.id!==session.user.id?`<button class="btn-sm btn-reset-pw" data-uid="${u.id}" data-uemail="${escH(u.email)}">Nova senha</button> <button class="btn-sm btn-del-user" style="color:var(--red)" data-uid="${u.id}" data-uemail="${escH(u.email)}">Excluir</button>`:'<span class="dim" style="font-size:11px">você</span>'}
</div>`).join('');
el.querySelectorAll('.btn-reset-pw').forEach(b=>b.onclick=async()=>{
if(!confirm('Gerar nova senha temporária para '+b.dataset.uemail+'?'))return;
try{const r=await callAdminUsers('setPassword',{userId:b.dataset.uid});alert('Nova senha para '+b.dataset.uemail+':\n\n'+r.newPassword+'\n\nAnote agora, não será mostrada de novo.');}catch(e){alert('Erro: '+e.message);}
});
el.querySelectorAll('.btn-del-user').forEach(b=>b.onclick=async()=>{
if(!confirm('Excluir o acesso de '+b.dataset.uemail+'? Isso não apaga transações, só remove o login.'))return;
try{await callAdminUsers('delete',{userId:b.dataset.uid});renderUsersList();}catch(e){alert('Erro: '+e.message);}
});
}catch(e){el.innerHTML='<div class="msg">Erro ao carregar: '+escH(e.message)+'</div>';}
}
$('btn-invite').onclick=async()=>{
const email=$('invite-email').value.trim();if(!email)return;
$('btn-invite').disabled=true;$('invite-msg').textContent='Criando acesso...';
try{
const data=await callAdminUsers('invite',{email});
$('invite-msg').innerHTML='<span class="green">Acesso criado ✓</span><br>E-mail: '+escH(data.email)+'<br>Senha temporária: <b class="mono">'+escH(data.tempPassword)+'</b><br>Anote agora — não será mostrada de novo. Compartilhe com segurança e recomende trocar a senha depois.';$('invite-email').value='';
renderUsersList();
}catch(e){$('invite-msg').innerHTML='<span class="red">Erro: '+escH(e.message)+'</span>';}
$('btn-invite').disabled=false;
};
document.querySelector('.tabbar').onclick=e=>{const tab=e.target.closest('.tab')?.dataset.tab;if(!tab)return;['painel','previsoes','investimentos','compras','validacao','gestao','perguntar'].forEach(t=>$('tab-'+t).classList.toggle('hidden',t!==tab));[...document.querySelectorAll('.tab')].forEach(b=>b.classList.toggle('on',b.dataset.tab===tab));
renderLoteBar();
if(tab==='gestao'&&MY_ROLE==='owner'){renderUsersList();renderConnectionsList();}};
if('serviceWorker' in navigator)navigator.serviceWorker.register('sw.js').catch(()=>{});
boot();
