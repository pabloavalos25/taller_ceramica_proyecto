import {feeAmountForDate} from '../fees/fee-tiers.mjs';

export async function validatePaymentDate(client,date){
 if(typeof date!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(date)||date.startsWith('0000')||Number.isNaN(Date.parse(`${date}T00:00:00Z`))||new Date(`${date}T00:00:00Z`).toISOString().slice(0,10)!==date)throw new RangeError('Fecha de pago inválida');
 const {rows}=await client.query("SELECT to_char(statement_timestamp() AT TIME ZONE 'America/Argentina/Buenos_Aires','YYYY-MM-DD') AS today");
 if(date>rows[0].today)throw new RangeError('La fecha de pago no puede ser futura');
 return date;
}

// Caller holds charge locks when using this result to commit a payment.
export async function amountsForPaymentDate(client,studentId,date){
 const {rows}=await client.query(`SELECT c.id,to_char(make_date(f.period_year,f.period_month,1),'YYYY-MM') AS period,
  (SELECT jsonb_agg(jsonb_build_object('startDay',r.start_day,'amountCents',r.amount_cents::text) ORDER BY r.start_day) FROM fee_tier_rules r WHERE r.schedule_id=s.id) AS tiers
  FROM charges c JOIN monthly_fees f ON f.id=c.monthly_fee_id AND f.student_id=c.student_id
  JOIN LATERAL (SELECT id FROM fee_tier_schedules WHERE effective_period<=make_date(f.period_year,f.period_month,1) ORDER BY effective_period DESC,id DESC LIMIT 1) s ON true
  WHERE c.student_id=$1 AND c.category='FEE' AND make_date(f.period_year,f.period_month,1)<=$2::date
  AND NOT EXISTS(SELECT 1 FROM fee_adjustments x WHERE x.fee_id=f.id)
  AND NOT EXISTS(SELECT 1 FROM payment_allocations a WHERE a.charge_id=c.id AND NOT EXISTS(SELECT 1 FROM payment_events e WHERE e.payment_id=a.payment_id AND e.event_type='VOIDED'))`,[studentId,date]);
 return new Map(rows.map(row=>[row.id,feeAmountForDate({period:row.period,date,tiers:row.tiers})]));
}
