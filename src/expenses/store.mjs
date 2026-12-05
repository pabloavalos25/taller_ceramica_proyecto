import {createHash} from 'node:crypto';
import {validateExpense} from './validation.mjs';
const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export async function saveExpense(pool,{actorToken,idempotencyKey,...input}={}) {
  if(typeof actorToken!=='string'||!/^[A-Za-z0-9_-]{43}$/.test(actorToken))throw Object.assign(new Error('Operación no autorizada'),{code:'FORBIDDEN'});
  if(typeof idempotencyKey!=='string'||!uuid.test(idempotencyKey))throw new RangeError('Identificador inválido');
  const expense=validateExpense(input),client=await pool.connect();
  try {
    await client.query('BEGIN');
    const actor=await client.query("SELECT u.id FROM auth_sessions s JOIN users u ON u.id=s.user_id JOIN admin_profiles ap ON ap.user_id=u.id WHERE s.token_hash=$1 AND s.revoked_at IS NULL AND s.expires_at>now() AND u.role='ADMIN' AND NOT u.must_change_password AND ap.active AND ap.access_level='PRINCIPAL' FOR SHARE OF u,s,ap",[createHash('sha256').update(actorToken).digest('hex')]);
    if(!actor.rowCount)throw Object.assign(new Error('Operación no autorizada'),{code:'FORBIDDEN'});
    const result=await client.query(`INSERT INTO workshop_expenses(idempotency_key,expense_date,concept,detail,amount_cents,recorded_by) VALUES ($1,$2,$3,$4,$5,$6) ON CONFLICT (idempotency_key) DO UPDATE SET idempotency_key=EXCLUDED.idempotency_key WHERE workshop_expenses.expense_date=EXCLUDED.expense_date AND workshop_expenses.concept=EXCLUDED.concept AND workshop_expenses.detail=EXCLUDED.detail AND workshop_expenses.amount_cents=EXCLUDED.amount_cents AND workshop_expenses.recorded_by=EXCLUDED.recorded_by RETURNING id`,[idempotencyKey,expense.date,expense.concept,expense.detail,expense.amountCents,actor.rows[0].id]);
    if(!result.rowCount)throw Object.assign(new Error('Datos de operación distintos'),{code:'IDEMPOTENCY'});
    await client.query('COMMIT');return result.rows[0];
  }catch(error){await client.query('ROLLBACK');throw error;}finally{client.release();}
}
