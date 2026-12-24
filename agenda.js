/* Agendador do Anki: FSRS-6 com os parâmetros padrão, passos de 1 e 10 min, reaprendizado de 10 min, retenção de 90%.
   Algoritmo público: github.com/open-spaced-repetition (py-fsrs, fsrs-rs). Só ES5: roda no Safari do iOS 9.
   Cartão: [estado, vence, estabilidade, dificuldade, dia da última revisão, intervalo]
   estado 1 e 2 = passos do aprendizado, 3 = revisão, 4 = reaprendizado; vence = dia (3) ou segundos (1, 2, 4). */
var Agenda=(function(){
'use strict';
var W=[0.212,1.2931,2.3065,8.2956,6.4133,0.8334,3.0194,0.001,1.8722,0.1666,0.796,1.4835,0.0614,0.2629,1.6483,0.6014,1.8729,0.5425,0.0912,0.0658,0.1542];
var FATOR=Math.pow(0.9,-1/W[20])-1, PASSOS=[60,600], RELER=600, RETENCAO=0.9, MAXIMO=36500, FAIXAS=[[2.5,7,0.15],[7,20,0.1],[20,Infinity,0.05]];
function entre(x,a,b){return Math.min(Math.max(x,a),b)}
function dificInicial(n){return W[4]-Math.exp(W[5]*(n-1))+1}
function lembranca(dias,s){return Math.pow(1+FATOR*dias/s,-W[20])}
// n: 1 = de novo, 2 = difícil, 3 = bom, 4 = fácil
function memoria(c,n,dias){
  if(!c)return [entre(W[n-1],0.001,MAXIMO),entre(dificInicial(n),1,10)];
  var s=c[2],d=c[3],r,x;
  if(dias<=0){x=Math.exp(W[17]*(n-3+W[18]))*Math.pow(s,-W[19]);if(n>2)x=Math.max(x,1);x=s*x} // como no Anki 25.09: “difícil” no mesmo dia pode baixar
  else{r=lembranca(dias,s);
    if(n===1)x=Math.min(W[11]*Math.pow(d,-W[12])*(Math.pow(s+1,W[13])-1)*Math.exp((1-r)*W[14]),s/Math.exp(W[17]*W[18]));
    else x=s*(1+Math.exp(W[8])*(11-d)*Math.pow(s,-W[9])*(Math.exp((1-r)*W[10])-1)*(n===2?W[15]:1)*(n===4?W[16]:1))}
  var nd=d+(10-d)*(-W[6]*(n-3))/9;
  return [entre(x,0.001,MAXIMO),entre(W[7]*dificInicial(4)+(1-W[7])*nd,1,10)]}
function bruto(s){return s/FATOR*(Math.pow(RETENCAO,-1/W[20])-1)}
function dias(s){return entre(Math.round(bruto(s)),1,MAXIMO)}
// Variação do Anki: aplica o mínimo antes de abrir a faixa, e só depois sorteia.
function faixa(i,minimo){var delta=0,k,a,b;i=entre(i,minimo,MAXIMO);if(i>=2.5)delta=1;
  for(k=0;k<3;k++)delta+=FAIXAS[k][2]*Math.max(Math.min(i,FAIXAS[k][1])-FAIXAS[k][0],0);
  a=entre(Math.round(i-delta),minimo,MAXIMO);b=entre(Math.round(i+delta),minimo,MAXIMO);if(a===b&&b>2&&b<MAXIMO)b=a+1;return [a,b]}
function sorteia(i,minimo,acaso){var f=faixa(i,minimo);return Math.floor(acaso*(f[1]-f[0]+1))+f[0]}
// Dia do Anki: vira às 4 h da manhã.
function dia(ms){var t=new Date(ms-4*3600000);return Math.floor((t.getTime()-t.getTimezoneOffset()*60000)/86400000)}
/* As quatro respostas possíveis: [[novo cartão, espera em segundos (ou 0), intervalo em dias (ou 0)], ...]. acaso em [0,1). */
function opcoes(c,ms,acaso){
  var hoje=dia(ms),seg=Math.floor(ms/1000),st=c?c[0]:1,saida=[],n,m=[0],ivl=[0];
  for(n=1;n<=4;n++)m.push(memoria(c,n,c?hoje-c[4]:0));
  function passo(n,estado,espera){saida.push([[estado,seg+espera,m[n][0],m[n][1],hoje,0],espera,0])}
  function revisao(n,minimo){var i=sorteia(bruto(m[n][0]),minimo,acaso);ivl[n]=i;saida.push([[3,hoje+i,m[n][0],m[n][1],hoje,i],0,i])}
  function piso(n){return dias(m[n][0])>c[5]?c[5]+1:1} // se o intervalo cresce, cresce ao menos um dia
  if(st===3){passo(1,4,RELER);revisao(2,piso(2));revisao(3,Math.max(piso(3),ivl[2]+1));revisao(4,Math.max(piso(4),ivl[3]+1))}
  else if(st===4){passo(1,4,RELER);passo(2,4,RELER*1.5);revisao(3,1);revisao(4,ivl[3]+1)}
  else{passo(1,1,PASSOS[0]);passo(2,st,st===1?(PASSOS[0]+PASSOS[1])/2:PASSOS[1]);
    if(st===1){passo(3,2,PASSOS[1]);ivl[3]=sorteia(bruto(m[3][0]),1,acaso)}else revisao(3,1);
    revisao(4,ivl[3]+1)}
  return saida}
return {opcoes:opcoes,dia:dia,memoria:memoria,dias:dias,faixa:faixa}})();
if(typeof module!=='undefined')module.exports=Agenda;
