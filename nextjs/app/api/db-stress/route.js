import { Pool } from 'pg'

const pool = new Pool({
  host: process.env.POSTGRES_HOST,
  database: process.env.POSTGRES_DB,
  user: process.env.POSTGRES_USER,
  password: process.env.POSTGRES_PASSWORD,
  port: 5432,
  max: 50,
})

export async function POST(request) {
  const { queries = 200, complexity = 'medium' } = await request.json()

  const startTime = Date.now()
  let success = 0
  let failed = 0
  const latencies = []

  const queryMap = {
    low: `SELECT pg_sleep(0.01), COUNT(*) FROM stress_log`,
    medium: `
      WITH series AS (SELECT generate_series(1, 10000) AS n)
      INSERT INTO stress_log (value, payload)
      SELECT n, repeat('x', 100) FROM series
      ON CONFLICT DO NOTHING
    `,
    high: `
      WITH series AS (SELECT generate_series(1, 50000) AS n)
      INSERT INTO stress_log (value, payload)
      SELECT n, md5(n::text) FROM series
      ON CONFLICT DO NOTHING;
      SELECT COUNT(*), AVG(value), STDDEV(value) FROM stress_log;
    `,
  }

  const sql = queryMap[complexity] || queryMap.medium

  async function runQuery() {
    const t0 = Date.now()
    const client = await pool.connect()
    try {
      await client.query(sql)
      success++
      latencies.push(Date.now() - t0)
    } catch {
      failed++
    } finally {
      client.release()
    }
  }

  await Promise.all(Array.from({ length: queries }, () => runQuery()))

  const totalTime = Date.now() - startTime
  const avgLatency = latencies.length
    ? Math.round(latencies.reduce((a, b) => a + b, 0) / latencies.length)
    : 0

  let rowCount = 0
  try {
    const client = await pool.connect()
    const res = await client.query('SELECT COUNT(*) FROM stress_log')
    rowCount = parseInt(res.rows[0].count)
    client.release()
  } catch {}

  return Response.json({
    success,
    failed,
    total: queries,
    totalTimeMs: totalTime,
    avgLatencyMs: avgLatency,
    complexity,
    rowCount,
  })
}
