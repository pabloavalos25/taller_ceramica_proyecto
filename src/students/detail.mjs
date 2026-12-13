import {createHash} from 'node:crypto';
import {syncFeeTiers} from '../fees/sync-tiers.mjs';
const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const fail=(code,message)=>Object.assign(new Error(message),{code});
function validateIdentity(token,id){if(typeof token!=='string'||!/^[A-Za-z0-9_-]{43}$/.test(token))throw fail('FORBIDDEN','Operación no autorizada');if(typeof id!=='string'||!uuid.test(id))throw new RangeError('Alumna inválida');}
function days(value,empty=false){if(!Array.isArray(value)||(!empty&&!value.length)||value.length>6||value.some(n=>!Number.isInteger(n)||n<1||n>6)||new Set(value).size!==value.length)throw new RangeError('Días inválidos');return [...value].sort((a,b)=>a-b);}
async function authorize(client,token,lock=true){const r=await client.query("SELECT u.id FROM auth_sessions s JOIN users u ON u.id=s.user_id JOIN admin_profiles p ON p.user_id=u.id WHERE s.token_hash=$1 AND s.revoked_at IS NULL AND s.expires_at>now() AND u.role='ADMIN' AND NOT u.must_change_password AND p.active"+(lock?' FOR SHARE OF u,s,p':''),[createHash('sha256').update(token).digest('hex')]);if(!r.rowCount)throw fail('FORBIDDEN','Operación no autorizada');}
export async function getStudentDetail(pool,{actorToken,studentId}={}){
 validateIdentity(actorToken,studentId);const client=await pool.connect();
 try{
  await client.query('BEGIN');await authorize(client,actorToken);await syncFeeTiers(client,{studentId});await client.query('COMMIT');
  await client.query('BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY');await authorize(client,actorToken,false);
  const profile=await client.query(`SELECT s.full_name AS "fullName",u.email,s.phone,to_char(s.enrolled_on,'YYYY-MM-DD') AS "enrolledOn",s.active,s.branch,p.display_name AS "teacherName" FROM student_profiles s JOIN users u ON u.id=s.user_id LEFT JOIN admin_profiles p ON p.user_id=s.teacher_id WHERE s.user_id=$1`,[studentId]);
  if(!profile.rowCount)throw fail('NOT_FOUND','Alumna inexistente');
  const weekdayRows=await client.query('SELECT weekday FROM student_attendance_days WHERE student_id=$1 ORDER BY weekday',[studentId]);
  const balances=await client.query(`SELECT c.id,c.category,c.description,c.amount_cents::text AS "amountCents",p.paid::text AS "paidCents",(c.amount_cents::numeric-p.paid)::text AS "outstandingCents",p.paid>c.amount_cents AS inconsistent FROM charges c CROSS JOIN LATERAL (SELECT COALESCE(sum(a.amount_cents),0) AS paid FROM payment_allocations a WHERE a.charge_id=c.id AND NOT EXISTS(SELECT 1 FROM payment_events e WHERE e.payment_id=a.payment_id AND e.event_type='VOIDED')) p WHERE c.student_id=$1 AND (c.amount_cents>p.paid OR p.paid>c.amount_cents) ORDER BY c.created_at DESC,c.id`,[studentId]);
  const missing=await client.query('SELECT EXISTS(SELECT 1 FROM monthly_fees f WHERE f.student_id=$1 AND NOT EXISTS(SELECT 1 FROM charges c WHERE c.monthly_fee_id=f.id AND c.student_id=f.student_id)) AS missing',[studentId]);
  const payments=await client.query(`SELECT f.period_year AS "periodYear",f.period_month AS "periodMonth",p.paid_at AS "paidAt",p.method,a.amount_cents::text AS "amountCents" FROM payment_allocations a JOIN payments p ON p.id=a.payment_id JOIN charges c ON c.id=a.charge_id JOIN monthly_fees f ON f.id=c.monthly_fee_id WHERE a.student_id=$1 AND c.category='FEE' AND NOT EXISTS(SELECT 1 FROM payment_events e WHERE e.payment_id=p.id AND e.event_type='VOIDED') ORDER BY p.paid_at DESC,p.id DESC`,[studentId]);
  const inconsistent=missing.rows[0].missing||balances.rows.some(row=>row.inconsistent);const outstanding=balances.rows.reduce((sum,row)=>sum+BigInt(row.outstandingCents),0n);
  await client.query('COMMIT');return {profile:profile.rows[0],weekdays:weekdayRows.rows.map(row=>row.weekday),inconsistent,outstandingCents:outstanding.toString(),debts:balances.rows,feePayments:payments.rows};
 }catch(e){await client.query('ROLLBACK');throw e;}finally{client.release();}
}
export async function updateAttendanceDays(pool,{actorToken,studentId,weekdays,expectedWeekdays}={}){
 validateIdentity(actorToken,studentId);const next=days(weekdays),expected=days(expectedWeekdays,true);const client=await pool.connect();
 try{await client.query('BEGIN');await authorize(client,actorToken);const student=await client.query('SELECT user_id FROM student_profiles WHERE user_id=$1 FOR UPDATE',[studentId]);if(!student.rowCount)throw fail('NOT_FOUND','Alumna inexistente');
  const current=(await client.query('SELECT weekday FROM student_attendance_days WHERE student_id=$1 ORDER BY weekday',[studentId])).rows.map(row=>row.weekday);
  if(JSON.stringify(current)!==JSON.stringify(expected))throw fail('STALE','Los días cambiaron; actualizá la ficha.');
  await client.query('DELETE FROM student_attendance_days WHERE student_id=$1',[studentId]);await client.query('INSERT INTO student_attendance_days(student_id,weekday) SELECT $1,day FROM unnest($2::smallint[]) AS day',[studentId,next]);
  await client.query('COMMIT');return {weekdays:next};
 }catch(e){await client.query('ROLLBACK');throw e;}finally{client.release();}
}
