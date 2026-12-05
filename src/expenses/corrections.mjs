import {validateExpense} from './validation.mjs';
const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export function validateExpenseCorrection({expenseId,idempotencyKey,action,reason,expectedVersion,date,concept,detail,amount}={}){
 if(![expenseId,idempotencyKey].every(x=>typeof x==='string'&&uuid.test(x))||!['ADJUST','VOID'].includes(action)||typeof reason!=='string'||!reason.trim()||reason.trim().length>500||!Number.isSafeInteger(expectedVersion)||expectedVersion<0)throw new RangeError('Datos inválidos');
 return {expenseId,idempotencyKey,action,reason:reason.trim(),expectedVersion,expense:action==='ADJUST'?validateExpense({date,concept,detail,amount}):null};
}
import {createHash} from 'node:crypto';
const failure=(code)=>Object.assign(new Error(code),{code});
async function authorize(client,actorToken){
 if(typeof actorToken!=='string'||!/^[A-Za-z0-9_-]{43}$/.test(actorToken))throw failure('FORBIDDEN');
 const r=await client.query("SELECT u.id FROM auth_sessions s JOIN users u ON u.id=s.user_id JOIN admin_profiles p ON p.user_id=u.id WHERE s.token_hash=$1 AND s.revoked_at IS NULL AND s.expires_at>now() AND u.role='ADMIN' AND NOT u.must_change_password AND p.active AND p.access_level='PRINCIPAL' FOR SHARE OF u,s,p",[createHash('sha256').update(actorToken).digest('hex')]);
 if(!r.rowCount)throw failure('FORBIDDEN');return r.rows[0].id;
}
export async function correctExpense(pool,{actorToken,...input}={}){
 const change=validateExpenseCorrection(input),client=await pool.connect();try{
  await client.query('BEGIN');const actor=await authorize(client,actorToken);
  const fingerprint=createHash('sha256').update(JSON.stringify({actor,...change})).digest('hex');
  await client.query("SELECT pg_advisory_xact_lock(hashtextextended('expense-event:' || $1::text,0))",[change.idempotencyKey]);
  const replay=await client.query('SELECT id,request_fingerprint FROM workshop_expense_events WHERE idempotency_key=$1',[change.idempotencyKey]);
  if(replay.rowCount){if(replay.rows[0].request_fingerprint!==fingerprint)throw failure('IDEMPOTENCY');await client.query('COMMIT');return {id:replay.rows[0].id};}
  const result=await client.query(`SELECT id,to_char(expense_date,'YYYY-MM-DD') AS date,concept,detail,amount_cents::text AS "amountCents" FROM workshop_expenses WHERE id=$1 FOR UPDATE`,[change.expenseId]);
  if(!result.rowCount)throw failure('NOT_FOUND');const original=result.rows[0];
  const latest=await client.query('SELECT version,action,new_data FROM workshop_expense_events WHERE expense_id=$1 ORDER BY version DESC LIMIT 1',[change.expenseId]);
  const version=latest.rowCount?latest.rows[0].version:0;if(version!==change.expectedVersion)throw failure('STALE');if(latest.rows[0]?.action==='VOID')throw failure('VOIDED');
  const previous=latest.rows[0]?.new_data??{date:original.date,concept:original.concept,detail:original.detail,amountCents:original.amountCents};
  const next=change.expense??previous;
  const event=await client.query('INSERT INTO workshop_expense_events(expense_id,actor_id,version,action,old_data,new_data,reason,idempotency_key,request_fingerprint) VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9) RETURNING id',[change.expenseId,actor,version+1,change.action,JSON.stringify(previous),JSON.stringify(next),change.reason,change.idempotencyKey,fingerprint]);
  await client.query('COMMIT');return {id:event.rows[0].id};
 }catch(error){await client.query('ROLLBACK');throw error;}finally{client.release();}
}
export async function listExpenseHistory(pool,{actorToken,expenseId}={}){
 if(typeof expenseId!=='string'||!uuid.test(expenseId))throw new RangeError('Identificador inválido');
 const client=await pool.connect();try{await client.query('BEGIN');await authorize(client,actorToken);const found=await client.query('SELECT 1 FROM workshop_expenses WHERE id=$1',[expenseId]);if(!found.rowCount)throw failure('NOT_FOUND');const r=await client.query('SELECT e.id,e.action,e.reason,e.old_data AS "oldData",e.new_data AS "newData",e.created_at AS "createdAt",p.display_name AS "actorName" FROM workshop_expense_events e JOIN admin_profiles p ON p.user_id=e.actor_id WHERE e.expense_id=$1 ORDER BY e.version DESC',[expenseId]);await client.query('COMMIT');return r.rows;}catch(error){await client.query('ROLLBACK');throw error;}finally{client.release();}
}
