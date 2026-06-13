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
  const { transactions = 20, holdMs = 3000 } = await request.json()
  const startTime = Date.now()
  let success = 0
  let failed = 0
  let lockWaits = 0
  const latencies = []

  async function runTransaction() {
    const t0 = Date.now()
    const client = await pool.connect()
    try {
      await client.query('BEGIN')
      await client.query(
        `SELECT id FROM stress_log WHERE id BETWEEN 1 AND 5 FOR UPDATE`
      )
      await client.query(`SELECT pg_sleep($1)`, [holdMs / 1000])
      await client.query(
        `UPDATE stress_log SET value = value + 1 WHERE id BETWEEN 1 AND 5`
      )
      await client.query('COMMIT')
      success++
      const elapsed = Date.now() - t0
      latencies.push(elapsed)
      if (elapsed > holdMs * 1.5) lockWaits++
    } catch {
      await client.query('ROLLBACK').catch(() => {})
      failed++
    } finally {
      client.release()
    }
  }

  await Promise.all(
    Array.from({ length: transactions }, () => runTransaction())
  )

  const totalTime = Date.now() - startTime
  const avgLatency = latencies.length
    ? Math.round(latencies.reduce((a, b) => a + b, 0) / latencies.length)
    : 0
  const maxLatency = latencies.length ? Math.max(...latencies) : 0

  return Response.json({
    success, failed, total: transactions,
    totalTimeMs: totalTime,
    avgLatencyMs: avgLatency,
    maxLatencyMs: maxLatency,
    lockWaits,
  })
}
