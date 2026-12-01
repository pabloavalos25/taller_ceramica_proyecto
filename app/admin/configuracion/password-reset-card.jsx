'use client';
import {useEffect,useState} from 'react';

export default function PasswordResetCard(){
 const [available,setAvailable]=useState(false);
 useEffect(()=>{const controller=new AbortController();fetch('/api/admin/password-reset',{cache:'no-store',signal:controller.signal}).then(r=>{if(r.ok)setAvailable(true);}).catch(()=>{});return ()=>controller.abort();},[]);
 if(!available)return null;
 return <section className="dash-card"><h2>Restablecer contraseñas</h2><p className="dash-muted">Si una alumna, un profesor u otra administradora olvidó su contraseña, creá una contraseña temporal para su cuenta.</p><a className="settings-action" href="/admin/configuracion/restablecer-contrasenas">Restablecer contraseñas</a><p className="dash-muted">Disponible para la cuenta principal de Abril.</p></section>;
}
