import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createReportMailer} from '../src/reports/mailer.mjs';
const report={type:'problem',section:'hornos',subject:'No guarda',message:'Ocurrió un error',senderName:'Docente',senderId:'user-1',id:'b8e3332b-7a02-430c-a424-a2817e76477a'};
test('envía el mensaje al destino configurado y usa clave de idempotencia',async()=>{
 let sent;const send=createReportMailer({apiKey:'secret',from:'SUYAI <reportes@example.test>',to:'dev@example.test',fetchImpl:async(url,opts)=>{sent={url,opts};return new Response(JSON.stringify({id:'ok'}),{status:200,headers:{'content-type':'application/json'}});}});
 await send(report);const data=JSON.parse(sent.opts.body);
 assert.equal(sent.url,'https://api.resend.com/emails');assert.deepEqual(data.to,['dev@example.test']);assert.match(data.subject,/No guarda/);assert.match(data.text,/Ocurrió un error/);assert.match(data.text,/Docente/);assert.match(data.text,/Sección: Hornos/);assert.ok(sent.opts.headers['Idempotency-Key']);assert.doesNotMatch(data.text,/secret/);
});
test('detecta configuración ausente y errores de proveedor',async()=>{
 await assert.rejects(createReportMailer({})(report));
 await assert.rejects(createReportMailer({apiKey:'secret',from:'x@example.test',to:'dev@example.test',fetchImpl:async()=>new Response('{}',{status:403})})(report));
});
