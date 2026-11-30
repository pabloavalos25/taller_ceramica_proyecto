import {checkMutationOrigin} from '../auth/http-security.mjs';
import {reportSections} from './sections.mjs';

const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const tokenPattern=/^[A-Za-z0-9_-]{43}$/;
const json=(value,status)=>new Response(JSON.stringify(value),{status,headers:{'content-type':'application/json; charset=utf-8','cache-control':'no-store'}});
async function readBody(request){
 if(!request.body)throw Error('Datos inválidos');
 const reader=request.body.getReader(),chunks=[];let size=0;
 try{for(;;){const {done,value}=await reader.read();if(done)break;size+=value.length;if(size>16000){await reader.cancel();throw Error('Datos inválidos');}chunks.push(value);}}finally{reader.releaseLock();}
 const bytes=new Uint8Array(size);let offset=0;for(const part of chunks){bytes.set(part,offset);offset+=part.length;}
 return JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(bytes));
}
export function createReportHandler({origin,production,getSession,sendReport,allowReport,storeReport,markSent,listReports}){
 return async request=>{
  if(!['GET','POST'].includes(request.method))return json({error:'Solicitud no permitida'},405);
  if(request.method==='POST'&&!checkMutationOrigin(request,origin,production))return json({error:'Solicitud no permitida'},403);
  const name=production?'__Host-suyai_session':'suyai_session';
  const tokens=(request.headers.get('cookie')||'').split(';').map(x=>x.trim()).filter(x=>x.startsWith(`${name}=`)).map(x=>x.slice(name.length+1));
  if(tokens.length!==1||!tokenPattern.test(tokens[0]))return json({error:'No autenticado'},401);
  try{
   const session=await getSession(tokens[0]);
   if(!session||session.role!=='ADMIN'||session.mustChangePassword||!session.userId||!['PRINCIPAL','TEACHER'].includes(session.accessLevel))return json({error:'Operación no autorizada'},403);
   if(request.method==='GET'){
    const params=new URL(request.url).searchParams;
    if([...params.keys()].some(k=>k!=='offset'||params.getAll(k).length!==1))return json({error:'Datos inválidos'},400);
    const offsetText=params.get('offset')??'0';if(!/^(0|[1-9][0-9]{0,6})$/.test(offsetText))return json({error:'Datos inválidos'},400);
    return json(await listReports(session.userId,Number(offsetText)),200);
   }
   let data;try{data=await readBody(request);}catch{return json({error:'Datos inválidos'},400);}
   if(!data||typeof data!=='object'||Array.isArray(data)||Object.keys(data).some(k=>!['type','section','subject','message','id'].includes(k))||!['problem','suggestion'].includes(data.type)||typeof data.section!=='string'||!Object.hasOwn(reportSections,data.section)||typeof data.subject!=='string'||!data.subject.trim()||data.subject.length>120||/[\r\n\u0000-\u001f\u007f]/.test(data.subject)||typeof data.message!=='string'||!data.message.trim()||data.message.length>3000||typeof data.id!=='string'||!uuid.test(data.id))return json({error:'Datos inválidos'},400);
   if(!await allowReport(session.userId))return json({error:'Alcanzaste el límite de reportes. Intentá nuevamente más tarde.'},429);
   const report={type:data.type,section:data.section,subject:data.subject.trim(),message:data.message.trim(),id:data.id,senderName:session.displayName||'Administrador',senderId:session.userId};
   const stored=await storeReport(report);
   if(!stored.sent){await sendReport({...report,senderName:stored.senderName||report.senderName});await markSent(report);}
   return json({ok:true},200);
  }catch{return json({error:'No pudimos enviar el reporte. Intentá nuevamente.'},503);}
 };
}
