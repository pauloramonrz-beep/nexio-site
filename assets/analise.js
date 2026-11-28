/* NEXIO — análise comparativa do cliente (mês a mês) e recomendações.
   Usa só dados que o sistema já tem: notas emitidas, controle financeiro do portal e guias. */
(function(){
  var A={};
  var brl=function(v){return (v<0?'-':'')+'R$ '+Math.abs(v||0).toFixed(2).replace('.',',').replace(/\B(?=(\d{3})+(?!\d))/g,'.');};
  var pct=function(v){return (v>0?'+':'')+(Math.round(v*1000)/10).toFixed(1).replace('.',',')+'%';};
  var sm=function(m,n){var d=new Date(+m.slice(0,4),+m.slice(5,7)-1+n,1);return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0');};
  var fm=function(m){return m.slice(5,7)+'/'+m.slice(0,4);};
  var MES=['jan','fev','mar','abr','mai','jun','jul','ago','set','out','nov','dez'];
  var fmc=function(m){return MES[+m.slice(5,7)-1]+'/'+m.slice(2,4);};
  var esc=function(s){return String(s==null?'':s).replace(/[&<>"']/g,function(c){return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c];});};
  A.brl=brl;A.pct=pct;A.shift=sm;
  var FAIXAS_SN=[180000,360000,720000,1800000,3600000,4800000];
  /* o = {notas, fin (itens do controle financeiro ou null), guias (arquivos tipo Guia), regime:'SN'|'MEI'|'PF', ref:'AAAA-MM', hoje} */
  A.analisar=function(o){var ref=o.ref,hoje=o.hoje||new Date().toISOString().slice(0,10),ms=[];for(var i=12;i>=0;i--)ms.push(sm(ref,-i));
    var notas=(o.notas||[]).filter(function(n){return n&&(n.status==='autorizada'||n.status==='cancelada');});
    var mesNota=function(n){return String(n.comp||n.dhEmi||n.emitida||'').slice(0,7);};
    var tomK=function(n){var t=n.tom||{};return String(t.doc||t.cnpj||t.cpf||t.nome||'—').replace(/\D/g,'')||t.nome||'—';},tomN=function(n){var t=n.tom||{};return t.nome||t.razao||t.doc||'Tomador não identificado';};
    var fin=o.fin&&o.fin.length?o.fin:null,TR=/transfer/i;
    var guias=(o.guias||[]).filter(function(g){return g&&(+g.valor||0)>0;});
    var M={};ms.forEach(function(m){M[m]={m:m,fat:0,n:0,canc:0,tom:{},rec:0,desp:0,temFin:false,imp:0,cat:{}};});
    notas.forEach(function(n){var m=mesNota(n);if(!M[m])return;if(n.status==='cancelada'){M[m].canc++;return;}var v=+n.valor||0;M[m].fat+=v;M[m].n++;var k=tomK(n);M[m].tom[k]=M[m].tom[k]||{nome:tomN(n),v:0};M[m].tom[k].v+=v;});
    if(fin)fin.forEach(function(it){var m=String(it.data||'').slice(0,7);if(!M[m]||TR.test(it.cat||''))return;var v=+it.valor||0;M[m].temFin=true;if(v>=0)M[m].rec+=v;else{M[m].desp+=-v;M[m].cat[it.cat||'Outras']=(M[m].cat[it.cat||'Outras']||0)+(-v);}});
    guias.forEach(function(g){var m=String(g.comp||'').slice(0,7);if(M[m])M[m].imp+=+g.valor||0;});
    var L=ms.map(function(m){var x=M[m];x.ticket=x.n?x.fat/x.n:0;x.res=x.rec-x.desp;x.nTom=Object.keys(x.tom).length;return x;});
    var cur=L[12],prev=L[11],p3=L.slice(9,12),yoy=L[0];
    var media=function(a,k){var v=a.filter(function(x){return x[k]>0||k!=='fat';});return a.length?a.reduce(function(s,x){return s+x[k];},0)/a.length:0;};
    var avg3=media(p3,'fat'),rbt12=L.slice(1).reduce(function(s,x){return s+x.fat;},0),anoCal=L.filter(function(x){return x.m.slice(0,4)===ref.slice(0,4);}).reduce(function(s,x){return s+x.fat;},0);
    var temHist=L.slice(0,12).some(function(x){return x.fat>0;});
    var v=function(a,b){return b?(a-b)/b:null;};
    var R={ref:ref,meses:L,cur:cur,prev:prev,avg3:avg3,rbt12:rbt12,anoCal:anoCal,varMes:v(cur.fat,prev.fat),var3:v(cur.fat,avg3),varAno:yoy.fat?v(cur.fat,yoy.fat):null,temFin:L.some(function(x){return x.temFin;}),pontos:[],bons:[]};
    var P=function(nivel,titulo,texto,rec){(nivel==='bom'?R.bons:R.pontos).push({nivel:nivel,titulo:titulo,texto:texto,rec:rec||''});};
    /* --- faturamento --- */
    if(!cur.fat&&!cur.n&&!temHist)P('atencao','Ainda não há notas suficientes para comparar','A análise usa as notas emitidas pelo portal. Notas emitidas fora do portal não entram.','Emita as notas pelo portal da NEXIO para acompanhar o crescimento mês a mês.');
    else{
      if(!cur.n&&prev.n)P('alerta','Nenhuma nota emitida em '+fm(ref),'No mês anterior foram '+prev.n+' nota(s), somando '+brl(prev.fat)+'.','Confira se houve serviço prestado sem nota (risco fiscal) ou se a nota foi emitida fora do portal.');
      if(R.varMes!=null&&cur.n){if(R.varMes>=0.1)P('bom','Faturamento cresceu '+pct(R.varMes)+' sobre o mês anterior',brl(cur.fat)+' em '+fm(ref)+' contra '+brl(prev.fat)+' em '+fm(prev.m)+'.');
        else if(R.varMes<=-0.1)P(R.varMes<=-0.25?'alerta':'atencao','Faturamento caiu '+pct(R.varMes)+' sobre o mês anterior',brl(cur.fat)+' em '+fm(ref)+' contra '+brl(prev.fat)+' em '+fm(prev.m)+'.','Veja quais clientes deixaram de comprar ou compraram menos e retome o contato; avalie ações comerciais para o próximo mês.');}
      if(R.var3!=null&&cur.n&&Math.abs(R.var3)>=0.1&&(R.varMes==null||Math.sign(R.var3)!==Math.sign(R.varMes)||Math.abs(R.var3-R.varMes)>0.1))P(R.var3>0?'bom':'atencao',(R.var3>0?'Acima':'Abaixo')+' da média dos últimos 3 meses ('+pct(R.var3)+')','Média de '+fm(p3[0].m)+' a '+fm(p3[2].m)+': '+brl(avg3)+'.',R.var3<0?'Compare com a sazonalidade do seu negócio: se não for um mês tipicamente mais fraco, vale investigar a causa.':'');
      if(R.varAno!=null&&cur.n)P(R.varAno>=0?'bom':'atencao',(R.varAno>=0?'Crescimento':'Queda')+' de '+pct(R.varAno)+' sobre '+fm(yoy.m),'Mesmo mês do ano passado: '+brl(yoy.fat)+'.',R.varAno<0?'Comparado ao ano passado o negócio encolheu: revise preços, carteira e canais de venda.':'');
      var mx=L.slice(1).reduce(function(a,x){return x.fat>a.fat?x:a;},L[1]);if(cur.fat>0&&mx===cur&&L.slice(1,12).filter(function(x){return x.fat>0;}).length>=3)P('bom','Melhor mês dos últimos 12','Recorde do período analisado.');
      if(cur.n&&prev.n&&prev.ticket){var vt=v(cur.ticket,prev.ticket);if(vt<=-0.15&&cur.n>prev.n)P('atencao','Ticket médio caiu '+pct(vt),'Mais notas ('+cur.n+') de valor menor (média '+brl(cur.ticket)+' contra '+brl(prev.ticket)+').','Revise descontos e a tabela de preços; serviços de maior valor podem compensar.');else if(vt>=0.15)P('bom','Ticket médio subiu '+pct(vt),'Média de '+brl(cur.ticket)+' por nota.');}
      var canc=cur.canc,tot=cur.n+cur.canc;if(tot>=5&&canc/tot>0.05)P('atencao',canc+' nota(s) cancelada(s) em '+fm(ref),'São '+Math.round(canc/tot*100)+'% das notas do mês.','Confira os dados do tomador e do serviço antes de emitir: cancelamentos frequentes chamam atenção do fisco.');
      /* concentração (últimos 3 meses) */
      var t3={},s3=0;L.slice(10).forEach(function(x){Object.keys(x.tom).forEach(function(k){t3[k]=t3[k]||{nome:x.tom[k].nome,v:0};t3[k].v+=x.tom[k].v;s3+=x.tom[k].v;});});
      var top=Object.keys(t3).map(function(k){return t3[k];}).sort(function(a,b){return b.v-a.v;});R.topTom=top.slice(0,5).map(function(x){return {nome:x.nome,v:x.v,p:s3?x.v/s3:0};});
      if(top.length&&s3>0){var sh=top[0].v/s3;if(sh>=0.5)P(sh>=0.8?'alerta':'atencao','Dependência de um cliente: '+Math.round(sh*100)+'% do faturamento','Nos últimos 3 meses, '+esc(top[0].nome)+' respondeu por '+brl(top[0].v)+' de '+brl(s3)+'.','Diversifique a carteira: perder esse cliente afetaria muito o caixa. Contratos com prazo e aviso prévio também protegem.');}
      if(cur.nTom&&prev.nTom&&cur.nTom<prev.nTom*0.8)P('atencao','Menos clientes atendidos','Notas para '+cur.nTom+' tomador(es) em '+fm(ref)+' contra '+prev.nTom+' no mês anterior.','Retome o contato com quem não comprou este mês.');
      /* limites */
      if(o.regime==='SN'){var proj=avg3>0?Math.max(rbt12,(avg3*0.5+cur.fat*0.5)*12):rbt12,lim=FAIXAS_SN.filter(function(f){return f>rbt12;})[0];R.proj=proj;
        if(proj>4800000)P('alerta','Risco de ultrapassar o limite do Simples (R$ 4,8 milhões)','Receita dos últimos 12 meses: '+brl(rbt12)+'; no ritmo atual, cerca de '+brl(proj)+' em 12 meses.','Fale com a NEXIO agora: é preciso planejar com antecedência a mudança de regime tributário.');
        else if(proj>3600000)P('atencao','Perto do sublimite de R$ 3,6 milhões','Acima dele, ICMS e ISS deixam de ser pagos no DAS.','Planeje com a NEXIO os efeitos no fluxo de caixa e nas obrigações.');
        else if(lim&&(rbt12>=lim*0.9||proj>=lim))P('atencao','Pode mudar de faixa do Simples','Receita dos últimos 12 meses: '+brl(rbt12)+'; a próxima faixa começa acima de '+brl(lim)+'.','A alíquota efetiva sobe. Avalie com a NEXIO o Fator R (pró-labore) e o planejamento do preço.');}
      if(o.regime==='MEI'){if(R.anoCal>97200)P('alerta','Faturamento do ano passou de R$ 97.200','Acumulado em '+ref.slice(0,4)+': '+brl(R.anoCal)+' (limite do MEI: R$ 81.000, com tolerância de 20%).','O desenquadramento é retroativo a janeiro: fale com a NEXIO imediatamente.');
        else if(R.anoCal>81000)P('alerta','Passou do limite anual do MEI','Acumulado em '+ref.slice(0,4)+': '+brl(R.anoCal)+'.','O excesso de até 20% é tributado à parte e o MEI sai no ano seguinte: planeje a migração com a NEXIO.');
        else if(R.anoCal>64800)P('atencao','Perto do limite anual do MEI','Acumulado em '+ref.slice(0,4)+': '+brl(R.anoCal)+' de R$ 81.000.','Acompanhe o faturamento até dezembro e converse com a NEXIO sobre a migração para ME.');}
    }
    /* --- financeiro (controle do portal) --- */
    if(R.temFin){var f3=L.slice(10);
      if(cur.temFin){if(cur.res<0)P('alerta','Prejuízo em '+fm(ref)+': '+brl(cur.res),'Saídas de '+brl(cur.desp)+' para entradas de '+brl(cur.rec)+'.','Corte ou adie despesas não essenciais e reveja preços; se o prejuízo se repetir, monte com a NEXIO um plano de caixa.');
        else if(cur.rec>0){var mg=cur.res/cur.rec;R.margem=mg;if(mg>=0.2)P('bom','Sobrou '+Math.round(mg*100)+'% das entradas','Resultado de '+brl(cur.res)+' no mês.');else if(mg<0.1)P('atencao','Margem apertada: '+Math.round(mg*100)+'%','Resultado de '+brl(cur.res)+' para entradas de '+brl(cur.rec)+'.','Pouca folga para imprevistos: monte uma reserva e acompanhe as maiores despesas.');}}
      if(f3.filter(function(x){return x.temFin&&x.res<0;}).length>=2&&cur.res<0)P('alerta','Prejuízo em 2 dos últimos 3 meses','O caixa está encolhendo.','Prioridade: reverter o resultado. Revise despesas fixas e cobre os clientes em atraso.');
      var fm3=L.slice(9,12).filter(function(x){return x.temFin;}),r3=fm3.length?fm3.reduce(function(s,x){return s+x.rec;},0)/fm3.length:0,d3=fm3.length?fm3.reduce(function(s,x){return s+x.desp;},0)/fm3.length:0;
      if(d3>0&&r3>0&&cur.temFin){var vd=v(cur.desp,d3),vr=v(cur.rec,r3);if(vd!=null&&vr!=null&&vd-vr>0.1&&vd>0.1){var cs=Object.keys(cur.cat).map(function(k){var a=fm3.reduce(function(s,x){return s+(x.cat[k]||0);},0)/fm3.length;return {k:k,v:cur.cat[k],a:a,d:cur.cat[k]-a};}).sort(function(a,b){return b.d-a.d;});
        P('atencao','Despesas subiram mais que as entradas','Despesas '+pct(vd)+' e entradas '+pct(vr)+' em relação à média dos meses anteriores com lançamentos.'+(cs[0]&&cs[0].d>0?' Maior aumento: '+esc(cs[0].k)+' (+'+brl(cs[0].d)+').':''),'Revise os gastos que mais cresceram e veja se são pontuais ou permanentes.');}}
      if(cur.temFin&&cur.fat>0&&cur.rec>0){if(cur.rec>cur.fat*1.25)P('atencao','Entradas maiores que as notas emitidas','Entradas no controle: '+brl(cur.rec)+'; notas emitidas: '+brl(cur.fat)+'.','Se houver receita de serviço sem nota, regularize: é risco fiscal. Se forem aportes, empréstimos ou transferências, classifique assim no controle.');
        else if(cur.fat>cur.rec*1.25)P('atencao','Notas emitidas maiores que o recebido','Notas: '+brl(cur.fat)+'; entradas no controle: '+brl(cur.rec)+'.','Pode haver clientes em atraso ou recebimentos não lançados: confira e cobre.');}
      var cm=Object.keys(cur.cat).sort(function(a,b){return cur.cat[b]-cur.cat[a];});R.topDesp=cm.slice(0,5).map(function(k){return {k:k,v:cur.cat[k],p:cur.desp?cur.cat[k]/cur.desp:0};});
    }
    /* --- impostos / guias --- */
    var venc=(o.guias||[]).filter(function(g){return g&&g.venc&&g.venc<hoje&&g.status!=='pago'&&g.situacao!=='pago';});
    if(venc.length)P('alerta',venc.length+' guia(s) vencida(s) sem pagamento','Total de '+brl(venc.reduce(function(s,g){return s+(+g.valor||0);},0))+'.','Pague o quanto antes para reduzir multa e juros. Débitos em aberto podem levar à exclusão do Simples.');
    if(cur.fat>0&&cur.imp>0){R.carga=cur.imp/cur.fat;var ca=L.slice(9,12).filter(function(x){return x.fat>0&&x.imp>0;}),cm2=ca.length?ca.reduce(function(s,x){return s+x.imp/x.fat;},0)/ca.length:null;if(cm2!=null&&R.carga-cm2>0.01)P('atencao','Carga de impostos subiu para '+(R.carga*100).toFixed(1).replace('.',',')+'%','Média dos 3 meses anteriores: '+(cm2*100).toFixed(1).replace('.',',')+'%.','Converse com a NEXIO sobre faixa do Simples, Fator R e enquadramento das atividades.');}
    /* sazonalidade */
    var com=L.slice(1).filter(function(x){return x.fat>0;});if(com.length>=6){var mel=com.slice().sort(function(a,b){return b.fat-a.fat;});R.melhor=mel[0];R.pior=mel[mel.length-1];}
    var ord={alerta:0,atencao:1};R.pontos.sort(function(a,b){return ord[a.nivel]-ord[b.nivel];});
    R.recs=R.pontos.filter(function(p){return p.rec;}).map(function(p){return p.rec;});
    if(!R.recs.length)R.recs.push(cur.n?'Bom momento para formar reserva de caixa (o ideal é de 3 a 6 meses de despesas fixas) e planejar investimentos.':'Use o portal para emitir notas e lançar entradas e saídas: assim a análise fica completa.');
    if(!R.temFin)R.recs.push('Lance entradas e saídas no Controle financeiro do portal para saber se há lucro ou prejuízo, não só quanto foi faturado.');
    return R;};
  var CSS='.an-k{display:grid;grid-template-columns:repeat(auto-fit,minmax(170px,1fr));gap:12px;margin-bottom:16px}.an-c{background:#fff;border:1px solid var(--line,#E3E7F0);border-left:4px solid var(--anc,#2344AC);border-radius:12px;padding:12px 14px}.an-c span{display:block;font-size:12px;font-weight:600;color:var(--muted,#5B6478);text-transform:uppercase;letter-spacing:.04em}.an-c b{display:block;font-size:21px;margin:2px 0;color:var(--ink,#16203A)}.an-c small{color:var(--muted,#5B6478);font-size:12px}'+
    '.an-up{color:#17803D!important}.an-dn{color:#B42318!important}.an-sec{margin:18px 0 8px;font-size:16px}.an-p{border:1px solid var(--line,#E3E7F0);border-radius:12px;padding:10px 14px;margin-bottom:8px;display:flex;gap:10px;align-items:flex-start;background:#fff}.an-p i{font-style:normal;font-weight:800;border-radius:50%;width:24px;height:24px;flex:0 0 24px;display:flex;align-items:center;justify-content:center;font-size:13px}.an-p.bom i{background:#E7F5EC;color:#17803D}.an-p.atencao i{background:#FFF4E0;color:#B26A00}.an-p.alerta i{background:#FDECEC;color:#B42318}.an-p.alerta{border-color:#F3B8B3}.an-p b{display:block}.an-p small{color:var(--muted,#5B6478)}'+
    '.an-r{margin:0;padding-left:20px}.an-r li{margin:6px 0}.an-nota{background:#EEF2FF;border-radius:12px;padding:12px 16px;margin:0 0 14px;white-space:pre-wrap}.an-g{width:100%;height:auto;display:block}';
  A.html=function(R,o){o=o||{};var L=R.meses,cur=R.cur,prev=R.prev;
    var card=function(t,val,sub,cor){return '<div class="an-c" style="--anc:'+(cor||'#2344AC')+'"><span>'+t+'</span><b>'+val+'</b>'+(sub?'<small>'+sub+'</small>':'')+'</div>';};
    var vv=function(x){return x==null?'sem base de comparação':'<span class="'+(x>=0?'an-up':'an-dn')+'">'+pct(x)+'</span>';};
    var h='<style>'+CSS+'</style>'+(o.nota?'<div class="an-nota"><b>Comentário do seu contador</b>'+(o.notaPor?' <small style="color:var(--muted)">· '+esc(o.notaPor)+'</small>':'')+'<br>'+esc(o.nota)+'</div>':'')+
      '<div class="an-k">'+card('Faturamento em '+fm(R.ref),brl(cur.fat),'vs mês anterior: '+vv(R.varMes))+card('Média dos 3 meses anteriores',brl(R.avg3),'este mês: '+vv(R.var3),'#7B3FE4')+card('Mesmo mês do ano passado',L[0].fat?brl(L[0].fat):'—','variação: '+vv(R.varAno),'#0E7490')+card(o.regime==='MEI'?'Acumulado no ano':'Receita dos últimos 12 meses',brl(o.regime==='MEI'?R.anoCal:R.rbt12),o.regime==='MEI'?'limite do MEI: R$ 81.000':'base da alíquota do Simples','#B45309')+card('Notas e ticket médio',cur.n+' nota(s)','ticket médio '+brl(cur.ticket),'#00A36C')+
      (R.temFin?card('Resultado do mês (controle financeiro)',brl(cur.res),'entradas '+brl(cur.rec)+' · saídas '+brl(cur.desp),cur.res>=0?'#17803D':'#B42318'):'')+'</div>';
    /* gráfico 12 meses */
    var W=760,H=220,pad=34,n=L.length,mx=Math.max.apply(null,L.map(function(x){return Math.max(x.fat,R.temFin?x.rec:0,R.temFin?x.desp:0);}).concat([1])),bw=(W-pad*2)/n;
    var g='<svg class="an-g" viewBox="0 0 '+W+' '+(H+30)+'" role="img" aria-label="Faturamento dos últimos 13 meses"><line x1="'+pad+'" y1="'+H+'" x2="'+(W-pad)+'" y2="'+H+'" stroke="#DCE3F5"/>';
    L.forEach(function(x,i){var bh=x.fat/mx*(H-30),xx=pad+i*bw+bw*0.18;g+='<rect x="'+xx+'" y="'+(H-bh)+'" width="'+bw*0.64+'" height="'+bh+'" rx="3" fill="'+(i===n-1?'#2344AC':'#AFC0F0')+'"><title>'+fm(x.m)+': '+brl(x.fat)+'</title></rect><text x="'+(xx+bw*0.32)+'" y="'+(H+16)+'" text-anchor="middle" font-size="11" fill="#5B6478">'+fmc(x.m)+'</text>';});
    if(R.temFin){var pts=L.map(function(x,i){return x.temFin?(pad+i*bw+bw/2)+','+(H-(Math.max(x.res,0)/mx*(H-30))):'';}).filter(Boolean).join(' ');g+='<polyline points="'+pts+'" fill="none" stroke="#17803D" stroke-width="2.5"/>'+L.map(function(x,i){return !x.temFin?'':'<circle cx="'+(pad+i*bw+bw/2)+'" cy="'+(H-(Math.max(x.res,0)/mx*(H-30)))+'" r="3.5" fill="'+(x.res<0?'#B42318':'#17803D')+'"><title>Resultado '+fm(x.m)+': '+brl(x.res)+'</title></circle>';}).join('');}
    g+='</svg><p class="help" style="margin:2px 0 0;font-size:12px"><span style="display:inline-block;width:10px;height:10px;background:#2344AC"></span> Faturamento (notas)'+(R.temFin?' &nbsp; <span style="display:inline-block;width:10px;height:2px;background:#17803D;vertical-align:middle"></span> Resultado do controle financeiro (ponto vermelho = prejuízo)':'')+'</p>';
    h+='<section class="card" style="margin-bottom:14px"><h3 style="margin:0 0 8px;font-size:16px">Últimos 13 meses</h3>'+g+'</section>';
    if(R.pontos.length)h+='<h3 class="an-sec">Pontos de atenção</h3>'+R.pontos.map(function(p){return '<div class="an-p '+p.nivel+'"><i>!</i><div><b>'+esc(p.titulo)+'</b><small>'+p.texto+'</small></div></div>';}).join('');
    if(R.bons.length)h+='<h3 class="an-sec">O que está indo bem</h3>'+R.bons.map(function(p){return '<div class="an-p bom"><i>✓</i><div><b>'+esc(p.titulo)+'</b><small>'+p.texto+'</small></div></div>';}).join('');
    h+='<h3 class="an-sec">Recomendações</h3><section class="card"><ol class="an-r">'+R.recs.map(function(r){return '<li>'+esc(r)+'</li>';}).join('')+'</ol></section>';
    var side='';if(R.topTom&&R.topTom.length)side+='<section class="card" style="flex:1 1 300px"><h3 style="margin:0 0 8px;font-size:15px">Principais clientes (3 meses)</h3>'+R.topTom.map(function(x){return '<div style="display:flex;justify-content:space-between;gap:8px;padding:4px 0;border-bottom:1px solid var(--line,#E3E7F0)"><span style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap">'+esc(x.nome)+'</span><b style="white-space:nowrap">'+brl(x.v)+' · '+Math.round(x.p*100)+'%</b></div>';}).join('')+'</section>';
    if(R.topDesp&&R.topDesp.length)side+='<section class="card" style="flex:1 1 300px"><h3 style="margin:0 0 8px;font-size:15px">Maiores despesas em '+fm(R.ref)+'</h3>'+R.topDesp.map(function(x){return '<div style="display:flex;justify-content:space-between;gap:8px;padding:4px 0;border-bottom:1px solid var(--line,#E3E7F0)"><span>'+esc(x.k)+'</span><b>'+brl(x.v)+' · '+Math.round(x.p*100)+'%</b></div>';}).join('')+'</section>';
    if(R.melhor)side+='<section class="card" style="flex:1 1 240px"><h3 style="margin:0 0 8px;font-size:15px">Sazonalidade (12 meses)</h3><p style="margin:4px 0">Melhor mês: <b>'+fm(R.melhor.m)+'</b> ('+brl(R.melhor.fat)+')</p><p style="margin:4px 0">Mês mais fraco: <b>'+fm(R.pior.m)+'</b> ('+brl(R.pior.fat)+')</p></section>';
    if(side)h+='<div class="row" style="gap:14px;flex-wrap:wrap;margin-top:14px;align-items:stretch">'+side+'</div>';
    h+='<details style="margin-top:14px"><summary style="cursor:pointer">Tabela mês a mês</summary><div class="tbl" style="margin-top:8px"><table><thead><tr><th>Mês</th><th style="text-align:right">Faturamento</th><th style="text-align:right">Variação</th><th style="text-align:right">Notas</th><th style="text-align:right">Ticket médio</th>'+(R.temFin?'<th style="text-align:right">Entradas</th><th style="text-align:right">Saídas</th><th style="text-align:right">Resultado</th>':'')+'<th style="text-align:right">Impostos (guias)</th></tr></thead><tbody>'+
      L.slice().reverse().map(function(x,i,a){var p=a[i+1],vr=p&&p.fat?(x.fat-p.fat)/p.fat:null;return '<tr><td>'+fm(x.m)+'</td><td style="text-align:right">'+brl(x.fat)+'</td><td style="text-align:right" class="'+(vr==null?'':vr>=0?'an-up':'an-dn')+'">'+(vr==null?'—':pct(vr))+'</td><td style="text-align:right">'+x.n+'</td><td style="text-align:right">'+brl(x.ticket)+'</td>'+(R.temFin?'<td style="text-align:right">'+brl(x.rec)+'</td><td style="text-align:right">'+brl(x.desp)+'</td><td style="text-align:right" class="'+(x.res<0?'an-dn':'')+'">'+brl(x.res)+'</td>':'')+'<td style="text-align:right">'+brl(x.imp)+'</td></tr>';}).join('')+'</tbody></table></div></details>'+
      '<p class="help" style="margin-top:10px;font-size:12px">Base: notas emitidas pelo portal (autorizadas), '+(R.temFin?'lançamentos do Controle financeiro, ':'')+'e guias enviadas pela NEXIO. Notas emitidas fora do portal não entram. Esta análise é um apoio à gestão e não substitui a orientação do seu contador.</p>';
    return h;};
  var txt=function(h){return String(h||'').replace(/<[^>]+>/g,'').replace(/&amp;/g,'&').replace(/&lt;/g,'<').replace(/&gt;/g,'>').replace(/&quot;/g,'"').replace(/&#39;/g,"'");};
  A.linhas=function(R){var rows=[];
    R.pontos.forEach(function(p){rows.push([p.nivel==='alerta'?'Alerta':'Atenção',txt(p.titulo),txt(p.texto)]);});
    R.bons.forEach(function(p){rows.push(['Indo bem',txt(p.titulo),txt(p.texto)]);});
    R.recs.forEach(function(r,i){rows.push(['Recomendação '+(i+1),txt(r),'']);});
    R.meses.slice().reverse().forEach(function(x,i,a){var p=a[i+1],vr=p&&p.fat?(x.fat-p.fat)/p.fat:null;rows.push(['Mês a mês',fm(x.m),'Faturamento '+brl(x.fat)+(vr==null?'':' ('+pct(vr)+')')+' · '+x.n+' nota(s) · ticket '+brl(x.ticket)+(R.temFin?' · entradas '+brl(x.rec)+' · saídas '+brl(x.desp)+' · resultado '+brl(x.res):'')+(x.imp?' · impostos '+brl(x.imp):'')]);});
    return rows;};
  A.resumo=function(R,o){o=o||{};var r=[['Faturamento '+fm(R.ref),brl(R.cur.fat)],['Vs mês anterior',R.varMes==null?'—':pct(R.varMes)],['Média 3 meses',brl(R.avg3)],[o.regime==='MEI'?'Acumulado no ano':'Últimos 12 meses',brl(o.regime==='MEI'?R.anoCal:R.rbt12)]];if(R.temFin)r.push(['Resultado do mês',brl(R.cur.res)]);return r;};
  A.exportar=function(R,o,tipo){o=o||{};if(!window.NXR)return;var tit='Análise do negócio — '+(o.nome||'');
    if(tipo==='pdf'){var rows=A.linhas(R);if(o.nota)rows.unshift(['Comentário do contador',txt(o.nota),o.notaPor||'']);
      NXR.pdf({titulo:tit,sub:'Mês analisado: '+fm(R.ref)+' · comparado com o mês anterior, a média de 3 meses e o mesmo mês do ano passado',cols:[{t:'Seção',w:'18%'},{t:'Item',w:'34%'},{t:'Detalhe'}],rows:rows,resumo:A.resumo(R,o),por:o.por,cls:function(i,v){return i===0?(/Alerta/.test(v)?'bad':/Atenção/.test(v)?'warn':/Indo bem/.test(v)?'ok':''):'';}});return;}
    NXR.xlsx('Analise_'+String(o.nome||'cliente').replace(/[^\wÀ-ú]+/g,'_').slice(0,30)+'_'+R.ref,['Mês','Faturamento','Variação %','Notas','Canceladas','Ticket médio','Entradas','Saídas','Resultado','Impostos (guias)'],R.meses.map(function(x,i,a){var p=a[i-1],vr=p&&p.fat?Math.round((x.fat-p.fat)/p.fat*1000)/10:'';return [x.m,+x.fat.toFixed(2),vr,x.n,x.canc,+x.ticket.toFixed(2),+x.rec.toFixed(2),+x.desp.toFixed(2),+x.res.toFixed(2),+x.imp.toFixed(2)];}).concat([[]]).concat(A.linhas(R).filter(function(r){return r[0]!=='Mês a mês';}).map(function(r){return [r[0],r[1],r[2]];})),'Análise');};
  window.NXAN=A;
})();
