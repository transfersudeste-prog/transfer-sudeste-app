import {interfaceIcon} from '../../shared/components/interface-icons.js';
import {ownerPeriod} from './owner-period.js';

const money = new Intl.NumberFormat('pt-BR', {style: 'currency', currency: 'BRL'});
const count = new Intl.NumberFormat('pt-BR');
const time = new Intl.DateTimeFormat('pt-BR', {timeZone: 'America/Sao_Paulo', hour: '2-digit', minute: '2-digit'});
const date = value => value ? value.split('-').reverse().join('/') : 'Data indisponível';
const shortId = value => value?.slice(0, 8).toUpperCase();
const range = ({start, end}) => start === end ? date(start) : `${date(start)} a ${date(end)}`;

const sections = {
  financial: {
    gross: ['Faturamento bruto', 'Valor dos serviços encerrados'],
    forecast: ['Faturamento previsto', 'Reservas futuras confirmadas'],
    revenue: ['Receita da empresa', 'Comissão por competência'],
    receivables: ['Valores pendentes de recebimento', 'Saldo em aberto dos clientes'],
    transfers: ['Valores pendentes de repasse', 'Da empresa para os motoristas']
  },
  current: {
    today: ['Reservas de hoje', 'Data operacional de São Paulo'],
    ongoing: ['Serviços em andamento', 'Atendimentos iniciados'],
    available: ['Motoristas disponíveis', 'Sem atendimento ou oferta ativa'],
    busy: ['Motoristas em atendimento', 'Com serviço em andamento'],
    unavailable: ['Motoristas indisponíveis', 'Conta inativa ou oferta em curso']
  },
  operational: {
    future: ['Reservas futuras', 'Confirmadas ou por confirmar'],
    pending: ['Reservas aguardando confirmação', 'Solicitações pendentes'],
    unassigned: ['Reservas aguardando designação', 'Confirmadas sem motorista nem oferta ativa'],
    acceptance: ['Reservas aguardando aceite', 'Com oferta ativa na fila'],
    completed: ['Serviços concluídos', 'Por data do embarque'],
    cancelled: ['Serviços cancelados', 'Por data do embarque']
  }
};
const drivers = ['available', 'busy', 'unavailable'];
const periods = {today: 'Hoje', week: 'Semana', month: 'Mês', custom: 'Personalizado'};
const heroKeys = ['gross', 'forecast'];
const quickKeys = ['today', 'unassigned', 'available', 'busy'];
const quickLabels = {
  today: ['Reservas de hoje', 'Serviços agendados'], unassigned: ['Reservas sem motorista', 'Aguardando designação no período'],
  available: ['Motoristas disponíveis', ''], busy: ['Motoristas em atendimento', '']
};
export function isBookingId(id) {
  return typeof id === 'string' && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id);
}

export function displayMetric(value, currency = false) {
  if (value == null || value === '' || !Number.isFinite(Number(value))) return 'Indisponível';
  return (currency ? money : count).format(value);
}

const contextualDestinations = {
  motoristas: 'admGeralMotoristas', financeiro: 'admGeralFinanceiro', reservas: 'admGeralReservas'
};

export function metricDestination(key) {
  if (Object.hasOwn(sections.financial, key)) return contextualDestinations.financeiro;
  if (drivers.includes(key)) return contextualDestinations.motoristas;
  if (Object.hasOwn(sections.current, key) || Object.hasOwn(sections.operational, key)) return contextualDestinations.reservas;
  return null;
}

const usesReservationCards = key => !drivers.includes(key) && key !== 'alerts';
const listNames = {alerts: 'Alertas operacionais', upcoming: 'Próximos embarques'};
const alerts = {
  no_driver: 'Embarque próximo sem motorista',
  driver_disabled: 'Motorista desativado em reserva futura',
  schedule_conflict: 'Conflito de horários',
  queue_failed: 'Falha na distribuição da fila',
  queue_empty: 'Nenhum motorista disponível', queue_declined: 'Reserva recusada pelos motoristas', queue_no_accept: 'Reserva sem aceite', queue_time: 'Prazo de distribuição insuficiente', queue_price: 'Valor da reserva inválido', driver_accepted: 'Motorista aceitou a reserva', transfer_due: 'Repasse vence hoje', commission_due: 'Comissão vence hoje',
  offer_unanswered: 'Oferta sem resposta do motorista',
  payment_pending: 'Reserva com pagamento pendente',
  commission_overdue: 'Comissão vencida',
  transfer_overdue: 'Repasse vencido',
  notification_failed: 'Falha de notificação'
};

function element(tag, text, className) {
  const node = document.createElement(tag);
  if (text !== undefined) node.textContent = text;
  if (className) node.className = className;
  return node;
}

function icon(name) {
  const node = element('span', undefined, 'adm-ops-icon');
  node.setAttribute('aria-hidden', 'true');
  node.innerHTML = interfaceIcon(name);
  return node;
}

function button(text, className) {
  const node = element('button', text, className);
  node.type = 'button';
  return node;
}

function alertCard(row, onOpen, onDelete) {
  const card = element('article', undefined, 'adm-ops-item adm-ops-alert');
  card.dataset.severity = row.severity;
  const content = row.id ? button(undefined, 'adm-ops-alert-action') : element('div', undefined, 'adm-ops-alert-action');
  if (onOpen) content.addEventListener('click', () => onOpen(row));
  else if (row.id) content.dataset.admBooking = row.id;
  const head = element('div', undefined, 'adm-ops-item-head');
  head.append(element('strong', alerts[row.code] || 'Alerta operacional'),
    element('span', row.code === 'driver_accepted' ? 'Aceite confirmado' : row.severity === 1 ? 'Crítico' : row.severity === 2 ? 'Atenção' : 'Pendência', 'adm-ops-tag'));
  const text = element('span', undefined, 'adm-ops-alert-text');
  text.append(head);
  const context = [row.id && '#' + shortId(row.id), row.date && date(row.date), row.time, row.driver].filter(Boolean);
  if (context.length) text.append(element('small', context.join(' · ')));
  content.append(icon(row.code?.includes('overdue') ? 'wallet' : 'bell'), text);
  if (row.id) content.append(icon('right'));
  card.append(content);
  if (onDelete) { const del = button(undefined, "adm-alert-delete"); del.append(icon("trash")); del.setAttribute("aria-label", "Excluir notificação"); del.onclick = () => onDelete(row,del); card.append(del); }
  return card;
}

export function installOwnerOperations({current, request, isOwner, startBookingDetail, statusLabel, focusBooking, showReservationDrill, clearReservationDrill}) {
  const root = document.documentElement;
  const byId = id => document.getElementById(id);
  const overview = byId('admGeralOperations');
  const refreshButton = byId('admOpsRefresh');
  const periodButtons = overview.querySelectorAll('[data-adm-period]');
  const dates = byId('admOpsDates');
  const detailStatus = byId('admOpsDetailStatus');
  const captions = {financial: byId('admOpsFinancial'), current: byId('admOpsCurrent'), operational: byId('admOpsOperational')};
  const results = byId('admOpsResultsTemplate').content.firstElementChild.cloneNode(true);
  const resultTitle = results.querySelector('h2');
  const resultStatus = results.querySelector('[data-adm-results-status]');
  const resultList = results.querySelector('[data-adm-results-list]');
  const resultAction = key => results.querySelector(`[data-adm-results-action="${key}"]`);
  resultAction('back').append(icon('back'));
  resultAction('refresh').append(icon('refresh'));
  const metrics = new Map();
  const dayPeriod = () => ({p_period: 'today'});
  let period = dayPeriod();
  let appliedRange = null;
  let route = null;
  let drill = null;
  let snapshot = null;
  let loading = null;
  let detailRequest = null;
  let detailTimer = null;
  let updateTimer = null;

  for (const [group, items] of Object.entries(sections)) {
    for (const [key, [label, hint]] of Object.entries(items)) {
      const card = button(undefined, 'adm-geral-card adm-ops-kpi');
      card.dataset.admDrill = key;
      card.disabled = true;
      const value = element('strong', '—');
      const [visibleLabel, visibleHint] = quickLabels[key] || [label, hint];
      const text = element('small', visibleHint);
      const name = element('span', visibleLabel);
      card.append(name, value); if (!['available', 'busy'].includes(key)) card.append(text); card.append(icon('right')); if (['available', 'busy'].includes(key)) card.classList.add('adm-ops-available');
      metrics.set(key, {card, name, value, text, label, hint: visibleHint, financial: group === 'financial'});
      if (!heroKeys.includes(key) && !quickKeys.includes(key) && group !== 'current' && !['revenue', 'future'].includes(key)) captions[group].append(card);
    }
  }

  for (const key of heroKeys) byId('admOpsHero').append(metrics.get(key).card);
  for (const key of quickKeys) byId('admOpsQuick').append(metrics.get(key).card);

  function dashboardStatus(text) { byId('admOpsStatus').textContent = text; }

  function failureText(error) {
    if (!navigator.onLine) return 'Sem conexão. Tente novamente ao voltar à internet.';
    if (/ts_owner_operations_dashboard|schema cache/i.test(error?.message || '')) {
      return 'A consulta da Central de operações ainda precisa ser instalada neste ambiente.';
    }
    if (/restrito ao ADM Geral|Sessão expirada/i.test(error?.message || '')) return 'Acesso restrito ao ADM Geral. Entre novamente.';
    return 'A Central de operações está indisponível. Tente novamente.';
  }

  function selectPeriodButtons() {
    for (const control of periodButtons) {
      control.setAttribute('aria-pressed', String(control.dataset.admPeriod === period.p_period));
    }
  }

  function showDateForm(show) {
    const trigger = overview.querySelector('[data-adm-period=custom]');
    trigger.setAttribute('aria-expanded', String(show));
    dates.hidden = !show;
  }

  function updateDateCaption() {
    byId('admOpsPeriodCaption').textContent = appliedRange && period.p_period === 'custom' ? range(appliedRange) : '';
  }

  function renderMetrics(data) {
    for (const [key, tile] of metrics) {
      const metric = data?.metrics[key];
      tile.value.textContent = metric ? displayMetric(key === 'available' && metric.value == null ? metric.observed : metric.value, tile.financial) : '—';
      if (key === 'available') tile.card.title = metric?.value == null ? 'Motoristas disponíveis identificados na fila; cobertura parcial.' : 'Motoristas disponíveis';
      tile.value.toggleAttribute('data-unavailable', metric?.value === null && !(key === 'available' && Number.isFinite(metric.observed))); 
      tile.card.disabled = !metric;
      const missing = tile.financial && metric?.missing;
      const partialDrivers = drivers.includes(key) && metric?.value === null && Number.isFinite(metric?.observed)
        ? ` · ${count.format(metric.observed)} identificados` : '';
      const suffix = missing ? ` · ${count.format(missing)} ${missing === 1 ? 'registro sem valor' : 'registros sem valor'}` : '';
      tile.text.textContent = tile.hint + suffix + partialDrivers;
    }
  }

  function renderList(container, rows, renderItem, empty) {
    container.replaceChildren(...(rows?.length ? rows.map(renderItem) :
      empty ? [element('p', empty, 'adm-ops-note')] : []));
  }

  function renderSnapshot(data) {
    renderMetrics(data);

  }

  const bell = byId('admOpsBell'), badge = byId('admOpsUnread'), alertDialog = byId('admOpsAlertDialog');
  const seen = new Set();
  const dismissed = new Set();
  let loadingAlertGeneration = null, alertGeneration = 0;
  const alertKey = row => row.key || JSON.stringify([row.code,row.id,row.date,row.time,row.driver,row.severity]);
  let alertRows = [];
  function showUnread() {
    const unread = alertRows.filter(row => !seen.has(alertKey(row))).length;
    badge.hidden = !unread;
    badge.textContent = unread > 99 ? '99+' : String(unread);
    bell.setAttribute('aria-label', `Alertas operacionais${unread ? `, ${unread} não lidos` : ''}`);
  }
  async function syncRead(rows, mark, generation) {
    const session = await current();
    if (!session || !isOwner() || generation !== alertGeneration) return;
    const keys = [...new Set(rows.map(alertKey))];
    if (!keys.length) return;
    const result = await request('/rest/v1/rpc/ts_owner_alert_reads', {
      method:'POST', headers:{Authorization:'Bearer '+session.access_token},
      body:JSON.stringify({p_keys:keys,p_mark:mark})
    });
    if (generation !== alertGeneration || !isOwner()) return;
    for (const key of result || []) seen.add(key);
    showUnread();
  }
  const detailDialog = element('dialog',undefined,'adm-geral-dialog adm-alert-detail');
  document.body.append(detailDialog);
  const descriptions = {queue_empty:'Nenhum motorista elegível foi encontrado na fila virtual. A reserva aguarda designação manual.',queue_declined:'Todos os motoristas ofertados recusaram a reserva. Aguarda designação manual.',queue_no_accept:'A distribuição terminou sem aceite. Aguarda designação manual.',queue_time:'Prazo insuficiente ou horário inválido para distribuir a reserva.',queue_price:'Valor ausente ou inválido para distribuição.',queue_failed:'Distribuição interrompida. Motivo específico não identificado.',driver_accepted:'O motorista aceitou a oferta da fila virtual.',payment_pending:'Serviço concluído com saldo de recebimento em aberto.',transfer_due:'Repasse com vencimento hoje.',commission_due:'Comissão com vencimento hoje.',transfer_overdue:'Repasse com prazo vencido.',commission_overdue:'Comissão com prazo vencido.',offer_unanswered:'Uma oferta expirou sem resposta.',no_driver:'Embarque próximo sem motorista designado.',driver_disabled:'Motorista desativado vinculado à reserva.',schedule_conflict:'Possível conflito de horários.',notification_failed:'Falha no envio de uma notificação.'};
  function showAlertDetail(row) {
    if (!isOwner()) return;
    if (alertDialog.open) alertDialog.close();
    const head=element('header',undefined,'adm-alert-detail-head'), titles=element('div');
    titles.append(element('h2','Detalhes do alerta'),element('small',row.id?'Reserva #'+shortId(row.id):'Alerta operacional'));
    const close=button(undefined,'adm-geral-button');close.append(icon('close'));close.setAttribute('aria-label','Fechar');close.onclick=()=>detailDialog.close();head.append(titles,close);
    const info=element('section',undefined,'adm-alert-info');info.append(element('strong',alerts[row.code]||'Alerta operacional'),element('p',descriptions[row.code]||'Consulte os detalhes da ocorrência.'));
    if(row.driver)info.append(element('p','Motorista: '+row.driver));
    if(row.due)info.append(element('p','Vencimento: '+date(row.due)));
    if(row.amount!=null)info.append(element('p','Valor pendente: '+money.format(row.amount)));
    const trip=element('section',undefined,'adm-alert-trip');
    const line=(name,text,cls)=>{const r=element('div',undefined,cls||'');r.append(icon(name),element('span',text));return r;};
    trip.append(element('strong',[row.id&&'#'+shortId(row.id),row.category==='transfer'?'Transfer':row.category,row.total!=null?money.format(row.total):null].filter(Boolean).join(' · ')),line('pin',row.origin||'Origem indisponível','adm-alert-origin'),line('pin',row.destination||'Destino indisponível','adm-alert-destination'),line('calendar',[date(row.date),row.time].filter(Boolean).join(' · ')));
    detailDialog.replaceChildren(head,info);
    if(row.id){detailDialog.append(trip);const open=button('Abrir reserva','primary adm-alert-open');open.onclick=async()=>{open.disabled=true;try{if(await focusBooking(row.id))detailDialog.close();}catch(e){info.append(element('p','Não foi possível abrir a reserva.'));}finally{open.disabled=false;}};detailDialog.append(open);}
    detailDialog.showModal();
  }
  async function dismissAlert(row,control){
    const generation = alertGeneration;
    const sameAccount = () => generation === alertGeneration && isOwner();
    if(!sameAccount()||!row.key||!confirm('Excluir esta notificação? A reserva será preservada.'))return;
    control.disabled=true;
    try {
      const session=await current();
      if(!session||!sameAccount())return;
      const removed=await request('/rest/v1/rpc/ts_owner_dismiss_alert',{
        method:'POST',headers:{Authorization:'Bearer '+session.access_token},body:JSON.stringify({p_key:row.key})
      });
      if(!sameAccount())return;
      if(removed!==true)throw Error('Exclusão não confirmada');
      dismissed.add(row.key);
      alertRows=alertRows.filter(item=>item.key!==row.key);
      showUnread();
      renderList(byId('admOpsAlertItems'),alertRows,item=>alertCard(item,showAlertDetail,dismissAlert),'Nenhum alerta.');
      byId('admOpsAlertStatus').textContent='';
    }catch{
      if(sameAccount())byId('admOpsAlertStatus').textContent='Não foi possível excluir a notificação.';
    }finally{control.disabled=false;}
  }
  async function refreshAlerts() {
    const generation = alertGeneration;
    if (!isOwner() || document.hidden || loadingAlertGeneration === generation) return;
    bell.hidden = false;
    loadingAlertGeneration = generation;
    try {
      const session = await current();
      if (!session || generation !== alertGeneration || !isOwner()) return;
      const rows = await request('/rest/v1/rpc/ts_owner_alert_feed', {method:'POST',headers:{Authorization:'Bearer '+session.access_token},body:'{}'});
      if (!Array.isArray(rows)) throw Error('Resposta inválida');
      rows.sort((a,b)=>a.severity-b.severity);
      if (generation !== alertGeneration || !isOwner()) return;
      const unique = new Map();
      for (const row of rows) {
        const key = alertKey(row);
        if (!dismissed.has(key) && !unique.has(key)) unique.set(key, row);
      }
      alertRows = [...unique.values()];
      if (alertDialog.open) alertRows.forEach(row => seen.add(alertKey(row)));
      await syncRead(alertRows, alertDialog.open, generation);
      if (generation !== alertGeneration || !isOwner()) return;
      showUnread();
      renderList(byId('admOpsAlertItems'), alertRows, row=>alertCard(row,showAlertDetail,dismissAlert), 'Nenhum alerta identificado nas fontes disponíveis.');
      byId('admOpsAlertStatus').textContent = '';
    } catch (error) {
      if (generation === alertGeneration && isOwner()) byId('admOpsAlertStatus').textContent = failureText(error);
    } finally {
      if (loadingAlertGeneration === generation) loadingAlertGeneration = null;
    }
  }
  bell.addEventListener('click', () => {
    if (!isOwner()) return;
    alertRows.forEach(row => seen.add(alertKey(row))); showUnread();
    alertDialog.showModal();
    const generation = alertGeneration;
    void syncRead(alertRows,true,generation).catch(error => {
      if (generation === alertGeneration && isOwner()) byId('admOpsAlertStatus').textContent = failureText(error);
    });
    void refreshAlerts();
  });
  byId('admOpsAlertClose').addEventListener('click', () => alertDialog.close());
  alertDialog.addEventListener('click', event => { if (event.target.closest('[data-adm-booking]')) alertDialog.close(); });

  async function driverOverview(signal) {
    const session = await current();
    if (!session || !isOwner()) throw Error('Sessão expirada');
    const data = await request('/rest/v1/rpc/ts_owner_driver_overview', {
      method:'POST', body:'{}', signal, headers:{Authorization:'Bearer '+session.access_token}
    });
    if (!Array.isArray(data?.available) || !Array.isArray(data?.busy)) throw Error('Resposta inválida');
    return data;
  }

  function driverCard(row, key) {
    const card = element('details', undefined, 'adm-ops-item adm-ops-driver-card');
    card.dataset.driverId = row.id;
    const summary = element('summary');
    const avatar = element('span', undefined, 'adm-ops-driver-avatar');
    avatar.append(icon('user'));
    if (typeof row.photo === 'string' && /^https:\/\//i.test(row.photo)) {
      const img = element('img'); img.alt = ''; img.loading = 'lazy';
      img.addEventListener('load', () => avatar.replaceChildren(img), {once:true}); img.src = row.photo;
    }
    summary.append(avatar, element('strong', row.name || 'Motorista'));
    if (key === 'available' && row.position != null) summary.append(element('span', `${row.position}º`, 'adm-ops-driver-position'));
    summary.append(icon('down')); card.append(summary);
    const body = element('div', undefined, 'adm-ops-driver-body');
    const field = (label, value) => { if (value == null || value === '') return; const line = element('div'); line.append(element('small',label),element('strong',String(value))); body.append(line); };
    field('Situação', key === 'available' ? 'Disponível' : 'Em atendimento');
    if (key === 'available') field('Fila virtual', row.position == null ? 'Não participa' : `${row.position}ª posição`);
    field('Veículo', [row.make,row.model,row.color].filter(Boolean).join(' · '));
    if (key === 'busy') for (const trip of row.trips || []) {
      field('Reserva', '#'+shortId(trip.id)); field('Serviço',trip.category); field('Origem',trip.origin); field('Destino',trip.destination);
    }
    card.append(body); return card;
  }

  function renderDriverOverview(data, selected) {
    const rows = data[selected.key];
    const open = new Set([...resultList.querySelectorAll('details[open]')].map(d=>d.dataset.driverId));
    const nodes = [];
    const group = (label, items) => {
      if (!items.length) return;
      if (label) { const head = element('div',undefined,'adm-ops-driver-group'); head.append(element('strong',label),element('small',`${items.length} motorista(s)`)); nodes.push(head); }
      for (const row of items) { const card = driverCard(row,selected.key); card.open = open.has(row.id); nodes.push(card); }
    };
    if (selected.key === 'available') { group('Fila virtual',rows.filter(r=>r.position != null)); group('Fora da fila virtual',rows.filter(r=>r.position == null)); }
    else group('',rows);
    if (!nodes.length) nodes.push(element('p', selected.key === 'busy' ? 'Nenhum motorista em atendimento.' : 'Nenhum motorista disponível.', 'adm-ops-note'));
    const stamp = JSON.stringify(rows);
    if (selected.lastPage !== stamp || !resultList.children.length) resultList.replaceChildren(...nodes);
    selected.lastPage = stamp; selected.hasMore = false;
    resultStatus.textContent = `${rows.length} de ${rows.length} registros`;
    if (selected.manualRefresh) { selected.updated = time.format(new Date(data.asOf)); selected.manualRefresh = false; }
    if (selected.updated) results.querySelector('[data-adm-results-period]').textContent = 'Atualizado - '+selected.updated;
    resultAction('retry').hidden = true;
  }

  async function query(params, signal) {
    const session = await current();
    if (!session || !isOwner()) throw Error('Sessão expirada');
    return request('/rest/v1/rpc/ts_owner_operations_dashboard', {
      method: 'POST', body: JSON.stringify(params), signal,
      headers: {Authorization: 'Bearer ' + session.access_token}
    });
  }

  function stopLoading() {
    loading?.abort();
    loading = null;
    refreshButton.disabled = false;
    overview.removeAttribute('aria-busy');
  }

  async function loadSnapshot(quiet = false) {
    if (!isOwner() || route !== 'inicio' || drill || loading) return;
    const controller = new AbortController();
    loading = controller;
    refreshButton.disabled = true;
    if (!quiet || !snapshot) {
      overview.setAttribute('aria-busy', 'true');
      dashboardStatus('Carregando indicadores…');
    }
    try {
      const data = await query(period, controller.signal);
      try { const d = await driverOverview(controller.signal); for (const k of ['available','busy']) data.metrics[k] = {value:d[k].length,observed:d[k].length,missing:0}; } catch (error) { if (controller.signal.aborted) return; }
      if (loading !== controller || !isOwner()) return;
      if (!data?.metrics) throw Error('Resposta inválida');
      const displayKey = data => JSON.stringify([data?.metrics, data?.alerts, data?.upcoming, data?.coverage,
        data?.alertCount, data?.upcomingCount]);
      if (displayKey(snapshot) !== displayKey(data)) renderSnapshot(data);
      snapshot = data;
      appliedRange = {start: data.start, end: data.end};
      updateDateCaption();
      dashboardStatus('Atualizado às ' + time.format(new Date(data.asOf)));
    } catch (error) {
      if (loading === controller) dashboardStatus(failureText(error) + (snapshot ? ' Exibindo a última consulta.' : ''));
    } finally {
      if (loading === controller) stopLoading();
    }
  }

  function usePeriod(next) {
    stopLoading();
    period = next;
    appliedRange = null;
    snapshot = null;
    renderSnapshot(null);
    selectPeriodButtons();
    updateDateCaption();
    void loadSnapshot();
  }

  function removeResults() {
    clearReservationDrill();
    delete root.dataset.admGeralResults;
    results.remove();
  }

  function mountResults() {
    const local = route === 'inicio';
    const slot = byId(local ? 'admOpsLocalResults' : route === 'financeiro' ? 'admOpsFinanceResults' : 'admOpsManagementResults');
    slot.append(results);
    root.dataset.admGeralResults = route;

  }

  async function loadResults(quiet = false) {
    if (!drill || drill.section !== route || (quiet && (loading || drill.offset))) return;
    stopLoading();
    const controller = new AbortController();
    loading = controller;
    const selected = drill;
    if (!quiet) {
      resultAction('retry').hidden = true;
      resultStatus.textContent = 'Carregando registros…';
      if (!['available','busy'].includes(selected.key)) {
        if (!selected.offset && !usesReservationCards(selected.key)) resultList.replaceChildren();
        selected.lastPage = null;
      }
    }
    try {
      if (['available','busy'].includes(selected.key)) {
        const data = await driverOverview(controller.signal);
        if (loading === controller && isOwner()) renderDriverOverview(data,selected);
        return;
      }
      const data = await query({
        p_period: 'custom', p_start: selected.range.start, p_end: selected.range.end,
        p_indicator: selected.key, p_offset: selected.offset
      }, controller.signal);
      if (loading !== controller || !isOwner()) return;
      if (!Array.isArray(data?.items)) throw Error('Resposta inválida');
      if(usesReservationCards(selected.key)) {
        const items=[...data.items];let offset=data.pageSize;
        while(offset<data.total){if(!Number.isFinite(offset)||offset<=0)throw Error('Paginação inválida');const next=await query({p_period:'custom',p_start:selected.range.start,p_end:selected.range.end,p_indicator:selected.key,p_offset:offset},controller.signal);if(!Array.isArray(next.items)||!next.pageSize)throw Error('Resposta inválida');items.push(...next.items);offset+=next.pageSize;}
        if(loading!==controller||!isOwner())return;
        const ids=[...new Set(items.map(r=>r.id).filter(isBookingId))];
        if(items.length && !ids.length) throw Error("Reservas indisponíveis");
        await showReservationDrill(ids,resultList,controller.signal);
        if(loading!==controller)return;
        selected.lastPage=JSON.stringify(items);selected.hasMore=false;
        resultStatus.textContent=`${count.format(ids.length)} registros`;
        resultAction('retry').hidden=true;return;
      }
      const isDriver = drivers.includes(selected.key);
      const makeItem = isDriver ? row => element('p', row.name || 'Motorista', 'adm-ops-item') :
        row => alertCard(row);
      const pageKey = JSON.stringify(data.items);
      if (selected.lastPage !== pageKey) {
        if (selected.offset) resultList.append(...data.items.map(makeItem));
        else renderList(resultList, data.items, makeItem, selected.key === 'gross' ? 'Nenhum serviço encerrado no período selecionado.' : 'Nenhum registro corresponde ao filtro.');
      }
      selected.lastPage = pageKey;
      resultAction('retry').hidden = true;
      const partial = data.unavailable ? 'Disponibilidade geral sem cobertura completa. Exibindo os registros identificados. ' : '';
      resultStatus.textContent = partial + (data.items.length
        ? `${count.format(selected.offset + data.items.length)} de ${count.format(data.total)} registros`
        : data.total > 0 ? `${count.format(data.total)} registro(s). Volte à página anterior.` : '');
      selected.pageSize = data.pageSize;
      selected.hasMore = selected.offset + data.pageSize < data.total;
      if (selected.hasMore) requestAnimationFrame(loadMoreVisible);
    } catch (error) {
      if (loading === controller) {
        resultStatus.textContent = failureText(error) + (selected.lastPage ? ' Exibindo a última consulta.' : '');
        resultAction('retry').hidden = false;
      }
    } finally {
      if (loading === controller) stopLoading();
    }
  }

  function loadMoreVisible() {
    if (!drill?.hasMore || loading || !results.isConnected) return;
    if (results.querySelector('[data-adm-results-sentinel]').getBoundingClientRect().top > window.innerHeight + 100) return;
    drill.offset += drill.pageSize;
    drill.hasMore = false;
    void loadResults();
  }
  window.addEventListener('scroll', loadMoreVisible, {passive:true, capture:true});

  function openResults(key) {
    if (!appliedRange || !isOwner()) return;
    const metric = metrics.get(key);
    const destination = metricDestination(key);
    if (!destination && !Object.hasOwn(listNames, key)) return;
    const section = Object.keys(contextualDestinations).find(item => contextualDestinations[item] === destination) || 'inicio';
    if (destination) window.tsNavigate(destination);
    if (route !== section) return;
    stopLoading();
    clearReservationDrill();
    resultList.replaceChildren();
    drill = {key, section, range: {...appliedRange}, offset: 0, pageSize: 0};
    resultTitle.textContent = listNames[key] || metric.label;
    results.querySelector('[data-adm-results-period]').textContent =
      ['available','busy','unavailable','ongoing','today','upcoming'].includes(key) ? 'Operação atual' : range(drill.range);
    mountResults();
    resultTitle.focus({preventScroll: true});
    window.scrollTo(0, 0);
    void loadResults();
  }

  function setRoute(next) {
    if (route === next) return;
    stopLoading();
    detailRequest?.abort();
    detailStatus.hidden = true;
    clearTimeout(detailTimer);
    route = next;
    if (isOwner()) { bell.hidden = false; void refreshAlerts(); }
    removeResults();
    if (!route) return;
    if (drill?.section === route) {
      mountResults();
      void loadResults();
    } else {
      drill = null;
      if (route === 'inicio') void loadSnapshot(true);
    }
  }

  function closeResults(action) {
    drill = null;
    stopLoading();
    removeResults();
    if (action === 'clear') {
      document.querySelector('.view.active h1:not([hidden])')?.focus({preventScroll: true});
      return;
    }
    if (route !== 'inicio') window.tsNavigate('admGeralInicio');
    else {
      byId('admOpsTitle').focus({preventScroll: true});
      void loadSnapshot(true);
    }
  }

  async function openDetails(id) {
    detailRequest?.abort();
    const controller = new AbortController();
    detailRequest = controller;
    clearTimeout(detailTimer);
    detailStatus.hidden = false;
    detailStatus.textContent = 'Carregando detalhes da reserva…';
    try {
      await startBookingDetail(id, controller.signal);
      if (detailRequest === controller) detailStatus.hidden = true;
    } catch (error) {
      if (detailRequest === controller && !controller.signal.aborted) {
        detailStatus.textContent = navigator.onLine
          ? error.message === 'Reserva indisponível.' ? error.message : 'Não foi possível carregar a reserva. Tente novamente.'
          : 'Sem conexão. Tente novamente quando estiver online.';
        detailTimer = setTimeout(() => { detailStatus.hidden = true; }, 5000);
      }
    }
  }

  function refreshSoon() {
    if (!isOwner() || document.hidden) return;
    clearTimeout(updateTimer);
    updateTimer = setTimeout(refreshAlerts, 250);
  }
  function refreshDashboard() {
    if (document.hidden || !isOwner()) return;
    if (drill) {if(usesReservationCards(drill.key) && (document.querySelector('#adminBookings dialog[open]')||document.querySelector('#ts295Edit:not(.hidden)')))return;void loadResults(true);}
    else void loadSnapshot(true);
  }

  for (const control of periodButtons) control.addEventListener('click', () => {
    if (control.dataset.admPeriod === 'custom') {
      if (dates.hidden && appliedRange && !dates.elements.start.value && !dates.elements.end.value) {
        dates.elements.start.value = appliedRange.start;
        dates.elements.end.value = appliedRange.end;
      }
      syncDates();
      showDateForm(dates.hidden);
    } else {
      showDateForm(false);
      if (period.p_period !== control.dataset.admPeriod) usePeriod({p_period: control.dataset.admPeriod});
    }
  });
  function syncDates() {
    for (const key of ['start','end']) dates.querySelector(`[data-date-display="${key}"]`).textContent = dates.elements[key].value ? date(dates.elements[key].value) : 'DD/MM/AAAA';
  }
  dates.addEventListener('input', () => { dates.elements.end.setCustomValidity(''); syncDates(); });
  dates.addEventListener('submit', event => {
    event.preventDefault();
    const end = dates.elements.end;
    let custom;
    try {
      custom = ownerPeriod('custom', {start: dates.elements.start.value, end: end.value});
    } catch (error) {
      end.setCustomValidity(error.message);
      end.reportValidity();
      return;
    }
    showDateForm(false);
    usePeriod({p_period: 'custom', p_start: custom.start, p_end: custom.end});
    overview.querySelector('[data-adm-period=custom]').focus();
  });
  refreshButton.addEventListener('click', () => { void loadSnapshot(); });
  overview.addEventListener('click', event => {
    const control = event.target.closest('[data-adm-drill]');
    if (control) openResults(control.dataset.admDrill);
  });
  document.addEventListener('click', event => {
    const control = event.target.closest('[data-adm-booking]');
    if (control && isOwner() && isBookingId(control.dataset.admBooking)) void openDetails(control.dataset.admBooking);
  });
  results.addEventListener('click', event => {
    const action = event.target.closest('[data-adm-results-action]')?.dataset.admResultsAction;
    if (!action || !drill) return;
    if (action === 'back' || action === 'clear') return closeResults(action);
    if (action === 'refresh') { drill.offset = 0; drill.hasMore = false; drill.manualRefresh = true; }
    void loadResults();
  });
  document.addEventListener('visibilitychange', refreshSoon);
  window.addEventListener('online', refreshSoon);
  window.addEventListener("ts-reservation-drill-refresh",()=>{if(drill && usesReservationCards(drill.key))void loadResults();});
  setInterval(refreshDashboard, 600_000);
  setInterval(refreshAlerts, 15_000);
  return {
    setRoute,
    clearReservationResults(){if(drill && usesReservationCards(drill.key))closeResults("clear");},
    refreshSoon,
    reset() {
      alertGeneration++; bell.hidden = true; badge.hidden = true; seen.clear(); dismissed.clear(); alertRows = [];
      byId('admOpsAlertItems').replaceChildren();
      byId('admOpsAlertStatus').textContent = '';
      setRoute(null);
      if (alertDialog.open) alertDialog.close();
      if (detailDialog.open) detailDialog.close();
      drill = null;
      snapshot = null;
      appliedRange = null;
      period = dayPeriod();
      resultList.replaceChildren();
      detailStatus.hidden = true;
      dashboardStatus('');
      renderSnapshot(null);
      dates.reset();
      showDateForm(false);
      selectPeriodButtons();
      updateDateCaption();
    }
  };
}
