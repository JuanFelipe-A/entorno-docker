'use client'
import { useState, useEffect, useRef, useCallback } from 'react'

const HISTORY_MAX = 30

function MetricCard({ label, value, unit = '', color = '#1a1a2e', sub = '' }) {
  return (
    <div style={{
      background: '#0f1117',
      border: '1px solid #1e2130',
      borderRadius: 12,
      padding: '18px 22px',
      display: 'flex',
      flexDirection: 'column',
      gap: 4,
    }}>
      <span style={{ fontSize: 11, letterSpacing: '0.08em', color: '#4a4f6a', textTransform: 'uppercase' }}>{label}</span>
      <span style={{ fontSize: 28, fontWeight: 700, color, fontFamily: 'monospace', lineHeight: 1.1 }}>
        {value}<span style={{ fontSize: 14, fontWeight: 400, color: '#4a4f6a', marginLeft: 4 }}>{unit}</span>
      </span>
      {sub && <span style={{ fontSize: 12, color: '#4a4f6a' }}>{sub}</span>}
    </div>
  )
}

function MiniChart({ data, color = '#00e5a0', height = 60 }) {
  if (!data || data.length < 2) return (
    <div style={{ height, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
      <span style={{ fontSize: 12, color: '#2a2f4a' }}>esperando datos...</span>
    </div>
  )
  const max = Math.max(...data, 1)
  const pts = data.map((v, i) => {
    const x = (i / (data.length - 1)) * 100
    const y = height - (v / max) * (height - 4) - 2
    return `${x},${y}`
  }).join(' ')
  return (
    <svg viewBox={`0 0 100 ${height}`} preserveAspectRatio="none" style={{ width: '100%', height }}>
      <polyline points={pts} fill="none" stroke={color} strokeWidth="1.5" vectorEffect="non-scaling-stroke" />
      <polygon points={`0,${height} ${pts} 100,${height}`} fill={color} opacity="0.08" />
    </svg>
  )
}

function SliderRow({ label, value, min, max, step = 1, onChange }) {
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 10 }}>
      <span style={{ width: 160, fontSize: 13, color: '#8888aa' }}>{label}</span>
      <input type="range" min={min} max={max} step={step} value={value}
        onChange={e => onChange(Number(e.target.value))}
        style={{ flex: 1, accentColor: '#00e5a0' }} />
      <span style={{ width: 60, fontSize: 13, fontFamily: 'monospace', color: '#e0e0ff', textAlign: 'right' }}>
        {value}
      </span>
    </div>
  )
}

function LogLine({ entry }) {
  const colors = { http: '#00e5a0', db: '#7c6fff', query: '#facc15', lock: '#ff5c7c', error: '#ff5c7c' }
  const color = colors[entry.type] || '#aaa'
  return (
    <div style={{ display: 'flex', gap: 12, alignItems: 'baseline', fontSize: 12, fontFamily: 'monospace', padding: '3px 0', borderBottom: '1px solid #0d1020' }}>
      <span style={{ color: '#3a3f5a', minWidth: 60 }}>{entry.time}</span>
      <span style={{ color, minWidth: 40 }}>{entry.type.toUpperCase()}</span>
      <span style={{ color: '#c0c8e8' }}>{entry.msg}</span>
    </div>
  )
}

export default function Dashboard() {
  const [httpRequests, setHttpRequests] = useState(200)
  const [httpConcurrency, setHttpConcurrency] = useState(20)
  const [httpRunning, setHttpRunning] = useState(false)
  const [httpResult, setHttpResult] = useState(null)
  const [httpHistory, setHttpHistory] = useState([])

  const [dbQueries, setDbQueries] = useState(100)
  const [dbComplexity, setDbComplexity] = useState('medium')
  const [dbRunning, setDbRunning] = useState(false)
  const [dbResult, setDbResult] = useState(null)
  const [dbHistory, setDbHistory] = useState([])

  const [qfQueries, setQfQueries] = useState(100)
  const [qfConcurrency, setQfConcurrency] = useState(20)
  const [qfRunning, setQfRunning] = useState(false)
  const [qfResult, setQfResult] = useState(null)
  const [qfHistory, setQfHistory] = useState([])

  const [lcTransactions, setLcTransactions] = useState(10)
  const [lcHoldMs, setLcHoldMs] = useState(2000)
  const [lcRunning, setLcRunning] = useState(false)
  const [lcResult, setLcResult] = useState(null)

  const [metrics, setMetrics] = useState(null)
  const [connHistory, setConnHistory] = useState([])
  const [log, setLog] = useState([])
  const logRef = useRef(null)

  const addLog = useCallback((type, msg) => {
    const time = new Date().toLocaleTimeString('es-CO', { hour12: false })
    setLog(prev => [{ type, msg, time, id: Date.now() + Math.random() }, ...prev].slice(0, 80))
  }, [])

  useEffect(() => {
    const fetchMetrics = async () => {
      try {
        const res = await fetch('/api/metrics')
        const data = await res.json()
        setMetrics(data)
        if (data.postgres && !data.postgres.error) {
          setConnHistory(prev => [...prev, data.postgres.activeConnections || 0].slice(-HISTORY_MAX))
        }
      } catch {}
    }
    fetchMetrics()
    const interval = setInterval(fetchMetrics, 2000)
    return () => clearInterval(interval)
  }, [])

  const runHttpStress = async () => {
    setHttpRunning(true)
    addLog('http', `Iniciando ${httpRequests} peticiones (concurrencia: ${httpConcurrency})...`)
    try {
      const res = await fetch('/api/stress', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ requests: httpRequests, concurrency: httpConcurrency }),
      })
      const data = await res.json()
      setHttpResult(data)
      setHttpHistory(prev => [...prev, data.rps || 0].slice(-HISTORY_MAX))
      addLog('http', `OK ${data.success}/${data.total} - ${data.rps} req/s - avg ${data.avgLatencyMs}ms`)
    } catch (e) {
      addLog('error', `HTTP Flood fallo: ${e.message}`)
    }
    setHttpRunning(false)
  }

  const runDbStress = async () => {
    setDbRunning(true)
    addLog('db', `Insert Flood: ${dbQueries} queries [${dbComplexity}]`)
    try {
      const res = await fetch('/api/db-stress', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ queries: dbQueries, complexity: dbComplexity }),
      })
      const data = await res.json()
      setDbResult(data)
      setDbHistory(prev => [...prev, data.avgLatencyMs || 0].slice(-HISTORY_MAX))
      addLog('db', `OK ${data.success}/${data.total} - avg ${data.avgLatencyMs}ms - ${data.rowCount?.toLocaleString()} filas`)
    } catch (e) {
      addLog('error', `Insert Flood fallo: ${e.message}`)
    }
    setDbRunning(false)
  }

  const runQueryFlood = async () => {
    setQfRunning(true)
    addLog('query', `Query Flood: ${qfQueries} consultas JOIN+GROUP BY (concurrencia: ${qfConcurrency})`)
    try {
      const res = await fetch('/api/query-flood', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ queries: qfQueries, concurrency: qfConcurrency }),
      })
      const data = await res.json()
      setQfResult(data)
      setQfHistory(prev => [...prev, data.avgLatencyMs || 0].slice(-HISTORY_MAX))
      addLog('query', `OK ${data.success}/${data.total} - avg ${data.avgLatencyMs}ms - max ${data.maxLatencyMs}ms`)
    } catch (e) {
      addLog('error', `Query Flood fallo: ${e.message}`)
    }
    setQfRunning(false)
  }

  const runLockContention = async () => {
    setLcRunning(true)
    addLog('lock', `Lock Contention: ${lcTransactions} transacciones concurrentes (hold ${lcHoldMs}ms)`)
    try {
      const res = await fetch('/api/lock-contention', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ transactions: lcTransactions, holdMs: lcHoldMs }),
      })
      const data = await res.json()
      setLcResult(data)
      addLog('lock', `OK ${data.success}/${data.total} - avg ${data.avgLatencyMs}ms - ${data.lockWaits} en lock wait`)
    } catch (e) {
      addLog('error', `Lock Contention fallo: ${e.message}`)
    }
    setLcRunning(false)
  }

  const pg = metrics?.postgres || {}
  const anyRunning = httpRunning || dbRunning || qfRunning || lcRunning

  return (
    <div style={{ minHeight: '100vh', background: '#080a12', color: '#e0e0ff', fontFamily: '"IBM Plex Mono", "Fira Code", monospace', padding: 0 }}>
      <div style={{ borderBottom: '1px solid #1a1d2e', padding: '20px 40px', display: 'flex', alignItems: 'center', justifyContent: 'space-between', background: '#0a0c15' }}>
        <div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <div style={{ width: 10, height: 10, borderRadius: '50%', background: anyRunning ? '#ff5c7c' : '#00e5a0', boxShadow: `0 0 8px ${anyRunning ? '#ff5c7c' : '#00e5a0'}`, animation: anyRunning ? 'pulse 0.8s infinite' : 'none' }} />
            <span style={{ fontSize: 13, color: '#6a6f8a' }}>{anyRunning ? 'STRESS ACTIVO' : 'EN ESPERA'}</span>
          </div>
          <h1 style={{ margin: '4px 0 0', fontSize: 22, fontWeight: 700, letterSpacing: '-0.5px', color: '#ffffff' }}>
            Sistema Operativo - Monitor de Carga
          </h1>
          <p style={{ margin: 0, fontSize: 12, color: '#4a4f6a' }}>Docker - Ubuntu - PostgreSQL - Nginx</p>
        </div>
        <div style={{ textAlign: 'right', fontSize: 12, color: '#4a4f6a' }}>
          <div>Conexiones PG activas</div>
          <div style={{ fontSize: 28, fontWeight: 700, color: pg.activeConnections > 10 ? '#ff5c7c' : '#00e5a0', fontFamily: 'monospace' }}>
            {pg.activeConnections ?? '-'}
          </div>
        </div>
      </div>

      <div style={{ padding: '32px 40px', display: 'flex', flexDirection: 'column', gap: 32 }}>

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 14 }}>
          <MetricCard label="Conexiones totales" value={pg.totalConnections ?? '-'} color="#7c6fff" />
          <MetricCard label="Conexiones activas" value={pg.activeConnections ?? '-'} color={pg.activeConnections > 10 ? '#ff5c7c' : '#00e5a0'} />
          <MetricCard label="Cache hit ratio" value={pg.cacheHitRatio ?? '-'} unit="%" color="#facc15" />
          <MetricCard label="Filas en stress_log" value={pg.estRows?.toLocaleString() ?? '-'} sub={pg.tableSize} color="#00e5a0" />
        </div>

        <div style={{ background: '#0a0c15', border: '1px solid #1a1d2e', borderRadius: 12, padding: 20 }}>
          <div style={{ fontSize: 11, letterSpacing: '0.08em', color: '#4a4f6a', textTransform: 'uppercase', marginBottom: 10 }}>
            Conexiones activas PG - historial (30 puntos, cada 2s)
          </div>
          <MiniChart data={connHistory} color="#7c6fff" height={70} />
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 24 }}>
          <div style={{ background: '#0a0c15', border: '1px solid #1a1d2e', borderRadius: 14, padding: 24 }}>
            <div style={{ fontSize: 11, letterSpacing: '0.08em', color: '#00e5a0', textTransform: 'uppercase' }}>Mecanismo 1 - HTTP Flood</div>
            <div style={{ fontSize: 15, fontWeight: 600, marginTop: 2, marginBottom: 20 }}>Saturacion de peticiones a Next.js / Nginx</div>
            <SliderRow label="Nro peticiones" value={httpRequests} min={50} max={2000} step={50} onChange={setHttpRequests} />
            <SliderRow label="Concurrencia" value={httpConcurrency} min={1} max={100} step={5} onChange={setHttpConcurrency} />
            <button onClick={runHttpStress} disabled={httpRunning} style={{ width: '100%', padding: 12, marginTop: 8, marginBottom: 16, background: httpRunning ? '#1a1d2e' : '#00e5a0', color: httpRunning ? '#4a4f6a' : '#080a12', border: 'none', borderRadius: 8, fontWeight: 700, fontSize: 13, fontFamily: 'inherit', cursor: httpRunning ? 'not-allowed' : 'pointer' }}>
              {httpRunning ? 'Ejecutando...' : 'Lanzar HTTP Flood'}
            </button>
            {httpResult && (
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10, marginBottom: 14 }}>
                <MetricCard label="Exitosas" value={httpResult.success} color="#00e5a0" />
                <MetricCard label="Fallidas" value={httpResult.failed} color={httpResult.failed > 0 ? '#ff5c7c' : '#4a4f6a'} />
                <MetricCard label="Req/s" value={httpResult.rps} color="#facc15" />
                <MetricCard label="Latencia avg" value={httpResult.avgLatencyMs} unit="ms" color="#7c6fff" />
              </div>
            )}
            <div style={{ fontSize: 11, color: '#4a4f6a', marginBottom: 6, textTransform: 'uppercase' }}>Req/s historico</div>
            <MiniChart data={httpHistory} color="#00e5a0" height={50} />
          </div>

          <div style={{ background: '#0a0c15', border: '1px solid #1a1d2e', borderRadius: 14, padding: 24 }}>
            <div style={{ fontSize: 11, letterSpacing: '0.08em', color: '#7c6fff', textTransform: 'uppercase' }}>Mecanismo 3 - Insert Flood</div>
            <div style={{ fontSize: 15, fontWeight: 600, marginTop: 2, marginBottom: 20 }}>Escritura masiva (WAL) en PostgreSQL</div>
            <SliderRow label="Nro queries" value={dbQueries} min={10} max={500} step={10} onChange={setDbQueries} />
            <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 16 }}>
              <span style={{ width: 160, fontSize: 13, color: '#8888aa' }}>Complejidad</span>
              {['low', 'medium', 'high'].map(c => (
                <button key={c} onClick={() => setDbComplexity(c)} style={{ padding: '5px 16px', borderRadius: 6, border: `1px solid ${dbComplexity === c ? '#7c6fff' : '#1e2130'}`, background: dbComplexity === c ? '#7c6fff22' : 'transparent', color: dbComplexity === c ? '#7c6fff' : '#4a4f6a', fontFamily: 'inherit', fontSize: 12, cursor: 'pointer' }}>
                  {c}
                </button>
              ))}
            </div>
            <button onClick={runDbStress} disabled={dbRunning} style={{ width: '100%', padding: 12, marginBottom: 16, background: dbRunning ? '#1a1d2e' : '#7c6fff', color: dbRunning ? '#4a4f6a' : '#ffffff', border: 'none', borderRadius: 8, fontWeight: 700, fontSize: 13, fontFamily: 'inherit', cursor: dbRunning ? 'not-allowed' : 'pointer' }}>
              {dbRunning ? 'Ejecutando...' : 'Lanzar Insert Flood'}
            </button>
            {dbResult && (
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10, marginBottom: 14 }}>
                <MetricCard label="Exitosas" value={dbResult.success} color="#7c6fff" />
                <MetricCard label="Fallidas" value={dbResult.failed} color={dbResult.failed > 0 ? '#ff5c7c' : '#4a4f6a'} />
                <MetricCard label="Latencia avg" value={dbResult.avgLatencyMs} unit="ms" color="#facc15" />
                <MetricCard label="Total filas" value={dbResult.rowCount?.toLocaleString() ?? '-'} color="#00e5a0" />
              </div>
            )}
            <div style={{ fontSize: 11, color: '#4a4f6a', marginBottom: 6, textTransform: 'uppercase' }}>Latencia avg historica (ms)</div>
            <MiniChart data={dbHistory} color="#7c6fff" height={50} />
          </div>
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 24 }}>
          <div style={{ background: '#0a0c15', border: '1px solid #1a1d2e', borderRadius: 14, padding: 24 }}>
            <div style={{ fontSize: 11, letterSpacing: '0.08em', color: '#facc15', textTransform: 'uppercase' }}>Mecanismo 2 - Query Flood</div>
            <div style={{ fontSize: 15, fontWeight: 600, marginTop: 2, marginBottom: 20 }}>SELECT con JOIN + GROUP BY (CPU de postgres)</div>
            <SliderRow label="Nro consultas" value={qfQueries} min={10} max={500} step={10} onChange={setQfQueries} />
            <SliderRow label="Concurrencia" value={qfConcurrency} min={1} max={100} step={5} onChange={setQfConcurrency} />
            <button onClick={runQueryFlood} disabled={qfRunning} style={{ width: '100%', padding: 12, marginTop: 8, marginBottom: 16, background: qfRunning ? '#1a1d2e' : '#facc15', color: qfRunning ? '#4a4f6a' : '#1a1500', border: 'none', borderRadius: 8, fontWeight: 700, fontSize: 13, fontFamily: 'inherit', cursor: qfRunning ? 'not-allowed' : 'pointer' }}>
              {qfRunning ? 'Ejecutando...' : 'Lanzar Query Flood'}
            </button>
            {qfResult && (
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10, marginBottom: 14 }}>
                <MetricCard label="Exitosas" value={qfResult.success} color="#facc15" />
                <MetricCard label="Fallidas" value={qfResult.failed} color={qfResult.failed > 0 ? '#ff5c7c' : '#4a4f6a'} />
                <MetricCard label="Latencia avg" value={qfResult.avgLatencyMs} unit="ms" color="#7c6fff" />
                <MetricCard label="Latencia max" value={qfResult.maxLatencyMs} unit="ms" color="#ff5c7c" />
              </div>
            )}
            <div style={{ fontSize: 11, color: '#4a4f6a', marginBottom: 6, textTransform: 'uppercase' }}>Latencia avg historica (ms)</div>
            <MiniChart data={qfHistory} color="#facc15" height={50} />
            <p style={{ fontSize: 11, color: '#4a4f6a', marginTop: 12, lineHeight: 1.5 }}>
              Cada consulta hace JOIN entre stress_log y stress_categories y calcula
              COUNT, AVG, STDDEV, MIN, MAX y SUM. Visible como alto CPU en postgres.
            </p>
          </div>

          <div style={{ background: '#0a0c15', border: '1px solid #1a1d2e', borderRadius: 14, padding: 24 }}>
            <div style={{ fontSize: 11, letterSpacing: '0.08em', color: '#ff5c7c', textTransform: 'uppercase' }}>Mecanismo 4 - Lock Contention</div>
            <div style={{ fontSize: 15, fontWeight: 600, marginTop: 2, marginBottom: 20 }}>Transacciones concurrentes - bloqueos en pg_locks</div>
            <SliderRow label="Nro transacciones" value={lcTransactions} min={2} max={50} step={1} onChange={setLcTransactions} />
            <SliderRow label="Hold del lock (ms)" value={lcHoldMs} min={500} max={5000} step={500} onChange={setLcHoldMs} />
            <button onClick={runLockContention} disabled={lcRunning} style={{ width: '100%', padding: 12, marginTop: 8, marginBottom: 16, background: lcRunning ? '#1a1d2e' : '#ff5c7c', color: lcRunning ? '#4a4f6a' : '#1a0008', border: 'none', borderRadius: 8, fontWeight: 700, fontSize: 13, fontFamily: 'inherit', cursor: lcRunning ? 'not-allowed' : 'pointer' }}>
              {lcRunning ? 'Ejecutando...' : 'Lanzar Lock Contention'}
            </button>
            {lcResult && (
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10, marginBottom: 14 }}>
                <MetricCard label="Exitosas" value={lcResult.success} color="#00e5a0" />
                <MetricCard label="Fallidas" value={lcResult.failed} color={lcResult.failed > 0 ? '#ff5c7c' : '#4a4f6a'} />
                <MetricCard label="Latencia avg" value={lcResult.avgLatencyMs} unit="ms" color="#facc15" />
                <MetricCard label="En lock wait" value={lcResult.lockWaits} color="#ff5c7c" />
              </div>
            )}
            <p style={{ fontSize: 11, color: '#4a4f6a', marginTop: 12, lineHeight: 1.5 }}>
              Todas las transacciones intentan bloquear las filas 1-5 con SELECT FOR UPDATE
              simultaneamente. Las demas quedan en lock wait visible en pg_locks.
              Verificar en PgAdmin:
            </p>
            <code style={{ fontSize: 11, color: '#ff5c7c', wordBreak: 'break-all', display: 'block', marginTop: 6 }}>
              SELECT pid, relation::regclass, mode, granted FROM pg_locks WHERE NOT granted;
            </code>
          </div>
        </div>

        <div style={{ background: '#0a0c15', border: '1px solid #1a1d2e', borderRadius: 14, padding: 20 }}>
          <div style={{ fontSize: 11, letterSpacing: '0.08em', color: '#4a4f6a', textTransform: 'uppercase', marginBottom: 12 }}>Log de actividad</div>
          <div ref={logRef} style={{ maxHeight: 220, overflowY: 'auto' }}>
            {log.length === 0
              ? <span style={{ fontSize: 12, color: '#2a2f4a' }}>Sin actividad registrada aun...</span>
              : log.map(e => <LogLine key={e.id} entry={e} />)
            }
          </div>
        </div>

        <div style={{ background: '#0a0c15', border: '1px solid #1a1d2e', borderRadius: 14, padding: 24 }}>
          <div style={{ fontSize: 11, letterSpacing: '0.08em', color: '#facc15', textTransform: 'uppercase', marginBottom: 16 }}>Monitorear el SO mientras corre el stress</div>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 14 }}>
            {[
              { cmd: 'docker stats', desc: 'CPU/RAM/NET de todos los contenedores en tiempo real' },
              { cmd: 'vmstat 2 30', desc: 'Memoria virtual, swap y CPU cada 2s (30 muestras)' },
              { cmd: 'iostat -xz 2 10', desc: 'I/O de disco por dispositivo' },
              { cmd: 'SELECT pid, relation::regclass, mode, granted FROM pg_locks WHERE NOT granted;', desc: 'Bloqueos activos durante Lock Contention (PgAdmin)' },
            ].map((item, i) => (
              <div key={i} style={{ background: '#080a12', border: '1px solid #151825', borderRadius: 8, padding: '12px 14px' }}>
                <div style={{ fontSize: 11, color: '#4a4f6a', marginBottom: 6 }}>{item.desc}</div>
                <code style={{ fontSize: 11, color: '#00e5a0', wordBreak: 'break-all' }}>{item.cmd}</code>
              </div>
            ))}
          </div>
        </div>
      </div>

      <style>{`
        @keyframes pulse { 0%,100% { opacity:1 } 50% { opacity:0.4 } }
        ::-webkit-scrollbar { width: 4px; }
        ::-webkit-scrollbar-track { background: #0a0c15; }
        ::-webkit-scrollbar-thumb { background: #1e2130; border-radius: 2px; }
      `}</style>
    </div>
  )
}
