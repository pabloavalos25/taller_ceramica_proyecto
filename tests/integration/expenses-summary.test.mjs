import {test} from 'node:test';import assert from 'node:assert/strict';import {randomUUID} from 'node:crypto';import {readdir,readFile} from 'node:fs/promises';import pg from 'pg';
import {createSession} from '../../src/auth/sessions.mjs';import {recordPayment,voidPayment} from '../../src/db/payments.mjs';import {getAdminSummary} from '../../src/students/admin-summary.mjs';import {saveExpense} from '../../src/expenses/store.mjs';
const url=process.env.TEST_DATABASE_URL;if(!url)throw Error('TEST_DATABASE_URL debe apuntar a una base aislada');
test('resumen por categoría, gastos, permisos y pagos anulados',async()=>{
 const schema=`suyai_expenses_${randomUUID().replaceAll('-','')}`,root=new pg.Client({connectionString:url});await root.connect();await root.query(`CREATE SCHEMA "${schema}"`);const pool=new pg.Pool({connectionString:url,options:`-c search_path=${schema}`});
 try{
  const dir=new URL('../../db/migrations/',import.meta.url);for(const file of (await readdir(dir)).filter(x=>x.endsWith('.sql')).sort())await pool.query(await readFile(new URL(file,dir),'utf8'));
  const a=(await pool.query("INSERT INTO users(email,password_hash,role,must_change_password) VALUES ('a@test.invalid','hash','ADMIN',false) RETURNING id")).rows[0].id;
  const t=(await pool.query("INSERT INTO users(email,password_hash,role,must_change_password) VALUES ('t@test.invalid','hash','ADMIN',false) RETURNING id")).rows[0].id;
  await pool.query("INSERT INTO admin_profiles(user_id,display_name,access_level) VALUES ($1,'Principal','PRINCIPAL'),($2,'Docente','TEACHER')",[a,t]);
  const student=(await pool.query("INSERT INTO users(email,password_hash,role,must_change_password) VALUES ('s@test.invalid','hash','USER',false) RETURNING id")).rows[0].id;
  await pool.query("INSERT INTO student_profiles(user_id,full_name,enrolled_on) VALUES ($1,'Ana','2026-01-01')",[student]);
  const fee=(await pool.query("INSERT INTO monthly_fees(student_id,period_year,period_month,original_cents,due_date) VALUES ($1,2020,1,50000,'2020-01-10') RETURNING id",[student])).rows[0].id;
  await pool.query("INSERT INTO charges(student_id,category,monthly_fee_id,amount_cents,description) VALUES ($1,'FEE',$2,50000,'Cuota')",[student,fee]);
  const material=(await pool.query("INSERT INTO charges(student_id,category,amount_cents,description) VALUES ($1,'MATERIAL',60000,'Arcilla') RETURNING id",[student])).rows[0].id;
  await pool.query("INSERT INTO charges(student_id,category,amount_cents,description) VALUES ($1,'KILN',90000,'Horno')",[student]);
  const payment=await recordPayment(pool,{actorId:a,studentId:student,idempotencyKey:randomUUID(),method:'CASH',allocations:[{chargeId:material,amount:20000n}]});
  const admin=await createSession(pool,a),teacher=await createSession(pool,t);const d=(await pool.query("SELECT to_char(now() AT TIME ZONE 'America/Argentina/Buenos_Aires','YYYY-MM-DD') AS d")).rows[0].d;
  const expense={actorToken:admin,idempotencyKey:randomUUID(),date:d,concept:'Luz',detail:'Servicio',amount:'100'};
  const saved=await saveExpense(pool,expense);assert.deepEqual(await saveExpense(pool,expense),saved);await assert.rejects(saveExpense(pool,{...expense,amount:'101'}),{code:'IDEMPOTENCY'});await assert.rejects(saveExpense(pool,{...expense,actorToken:teacher,idempotencyKey:randomUUID()}),{code:'FORBIDDEN'});
  let summary=await getAdminSummary(pool,{actorToken:admin});assert.deepEqual(summary.incomeByCategory,{FEE:'0',KILN:'0',MATERIAL:'20000'});assert.deepEqual(summary.outstandingByCategory,{FEE:'50000',KILN:'90000',MATERIAL:'40000'});assert.equal(summary.incomeCents,'20000');assert.equal(summary.outstandingCents,'180000');assert.equal(summary.expenseCents,'10000');assert.equal(summary.expenses.length,1);
  const restricted=await getAdminSummary(pool,{actorToken:teacher});for(const k of ['incomeByCategory','outstandingByCategory','expenseCents','expenses'])assert.equal(Object.hasOwn(restricted,k),false);
  await voidPayment(pool,{actorId:a,paymentId:payment.id,reason:'Error'});summary=await getAdminSummary(pool,{actorToken:admin});assert.equal(summary.incomeByCategory.MATERIAL,'0');assert.equal(summary.outstandingByCategory.MATERIAL,'60000');
 }finally{await pool.end();await root.query(`DROP SCHEMA IF EXISTS "${schema}" CASCADE`);await root.end();}
});
