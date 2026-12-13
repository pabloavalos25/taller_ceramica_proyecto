import { createHash } from 'node:crypto';
import { validateAllocations } from '../domain/allocations.mjs';
import {syncFeeTiers} from '../fees/sync-tiers.mjs';
import {validatePaymentDate,amountsForPaymentDate} from '../payments/effective-date.mjs';

const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const maxCents = 9223372036854775807n;

// actorId must come from a verified server session; this function does not authenticate callers.
export async function recordPayment(pool, request, authorize = null) {
  const { studentId, idempotencyKey, method, allocations, notes = null, paymentDate = null } = request;
  let {actorId}=request;
  if ((!authorize&&(typeof actorId!=='string'||!uuid.test(actorId))) || ![studentId, idempotencyKey].every((id) => typeof id === 'string' && uuid.test(id)) || !['CASH', 'TRANSFER', 'MERCADO_PAGO', 'OTHER'].includes(method) || !Array.isArray(allocations) || !allocations.length || allocations.length > 500 || (notes !== null && (typeof notes !== 'string' || notes.length > 2000))) throw new RangeError('Datos de pago inválidos');
  const lines = allocations.map(({ chargeId, amount }) => {
    if (typeof chargeId !== 'string' || !uuid.test(chargeId) || typeof amount !== 'bigint' || amount <= 0n || amount > maxCents) throw new RangeError('Asignación inválida');
    return { chargeId: chargeId.toLowerCase(), amount };
  }).sort((a, b) => a.chargeId.localeCompare(b.chargeId));
  if (new Set(lines.map((line) => line.chargeId)).size !== lines.length) throw new RangeError('Cargo duplicado');
  const total = lines.reduce((sum, line) => sum + line.amount, 0n);
  if (total > maxCents) throw new RangeError('Importe demasiado grande');
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    if(authorize)actorId=await authorize(client);
    if(typeof actorId!=='string'||!uuid.test(actorId))throw new Error('Operación no autorizada');
    const fingerprint = createHash('sha256').update(JSON.stringify({ actorId: actorId.toLowerCase(), studentId: studentId.toLowerCase(), method, notes, ...(paymentDate===null?{}:{paymentDate}), lines: lines.map(({ chargeId, amount }) => [chargeId, amount.toString()]) })).digest('hex');
    const authorized = await client.query("SELECT id FROM users WHERE id = $1 AND role = 'ADMIN' FOR SHARE", [actorId]);
    if (!authorized.rowCount) throw new Error('Operación no autorizada');
    await client.query("SELECT pg_advisory_xact_lock(hashtextextended('suyai-payment:' || $1::text, 0))", [idempotencyKey.toLowerCase()]);
    const existing = await client.query('SELECT id, request_fingerprint FROM payments WHERE idempotency_key = $1', [idempotencyKey]);
    if (existing.rowCount) {
      if (existing.rows[0].request_fingerprint !== fingerprint) throw new Error('Clave de idempotencia usada con datos diferentes');
      await client.query('COMMIT');
      return { id: existing.rows[0].id, replayed: true };
    }
    if(paymentDate!==null)await validatePaymentDate(client,paymentDate);
    const locked = await client.query('SELECT id FROM charges WHERE student_id = $1 AND id = ANY($2::uuid[]) ORDER BY id FOR UPDATE', [studentId, lines.map((line) => line.chargeId)]);
    if (locked.rowCount !== lines.length) throw new Error('Cargo inexistente o no pertenece a la alumna');
    if(paymentDate){const invalid=await client.query("SELECT 1 FROM charges c JOIN monthly_fees f ON f.id=c.monthly_fee_id WHERE c.id=ANY($1::uuid[]) AND make_date(f.period_year,f.period_month,1)>$2::date LIMIT 1",[lines.map(line=>line.chargeId),paymentDate]);if(invalid.rowCount)throw new RangeError('La fecha de pago es anterior al período de la cuota.');}
    await syncFeeTiers(client,{studentId,chargeIds:lines.map((line)=>line.chargeId)});
    const refreshed = await client.query('SELECT id,category,amount_cents FROM charges WHERE student_id=$1 AND id=ANY($2::uuid[]) ORDER BY id',[studentId,lines.map((line)=>line.chargeId)]);
    const historical=paymentDate?await amountsForPaymentDate(client,studentId,paymentDate):new Map();
    const changes=[];
    for(const row of refreshed.rows){if(historical.has(row.id)&&BigInt(historical.get(row.id))!==BigInt(row.amount_cents)){changes.push({id:row.id,previous:String(row.amount_cents),next:historical.get(row.id)});row.amount_cents=historical.get(row.id);}}
    const balances = await client.query("SELECT a.charge_id, COALESCE(SUM(a.amount_cents), 0)::text AS paid FROM payment_allocations a WHERE a.charge_id = ANY($1::uuid[]) AND NOT EXISTS (SELECT 1 FROM payment_events e WHERE e.payment_id = a.payment_id AND e.event_type = 'VOIDED') GROUP BY a.charge_id", [lines.map((line) => line.chargeId)]);
    const paid = new Map(balances.rows.map((row) => [row.charge_id, BigInt(row.paid)]));
    const outstanding = new Map(refreshed.rows.map((row) => [row.id, BigInt(row.amount_cents) - (paid.get(row.id) ?? 0n)]));
    validateAllocations(total, lines.map((line) => ({ ...line, outstanding: outstanding.get(line.chargeId) })));
    const categories = new Map(refreshed.rows.map((row) => [row.id, row.category]));
    if (lines.some((line) => categories.get(line.chargeId) === 'FEE' && line.amount !== outstanding.get(line.chargeId))) throw new RangeError('La cuota debe abonarse completa.');
    const payment = await client.query("INSERT INTO payments(student_id, amount_cents, method, recorded_by, notes, idempotency_key, request_fingerprint,paid_at) VALUES ($1, $2, $3, $4, $5, $6, $7, COALESCE(($8::date + time '12:00') AT TIME ZONE 'America/Argentina/Buenos_Aires',now())) RETURNING id", [studentId, total.toString(), method, actorId, notes, idempotencyKey, fingerprint,paymentDate]);
    const id = payment.rows[0].id;
    for(const change of changes){await client.query('UPDATE charges SET amount_cents=$1 WHERE id=$2',[change.next,change.id]);await client.query('INSERT INTO payment_fee_recalculations(payment_id,charge_id,previous_cents,new_cents) VALUES ($1,$2,$3,$4)',[id,change.id,change.previous,change.next]);}
    for (const line of lines) await client.query('INSERT INTO payment_allocations(payment_id, charge_id, student_id, amount_cents) VALUES ($1, $2, $3, $4)', [id, line.chargeId, studentId, line.amount.toString()]);
    await client.query("INSERT INTO payment_events(payment_id, actor_id, event_type) VALUES ($1, $2, 'CREATED')", [id, actorId]);
    await client.query('COMMIT');
    return { id, replayed: false };
  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  } finally {
    client.release();
  }
}

// Both payment creation and voiding must lock affected charges before changing effective balances.
export async function voidPayment(pool, { actorId, paymentId, reason }, authorize = null) {
  if ((!authorize&&(typeof actorId!=='string'||!uuid.test(actorId))) || typeof paymentId!=='string'||!uuid.test(paymentId) || typeof reason !== 'string' || !reason.trim() || reason.trim().length > 2000) throw new RangeError('Identificador o motivo inválido');
  const normalizedReason = reason.trim();
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    if(authorize)actorId=await authorize(client);
    if(typeof actorId!=='string'||!uuid.test(actorId))throw new Error('Operación no autorizada');
    const authorized = await client.query("SELECT id FROM users WHERE id = $1 AND role = 'ADMIN' FOR SHARE", [actorId]);
    if (!authorized.rowCount) throw new Error('Operación no autorizada');
    const payment = await client.query('SELECT id FROM payments WHERE id = $1 FOR UPDATE', [paymentId]);
    if (!payment.rowCount) throw new Error('Pago inexistente');
    const prior = await client.query("SELECT actor_id, reason FROM payment_events WHERE payment_id = $1 AND event_type = 'VOIDED'", [paymentId]);
    if (prior.rowCount) {
      if (prior.rows[0].actor_id !== actorId.toLowerCase() || prior.rows[0].reason !== normalizedReason) throw new Error('Pago ya anulado con otros datos');
      await client.query('COMMIT');
      return { id: paymentId, replayed: true };
    }
    await client.query('SELECT c.id FROM charges c JOIN payment_allocations a ON a.charge_id = c.id WHERE a.payment_id = $1 ORDER BY c.id FOR UPDATE OF c', [paymentId]);
    await client.query("INSERT INTO payment_events(payment_id, actor_id, event_type, reason) VALUES ($1, $2, 'VOIDED', $3)", [paymentId, actorId, normalizedReason]);
    await client.query('COMMIT');
    return { id: paymentId, replayed: false };
  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  } finally {
    client.release();
  }
}
