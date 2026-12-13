import {test} from 'node:test';
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {readFile} from 'node:fs/promises';
import pg from 'pg';
import {createSession} from '../../src/auth/sessions.mjs';
import {getStudentDetail,updateAttendanceDays} from '../../src/students/detail.mjs';

test('detalle protegido muestra deudas y cuotas pagadas, y actualiza días sin sobrescribir cambios',async()=>{
 const url=process.env.TEST_DATABASE_URL;if(!url)throw Error('TEST_DATABASE_URL requiere base aislada');
 const schema=`suyai_test_${randomUUID().replaceAll('-','')}`,root=new pg.Client({connectionString:url});await root.connect();await root.query(`CREATE SCHEMA "${schema}"`);
 const pool=new pg.Pool({connectionString:url,options:`-c search_path=${schema}`});
 try{
  for(const file of ['001_initial.sql','003_financial_foundation.sql','004_payment_idempotency.sql','005_payment_void.sql','006_auth_sessions.sql','015_fee_adjustments.sql','023_student_branch.sql','024_fee_tier_schedules.sql','025_admin_profiles.sql'])await pool.query(await readFile(new URL(`../../db/migrations/${file}`,import.meta.url),'utf8'));
  await pool.query('DELETE FROM fee_tier_rules');await pool.query('DELETE FROM fee_tier_schedules');
  const admin=(await pool.query("INSERT INTO users(email,password_hash,role,must_change_password) VALUES ('admin@test.invalid','hash','ADMIN',false) RETURNING id")).rows[0].id;
  await pool.query("INSERT INTO admin_profiles(user_id,display_name,access_level) VALUES ($1,'Responsable','PRINCIPAL')",[admin]);
  const student=(await pool.query("INSERT INTO users(email,password_hash,role,must_change_password) VALUES ('ana@test.invalid','hash','USER',false) RETURNING id")).rows[0].id;
  await pool.query("INSERT INTO student_profiles(user_id,full_name,phone,enrolled_on,active,branch) VALUES ($1,'Ana','123','2026-01-01',true,'GODOY_CRUZ')",[student]);
  const other=(await pool.query("INSERT INTO users(email,password_hash,role) VALUES ('otra@test.invalid','hash','USER') RETURNING id")).rows[0].id;
  await pool.query("INSERT INTO student_profiles(user_id,full_name,enrolled_on,active) VALUES ($1,'Otra','2026-01-01',true)",[other]);
  await pool.query("INSERT INTO charges(student_id,category,amount_cents,description) VALUES ($1,'MATERIAL',999999,'Otro saldo')",[other]);
  await pool.query('INSERT INTO student_attendance_days(student_id,weekday) VALUES ($1,1),($1,3)',[student]);
  const fee=(await pool.query("INSERT INTO monthly_fees(student_id,period_year,period_month,original_cents,due_date) VALUES ($1,2026,1,10000,'2026-01-10') RETURNING id",[student])).rows[0].id;
  const charge=(await pool.query("INSERT INTO charges(student_id,category,monthly_fee_id,amount_cents,description) VALUES ($1,'FEE',$2,10000,'Cuota enero') RETURNING id",[student,fee])).rows[0].id;
  await pool.query("INSERT INTO charges(student_id,category,amount_cents,description) VALUES ($1,'KILN',3000,'Taza')",[student]);
  const payment=(await pool.query("INSERT INTO payments(student_id,amount_cents,method,recorded_by) VALUES ($1,10000,'CASH',$2) RETURNING id",[student,admin])).rows[0].id;
  await pool.query('INSERT INTO payment_allocations(payment_id,charge_id,student_id,amount_cents) VALUES ($1,$2,$3,10000)',[payment,charge,student]);
  const token=await createSession(pool,admin),userToken=await createSession(pool,student);
  await assert.rejects(getStudentDetail(pool,{actorToken:userToken,studentId:student}),/autoriz/i);
  const detail=await getStudentDetail(pool,{actorToken:token,studentId:student});
  assert.equal(detail.profile.fullName,'Ana');assert.deepEqual(detail.weekdays,[1,3]);assert.equal(detail.outstandingCents,'3000');
  assert.equal(detail.debts.some(item=>item.description==='Otro saldo'),false);
  assert.equal(detail.debts[0].category,'KILN');assert.equal(detail.feePayments[0].amountCents,'10000');
  assert.deepEqual((await updateAttendanceDays(pool,{actorToken:token,studentId:student,weekdays:[2,4],expectedWeekdays:[1,3]})).weekdays,[2,4]);
  await assert.rejects(updateAttendanceDays(pool,{actorToken:token,studentId:student,weekdays:[5],expectedWeekdays:[1,3]}),/cambi/i);
  await assert.rejects(updateAttendanceDays(pool,{actorToken:token,studentId:student,weekdays:[],expectedWeekdays:[2,4]}),/días/i);
  await assert.rejects(updateAttendanceDays(pool,{actorToken:userToken,studentId:student,weekdays:[1],expectedWeekdays:[2,4]}),/autoriz/i);
  assert.deepEqual((await getStudentDetail(pool,{actorToken:token,studentId:student})).weekdays,[2,4]);
  await pool.query("INSERT INTO payment_events(payment_id,actor_id,event_type,reason) VALUES ($1,$2,'VOIDED','Error')",[payment,admin]);
  const afterVoid=await getStudentDetail(pool,{actorToken:token,studentId:student});assert.equal(afterVoid.outstandingCents,'13000');assert.equal(afterVoid.feePayments.length,0);assert.deepEqual(new Set(afterVoid.debts.map(item=>item.category)),new Set(['FEE','KILN']));
 }finally{await pool.end();await root.query(`DROP SCHEMA IF EXISTS "${schema}" CASCADE`);await root.end();}
});
