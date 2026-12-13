import {createHash} from 'node:crypto';
import {readFile,readdir} from 'node:fs/promises';
import pg from 'pg';
const raw=process.env.PAGO_DATABASE_URL;
const url=raw?.match(/postgres(?:ql)?:\/\/[^\s'"`]+/)?.[0];
const hash=s=>createHash('sha256').update(s).digest('hex');
let client,began=false;
try{
 const backup=process.env.PAGO_BACKUP_HASH,production=process.env.PAGO_PRODUCTION_HASH;
 if(!url||!/^[A-F0-9]{64}$/.test(backup??'')||!/^[A-F0-9]{64}$/.test(production??'')||backup===production)throw Error('identidad');
 const host=new URL(url).hostname.toLowerCase().replace('-pooler.','.');
 if(hash(host).toUpperCase()!==backup)throw Error('identidad');
 const dir=new URL('../db/migrations/',import.meta.url);
 const names=(await readdir(dir)).filter(n=>/^\d{3}_.*\.sql$/.test(n)&&n<'033_payment_effective_date.sql').sort();
 const sql=await readFile(new URL('033_payment_effective_date.sql',dir),'utf8');
 if(names.length!==32||hash(sql)!=='dc8e632f242c9685c9124c6df04809922feef3b78a239644d747d9b7f3bd1082')throw Error('migración');
 client=new pg.Client({connectionString:url,connectionTimeoutMillis:10000});await client.connect();await client.query('BEGIN');began=true;
 const rows=(await client.query('SELECT name,checksum FROM schema_migrations ORDER BY name')).rows;
 if(rows.length!==32)throw Error('migraciones anteriores');
 for(let i=0;i<names.length;i++)if(rows[i].name!==names[i]||rows[i].checksum!==hash(await readFile(new URL(names[i],dir),'utf8')))throw Error('migraciones anteriores');
 const counts=(await client.query('SELECT (SELECT count(*)::int FROM users) AS users,(SELECT count(*)::int FROM student_profiles) AS students,(SELECT count(*)::int FROM payments) AS payments,(SELECT count(*)::int FROM charges) AS charges')).rows[0];
 if(counts.users!==49||counts.students!==43||counts.payments!==41||counts.charges!==173)throw Error('recuentos');
 await client.query(sql);
 const fixture=(await client.query('SELECT (SELECT id FROM payments LIMIT 1) AS payment_id,(SELECT id FROM charges LIMIT 1) AS charge_id')).rows[0];
 if(!fixture.payment_id||!fixture.charge_id)throw Error('datos de ensayo');
 await client.query('INSERT INTO payment_fee_recalculations(payment_id,charge_id,previous_cents,new_cents) VALUES ($1,$2,500,400)',[fixture.payment_id,fixture.charge_id]);
 const inserted=(await client.query('SELECT count(*)::int AS n FROM payment_fee_recalculations WHERE payment_id=$1 AND charge_id=$2',[fixture.payment_id,fixture.charge_id])).rows[0].n;
 const constraint=(await client.query("SELECT EXISTS(SELECT 1 FROM pg_constraint WHERE conname='fee_tier_events_charge_id_new_cents_key' AND conrelid='public.fee_tier_events'::regclass) AS exists")).rows[0].exists;
 if(inserted!==1||constraint)throw Error('auditoría');
 await client.query('ROLLBACK');began=false;
 const restored=(await client.query("SELECT to_regclass('public.payment_fee_recalculations') IS NULL AS absent, EXISTS(SELECT 1 FROM pg_constraint WHERE conname='fee_tier_events_charge_id_new_cents_key' AND conrelid='public.fee_tier_events'::regclass) AS original")).rows[0];
 if(!restored.absent||!restored.original)throw Error('reversión');
 console.log('Ensayo correcto: auditoría y restricción comprobadas; transacción revertida y esquema original verificado.');
}catch(error){if(began)await client.query('ROLLBACK').catch(()=>{});console.error(`No se completó el ensayo; se solicitó reversión. Código: ${/^[A-Za-z0-9_]{1,30}$/.test(String(error?.code||''))?error.code:'NO_DISPONIBLE'}`);process.exitCode=1;}
finally{if(client)await client.end().catch(()=>{});}
