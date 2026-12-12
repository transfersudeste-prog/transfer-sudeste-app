const states = {pending:'Pendente',confirmed:'Confirmado',cancelled:'Cancelado'};
const methods = {pix:'PIX',cash:'Dinheiro',debit_card:'Débito',credit_card:'Crédito'};

export function createOwnerRefunds({rpc,money,confirmAction,onChanged}){
  let activePanel;
  const pendingAttempts=new Map();
  function close(){
    const panel=activePanel;
    activePanel=null;
    panel?.dispose();
  }

  function reset(){
    close();
    pendingAttempts.clear();
  }

  function open(bookingId,trigger){
    close();
    const overlay=document.createElement('div');
    const lifetime=new AbortController();
    overlay.className='f314confirm f315dialog';
    const panel=document.createElement('div');
    panel.setAttribute('role','dialog');
    panel.tabIndex=-1;
    panel.setAttribute('aria-modal','true');
    panel.setAttribute('aria-labelledby','ownerRefundTitle');
    const title=document.createElement('h3');
    title.id='ownerRefundTitle';
    title.textContent='Estornos da reserva #'+bookingId.slice(0,8);
    const content=document.createElement('section');
    panel.style.boxSizing='border-box';
    panel.style.maxHeight='100%';
    panel.style.overflowY='auto';
    panel.style.overscrollBehavior='contain';
    const viewport=window.visualViewport;
    function position(){
      if(!viewport)return;
      overlay.style.top=viewport.offsetTop+'px';
      overlay.style.height=viewport.height+'px';
      overlay.style.bottom='auto';
    }
    activePanel={overlay,dispose(){
      lifetime.abort();
      overlay.remove();
      if(trigger?.isConnected)trigger.focus();
    }};
    viewport?.addEventListener('resize',position,{signal:lifetime.signal});
    viewport?.addEventListener('scroll',position,{signal:lifetime.signal});
    position();
    const status=document.createElement('p');
    status.setAttribute('role','status');
    const button=(label,action,primary=false)=>{
      const control=document.createElement('button');
      control.type='button';
      control.className=primary?'primary':'back';
      control.textContent=label;
      control.onclick=action;
      return control;
    };
    const dismiss=button('Fechar',close);
    panel.onkeydown=event=>{
      if(event.key==='Escape'){
        event.preventDefault();
        close();
        return;
      }
      if(event.key!=='Tab')return;
      const focusable=[...panel.querySelectorAll('button,select,input,textarea')]
        .filter(element=>!element.disabled&&element.getClientRects().length);
      const first=focusable[0],last=focusable.at(-1);
      if(event.shiftKey&&document.activeElement===first){
        event.preventDefault();last?.focus();
      }else if(!event.shiftKey&&document.activeElement===last){
        event.preventDefault();first?.focus();
      }
    };
    panel.append(title,content,status,dismiss);
    overlay.append(panel);
    document.body.append(overlay);
    panel.focus({preventScroll:true});
    let busy=false;

    const current=()=>activePanel?.overlay===overlay&&overlay.isConnected;
    const describe=row=>row.recipient==='company'
      ? 'Empresa'
      : row.recipient==='driver' ? (row.driver_name||'Motorista original') : 'Destinatário não identificado';
    const text=(element,value)=>{
      const node=document.createElement(element);
      node.textContent=value;
      return node;
    };
    async function act(control,work){
      if(busy||!current())return;
      busy=true;
      control.disabled=true;
      status.textContent='';
      try{await work();}
      catch(error){if(current())status.textContent=error.message;}
      finally{busy=false;if(current())control.disabled=false;}
    }
    async function refresh(){
      const data=await rpc('ts_owner_refund_options',{p_booking_id:bookingId});
      if(current())draw(data);
    }
    async function updated(message){
      if(!current())return;
      onChanged();
      await refresh();
      if(current())status.textContent=message;
    }
    function draw({sources,refunds,policy_remaining:policyRemaining}){
      const restoreFocus=content.contains(document.activeElement);
      content.replaceChildren();
      if(restoreFocus)dismiss.focus({preventScroll:true});
      for(const refund of refunds){
        const record=document.createElement('div');
        record.className='f314row';
        record.style.flexWrap='wrap';
        const label=[money(refund.amount),states[refund.status]||refund.status,describe(refund)].join(' · ');
        record.append(text('span',label));
        if(refund.linked&&refund.status==='pending'){
          const controls=document.createElement('span');
          controls.style.display='flex';
          controls.style.flexWrap='wrap';
          controls.style.gap='8px';
          for(const [action,caption,question] of [
            ['confirmed','Confirmar estorno','Confirma que a devolução foi efetuada?'],
            ['cancelled','Cancelar estorno','Deseja cancelar este estorno pendente?']
          ]){
            const control=button(caption,()=>act(control,async()=>{
              const accepted=await confirmAction(question,lifetime.signal);
              if(!current())return;
              dismiss.focus({preventScroll:true});
              if(!accepted)return;
              await rpc('ts_owner_resolve_refund',{p_refund_id:refund.id,p_action:action});
              await updated(action==='confirmed'?'Estorno confirmado.':'Estorno cancelado.');
            }));
            controls.append(control);
          }
          record.append(controls);
        }
        content.append(record);
      }
      if(!refunds.length)content.append(text('p','Nenhum estorno registrado.'));
      const payments=sources.filter(source=>source.recipient&&source.available_amount>0);
      if(!payments.length){
        content.append(text('p','Nenhum pagamento com destinatário identificado e saldo disponível para estorno.'));
        return;
      }

      const form=document.createElement('form');
      form.style.display='grid';
      form.style.gap='10px';
      const payment=document.createElement('select');
      for(const source of payments){
        const label=[describe(source),methods[source.method]||source.method,money(source.amount)].join(' · ');
        payment.add(new Option(label,source.payment_id));
      }
      const kind=document.createElement('select');
      if(policyRemaining>0)kind.add(new Option('Política de cancelamento','cancellation_policy'));
      kind.add(new Option('Estorno excepcional','exceptional'));
      const amount=document.createElement('input');
      amount.type='number';
      amount.inputMode='decimal';
      amount.required=true;
      amount.step='0.01';
      amount.min='0.01';
      const reason=document.createElement('textarea');
      reason.minLength=10;
      reason.maxLength=2000;
      const description=document.createElement('p');
      const field=(caption,control)=>{
        const label=text('label',caption);
        control.style.display='block';
        control.style.width='100%';
        label.append(control);
        return label;
      };
      const reasonField=field('Justificativa',reason);
      function limits(){
        const source=payments.find(row=>row.payment_id===payment.value);
        const policy=kind.value==='cancellation_policy';
        amount.max=Math.min(source.available_amount,policy?policyRemaining:Infinity);
        reasonField.style.display=policy?'none':'';
        reason.disabled=policy;
        reason.required=!policy;
        description.textContent='Responsável pela devolução: '+describe(source)+'. Limite: '+money(amount.max)+'.';
      }
      payment.onchange=kind.onchange=limits;
      limits();
      const save=button('Registrar estorno pendente',null,true);
      save.type='submit';
      form.onsubmit=event=>{
        event.preventDefault();
        const values={p_payment_id:payment.value,p_kind:kind.value,
          p_amount:Number(amount.value).toFixed(2),p_reason:reason.disabled?null:reason.value.trim()};
        const payload=JSON.stringify(values);
        void act(save,async()=>{
          const requestId=pendingAttempts.get(payload)||crypto.randomUUID();
          pendingAttempts.set(payload,requestId);
          const result=await rpc('ts_owner_record_refund',{p_request_id:requestId,...values});
          if(!current())return;
          await updated('Situação do estorno: '+(states[result.status]||result.status)+'.');
          pendingAttempts.delete(payload);
        });
      };
      form.append(field('Pagamento original',payment),field('Motivo do estorno',kind),
        field('Valor do estorno',amount),description,reasonField,save);
      content.append(form);
    }

    status.textContent='Consultando estornos…';
    refresh().then(()=>{if(current())status.textContent='';})
      .catch(error=>{if(current())status.textContent=error.message;});
  }
  return {open,reset};
}
