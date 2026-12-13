import {cookies} from 'next/headers';
import {redirect} from 'next/navigation';
import {webAuthHandlers} from '../../../../src/auth/web.mjs';
import StudentDetail from './screen';
import './student-detail.css';
export const dynamic='force-dynamic';
export default async function StudentDetailPage({searchParams}){
 const handlers=webAuthHandlers();if(!handlers)redirect('/');
 const store=await cookies();const response=await handlers.session(new Request('http://internal/',{headers:{cookie:store.toString()}}));
 if(response.status===401)redirect('/');if(!response.ok)return <main><p role="alert">No pudimos verificar tu sesión.</p></main>;
 const session=await response.json();if(session.mustChangePassword)redirect('/cambiar-contrasena');if(session.role!=='ADMIN')redirect('/');
 const params=await searchParams;return <StudentDetail studentId={typeof params.id==='string'?params.id:''}/>;
}
