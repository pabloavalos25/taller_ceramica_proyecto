import {test} from 'node:test';
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {readFile} from 'node:fs/promises';
import pg from 'pg';
import {createSession} from '../../src/auth/sessions.mjs';
import {listPayableCharges,recordAuthorizedPayment,voidAuthorizedPayment} from '../../src/payments/web.mjs';
import {syncFeeTiers} from '../../src/fees/sync-tiers.mjs';

test('un pago retroactivo usa el tramo de la fecha elegida aunque la cuota ya haya aumentado',async()=>{
 const url=process.env.TEST_DATABASE_URL;if(!url)throw Error('TEST_DATABASE_URL debe apuntar a una base aislada');
 const schema=`suyai_test_${randomUUID().replaceAll('-','')}`,root=new pg.Client({connectionString:url});await root.connect();await root.query(`CREATE SCHEMA "${schema}"`);
 const pool=new pg.Pool({connectionString:url,options:`-c search_path=${schema}`});
 try{
  for(const file of ['001_initial.sql','003_financial_foundation.sql','004_payment_idempotency.sql','005_payment_void.sql','006_auth_sessions.sql','015_fee_adjustments.sql','024_fee_tier_schedules.sql','033_payment_effective_date.sql'])await pool.query(await readFile(new URL(`../../db/migrations/${file}`,import.meta.url),'utf8'));
  await pool.query("UPDATE fee_tier_schedules SET effective_period='2020-12-01'");
  const admin=(await pool.query("INSERT INTO users(email,password_hash,role,must_change_password) VALUES ('admin@test.invalid','hash','ADMIN',false) RETURNING id")).rows[0].id;
  const student=(await pool.query("INSERT INTO users(email,password_hash,role) VALUES ('student@test.invalid','hash','USER') RETURNING id")).rows[0].id;
  await pool.query("INSERT INTO student_profiles(user_id,full_name,enrolled_on) VALUES ($1,'Ana','2020-01-01')",[student]);
  const fee=(await pool.query("INSERT INTO monthly_fees(student_id,period_year,period_month,original_cents,due_date) VALUES ($1,2020,12,4500000,'2020-12-10') RETURNING id",[student])).rows[0].id;
  const charge=(await pool.query("INSERT INTO charges(student_id,category,monthly_fee_id,amount_cents,description) VALUES ($1,'FEE',$2,5000000,'Cuota') RETURNING id",[student,fee])).rows[0].id;
  await pool.query("INSERT INTO fee_tier_events(fee_id,charge_id,student_id,schedule_id,previous_cents,new_cents) SELECT $1,$2,$3,id,4500000,5000000 FROM fee_tier_schedules LIMIT 1",[fee,charge,student]);
  const token=await createSession(pool,admin);
  await assert.rejects(listPayableCharges(pool,{actorToken:token,studentId:student,paymentDate:'2026-02-30'}),/fecha/i);
  await assert.rejects(listPayableCharges(pool,{actorToken:token,studentId:student,paymentDate:'9999-12-31'}),/futura/i);
  await assert.rejects(recordAuthorizedPayment(pool,{actorToken:token,studentId:student,paymentDate:'2020-11-30',idempotencyKey:randomUUID(),method:'CASH',allocations:[{chargeId:charge,amount:5000000n}]}),/período/i);
  const preview=await listPayableCharges(pool,{actorToken:token,studentId:student,paymentDate:'2020-12-09'});
  assert.equal(preview.items[0].outstandingCents,'4500000');
  assert.equal((await pool.query('SELECT amount_cents::text AS amount FROM charges WHERE id=$1',[charge])).rows[0].amount,'7500000');
  const request={actorToken:token,studentId:student,paymentDate:'2020-12-09',idempotencyKey:randomUUID(),method:'CASH',allocations:[{chargeId:charge,amount:4500000n}]};
  const payment=await recordAuthorizedPayment(pool,request);
  assert.equal((await recordAuthorizedPayment(pool,request)).replayed,true);
  await assert.rejects(recordAuthorizedPayment(pool,{...request,paymentDate:'2020-12-10'}),/idempotencia/i);
  const saved=(await pool.query("SELECT to_char(paid_at AT TIME ZONE 'America/Argentina/Buenos_Aires','YYYY-MM-DD') AS date FROM payments WHERE id=$1",[payment.id])).rows[0];
  assert.equal(saved.date,'2020-12-09');
  assert.equal((await pool.query('SELECT count(*)::int AS n FROM payment_fee_recalculations WHERE payment_id=$1',[payment.id])).rows[0].n,1);
  await voidAuthorizedPayment(pool,{actorToken:token,paymentId:payment.id,reason:'Prueba'});
  const client=await pool.connect();try{await client.query('BEGIN');await syncFeeTiers(client,{asOf:'2020-12-11',studentId:student});await client.query('COMMIT');}catch(e){await client.query('ROLLBACK');throw e;}finally{client.release();}
  assert.equal((await pool.query('SELECT amount_cents::text AS amount FROM charges WHERE id=$1',[charge])).rows[0].amount,'5000000');
 }finally{await pool.end();await root.query(`DROP SCHEMA IF EXISTS "${schema}" CASCADE`);await root.end();}
});
