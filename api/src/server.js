import express from 'express';
import cors from 'cors';
import db from './db.js';
import { login, authenticateToken } from './auth.js';

const app = express();
app.use(cors());
app.use(express.json());

app.get('/health', (req, res) => {
    res.json({status:'OK', timestamp:new Date().toISOString()});
});

app.post('/login', login);

app.get('/me', authenticateToken, (req,res) => {
    res.json({ user: req.user });
});

app.get('/items', authenticateToken, async (req, res) => {
  try {
    const [items] = await db.query('SELECT * FROM items ORDER BY created_at DESC');
    res.json(items);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to fetch items' });
  }
});

app.post('/items', authenticateToken, async (req, res) => {
    const {name, status} = req.body;
    if (!name) {
        return res.status(400).json({ error: 'Item name is required' });
    }
    try {
        const [result] = await db.execute(
        'INSERT INTO items (name, status) VALUES (?, ?)',
        [name, status || 'pending']
        );
        res.status(201).json({ id: result.insertId, name, status: status || 'pending' });
    } catch (error) {
        res.status(500).json({ error: 'Failed to create item' });
    }
    });

app.put('/items/:id', authenticateToken, async (req, res) => {
  const { id } = req.params;
  const { name, status } = req.body;
  
  if (!name && !status) {
    return res.status(400).json({ error: 'At least one field (name or status) is required to update' });
  }
  
  try {
    const [existing] = await db.execute('SELECT * FROM items WHERE id = ?', [id]);
    if (existing.length === 0) {
      return res.status(404).json({ error: 'Item not found' });
    }

    const updatedName = name !== undefined ? name : existing[0].name;
    const updatedStatus = status !== undefined ? status : existing[0].status;

    await db.execute(
      'UPDATE items SET name = ?, status = ? WHERE id = ?',
      [updatedName, updatedStatus, id]
    );
    res.json({ id: parseInt(id), name: updatedName, status: updatedStatus });
  } catch (error) {
    res.status(500).json({ error: 'Failed to update item' });
  }
});

app.delete('/items/:id', authenticateToken, async (req, res) => {
  const { id } = req.params;
  try {
    const [existing] = await db.execute('SELECT * FROM items WHERE id = ?', [id]);
    if (existing.length === 0) {
      return res.status(404).json({ error: 'Item not found' });
    }

    await db.execute('DELETE FROM items WHERE id = ?', [id]);
    res.json({ message: 'Item deleted successfully', id: parseInt(id) });
  } catch (error) {
    res.status(500).json({ error: 'Failed to delete item' });
  }
});

export default app;
