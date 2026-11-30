import {cookies} from 'next/headers';
import {redirect} from 'next/navigation';
import {webAuthHandlers} from '../../../src/auth/web.mjs';
import ReportScreen from './screen';
import '../dashboard.css';
import './reportes.css';

export const dynamic='force-dynamic';
export default async function ReportsPage(){
 const handlers=webAuthHandlers();if(!handlers)redirect('/');
 const store=await cookies();const response=await handlers.session(new Request('http://internal/',{headers:{cookie:store.toString()}}));
 if(!response.ok)redirect('/');const session=await response.json();
 if(session.mustChangePassword)redirect('/cambiar-contrasena');
 if(session.role!=='ADMIN'||!['PRINCIPAL','TEACHER'].includes(session.accessLevel))redirect('/');
 return <ReportScreen/>;
}
