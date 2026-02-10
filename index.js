const express = require('express');
const crypto = require('crypto');
const fs = require('fs');
const path = require('path');
const stripe = require('stripe')(process.env.STRIPE_SECRET_KEY || 'sk_test_placeholder');

const app = express();
const PORT = process.env.PORT || 3000;
const DB_FILE = path.join(__dirname, 'checks.json');

app.use(express.json());
app.use(express.static('public'));

function loadDB() {
    try { return JSON.parse(fs.readFileSync(DB_FILE, 'utf8')); }
    catch { return { checks: [], revenue: 0 }; }
}
function saveDB(db) { fs.writeFileSync(DB_FILE, JSON.stringify(db, null, 2)); }

function scoreMeeting(agenda) {
    const text = agenda.toLowerCase();
    let score = 50;
    const wasteWords = ['status update', 'sync', 'alignment', 'touch base', 'circle back', 'brainstorm', 'discuss', 'talk about'];
    score -= wasteWords.filter(w => text.includes(w)).length * 8;
    const valueWords = ['decide', 'approve', 'review', 'sign', 'confirm', 'finalize', 'deadline', 'launch', 'commit'];
    score += valueWords.filter(w => text.includes(w)).length * 12;
    const wordCount = text.split(/\s+/).length;
    if (wordCount < 5) score -= 25;
    else if (wordCount > 30) score -= 5;
    if (text.includes('urgent') || text.includes('asap') || text.includes('today')) score += 10;
    if (text.includes('optional')) score -= 15;
    score = Math.max(0, Math.min(100, score));
    let verdict = 'Maybe...';
    if (score >= 80) verdict = 'Worth attending! 🎯';
    else if (score >= 60) verdict = 'Probably worth it ✅';
    else if (score >= 40) verdict = 'Proceed with caution ⚠️';
    else verdict = 'Skip it. ✂️';
    return { score, verdict, worthIt: score >= 50 };
}

app.post('/api/check', (req, res) => {
    const { agenda, email } = req.body;
    if (!agenda || !agenda.trim()) return res.status(400).json({ error: 'Agenda required' });
    
    const db = loadDB();
    const userChecks = db.checks.filter(c => c.email === email).length;
    const ipHash = crypto.createHash('md5').update(req.ip || 'unknown').digest('hex').slice(0, 8);
    const dailyChecks = db.checks.filter(c => c.ipHash === ipHash && 
        new Date(c.timestamp) > new Date(Date.now() - 24*60*60*1000)).length;
    
    if (dailyChecks >= 5 && userChecks < 10) {
        return res.status(429).json({ error: 'Daily limit reached. Upgrade to Pro.', upgradeUrl: '/pro' });
    }
    
    const result = scoreMeeting(agenda);
    db.checks.push({ timestamp: new Date().toISOString(), email: email || ipHash, ipHash, score: result.score, worthIt: result.worthIt });
    saveDB(db);
    
    res.json({ ...result, checksRemaining: 5 - dailyChecks, isPro: userChecks >= 10 });
});

app.post('/api/create-checkout', async (req, res) => {
    try {
        const session = await stripe.checkout.sessions.create({
            payment_method_types: ['card'],
            line_items: [{
                price_data: {
                    currency: 'usd',
                    product_data: { name: 'Meeting Cutter Pro' },
                    unit_amount: 999,
                },
                quantity: 1,
            }],
            mode: 'payment',
            success_url: '/?success=true',
            cancel_url: '/?canceled=true',
        });
        res.json({ url: session.url });
    } catch (e) {
        res.status(500).json({ error: e.message });
    }
});

app.get('/api/stats', (req, res) => {
    const db = loadDB();
    const worthIt = db.checks.filter(c => c.worthIt).length;
    res.json({ totalChecks: db.checks.length, worthItRate: db.checks.length ? (worthIt / db.checks.length * 100).toFixed(1) : 0, revenue: db.revenue, avgScore: db.checks.length ? Math.round(db.checks.reduce((a,b) => a + b.score, 0) / db.checks.length) : 0 });
});

app.listen(PORT, () => { console.log(`⚡️ Meeting Cutter v5 on port ${PORT}`); });
