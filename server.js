require('dotenv').config();
const express = require('express');
const cors = require('cors');
const jwt = require('jsonwebtoken');

const app = express();
const PORT = process.env.PORT || 3000;
const SECRET = process.env.JWT_SECRET || 'change_this_in_production';

// Middleware
app.use(cors());
app.use(express.json());

// In‑memory storage (upgrade to MongoDB later)
const users = {};        // userId -> { created, games: [] }
const games = {};        // userId -> array of game objects

// ========== JWT MIDDLEWARE ==========
function authenticateToken(req, res, next) {
    const authHeader = req.headers['authorization'];
    const token = authHeader && authHeader.split(' ')[1];
    if (!token) return res.status(401).json({ error: 'No token provided' });
    jwt.verify(token, SECRET, (err, user) => {
        if (err) return res.status(403).json({ error: 'Invalid token' });
        req.user = user;
        next();
    });
}

// ========== API ENDPOINTS ==========

// POST /api/login – returns JWT
app.post('/api/login', (req, res) => {
    const { userId } = req.body;
    if (!userId) return res.status(400).json({ error: 'userId required' });
    const token = jwt.sign({ userId }, SECRET, { expiresIn: '7d' });
    res.json({ token });
});

// POST /api/users – create a new user
app.post('/api/users', (req, res) => {
    const { userId } = req.body;
    if (!userId) return res.status(400).json({ error: 'userId required' });
    if (!users[userId]) {
        users[userId] = { created: new Date() };
        games[userId] = [];
    }
    res.json({ success: true, message: `User ${userId} created/updated` });
});

// POST /api/games – add a game result (protected)
app.post('/api/games', authenticateToken, (req, res) => {
    const { user_id, actual, predicted, leaf_count } = req.body;
    // Ensure the token's userId matches the user_id in body (optional but recommended)
    if (req.user.userId !== user_id) {
        return res.status(403).json({ error: 'Token does not match user' });
    }
    if (!user_id || actual === undefined) {
        return res.status(400).json({ error: 'Missing required fields' });
    }
    if (!games[user_id]) games[user_id] = [];
    games[user_id].push({
        actual: parseInt(actual),
        predicted: predicted !== undefined ? parseInt(predicted) : null,
        leaf_count: leaf_count || 5,
        timestamp: new Date().toISOString()
    });
    res.json({ success: true, message: 'Game recorded' });
});

// GET /api/predict/:userId – get AI prediction (Bayesian model)
app.get('/api/predict/:userId', (req, res) => {
    const { userId } = req.params;
    const userGames = games[userId] || [];
    const history = userGames.map(g => g.actual);
    
    // Simple Bayesian model (Dirichlet prior)
    const counts = [1, 1, 1, 1, 1]; // Laplace smoothing
    history.forEach(leaf => counts[leaf - 1]++);
    const total = counts.reduce((a, b) => a + b, 0);
    const probs = counts.map(c => c / total);
    
    const maxProb = Math.max(...probs);
    const candidates = [];
    probs.forEach((p, i) => { if (p === maxProb) candidates.push(i + 1); });
    const prediction = candidates[Math.floor(Math.random() * candidates.length)];
    const confidence = probs[prediction - 1] * 100;
    
    // Dummy stats (replace with real entropy/variance later)
    const stats = {
        entropy: 0.5,
        variance: 0.02,
        most_common: prediction,
        pattern: null
    };
    
    res.json({
        success: true,
        prediction,
        confidence,
        probabilities: probs,
        stats
    });
});

// GET /api/simulate – run 10,000 rounds simulation (simple random)
app.get('/api/simulate', (req, res) => {
    const { userId, rounds = 10000 } = req.query;
    const userGames = games[userId] || [];
    const history = userGames.map(g => g.actual);
    let correct = 0;
    for (let i = 0; i < rounds; i++) {
        // For simulation, we just use random (or you could use the model)
        const pred = Math.floor(Math.random() * 5) + 1;
        const actual = Math.floor(Math.random() * 5) + 1;
        if (pred === actual) correct++;
        history.push(actual); // not really used, but kept for consistency
    }
    const accuracy = correct / rounds;
    res.json({ success: true, accuracy });
});

// Start the server
app.listen(PORT, () => {
    console.log(`🔥 FK+ ULTIMATE backend running on http://localhost:${PORT}`);
    console.log(`   Endpoints:`);
    console.log(`   POST  /api/login`);
    console.log(`   POST  /api/users`);
    console.log(`   POST  /api/games  (protected)`);
    console.log(`   GET   /api/predict/:userId`);
    console.log(`   GET   /api/simulate`);
});
app.get('/', (req, res) => {
  res.send('Server is running');
});

app.post('/api/login', (req, res) => {
  res.json({
    success: true,
    userId: "frog_master",
    token: "demo-token"
  });
});
