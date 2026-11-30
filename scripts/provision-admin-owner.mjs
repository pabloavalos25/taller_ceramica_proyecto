import pg from 'pg';
import {provisionOwner} from '../src/auth/admin-management.mjs';

if(process.env.CONFIRM_ADMIN_OWNER!=='yes'||!process.env.DATABASE_URL||!process.env.PRINCIPAL_ADMIN_EMAIL){
 console.error('Falta confirmación o configuración. No se realizaron cambios.');process.exitCode=1;
}else{
 const pool=new pg.Pool({connectionString:process.env.DATABASE_URL});
 try{await provisionOwner(pool,{email:process.env.PRINCIPAL_ADMIN_EMAIL});console.log('Cuenta titular verificada y vinculada.');}
 catch{console.error('No se pudo vincular la cuenta titular; no se realizaron cambios.');process.exitCode=1;}
 finally{await pool.end();}
}
