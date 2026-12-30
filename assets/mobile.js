/* Celular: barra superior, menu lateral deslizante e atalhos embaixo (estilo aplicativo). */
(function(){
  /* No Safari/Chrome (fora do app instalado) a página não vai por baixo da barra de status: evita o topo apagado. */
  var instalado=(window.matchMedia&&matchMedia('(display-mode: standalone)').matches)||navigator.standalone===true;
  if(!instalado){var vp=document.querySelector('meta[name=viewport]');if(vp)vp.setAttribute('content','width=device-width, initial-scale=1');}
  /* App instalado (tela inicial do iPhone): o conteúdo rola só entre as barras, sem passar por baixo da barra de status nem abaixo dos atalhos. */
  if(instalado){document.documentElement.classList.add('pwa');
    var _sc=window.scrollTo.bind(window);window.scrollTo=function(x,y){var ap=document.querySelector('.app');if(ap&&matchMedia('(max-width:760px)').matches){if(typeof x==='object')ap.scrollTo(x);else ap.scrollTo(x||0,y||0);}else _sc.apply(window,arguments);};}
  var area=location.pathname.indexOf('/portal')===0?'portal':'admin';
  var ATALHOS={admin:['painel','agenda','clientes','mensagens'],portal:['inicio','arquivos','mensagens','notas','financeiro']};
  var MENU='<svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M4 7h16M4 12h16M4 17h16"/></svg>';
  var MAIS='<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="5" cy="12" r="1.6"/><circle cx="12" cy="12" r="1.6"/><circle cx="19" cy="12" r="1.6"/></svg>';
  function rotulo(a){var l=a.querySelector('.lbl');return ((l?l.textContent:a.textContent)||'').replace(/\s*\d+\s*$/,'').trim();}
  function fechar(){document.body.classList.remove('m-open');var b=document.querySelector('[data-mmenu]');if(b)b.setAttribute('aria-expanded','false');}
  function abrir(){document.body.classList.add('m-open');var b=document.querySelector('[data-mmenu]');if(b)b.setAttribute('aria-expanded','true');var c=document.querySelector('.side a.nav[aria-current="page"]');if(c&&c.scrollIntoView)c.scrollIntoView({block:'center'});}
  function montar(){var app=document.querySelector('.app');if(!app||app.getAttribute('data-m'))return;app.setAttribute('data-m','1');
    var navs=[].slice.call(app.querySelectorAll('.side a.nav')),atual=app.querySelector('.side a.nav[aria-current="page"]');
    var top=document.createElement('div');top.className='mtop';
    top.innerHTML='<button class="mbtn" type="button" data-mmenu aria-label="Abrir menu" aria-expanded="false">'+MENU+'</button><span class="mtit"></span><a class="mlogo" href="'+(area==='portal'?'#/inicio':'#/painel')+'" aria-label="Início"><img src="/assets/icone-nexio-512.png" alt=""></a>';
    top.querySelector('.mtit').textContent=atual?rotulo(atual):(area==='portal'?'Portal do cliente':'Painel da equipe');
    app.insertBefore(top,app.firstChild);
    var ov=document.createElement('div');ov.className='mov';ov.setAttribute('data-mclose','');app.appendChild(ov);
    var tab=document.createElement('nav');tab.className='mtab';tab.setAttribute('aria-label','Atalhos');var n=0;
    ATALHOS[area].forEach(function(r){if(n>=4)return;var a=navs.filter(function(x){return x.getAttribute('href')==='#/'+r;})[0];if(!a)return;n++;
      var c=document.createElement('a');c.className='mt';c.href=a.getAttribute('href');if(a.getAttribute('aria-current'))c.setAttribute('aria-current','page');
      var ic=a.querySelector('svg'),cn=a.querySelector('.cnt');c.innerHTML=(ic?ic.outerHTML:'')+'<span class="mtl"></span>'+(cn?'<span class="cnt">'+cn.textContent+'</span>':'');c.querySelector('.mtl').textContent=rotulo(a);tab.appendChild(c);});
    var mais=document.createElement('button');mais.type='button';mais.className='mt';mais.setAttribute('data-mmenu','');mais.innerHTML=MAIS+'<span class="mtl">Menu</span>';tab.appendChild(mais);
    app.appendChild(tab);}
  document.addEventListener('click',function(ev){var t=ev.target.closest?ev.target:null;if(!t)return;
    if(t.closest('[data-mmenu]')){ev.preventDefault();document.body.classList.contains('m-open')?fechar():abrir();return;}
    if(t.closest('[data-mclose]')||t.closest('.side a.nav')||t.closest('.side a.logo'))fechar();},true);
  document.addEventListener('keydown',function(ev){if(ev.key==='Escape')fechar();});
  window.addEventListener('hashchange',fechar);
  var agendado=false;new MutationObserver(function(){if(agendado)return;agendado=true;requestAnimationFrame(function(){agendado=false;montar();});}).observe(document.documentElement,{childList:true,subtree:true});
})();
