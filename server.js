const express = require('express');
const session = require('express-session');
const bcrypt = require('bcrypt');
const sqlite3 = require('sqlite3').verbose();
const bodyParser = require('body-parser');
const path = require('path');

const app = express();
const PORT = 3000;

// Middleware
app.use(bodyParser.urlencoded({ extended: true }));
app.use(bodyParser.json());
app.use(express.static('public'));
app.use(session({
  secret: 'your-secret-key-change-in-production',
  resave: false,
  saveUninitialized: false,
  cookie: { secure: false } // Set to true in production with HTTPS
}));

// Database setup
const db = new sqlite3.Database('users.db');

// Initialize database tables
db.serialize(() => {
  // Users table
  db.run(`CREATE TABLE IF NOT EXISTS users (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    email TEXT UNIQUE NOT NULL,
    password TEXT NOT NULL,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
  )`);

  // User responses table (for fixed questions)
  db.run(`CREATE TABLE IF NOT EXISTS user_responses (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER,
    pet_name TEXT,
    birth_city TEXT,
    favorite_color TEXT,
    mothers_name TEXT,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (user_id) REFERENCES users (id)
  )`);

  // Custom questions table (for user-defined questions)
  db.run(`CREATE TABLE IF NOT EXISTS custom_questions (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER,
    question TEXT NOT NULL,
    answer TEXT NOT NULL,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (user_id) REFERENCES users (id)
  )`);

  // Migration: Check for existing data and migrate to new structure
  db.all(`PRAGMA table_info(user_responses)`, (err, rows) => {
    if (err) {
      console.log('Error checking table structure:', err);
      return;
    }
    
    const columnNames = rows.map(row => row.name);
    
    // Check and add mothers_name column if it doesn't exist
    if (!columnNames.includes('mothers_name')) {
      db.run(`ALTER TABLE user_responses ADD COLUMN mothers_name TEXT`, (err) => {
        if (err) {
          console.log('Error adding mothers_name column:', err.message);
        } else {
          console.log('✅ Successfully added mothers_name column to existing database');
        }
      });
    } else {
      console.log('✅ mothers_name column already exists');
    }
    
    // Migrate existing custom questions to new table structure
    if (columnNames.includes('custom_question') && columnNames.includes('custom_answer')) {
      console.log('🔄 Migrating existing custom questions to new table structure...');
      
      db.all(`SELECT user_id, custom_question, custom_answer FROM user_responses 
              WHERE custom_question IS NOT NULL AND custom_answer IS NOT NULL`, (err, rows) => {
        if (err) {
          console.log('Error reading existing custom questions:', err);
          return;
        }
        
        if (rows.length > 0) {
          rows.forEach(row => {
            db.run(`INSERT INTO custom_questions (user_id, question, answer) VALUES (?, ?, ?)`,
              [row.user_id, row.custom_question, row.custom_answer], (err) => {
                if (err) {
                  console.log('Error migrating custom question:', err);
                }
              });
          });
          console.log(`✅ Migrated ${rows.length} custom questions to new table`);
        }
        
        // Remove old columns after migration
        setTimeout(() => {
          db.run(`ALTER TABLE user_responses DROP COLUMN custom_question`, (err) => {
            if (err && !err.message.includes('no such column')) {
              console.log('Note: Could not remove custom_question column (SQLite limitation)');
            }
          });
          db.run(`ALTER TABLE user_responses DROP COLUMN custom_answer`, (err) => {
            if (err && !err.message.includes('no such column')) {
              console.log('Note: Could not remove custom_answer column (SQLite limitation)');
            }
          });
        }, 1000);
      });
    }
  });
});

// Routes
app.get('/', (req, res) => {
  if (req.session.userId) {
    res.redirect('/dashboard');
  } else {
    res.sendFile(path.join(__dirname, 'public', 'login.html'));
  }
});

app.get('/register', (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'register.html'));
});

app.get('/dashboard', (req, res) => {
  if (!req.session.userId) {
    res.redirect('/');
    return;
  }
  res.sendFile(path.join(__dirname, 'public', 'dashboard.html'));
});

app.get('/questions', (req, res) => {
  if (!req.session.userId) {
    res.redirect('/');
    return;
  }
  res.sendFile(path.join(__dirname, 'public', 'questions.html'));
});

// API Routes
app.post('/api/register', async (req, res) => {
  const { email, password } = req.body;
  
  if (!email || !password) {
    return res.status(400).json({ error: 'Email and password are required' });
  }

  try {
    const hashedPassword = await bcrypt.hash(password, 10);
    
    db.run('INSERT INTO users (email, password) VALUES (?, ?)', [email, hashedPassword], function(err) {
      if (err) {
        if (err.message.includes('UNIQUE constraint failed')) {
          return res.status(400).json({ error: 'Email already exists' });
        }
        return res.status(500).json({ error: 'Database error' });
      }
      res.json({ message: 'User registered successfully' });
    });
  } catch (error) {
    res.status(500).json({ error: 'Server error' });
  }
});

app.post('/api/login', (req, res) => {
  const { email, password } = req.body;
  
  if (!email || !password) {
    return res.status(400).json({ error: 'Email and password are required' });
  }

  db.get('SELECT * FROM users WHERE email = ?', [email], async (err, user) => {
    if (err) {
      return res.status(500).json({ error: 'Database error' });
    }
    
    if (!user) {
      return res.status(401).json({ error: 'Invalid credentials' });
    }

    try {
      const isValidPassword = await bcrypt.compare(password, user.password);
      if (!isValidPassword) {
        return res.status(401).json({ error: 'Invalid credentials' });
      }

      req.session.userId = user.id;
      req.session.email = user.email;
      res.json({ message: 'Login successful' });
    } catch (error) {
      res.status(500).json({ error: 'Server error' });
    }
  });
});

app.get('/api/user-responses', (req, res) => {
  if (!req.session.userId) {
    return res.status(401).json({ error: 'Not authenticated' });
  }

  // Get basic responses
  db.get('SELECT * FROM user_responses WHERE user_id = ? ORDER BY created_at DESC LIMIT 1', 
    [req.session.userId], (err, response) => {
    if (err) {
      return res.status(500).json({ error: 'Database error' });
    }
    
    // Get custom questions
    db.all('SELECT * FROM custom_questions WHERE user_id = ? ORDER BY created_at ASC', 
      [req.session.userId], (err, customQuestions) => {
      if (err) {
        return res.status(500).json({ error: 'Database error' });
      }
      
      const result = response || {};
      result.custom_questions = customQuestions || [];
      res.json(result);
    });
  });
});

app.post('/api/save-responses', (req, res) => {
  if (!req.session.userId) {
    return res.status(401).json({ error: 'Not authenticated' });
  }

  const { petName, birthCity, favoriteColor, mothersName, customQuestions } = req.body;
  
  if (!petName || !birthCity || !favoriteColor || !mothersName) {
    return res.status(400).json({ error: 'Basic fields are required' });
  }

  if (!customQuestions || !Array.isArray(customQuestions) || customQuestions.length === 0) {
    return res.status(400).json({ error: 'At least one custom question is required' });
  }

  // Validate custom questions
  for (const cq of customQuestions) {
    if (!cq.question || !cq.answer) {
      return res.status(400).json({ error: 'All custom questions must have both question and answer' });
    }
  }

  db.serialize(() => {
    // Clear existing responses for this user
    db.run('DELETE FROM user_responses WHERE user_id = ?', [req.session.userId]);
    db.run('DELETE FROM custom_questions WHERE user_id = ?', [req.session.userId]);

    // Insert basic responses
    db.run('INSERT INTO user_responses (user_id, pet_name, birth_city, favorite_color, mothers_name) VALUES (?, ?, ?, ?, ?)',
      [req.session.userId, petName, birthCity, favoriteColor, mothersName], function(err) {
      if (err) {
        return res.status(500).json({ error: 'Database error saving basic responses' });
      }
    });

    // Insert custom questions
    const stmt = db.prepare('INSERT INTO custom_questions (user_id, question, answer) VALUES (?, ?, ?)');
    customQuestions.forEach(cq => {
      stmt.run([req.session.userId, cq.question, cq.answer]);
    });
    stmt.finalize();

    res.json({ message: 'Responses saved successfully' });
  });
});

app.post('/api/logout', (req, res) => {
  req.session.destroy((err) => {
    if (err) {
      return res.status(500).json({ error: 'Could not log out' });
    }
    res.json({ message: 'Logged out successfully' });
  });
});

app.listen(PORT, () => {
  console.log(`Server running on http://localhost:${PORT}`);
});
