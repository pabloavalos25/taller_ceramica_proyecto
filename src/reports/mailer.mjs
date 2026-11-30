import {createHash} from 'node:crypto';
import {reportSections} from './sections.mjs';

export function createReportMailer({apiKey,from,to,fetchImpl=fetch}={}){
 return async report=>{
  if(!apiKey||!from||!to||/[\r\n]/.test(from)||!/^\S+@\S+\.\S+$/.test(to))throw Error('Correo no configurado');
  const key=createHash('sha256').update(`${report.senderId}:${report.id}`).digest('hex');
  const type=report.type==='problem'?'Problema o falla':'Sugerencia de mejora';
  const response=await fetchImpl('https://api.resend.com/emails',{
   method:'POST',headers:{Authorization:`Bearer ${apiKey}`,'Content-Type':'application/json','Idempotency-Key':`suyai-report/${key}`},
   body:JSON.stringify({from,to:[to],subject:`[SUYAI] ${type}: ${report.subject}`,text:`Usuario: ${report.senderName}\nTipo: ${type}\nSección: ${reportSections[report.section]}\n\nDescripción:\n${report.message}`}),signal:AbortSignal.timeout(10000),
  });
  if(!response.ok)throw Error('No se pudo enviar');
  const result=await response.json();if(!result?.id)throw Error('Respuesta de correo inválida');
 };
}
