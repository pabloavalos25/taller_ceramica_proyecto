'use client';
import {useRef,useState} from 'react';
import LogoutButton from '../logout-button';

const empty={type:'problem',subject:'',message:''};
const links=[['Inicio','/admin'],['Alumnas','/admin/alumnas'],['Cuotas','/admin/cuotas'],['Hornos','/admin/hornos'],['Materiales e insumos','/admin/materiales'],['Pagos','/admin/pagos'],['Borradores','/admin/borradores'],['Configuración','/admin/configuracion']];
export default function ReportScreen(){
 const [form,setForm]=useState(empty),[busy,setBusy]=useState(false),[error,setError]=useState(''),[success,setSuccess]=useState(false),[menuOpen,setMenuOpen]=useState(false);
 const requestId=useRef(null);
 function change(key,value){requestId.current=null;setSuccess(false);setError('');setForm(current=>({...current,[key]:value}));}
 async function submit(event){
  event.preventDefault();if(busy)return;setBusy(true);setError('');setSuccess(false);
  requestId.current??=crypto.randomUUID();
  try{
   const response=await fetch('/api/admin/reports',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({...form,id:requestId.current})});
   if(!response.ok){const result=await response.json().catch(()=>({}));throw Error(response.status===429?result.error:'No pudimos enviar el reporte. Intentá nuevamente.');}
   setForm(empty);requestId.current=null;setSuccess(true);
  }catch(e){setError(e.message||'No pudimos enviar el reporte. Intentá nuevamente.');}finally{setBusy(false);}
 }
 return <div className="dash-layout"><aside className="dash-side"><div className="dash-brand"><img src="/logo.png" alt="Logo de SUYAI"/><div><strong>SUYAI</strong><small>Multiespacio cultural</small></div></div><span className="dash-eyebrow">Administración</span><button type="button" className="mobile-nav-toggle" aria-expanded={menuOpen} onClick={()=>setMenuOpen(!menuOpen)}>Menú <span aria-hidden="true">{menuOpen?'−':'+'}</span></button><nav className={menuOpen?'mobile-nav-open':''} aria-label="Secciones administrativas">{links.map(([label,href])=><a key={href} href={href}>{label}</a>)}<strong aria-current="page">Reportes</strong><LogoutButton/></nav></aside><div><header className="dash-top"><span>SUYAI · Administración</span></header><main className="dash-main"><span className="dash-eyebrow">Ayudanos a mejorar</span><h1>Reportes</h1><p className="dash-muted">Contanos si encontraste un problema o tenés una idea para mejorar la aplicación.</p><section className="dash-card reports-form"><h2>Enviar un reporte</h2><p className="dash-muted">Tu mensaje llegará directamente a la persona que desarrolla la aplicación.</p><form onSubmit={submit}><label>Tipo de reporte<select value={form.type} disabled={busy} onChange={e=>change('type',e.target.value)}><option value="problem">Problema o falla</option><option value="suggestion">Sugerencia de mejora</option></select></label><label>Asunto<input value={form.subject} onChange={e=>change('subject',e.target.value)} disabled={busy} placeholder="Ej.: No puedo guardar una carga" maxLength={120} required/></label><label>Contanos qué pasó o qué te gustaría mejorar<textarea value={form.message} onChange={e=>change('message',e.target.value)} disabled={busy} placeholder="Describí el problema o tu idea con el mayor detalle posible." maxLength={3000} required/></label><p className="reports-hint">Si es una falla, contanos qué estabas haciendo y qué esperabas que sucediera.</p><button className="reports-submit" disabled={busy} type="submit">{busy?'Enviando…':'Enviar reporte'}</button>{error&&<p className="reports-error" role="alert">{error}</p>}{success&&<p className="reports-success" role="status">Reporte enviado. ¡Gracias por ayudarnos a mejorar!</p>}</form></section></main></div></div>;
}
