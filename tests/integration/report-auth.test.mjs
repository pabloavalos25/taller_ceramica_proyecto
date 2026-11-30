import {test} from 'node:test';
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {readFile} from 'node:fs/promises';
import pg from 'pg';
import {createSession,getSession} from '../../src/auth/sessions.mjs';
import {createReportHandler} from '../../src/reports/handler.mjs';
import {allowReport} from '../../src/reports/rate-limit.mjs';
import {storeReport,markSent,listReports} from '../../src/reports/history.mjs';
const url=process.env.TEST_DATABASE_URL;if(!url)throw Error('TEST_DATABASE_URL debe apuntar a una base aislada');
test('valida sesiones reales y deniega alumna, docente inactivo y límite agotado',async()=>{
 const schema=`suyai_test_${randomUUID().replaceAll('-','')}`,root=new pg.Client({connectionString:url});await root.connect();await root.query(`CREATE SCHEMA "${schema}"`);
 const pool=new pg.Pool({connectionString:url,options:`-c search_path=${schema}`});
 try{
  for(const file of ['001_initial.sql','006_auth_sessions.sql','025_admin_profiles.sql','028_report_rate_limit.sql','029_report_history.sql'])await pool.query(await readFile(new URL(`../../db/migrations/${file}`,import.meta.url),'utf8'));
  const teacher=(await pool.query("INSERT INTO users(email,password_hash,role,must_change_password) VALUES ('docente@example.test','hash','ADMIN',false) RETURNING id")).rows[0].id;
  const student=(await pool.query("INSERT INTO users(email,password_hash,role,must_change_password) VALUES ('alumna@example.test','hash','USER',false) RETURNING id")).rows[0].id;
  await pool.query("INSERT INTO admin_profiles(user_id,display_name,access_level) VALUES ($1,'Docente','TEACHER')",[teacher]);
  const a=await createSession(pool,teacher),b=await createSession(pool,student);let sent=0;
  const handler=createReportHandler({origin:'https://suyai.test',production:true,getSession:token=>getSession(pool,token),allowReport:id=>allowReport(pool,id),storeReport:r=>storeReport(pool,r),markSent:r=>markSent(pool,r),listReports:(id,offset)=>listReports(pool,id,offset),sendReport:async()=>{sent++;}});
  const req=token=>new Request('https://suyai.test/api/admin/reports',{method:'POST',headers:{origin:'https://suyai.test','content-type':'application/json',cookie:`__Host-suyai_session=${token}`},body:JSON.stringify({type:'suggestion',section:'hornos',subject:'Idea',message:'Una mejora',id:randomUUID()})});
  assert.equal((await handler(req(b))).status,403);
  for(let i=0;i<5;i++)assert.equal((await handler(req(a))).status,200);
  assert.equal((await handler(req(a))).status,429);assert.equal(sent,5);
  await pool.query('UPDATE admin_profiles SET active=false WHERE user_id=$1',[teacher]);assert.equal((await handler(req(a))).status,403);assert.equal(sent,5);
 }finally{await pool.end();await root.query(`DROP SCHEMA IF EXISTS "${schema}" CASCADE`);await root.end();}
});
test('un fallo de correo no aparece enviado y el reintento conserva un único registro',async()=>{
 const schema=`suyai_test_${randomUUID().replaceAll('-','')}`,root=new pg.Client({connectionString:url});await root.connect();await root.query(`CREATE SCHEMA "${schema}"`);
 const pool=new pg.Pool({connectionString:url,options:`-c search_path=${schema}`});
 try{
  for(const file of ['001_initial.sql','006_auth_sessions.sql','025_admin_profiles.sql','028_report_rate_limit.sql','029_report_history.sql'])await pool.query(await readFile(new URL(`../../db/migrations/${file}`,import.meta.url),'utf8'));
  const id=(await pool.query("INSERT INTO users(email,password_hash,role,must_change_password) VALUES ('docente@example.test','hash','ADMIN',false) RETURNING id")).rows[0].id;
  await pool.query("INSERT INTO admin_profiles(user_id,display_name,access_level) VALUES ($1,'Docente','TEACHER')",[id]);const token=await createSession(pool,id);let fail=true,calls=0;
  const handler=createReportHandler({origin:'https://suyai.test',production:true,getSession:t=>getSession(pool,t),allowReport:u=>allowReport(pool,u),storeReport:r=>storeReport(pool,r),markSent:r=>markSent(pool,r),listReports:(u,o)=>listReports(pool,u,o),sendReport:async()=>{calls++;if(fail)throw Error('Falla temporal');}});
  const body={type:'problem',section:'hornos',subject:'Falla',message:'No guarda',id:randomUUID()};
  const request=()=>new Request('https://suyai.test/api/admin/reports',{method:'POST',headers:{origin:'https://suyai.test','content-type':'application/json',cookie:`__Host-suyai_session=${token}`},body:JSON.stringify(body)});
  assert.equal((await handler(request())).status,503);assert.equal((await listReports(pool,id)).items.length,0);
  fail=false;assert.equal((await handler(request())).status,200);assert.equal((await listReports(pool,id)).items.length,1);
  assert.equal((await handler(request())).status,200);assert.equal((await listReports(pool,id)).items.length,1);assert.equal(calls,2);
 }finally{await pool.end();await root.query(`DROP SCHEMA IF EXISTS "${schema}" CASCADE`);await root.end();}
});
