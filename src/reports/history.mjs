export async function storeReport(pool,report){
 const r=await pool.query(`INSERT INTO report_history(user_id,report_id,report_type,section,subject,message,sender_name)
  VALUES ($1,$2,$3,$4,$5,$6,$7) ON CONFLICT (user_id,report_id) DO UPDATE SET report_id=EXCLUDED.report_id
  WHERE report_history.report_type=EXCLUDED.report_type AND report_history.section=EXCLUDED.section AND report_history.subject=EXCLUDED.subject AND report_history.message=EXCLUDED.message
  RETURNING sent_at IS NOT NULL AS sent,sender_name AS "senderName"`,[report.senderId,report.id,report.type,report.section,report.subject,report.message,report.senderName]);
 if(!r.rowCount)throw Error('El reporte no coincide con el intento anterior');
 return r.rows[0];
}
export async function markSent(pool,report){
 const r=await pool.query('UPDATE report_history SET sent_at=COALESCE(sent_at,now()) WHERE user_id=$1 AND report_id=$2 RETURNING report_id',[report.senderId,report.id]);
 if(!r.rowCount)throw Error('Reporte no disponible');
}
export async function listReports(pool,userId,offset=0){
 const r=await pool.query('SELECT report_id AS id,report_type AS type,section,subject,message,sent_at AS "sentAt" FROM report_history WHERE user_id=$1 AND sent_at IS NOT NULL ORDER BY sent_at DESC,report_id DESC LIMIT 51 OFFSET $2',[userId,offset]);
 return {items:r.rows.slice(0,50),hasMore:r.rowCount>50};
}
