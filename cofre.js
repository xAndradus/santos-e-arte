/* Abre os arquivos criptografados por gerar.py. Chave: PBKDF2-SHA256 da senha; arquivo: iv (12 bytes) + AES-256-GCM.
   O índice traz o sal nos 16 primeiros bytes. A chave fica no aparelho, para a senha ser pedida uma vez só. */
var Cofre=(function(){
'use strict';
var VOLTAS=600000,s=window.crypto&&crypto.subtle,chave=null;
// solta o resultado fora da promessa, para um erro de quem recebe aparecer em window.onerror
function entregar(p,ok,erro){p.then(function(v){setTimeout(function(){ok(v)},0)},function(e){setTimeout(function(){erro(e)},0)})}
// maiúscula, acento, espaço e hífen não importam
function normal(t){return t.normalize('NFD').toLowerCase().replace(/[^a-z0-9]/g,'')}
function decifrar(k,b){return s.decrypt({name:'AES-GCM',iv:b.subarray(0,12)},k,b.subarray(12))}
function indice(k,b){return decifrar(k,b.subarray(16)).then(function(v){chave=k;return JSON.parse(new TextDecoder().decode(v))})}
function importar(bruta){return s.importKey('raw',bruta,'AES-GCM',false,['decrypt'])}
return {
  serve:!!s,
  // com a chave já guardada neste aparelho
  lembrar:function(buf,ok,erro){var g=null;try{g=localStorage.getItem('chave')}catch(e){}if(!g){erro();return}
    entregar(importar(Uint8Array.from(atob(g),function(c){return c.charCodeAt(0)})).then(function(k){return indice(k,new Uint8Array(buf))}),ok,erro)},
  entrar:function(senha,buf,ok,erro){var b=new Uint8Array(buf);
    entregar(s.importKey('raw',new TextEncoder().encode(normal(senha)),'PBKDF2',false,['deriveBits']).then(function(k){
      return s.deriveBits({name:'PBKDF2',hash:'SHA-256',salt:b.subarray(0,16),iterations:VOLTAS},k,256)}).then(function(bits){
      return importar(bits).then(function(k){return indice(k,b)}).then(function(i){
        try{localStorage.setItem('chave',btoa(String.fromCharCode.apply(null,new Uint8Array(bits))))}catch(e){}return i})}),ok,erro)},
  abrir:function(buf,ok,erro){entregar(decifrar(chave,new Uint8Array(buf)),ok,erro)}}})();
