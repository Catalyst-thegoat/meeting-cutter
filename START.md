# Meeting Cutter ⚡️

## Quick Start

```bash
cd meeting-cutter
npm install
node index.js
```

App runs on http://localhost:3000

## Production Deployment

### Option 1: Railway (Recommended)
1. Push to GitHub
2. Connect repo to Railway
3. Set PORT env var
4. Domain: `meeting-cutter.up.railway.app`

### Option 2: Render
1. Push to GitHub  
2. Connect to Render (Web Service)
3. Build command: `npm install`
4. Start command: `node index.js`

### Option 3: Fly.io
```bash
fly launch
fly deploy
```

## Pricing Model

- Free tier: 5 checks
- $0.10 per check
- Stripe integration coming soon

## API

POST /api/check
```json
{
  "agenda": "Weekly sync to discuss Q3 goals",
  "email": "user@example.com"
}
```

Response:
```json
{
  "score": 35,
  "verdict": "Skip it. Send an email instead.",
  "worthIt": false,
  "checksRemaining": 4
}
```

## Stats

GET /api/stats - Returns usage statistics
