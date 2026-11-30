import {test} from 'node:test';
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {readFile} from 'node:fs/promises';
import pg from 'pg';
import {createSession} from '../../src/auth/sessions.mjs';
import {deactivateTeacher,listTeachers,provisionOwner} from '../../src/auth/admin-management.mjs';

const url=process.env.TEST_DATABASE_URL;
if(!url)throw Error('TEST_DATABASE_URL debe apuntar a base aislada');
test('solo la titular puede retirar otra administradora, sin perder historial',async()=>{
 const schema=`suyai_test_${randomUUID().replaceAll('-','')}`,root=new pg.Client({connectionString:url});await root.connect();await root.query(`CREATE SCHEMA "${schema}"`);
 const pool=new pg.Pool({connectionString:url,options:`-c search_path=${schema}`});
 try{
  for(const file of ['001_initial.sql','006_auth_sessions.sql','025_admin_profiles.sql','026_multiple_admins.sql','027_admin_owner.sql'])await pool.query(await readFile(new URL(`../../db/migrations/${file}`,import.meta.url),'utf8'));
  const ids=[];
  for(const email of ['owner','other','third','teacher'])ids.push((await pool.query("INSERT INTO users(email,password_hash,role,must_change_password) VALUES ($1,'hash','ADMIN',false) RETURNING id",[`${email}@example.test`])).rows[0].id);
  for(const [i,id] of ids.entries())await pool.query('INSERT INTO admin_profiles(user_id,display_name,access_level) VALUES ($1,$2,$3)',[id,`Persona ${i}`,i===3?'TEACHER':'PRINCIPAL']);
  const beforeOwner=await createSession(pool,ids[0]);
  await assert.rejects(deactivateTeacher(pool,{actorToken:beforeOwner,teacherId:ids[1]}));
  const student=(await pool.query("INSERT INTO users(email,password_hash,role) VALUES ('student@example.test','hash','USER') RETURNING id")).rows[0].id;
  await pool.query("INSERT INTO student_profiles(user_id,full_name,enrolled_on,teacher_id) VALUES ($1,'Alumna',current_date,$2)",[student,ids[1]]);
  await assert.rejects(provisionOwner(pool,{email:'teacher@example.test'}));
  assert.equal(await provisionOwner(pool,{email:'owner@example.test'}),ids[0]);
  assert.equal(await provisionOwner(pool,{email:'owner@example.test'}),ids[0]);
  await assert.rejects(provisionOwner(pool,{email:'other@example.test'}));
  const tokens=[];for(const id of ids)tokens.push(await createSession(pool,id));
  assert.equal((await listTeachers(pool,{actorToken:tokens[0]})).canRemoveAdmins,true);
  assert.equal((await listTeachers(pool,{actorToken:tokens[1]})).canRemoveAdmins,false);
  await assert.rejects(deactivateTeacher(pool,{actorToken:tokens[1],teacherId:ids[0]}));
  await assert.rejects(deactivateTeacher(pool,{actorToken:tokens[1],teacherId:ids[2]}));
  await assert.rejects(deactivateTeacher(pool,{actorToken:tokens[0],teacherId:ids[0]}));
  await assert.rejects(deactivateTeacher(pool,{actorToken:tokens[3],teacherId:ids[2]}));
  await deactivateTeacher(pool,{actorToken:tokens[0],teacherId:ids[1]});
  assert.equal((await pool.query('SELECT active FROM admin_profiles WHERE user_id=$1',[ids[1]])).rows[0].active,false);
  assert.equal((await pool.query('SELECT revoked_at IS NOT NULL AS revoked FROM auth_sessions WHERE user_id=$1',[ids[1]])).rows[0].revoked,true);
  assert.equal((await pool.query('SELECT teacher_id FROM student_profiles WHERE user_id=$1',[student])).rows[0].teacher_id,ids[1]);
  assert.equal((await pool.query("SELECT count(*)::int n FROM admin_access_events WHERE actor_id=$1 AND target_id=$2 AND event_type='DEACTIVATED'",[ids[0],ids[1]])).rows[0].n,1);
  await assert.rejects(deactivateTeacher(pool,{actorToken:tokens[1],teacherId:ids[2]}));
  await deactivateTeacher(pool,{actorToken:tokens[0],teacherId:ids[3]});
 }finally{await pool.end();await root.query(`DROP SCHEMA IF EXISTS "${schema}" CASCADE`);await root.end();}
});
