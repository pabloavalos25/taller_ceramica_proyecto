import {test} from 'node:test';
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {readFile} from 'node:fs/promises';
import pg from 'pg';
import {allowReport} from '../../src/reports/rate-limit.mjs';
const url=process.env.TEST_DATABASE_URL;if(!url)throw Error('TEST_DATABASE_URL debe apuntar a una base aislada');
test('limita por cuenta incluso con solicitudes simultáneas y reinicia tras una hora',async()=>{
 const schema=`suyai_test_${randomUUID().replaceAll('-','')}`,root=new pg.Client({connectionString:url});await root.connect();await root.query(`CREATE SCHEMA "${schema}"`);
 const pool=new pg.Pool({connectionString:url,options:`-c search_path=${schema}`});
 try{
  for(const file of ['001_initial.sql','025_admin_profiles.sql','028_report_rate_limit.sql'])await pool.query(await readFile(new URL(`../../db/migrations/${file}`,import.meta.url),'utf8'));
  const ids=[];for(const name of ['a','b']){const id=(await pool.query("INSERT INTO users(email,password_hash,role) VALUES ($1,'hash','ADMIN') RETURNING id",[`${name}@example.test`])).rows[0].id;await pool.query("INSERT INTO admin_profiles(user_id,display_name,access_level) VALUES ($1,$2,'TEACHER')",[id,name]);ids.push(id);}
  const results=await Promise.all(Array.from({length:8},()=>allowReport(pool,ids[0])));assert.equal(results.filter(Boolean).length,5);
  assert.equal(await allowReport(pool,ids[1]),true);assert.equal(await allowReport(pool,ids[0]),false);
  await pool.query("UPDATE report_rate_limit SET window_started_at=now()-interval '61 minutes' WHERE user_id=$1",[ids[0]]);assert.equal(await allowReport(pool,ids[0]),true);
 }finally{await pool.end();await root.query(`DROP SCHEMA IF EXISTS "${schema}" CASCADE`);await root.end();}
});
