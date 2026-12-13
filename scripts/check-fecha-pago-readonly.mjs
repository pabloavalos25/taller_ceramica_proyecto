import {createHash} from 'node:crypto';
import {readFile,readdir} from 'node:fs/promises';
import pg from 'pg';
const url=process.env.PAGO_DATABASE_URL?.match(/postgres(?:ql)?:\/\/[^\s'"`]+/)?.[0];
const sha=value=>createHash('sha256').update(value).digest('hex');
let client;
try{
 if(!url||!/^postgres(?:ql)?:\/\//.test(url))throw new Error('conexión inválida');
 client=new pg.Client({connectionString:url,connectionTimeoutMillis:10000});await client.connect();
 await client.query('BEGIN READ ONLY');
 const dir=new URL('../db/migrations/',import.meta.url);
 const names=(await readdir(dir)).filter(n=>/^\d{3}_.*\.sql$/.test(n)&&n<'033_payment_effective_date.sql').sort();
 const rows=(await client.query('SELECT name,checksum FROM schema_migrations ORDER BY name')).rows;
 const mismatches=[];
 for(let i=0;i<names.length;i++)if(rows[i]?.name!==names[i]||rows[i]?.checksum!==sha(await readFile(new URL(names[i],dir),'utf8')))mismatches.push(names[i]);
 const status=(await client.query("SELECT to_regclass('public.payment_fee_recalculations') IS NOT NULL AS audit_present, EXISTS(SELECT 1 FROM pg_constraint WHERE conname='fee_tier_events_charge_id_new_cents_key' AND conrelid='public.fee_tier_events'::regclass) AS old_constraint")).rows[0];
 const counts=(await client.query('SELECT (SELECT count(*)::int FROM users) AS users,(SELECT count(*)::int FROM student_profiles) AS students,(SELECT count(*)::int FROM payments) AS payments,(SELECT count(*)::int FROM charges) AS charges')).rows[0];
 await client.query('ROLLBACK');
 console.log(JSON.stringify({migrations:rows.length,expected:names.length,mismatches,status,counts}));
 if(rows.length!==32||names.length!==32||mismatches.length||status.audit_present||!status.old_constraint)process.exitCode=1;
}catch(error){console.error(`No se pudo verificar la conexión. Código: ${/^[A-Za-z0-9_]{1,30}$/.test(String(error?.code||''))?error.code:'NO_DISPONIBLE'}`);process.exitCode=1;}
finally{if(client)await client.end().catch(()=>{});}
