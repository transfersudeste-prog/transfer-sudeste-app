import {interfaceIcon} from '../../shared/components/interface-icons.js';
import {ownerPeriod} from './owner-period.js';
import {createOwnerRefunds} from './owner-refunds.js';
export function financeTotals(rows,ledger){
 const cents=(items,key)=>items.reduce((total,row)=>total+Math.round(Number(row[key]||0)*100),0);
 const sum=(items,key)=>cents(items,key)/100;
 return {gross:sum(rows.filter(r=>r.booking_status==='completed'&&!r.cancelled&&!r.deleted),'total_amount'),paid:sum(rows,'paid'),
  net:(cents(rows,'paid')-cents(rows,'refund_confirmed'))/100,
  refunded:sum(rows,'refund_confirmed'),refundPending:sum(rows,'refund_pending'),
  refundUnallocated:sum(rows,'refund_due_unallocated'),cancellationRevenue:sum(rows,'cancellation_revenue'),
  pending:sum(rows,'pending'),company:sum(rows,'company'),driver:sum(rows,'driver_received'),unknown:(cents(rows,'paid')-cents(rows,'company')-cents(rows,'driver_received'))/100,commission:sum(ledger,'commission_amount'),repasse:sum(ledger.filter(r=>r.transfer_direction==='company_to_driver'&&r.transfer_status!=='confirmed'),'transfer_amount'),commissionDue:sum(ledger.filter(r=>r.transfer_direction==='driver_to_company'&&r.transfer_status!=='confirmed'),'transfer_amount')};
}
export function createOwnerFinance({rpc,esc,money,transfers,confirmAction}){
 let kind='today',range=ownerPeriod(kind),tab=0,selected='all',data=null,ledger=[],seq=0,host,roster=[],rosterError=false,page=0,adjustments=[],adjustmentsError=false;
 const refunds=createOwnerRefunds({rpc,money,confirmAction,onChanged:()=>load({keepPage:true})});
 const fmt=d=>d.split('-').reverse().join('/');
 const metric=(label,v,t)=>`<button type="button" class="adm-geral-card fin-metric" data-fin-tab="${t}"><small>${label}</small><strong>${money(v)}</strong></button>`;
 const line=(label,v)=>`<div class="f314row"><span>${label}</span><strong>${v==null?'A verificar':money(v)}</strong></div>`;
 const availableDrivers=()=>[...new Map([
  ...(data?.drivers||[]).filter(driver=>driver.driver_id),...roster
 ].map(driver=>[driver.driver_id,driver])).values()].sort((a,b)=>a.name.localeCompare(b.name,'pt-BR'));
 async function load({keepPage=false}={}){
  const request=++seq;
  const requestedPage=keepPage?page:0;
  page=0;
  data=null;
  draw();
  try{
   const dates={p_start:range.start,p_end:range.end};
   const summary=rpc('ts_owner_finance_summary_v2',dates).catch(error=>{
    if(error.code!=='PGRST202'||request!==seq)throw error;
    return rpc('ts_owner_finance_summary',dates);
   });
   const [result,people]=await Promise.all([
    summary,
    rpc('admin_list_driver_applications').catch(()=>null)
   ]);
   if(request!==seq)return;
   const corrections=result.adjustments_supported
    ? await rpc('ts_owner_transfer_adjustments',{p_start:range.start,p_end:range.end}).catch(()=>null)
    : [];
   if(request!==seq)return;
   adjustmentsError=!Array.isArray(corrections);
   adjustments=corrections||[];
   data=result;
   page=requestedPage;
   rosterError=!Array.isArray(people);
   roster=rosterError?[]:people.filter(person=>person.user_id)
    .map(person=>({driver_id:person.user_id,name:person.full_name||'Motorista'}));
   if(selected!=='all'&&!availableDrivers().some(driver=>driver.driver_id===selected))selected='all';
   draw();
  }catch(error){
   if(request!==seq)return;
   draw();
   host.querySelector('.fin-content').textContent='Não foi possível consultar: '+error.message;
  }
 }
 function reset(){
  refunds.reset();
  seq++;
  kind='today';
  range=ownerPeriod(kind);
  tab=0;
  selected='all';
  data=null;
  ledger=[];
  roster=[];
  rosterError=false;
  adjustments=[];
  adjustmentsError=false;
  page=0;
  if(host){
   host.replaceChildren();
   host.onclick=host.onchange=host.onsubmit=null;
   host=null;
  }
 }
 function draw(){if(!host)return;const names=['Visão geral','Recebimentos','Repasses','Comissões','Despesas'];const drivers=availableDrivers();const key=r=>r.driver_id||'unassigned';const rows=(data?.bookings||[]).filter(r=>selected==='all'||key(r)===selected);const l=ledger.filter(r=>r.service_date>=range.start&&r.service_date<=range.end&&(selected==='all'||key(r)===selected));const t=financeTotals(rows,l);
 const pages=Math.max(1,Math.ceil(rows.length/5));page=Math.min(page,pages-1);
 const pager=rows.length?`<div class="fin-pagination"><button type="button" data-fin-page="-1" ${page===0?'disabled':''}>Anterior</button><small>${page+1} / ${pages}</small><button type="button" data-fin-page="1" ${page===pages-1?'disabled':''}>Próximo</button></div>`:'<p class="soft-note">Nenhuma reserva no período.</p>';
 const driverName=id=>drivers.find(d=>d.driver_id===id)?.name||'Motorista não identificado';
 const refundsAvailable=data?.refunds_supported===true;
 const record=r=>{
  const heading='#'+esc(r.id.slice(0,8))+(r.cancelled?' · Cancelada':'');
  const net=r.paid_net??r.paid;
  const status=r.pending>0?'fin-pending':net>0?'fin-paid':'';
  return `<details class="adm-geral-card fin-record">
   <summary><span>${heading}</span><strong class="${status}">${money(r.pending>0?r.pending:net)}</strong><span>${fmt(r.pickup_date)}</span></summary>
   ${line(refundsAvailable?'Recebido bruto':'Recebido',r.paid)}${line('A receber',r.pending)}${line('Empresa',r.company)}${line('Motorista',r.driver_received)}
   ${refundsAvailable?line('Estornos confirmados',r.refund_confirmed)+line('Recebido líquido',net)+line('Estornos pendentes',r.refund_pending):''}
   ${r.cancelled?line('Receita do cancelamento',r.cancellation_revenue):''}
   ${r.refund_due_unallocated>0?line('Estorno previsto sem lançamento',r.refund_due_unallocated):''}
   ${r.needs_review?'<p class="soft-note">Há valores históricos a verificar.</p>':''}
   ${refundsAvailable?'<button type="button" class="back" data-fin-refund="'+esc(r.id)+'">Gerenciar estornos</button>':''}
  </details>`;
 };
 let content='Carregando dados reais…';
 if(data){
  if(tab===0)content=`<div class="adm-geral-card fin-hero"><small>Faturamento bruto · concluídos</small><strong>${money(t.gross)}</strong></div><div class="fin-grid">${metric(refundsAvailable?'Recebimentos líquidos':'Recebimentos',t.net,1)}${metric('A receber',t.pending,1)}${metric('Repasses pendentes',t.repasse,2)}${metric('Comissões a receber',t.commissionDue,3)}${metric('Comissões apuradas',t.commission,3)}</div><div class="adm-geral-card"><h3>Recebimentos por destinatário</h3>${line('Empresa',t.company)}${line('Motoristas',t.driver)}${line('Não identificado',t.unknown)}</div>`;
  else if(tab===1)content=`<div class="fin-grid">${metric(refundsAvailable?'Recebido líquido':'Recebido',t.net,1)}${metric('A receber',t.pending,1)}</div>
   ${refundsAvailable?`<div class="adm-geral-card">${line('Recebido bruto',t.paid)}${line('Estornos confirmados',t.refunded)}${line('Estornos pendentes',t.refundPending)}${line('Estornos previstos sem lançamento',t.refundUnallocated)}${line('Receitas de cancelamentos',t.cancellationRevenue)}</div>`:''}
   <h3>Reservas</h3>${rows.slice(page*5,page*5+5).map(record).join('')}${pager}`;
  else if(tab===2)content=transfers(l.filter(r=>r.transfer_direction==='company_to_driver'),true,driverName,adjustments,data.adjustments_supported);
  else if(tab===3)content=`<div class="fin-grid">${metric('Comissões apuradas',t.commission,3)}${metric('A receber',t.commissionDue,3)}</div>`+transfers(l.filter(r=>r.transfer_direction==='driver_to_company'),true,driverName,adjustments,data.adjustments_supported);
  else content='<p class="soft-note">Cadastro de despesas ainda não integrado. Resultado operacional indisponível.</p>';
  if((tab===2||tab===3)&&adjustmentsError)content='<p role="status">Não foi possível consultar os ajustes financeiros.</p>'+content;
 }
 host.innerHTML=`<div class="adm-ops-period"><div class="adm-ops-filters">${['today','week','month'].map((k,i)=>`<button type="button" data-fin-period="${k}" aria-pressed="${kind===k}">${['Hoje','Semana','Mês'][i]}</button>`).join('')}</div><div class="adm-ops-period-tools"><button type="button" class="adm-ops-inline" data-fin-custom aria-label="Selecionar período personalizado" aria-expanded="false" aria-pressed="${kind==='custom'}">${interfaceIcon('calendar')}</button></div><form data-fin-dates hidden>${['start','end'].map((k,i)=>`<label>${i?'Data final':'Data inicial'}<span class="adm-ops-date-field"><span data-fin-display="${k}">${fmt(range[k])}</span>${interfaceIcon('calendar')}<input type="date" name="${k}" value="${range[k]}" required></span></label>`).join('')}<button type="submit" class="adm-geral-button adm-geral-primary">Aplicar</button></form></div><label>Motorista<select data-fin-driver><option value="all">Todos os motoristas</option>${drivers.map(r=>`<option value="${esc(key(r))}" ${selected===key(r)?'selected':''}>${esc(r.name)}</option>`).join('')}</select></label>${rosterError?'<p role="status">Não foi possível carregar a lista completa de motoristas.</p>':''}<div class="fin-tabs">${names.map((s,i)=>`<button type="button" data-fin-tab="${i}" aria-pressed="${tab===i}">${s}</button>`).join('')}</div><div class="fin-content">${content}</div>`;
 }
 return {reset,refresh:()=>load({keepPage:true}),render(target,entries){host=target;ledger=entries;host.onclick=e=>{const b=e.target.closest('button');if(!b)return;const d=b.dataset;if(d.finPeriod){kind=d.finPeriod;range=ownerPeriod(kind);load()}else if(d.finTab!==undefined){tab=Number(d.finTab);page=0;draw()}else if(d.finPage!==undefined){page=Math.max(0,page+Number(d.finPage));draw()}else if(d.finCustom!==undefined){const f=host.querySelector('[data-fin-dates]');f.hidden=!f.hidden;b.setAttribute('aria-expanded',String(!f.hidden))}else if(d.finRefund)refunds.open(d.finRefund,b);else if(d.finRefresh!==undefined)load()};host.onchange=e=>{if(e.target.matches('[data-fin-dates] input')){host.querySelector('[data-fin-display="'+e.target.name+'"]').textContent=e.target.value?fmt(e.target.value):'DD/MM/AAAA';return;}if(e.target.matches('[data-fin-driver]')){selected=e.target.value;page=0;draw()}};host.onsubmit=e=>{if(!e.target.matches('[data-fin-dates]'))return;e.preventDefault();try{range=ownerPeriod('custom',{start:e.target.elements.start.value,end:e.target.elements.end.value});kind='custom';load()}catch(err){alert(err.message)}};load()}};
}
