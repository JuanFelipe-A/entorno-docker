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
  const { queries = 100, concurrency = 20 } = await request.json()
  const startTime = Date.now()
  let success = 0
  let failed = 0
  const latencies = []

  const sql = `
    SELECT
      c.name AS categoria,
      COUNT(*) AS total_filas,
      AVG(s.value) AS promedio,
      STDDEV(s.value) AS desviacion,
      MIN(s.value) AS minimo,
      MAX(s.value) AS maximo,
      SUM(LENGTH(s.payload)) AS bytes_totales
    FROM stress_log s
    JOIN stress_categories c ON s.category_id = c.id
    GROUP BY c.name
    ORDER BY total_filas DESC
  `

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

  for (let i = 0; i < queries; i += concurrency) {
    const batch = Math.min(concurrency, queries - i)
    await Promise.all(Array.from({ length: batch }, () => runQuery()))
  }

  const totalTime = Date.now() - startTime
  const avgLatency = latencies.length
    ? Math.round(latencies.reduce((a, b) => a + b, 0) / latencies.length)
    : 0
  const maxLatency = latencies.length ? Math.max(...latencies) : 0

  return Response.json({
    success, failed, total: queries,
    totalTimeMs: totalTime,
    avgLatencyMs: avgLatency,
    maxLatencyMs: maxLatency,
  })
}
