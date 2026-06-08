const express = require('express');
const { Pool } = require('pg');
const cors = require('cors');
require('dotenv').config();
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');

const app = express();
app.use(cors());
app.use(express.json());

// Підключення до PostgreSQL (налаштування в .env файлі)
const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
});

// Ендпоінт: Отримати всі події
app.get('/api/events', async (req, res) => {
  try {
    const result = await pool.query('SELECT * FROM events ORDER BY date_time ASC');
    res.json(result.rows);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Помилка сервера при отриманні подій' });
  }
});

// Ендпоінт: Отримати місця для конкретної події
app.get('/api/events/:id/seats', async (req, res) => {
  const eventId = req.params.id;
  try {
    const result = await pool.query('SELECT * FROM seats WHERE event_id = $1 ORDER BY id ASC', [eventId]);
    res.json(result.rows);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Помилка сервера при отриманні місць' });
  }
});

// Ендпоінт: Купівля / Бронювання квитка (Транзакція)
app.post('/api/booking', async (req, res) => {
  const { userId, seatId } = req.body;

  const client = await pool.connect();
  try {
    await client.query('BEGIN');

    // 1. Перевіряємо, чи місце ще вільне
    const seatCheck = await client.query('SELECT status FROM seats WHERE id = $1 FOR UPDATE', [seatId]);
    
    if (seatCheck.rows.length === 0 || seatCheck.rows[0].status !== 'free') {
      await client.query('ROLLBACK');
      return res.status(400).json({ error: 'Це місце вже зайняте або не існує' });
    }

    // 2. Змінюємо статус місця на "sold"
    await client.query('UPDATE seats SET status = \'sold\' WHERE id = $1', [seatId]);

    // 3. Створюємо квиток і генеруємо фейковий QR-токен
    const qrToken = `QR-${Math.random().toString(36).substr(2, 9).toUpperCase()}`;
    const ticketResult = await client.query(
      'INSERT INTO tickets (user_id, seat_id, qr_code) VALUES ($1, $2, $3) RETURNING *',
      [userId, seatId, qrToken]
    );

    await client.query('COMMIT');
    res.status(201).json({ success: true, message: 'Квиток успішно куплено!', ticket: ticketResult.rows[0] });

  } catch (err) {
    await client.query('ROLLBACK');
    console.error(err);
    res.status(500).json({ error: 'Помилка при бронюванні' });
  } finally {
    client.release();
  }
});

// Ендпоінт: реєстрація
app.post('/api/auth/register', async (req, res) => {
  const { name, email, password } = req.body;

  try {
    // Перевіряємо, чи користувач вже існує
    const userCheck = await pool.query('SELECT * FROM users WHERE email = $1', [email]);
    if (userCheck.rows.length > 0) {
      return res.status(400).json({ error: 'Користувач з таким email вже існує' });
    }

    // Хешуємо пароль
    const salt = await bcrypt.genSalt(10);
    const passwordHash = await bcrypt.hash(password, salt);

    // Зберігаємо в базу даних
    const newUser = await pool.query(
      'INSERT INTO users (name, email, password_hash, role) VALUES ($1, $2, $3, \'client\') RETURNING id, name, email, role',
      [name, email, passwordHash]
    );

    // Генеруємо JWT токен
    const token = jwt.sign({ id: newUser.rows[0].id, role: newUser.rows[0].role }, process.env.JWT_SECRET, { expiresIn: '24h' });

    res.status(201).json({ success: true, token, user: newUser.rows[0] });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Помилка сервера при реєстрації' });
  }
});

// Ендпоінт: вхід
app.post('/api/auth/login', async (req, res) => {
  const { email, password } = req.body;

  try {
    // Шукаємо користувача за email
    const result = await pool.query('SELECT * FROM users WHERE email = $1', [email]);
    if (result.rows.length === 0) {
      return res.status(400).json({ error: 'Неправильний email або пароль' });
    }

    const user = result.rows[0];

    // Перевіряємо пароль
    const isMatch = await bcrypt.compare(password, user.password_hash);
    if (!isMatch) {
      return res.status(400).json({ error: 'Неправильний email або пароль' });
    }

    // Генеруємо токен
    const token = jwt.sign({ id: user.id, role: user.role }, process.env.JWT_SECRET, { expiresIn: '24h' });

    res.json({
      success: true,
      token,
      user: { id: user.id, name: user.name, email: user.email, role: user.role }
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Помилка сервера при вході' });
  }
});

// Ендпоінт: Отримати квитки конкретного користувача
app.get('/api/users/:id/tickets', async (req, res) => {
  const userId = req.params.id;
  try {
    // Робимо JOIN, щоб отримати назву події, дату, місце та ціну разом із квитком
    const queryText = `
      SELECT 
        t.id AS ticket_id,
        t.qr_code,
        t.booking_time,
        s.seat_number,
        s.price,
        e.title AS event_title,
        e.date_time AS event_date,
        e.location AS event_location
      FROM tickets t
      JOIN seats s ON t.seat_id = s.id
      JOIN events e ON s.event_id = e.id
      WHERE t.user_id = $1
      ORDER BY t.booking_time DESC
    `;
    const result = await pool.query(queryText, [userId]);
    res.json(result.rows);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Помилка сервера при отриманні квитків' });
  }
});

const PORT = process.env.PORT || 5000;
app.listen(PORT, () => console.log(`Сервер запущено на порту ${PORT}`));
