/* Guarda os cards e as imagens num banco do próprio aparelho (IndexedDB; na falta, WebSQL), um arquivo por vez.
   Se parar no meio, continua de onde estava. A casca da página fica no service worker. Só ES5. */
var Guarda=(function(){
'use strict';
var banco=null, tem={}, aviso=function(){};
function b64(buf){var a=new Uint8Array(buf),s='',i;for(i=0;i<a.length;i+=8192)s+=String.fromCharCode.apply(null,a.subarray(i,i+8192));return 'b64:'+btoa(s)}
function bytes(s){var b=atob(s.slice(4)),a=new Uint8Array(b.length),i;for(i=0;i<b.length;i++)a[i]=b.charCodeAt(i);return a.buffer}
function motivo(e){return e?(e.name||'')+' '+(e.message||e.code||e):'sem detalhe'}
function umaVez(f){var foi=false;return function(){if(!foi){foi=true;f.apply(null,arguments)}}}

function abrirIDB(ok,erro){var r;if(!window.indexedDB){erro('sem IndexedDB');return}
  try{r=indexedDB.open('flashcards',1)}catch(e){erro(motivo(e));return}
  r.onupgradeneeded=function(){r.result.createObjectStore('a')};r.onerror=function(){erro(motivo(r.error))};
  r.onsuccess=function(){var db=r.result;
    function tx(modo,fazer,fim,ruim){var t,q;try{t=db.transaction('a',modo);q=fazer(t.objectStore('a'));
      t.oncomplete=function(){fim(q.result)};t.onabort=t.onerror=function(){ruim(motivo(t.error||q.error))}}catch(e){ruim(motivo(e))}}
    ok({nome:'IndexedDB',pegar:function(k,f,x){tx('readonly',function(s){return s.get(k)},f,x)},
      por:function(k,v,f,x){tx('readwrite',function(s){return s.put(v,k)},f,x)},tirar:function(k,f,x){tx('readwrite',function(s){return s['delete'](k)},f,x)}})}}
function abrirSQL(ok,erro){var db;if(!window.openDatabase){erro('sem WebSQL');return}
  try{db=openDatabase('flashcards','1','Flashcards',48*1024*1024)}catch(e){erro(motivo(e));return}
  function sql(q,p,f,x){var res;db.transaction(function(t){t.executeSql('create table if not exists a(k text primary key,v text)');t.executeSql(q,p,function(_,r){res=r})},function(e){x(motivo(e))},function(){f(res)})}
  ok({nome:'WebSQL',texto:true,pegar:function(k,f,x){sql('select v from a where k=?',[k],function(r){f(r.rows.length?r.rows.item(0).v:undefined)},x)},
    por:function(k,v,f,x){sql('insert or replace into a values(?,?)',[k,v],f,x)},tirar:function(k,f,x){sql('delete from a where k=?',[k],f,x)}})}

// Só aceita o banco que grava e devolve de verdade, com texto e com bytes.
function provar(b,ok,erro){b.por('_prova','ação',function(){b.pegar('_prova',function(v){if(v!=='ação'){erro('texto não voltou');return}
  if(b.texto){ok(b);return}
  function soTexto(){b.texto=true;ok(b)}
  b.por('_prova',new Uint8Array([1,2,250]).buffer,function(){b.pegar('_prova',function(v){if(!v||v.byteLength!==3||new Uint8Array(v)[2]!==250)b.texto=true;ok(b)},soTexto)},soTexto)},erro)},erro)}
function iniciar(ok,erro){var modos=[abrirIDB,abrirSQL],falhas=[];
  (function tenta(i){if(i===modos.length){erro(falhas.join('; '));return}
    var ruim=umaVez(function(m){falhas.push(m);tenta(i+1)}),bom=umaVez(function(b){banco=b;b.pegar('_tem',function(v){try{tem=JSON.parse(v||'{}')}catch(e){tem={}}ok(b.nome+(b.texto?' (texto)':''))},function(m){banco=null;falhas.push(m);tenta(i+1)})}),fim=false;
    setTimeout(function(){if(!fim){fim=true;ruim('banco não respondeu')}},8000);
    modos[i](function(b){provar(b,function(b){if(!fim){fim=true;bom(b)}},function(m){if(!fim){fim=true;ruim(b.nome+': '+m)}})},function(m){if(!fim){fim=true;ruim(m)}})})(0)}

function baixar(u,ok,erro){var x=new XMLHttpRequest(),bin=u.indexOf('m/')===0;x.open('GET',u+'?v='+(window.VERSOES&&VERSOES[u]||''));x.responseType='arraybuffer';x.timeout=30000;
  x.onload=function(){if(x.status===200&&x.response)Cofre.abrir(x.response,function(v){ok(bin?v:new TextDecoder().decode(v))},function(){erro('não abriu '+u)});else erro('HTTP '+x.status+' em '+u)};
  x.onerror=function(){erro('rede em '+u)};x.ontimeout=function(){erro('demora em '+u)};x.send()}

/* lista: {caminho: versão}. passo(prontos,total); fim(erro ou null, prontos, total) */
function completar(lista,passo,fim){
  if(!banco){fim('sem banco',0,0);return}
  var faltam=[],total=0,k,soltos=0,feitos;for(k in lista){total++;if(tem[k]!==lista[k])faltam.push(k)}
  feitos=total-faltam.length;
  function anotar(f,x){soltos=0;banco.por('_tem',JSON.stringify(tem),f,x)}
  function acabou(m){anotar(function(){fim(m,feitos,total)},function(e){fim(m||'anotar: '+e,feitos,total)})}
  function limpar(velhos){if(!velhos.length){acabou(null);return}var v=velhos.pop();banco.tirar(v,function(){delete tem[v];limpar(velhos)},function(){acabou(null)})}
  function proximo(tentativa){passo(feitos,total);
    if(!faltam.length){var velhos=[];for(k in tem)if(!lista[k])velhos.push(k);if(velhos.length||soltos)limpar(velhos);else fim(null,feitos,total);return}
    var u=faltam[0];baixar(u,function(v){banco.por(u,banco.texto&&typeof v!=='string'?b64(v):v,function(){
      tem[u]=lista[u];faltam.shift();feitos++;soltos++;if(soltos>=20)anotar(function(){proximo(0)},function(m){fim('anotar: '+m,feitos,total)});else proximo(0)},
      function(m){acabou('gravar '+u+': '+m)})},
      function(m){if(tentativa<3)setTimeout(function(){proximo(tentativa+1)},1500);else acabou(m)})}
  proximo(0)}
function pegar(u,ok,erro){function rede(){baixar(u,ok,erro)}
  if(!banco||!tem[u]){rede();return}
  banco.pegar(u,function(v){if(v===undefined||v===null){delete tem[u];rede();return}ok(typeof v==='string'&&v.slice(0,4)==='b64:'?bytes(v):v)},rede)}
return {iniciar:iniciar,completar:completar,pegar:pegar}})();
