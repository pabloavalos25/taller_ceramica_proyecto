import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createReportHandler} from '../src/reports/handler.mjs';

const token='a'.repeat(43), id='b8e3332b-7a02-430c-a424-a2817e76477a';
const body={type:'problem',subject:'No guarda',message:'Al guardar aparece un error.',id};
function request(data=body,options={}){return new Request('https://suyai.example/api/admin/reports',{method:'POST',headers:{origin:options.origin||'https://suyai.example','content-type':'application/json',...(options.noCookie?{}:{cookie:`__Host-suyai_session=${token}`})},body:JSON.stringify(data)});}
function handler(session,send,allowReport=async()=>true){return createReportHandler({origin:'https://suyai.example',production:true,getSession:async()=>session,sendReport:send,allowReport});}
test('administradores y profesores pueden enviar con sesión válida',async()=>{
 for(const accessLevel of ['PRINCIPAL','TEACHER']){
  let sent;const h=handler({role:'ADMIN',accessLevel,mustChangePassword:false,displayName:'Ejemplo',userId:'u1'},async v=>{sent=v;});
  assert.equal((await h(request())).status,200);assert.equal(sent.subject,'No guarda');assert.equal(sent.id,id);assert.equal(sent.senderName,'Ejemplo');
 }
});
test('rechaza sesiones no autorizadas, origen ajeno y datos inválidos',async()=>{
 let calls=0;const send=async()=>calls++;
 for(const session of [null,{role:'USER',mustChangePassword:false},{role:'ADMIN',mustChangePassword:true},{role:'ADMIN',accessLevel:null,mustChangePassword:false}])assert.notEqual((await handler(session,send)(request())).status,200);
 const h=handler({role:'ADMIN',accessLevel:'TEACHER',mustChangePassword:false,userId:'usuario'},send);
 assert.equal((await h(request(body,{origin:'https://other.example'}))).status,403);
 assert.equal((await h(request({...body,subject:'\notro'}))).status,400);
 assert.equal((await h(request({...body,type:'otro'}))).status,400);
 assert.equal((await h(request({...body,message:' '}))).status,400);
 assert.equal((await h(request({...body,to:'otra@example.test'}))).status,400);
 assert.equal(calls,0);
});
test('no informa éxito si el proveedor falla',async()=>{
 const h=handler({role:'ADMIN',accessLevel:'TEACHER',mustChangePassword:false,userId:'usuario'},async()=>{throw Error('secreto');});
 const response=await h(request());assert.equal(response.status,503);assert.doesNotMatch(await response.text(),/secreto/);
});
test('limita los envíos por cuenta antes de contactar al proveedor',async()=>{
 let sends=0,actor;const h=handler({role:'ADMIN',accessLevel:'TEACHER',mustChangePassword:false,userId:'usuario'},async()=>{sends++;},async id=>{actor=id;return false;});
 const response=await h(request());assert.equal(response.status,429);assert.equal(actor,'usuario');assert.equal(sends,0);
});
