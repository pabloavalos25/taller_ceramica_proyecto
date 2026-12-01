import { createHash } from 'node:crypto';
import { hashPassword } from './passwords.mjs';

const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
function tokenHash(token) {
  if (typeof token !== 'string' || !/^[A-Za-z0-9_-]{43}$/.test(token)) throw Object.assign(new Error('Operación no autorizada'), {code:'FORBIDDEN'});
  return createHash('sha256').update(token).digest('hex');
}
async function owner(client, token) {
  const result = await client.query("SELECT u.id FROM auth_sessions s JOIN users u ON u.id=s.user_id JOIN admin_profiles p ON p.user_id=u.id JOIN admin_owner o ON o.user_id=u.id WHERE s.token_hash=$1 AND s.revoked_at IS NULL AND s.expires_at>now() AND u.role='ADMIN' AND NOT u.must_change_password AND p.active AND p.access_level='PRINCIPAL' FOR SHARE OF s,u,p,o",[tokenHash(token)]);
  if (!result.rowCount) throw Object.assign(new Error('Operación no autorizada'),{code:'FORBIDDEN'});
  return result.rows[0].id;
}
export async function listPasswordResetAccounts(pool,{actorToken}) {
  const client=await pool.connect();
  try {
    await client.query('BEGIN');
    const actor=await owner(client,actorToken);
    const result=await client.query("SELECT u.id, COALESCE(s.full_name,p.display_name) AS name, u.email, COALESCE(s.active,p.active) AS active, p.access_level AS \"accessLevel\", CASE WHEN u.role='USER' THEN 'STUDENT' ELSE 'ADMIN' END AS kind FROM users u LEFT JOIN student_profiles s ON s.user_id=u.id LEFT JOIN admin_profiles p ON p.user_id=u.id WHERE u.id<>$1 AND ((u.role='USER' AND s.user_id IS NOT NULL) OR (u.role='ADMIN' AND p.user_id IS NOT NULL)) ORDER BY lower(COALESCE(s.full_name,p.display_name)),u.id",[actor]);
    await client.query('COMMIT'); return {items:result.rows};
  } catch(error) {await client.query('ROLLBACK');throw error;} finally {client.release();}
}
export async function resetAccountPassword(pool,{actorToken,targetId,temporaryPassword,reason}) {
  tokenHash(actorToken);
  if(typeof targetId!=='string'||!uuid.test(targetId)) throw new RangeError('Cuenta inválida');
  if(typeof reason!=='string'||!reason.trim()||reason.trim().length>500||(typeof temporaryPassword==='string'&&temporaryPassword&&reason.includes(temporaryPassword))) throw new RangeError('Motivo inválido');
  const client=await pool.connect();
  try {
    await client.query('BEGIN');
    const actor=await owner(client,actorToken);
    const identity=await client.query('SELECT email FROM users WHERE id=$1 AND id<>$2',[targetId,actor]);
    if(!identity.rowCount) throw new RangeError('Cuenta no disponible');
    const bucket=createHash('sha256').update(`account:${identity.rows[0].email.toLowerCase()}`).digest('hex');
    await client.query('INSERT INTO login_throttle(bucket) VALUES ($1) ON CONFLICT(bucket) DO UPDATE SET bucket=EXCLUDED.bucket',[bucket]);
    const target=await client.query("SELECT u.id FROM users u WHERE u.id=$1 AND u.id<>$2 AND u.email=$3 AND ((u.role='USER' AND EXISTS (SELECT 1 FROM student_profiles WHERE user_id=u.id)) OR (u.role='ADMIN' AND EXISTS (SELECT 1 FROM admin_profiles WHERE user_id=u.id))) FOR UPDATE OF u",[targetId,actor,identity.rows[0].email]);
    if(!target.rowCount) throw new RangeError('Cuenta no disponible');
    const hash=await hashPassword(temporaryPassword);
    await client.query('UPDATE users SET password_hash=$1,must_change_password=true WHERE id=$2',[hash,targetId]);
    await client.query('UPDATE auth_sessions SET revoked_at=COALESCE(revoked_at,now()) WHERE user_id=$1',[targetId]);
    await client.query('DELETE FROM password_change_throttle WHERE user_id=$1',[targetId]);
    await client.query('DELETE FROM login_throttle WHERE bucket=$1',[bucket]);
    await client.query('INSERT INTO password_reset_events(actor_id,target_id,reason) VALUES ($1,$2,$3)',[actor,targetId,reason.trim()]);
    await client.query('COMMIT');
  } catch(error) {await client.query('ROLLBACK');throw error;} finally {client.release();}
}
