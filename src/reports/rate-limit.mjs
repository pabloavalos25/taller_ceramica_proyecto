export async function allowReport(pool,userId){
 const r=await pool.query(`INSERT INTO report_rate_limit(user_id,attempts,window_started_at)
  VALUES ($1,1,now())
  ON CONFLICT (user_id) DO UPDATE SET
   attempts=CASE WHEN report_rate_limit.window_started_at<=now()-interval '1 hour' THEN 1 ELSE report_rate_limit.attempts+1 END,
   window_started_at=CASE WHEN report_rate_limit.window_started_at<=now()-interval '1 hour' THEN now() ELSE report_rate_limit.window_started_at END
  WHERE report_rate_limit.window_started_at<=now()-interval '1 hour' OR report_rate_limit.attempts<5
  RETURNING user_id`,[userId]);
 return r.rowCount===1;
}
