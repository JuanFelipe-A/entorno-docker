import { Pool } from 'pg'

const pool = new Pool({
  host: process.env.POSTGRES_HOST,
  database: process.env.POSTGRES_DB,
  user: process.env.POSTGRES_USER,
  password: process.env.POSTGRES_PASSWORD,
  port: 5432,
  max: 5,
})

export async function GET() {
  let pgStats = {}
  try {
    const client = await pool.connect()
    const [activity, tableSize, cacheHit] = await Promise.all([
      client.query(`
        SELECT count(*) as total_connections,
               sum(CASE WHEN state = 'active' THEN 1 ELSE 0 END) as active,
               sum(CASE WHEN state = 'idle' THEN 1 ELSE 0 END) as idle
        FROM pg_stat_activity
      `),
      client.query(`
        SELECT pg_size_pretty(pg_total_relation_size('stress_log')) as table_size,
               (SELECT reltuples::bigint FROM pg_class WHERE relname = 'stress_log') as est_rows
      `),
      client.query(`
        SELECT round(
          sum(heap_blks_hit) * 100.0 / NULLIF(sum(heap_blks_hit) + sum(heap_blks_read), 0), 2
        ) as cache_hit_ratio
        FROM pg_statio_user_tables
      `),
    ])
    pgStats = {
      totalConnections: parseInt(activity.rows[0].total_connections),
      activeConnections: parseInt(activity.rows[0].active),
      idleConnections: parseInt(activity.rows[0].idle),
      tableSize: tableSize.rows[0].table_size,
      estRows: parseInt(tableSize.rows[0].est_rows) || 0,
      cacheHitRatio: parseFloat(cacheHit.rows[0].cache_hit_ratio) || 0,
    }
    client.release()
  } catch (e) {
    pgStats = { error: e.message }
  }

  return Response.json({
    timestamp: Date.now(),
    postgres: pgStats,
  })
}
