export async function POST(request) {
  const { requests = 100, concurrency = 10 } = await request.json()

  const target = process.env.NEXT_PUBLIC_TARGET_URL || 'http://nginx:80'
  const startTime = Date.now()
  let success = 0
  let failed = 0
  const latencies = []

  async function fireRequest() {
    const t0 = Date.now()
    try {
      await fetch(target, { signal: AbortSignal.timeout(5000) })
      success++
      latencies.push(Date.now() - t0)
    } catch {
      failed++
    }
  }

  for (let i = 0; i < requests; i += concurrency) {
    const batch = Math.min(concurrency, requests - i)
    await Promise.all(Array.from({ length: batch }, () => fireRequest()))
  }

  const totalTime = Date.now() - startTime
  const avgLatency = latencies.length
    ? Math.round(latencies.reduce((a, b) => a + b, 0) / latencies.length)
    : 0
  const maxLatency = latencies.length ? Math.max(...latencies) : 0

  return Response.json({
    success,
    failed,
    total: requests,
    totalTimeMs: totalTime,
    avgLatencyMs: avgLatency,
    maxLatencyMs: maxLatency,
    rps: Math.round((success / totalTime) * 1000),
  })
}
