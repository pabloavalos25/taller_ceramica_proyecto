import {test} from 'node:test';
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {readFile} from 'node:fs/promises';
import pg from 'pg';
import {storeReport,markSent,listReports} from '../../src/reports/history.mjs';
const url=process.env.TEST_DATABASE_URL;if(!url)throw Error('TEST_DATABASE_URL debe apuntar a una base aislada');
test('guarda una sola vez, aísla las cuentas y solo muestra reportes enviados',async()=>{
 const schema=`suyai_test_${randomUUID().replaceAll('-','')}`,root=new pg.Client({connectionString:url});await root.connect();await root.query(`CREATE SCHEMA "${schema}"`);
 const pool=new pg.Pool({connectionString:url,options:`-c search_path=${schema}`});
 try{
  for(const file of ['001_initial.sql','025_admin_profiles.sql','029_report_history.sql'])await pool.query(await readFile(new URL(`../../db/migrations/${file}`,import.meta.url),'utf8'));
  const ids=[];for(const name of ['a','b']){const id=(await pool.query("INSERT INTO users(email,password_hash,role) VALUES ($1,'hash','ADMIN') RETURNING id",[`${name}@example.test`])).rows[0].id;await pool.query("INSERT INTO admin_profiles(user_id,display_name,access_level) VALUES ($1,$2,'TEACHER')",[id,name]);ids.push(id);}
  const report={senderId:ids[0],senderName:'Nombre inicial',id:randomUUID(),type:'problem',section:'hornos',subject:'Falla',message:'No guarda'};
  assert.equal((await storeReport(pool,report)).sent,false);assert.deepEqual((await listReports(pool,ids[0])).items,[]);
  await assert.rejects(storeReport(pool,{...report,message:'Distinto'}));
  await markSent(pool,report);await markSent(pool,report);
  assert.equal((await storeReport(pool,report)).sent,true);
  assert.equal((await storeReport(pool,{...report,senderName:'Nombre cambiado'})).senderName,'Nombre inicial');
  const own=(await listReports(pool,ids[0])).items;assert.equal(own.length,1);assert.equal(own[0].section,'hornos');assert.equal(own[0].message,'No guarda');
  assert.deepEqual((await listReports(pool,ids[1])).items,[]);
  for(let i=0;i<50;i++){const extra={...report,id:randomUUID(),subject:`Reporte ${i}`};await storeReport(pool,extra);await markSent(pool,extra);}
  const first=await listReports(pool,ids[0],0),next=await listReports(pool,ids[0],50);
  assert.equal(first.items.length,50);assert.equal(first.hasMore,true);assert.equal(next.items.length,1);assert.equal(next.hasMore,false);
 }finally{await pool.end();await root.query(`DROP SCHEMA IF EXISTS "${schema}" CASCADE`);await root.end();}
});
