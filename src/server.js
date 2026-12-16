import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import os from 'node:os';
import pg from 'pg';

const { Pool } = pg;
const app = express();
const port = Number(process.env.PORT || 3000);

const allowedOrigins = (process.env.ALLOWED_ORIGINS || 'http://localhost:5173')
  .split(',')
  .map((origin) => origin.trim())
  .filter(Boolean);

app.use(cors({
  origin(origin, callback) {
    // Requests without an Origin header (for example curl/health checks) are allowed.
    if (!origin || allowedOrigins.includes(origin)) return callback(null, true);
    return callback(null, false);
  },
  methods: ['GET', 'POST', 'PATCH', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization']
}));
app.use(express.json());

const pool = new Pool({
  host: process.env.DB_HOST || 'localhost',
  port: Number(process.env.DB_PORT || 5432),
  user: process.env.DB_USER || 'taskhub',
  password: process.env.DB_PASSWORD,
  database: process.env.DB_NAME || 'taskhub'
});

async function initializeDatabase() {
  await pool.query(`
    CREATE TABLE IF NOT EXISTS tasks (
      id SERIAL PRIMARY KEY,
      title TEXT NOT NULL,
      completed BOOLEAN NOT NULL DEFAULT FALSE,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    )
  `);
}

app.get('/api/health', async (_req, res) => {
  try {
    await pool.query('SELECT 1');
    res.json({ status: 'ok', hostname: os.hostname() });
  } catch {
    res.status(503).json({ status: 'error', hostname: os.hostname() });
  }
});

app.get('/api/tasks', async (_req, res) => {
  try {
    const result = await pool.query(
      'SELECT id, title, completed, created_at FROM tasks ORDER BY id DESC'
    );
    res.json({ tasks: result.rows, hostname: os.hostname() });
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: 'Could not load tasks' });
  }
});

app.post('/api/tasks', async (req, res) => {
  const title = String(req.body?.title || '').trim();
  if (!title) return res.status(400).json({ error: 'Task title is required' });

  try {
    const result = await pool.query(
      'INSERT INTO tasks (title) VALUES ($1) RETURNING id, title, completed, created_at',
      [title]
    );
    res.status(201).json({ task: result.rows[0], hostname: os.hostname() });
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: 'Could not create task' });
  }
});

app.patch('/api/tasks/:id', async (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id < 1) return res.status(400).json({ error: 'Invalid task id' });
  const hasCompleted = typeof req.body?.completed === 'boolean';
  const hasTitle = typeof req.body?.title === 'string' && req.body.title.trim().length > 0;
  if (!hasCompleted && !hasTitle) {
    return res.status(400).json({ error: 'Provide a non-empty title or completed true/false' });
  }

  try {
    const result = hasTitle
      ? await pool.query(
          'UPDATE tasks SET title = $1 WHERE id = $2 RETURNING id, title, completed, created_at',
          [req.body.title.trim(), id]
        )
      : await pool.query(
          'UPDATE tasks SET completed = $1 WHERE id = $2 RETURNING id, title, completed, created_at',
          [req.body.completed, id]
        );
    if (!result.rowCount) return res.status(404).json({ error: 'Task not found' });
    res.json({ task: result.rows[0], hostname: os.hostname() });
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: 'Could not update task' });
  }
});

app.delete('/api/tasks/:id', async (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id < 1) return res.status(400).json({ error: 'Invalid task id' });

  try {
    const result = await pool.query('DELETE FROM tasks WHERE id = $1 RETURNING id', [id]);
    if (!result.rowCount) return res.status(404).json({ error: 'Task not found' });
    res.json({ message: 'Task deleted', hostname: os.hostname() });
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: 'Could not delete task' });
  }
});

const server = app.listen(port, async () => {
  try {
    await initializeDatabase();
    console.log(`TaskHub API listening on port ${port}`);
  } catch (error) {
    console.error('Database initialization failed:', error);
    process.exit(1);
  }
});

process.on('SIGTERM', async () => {
  server.close();
  await pool.end();
  process.exit(0);
});
