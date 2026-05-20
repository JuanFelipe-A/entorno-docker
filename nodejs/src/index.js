const express = require('express');
const { Pool } = require('pg');

const app = express();
const PORT = 3000;

// Conexión a PostgreSQL usando variables de entorno
const pool = new Pool({
  host: process.env.POSTGRES_HOST || 'postgres',
  database: process.env.POSTGRES_DB,
  user: process.env.POSTGRES_USER,
  password: process.env.POSTGRES_PASSWORD,
  port: 5432,
});

// Endpoint de prueba
app.get('/status', (req, res) => {
  res.json({ status: 'ok', message: 'API funcionando', timestamp: new Date() });
});

// Endpoint que consulta la BD
app.get('/db', async (req, res) => {
  try {
    const result = await pool.query('SELECT NOW() as time, current_database() as db');
    res.json({ connected: true, data: result.rows[0] });
  } catch (err) {
    res.status(500).json({ connected: false, error: err.message });
  }
});

app.listen(PORT, () => {
  console.log(`API corriendo en puerto ${PORT}`);
});