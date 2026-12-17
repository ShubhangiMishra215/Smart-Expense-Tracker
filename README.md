# Smart Expense Tracker

A full-stack MERN app to track expenses, scan receipts with AI, manage budgets and split group bills.

🚀 **[View Live Demo](https://smart-expense-tracker-liard-pi.vercel.app)**
*The backend runs on Render's free tier, so the first request may be slow.*

![Overview](screenshots/overview.png)

## Features

- **Natural-language entry:** type an expense in plain English and Gemini parses it
- **Receipt scanning:** upload a receipt image and the expense is saved automatically
- **Learned categories:** remembers your category corrections
- **Budgets:** monthly limits per category with alerts
- **Recurring expenses:** weekly, monthly and yearly rules, with pause and resume
- **Group splitting:** equal splits, balances, settlements and suggested payments
- **Insights:** category breakdown, top expenses, weekly comparison and AI monthly summary

## Screenshots

### AI Insights
![AI insights](screenshots/ai-insights.png)

### Groups & Splits
![Groups](screenshots/groups.png)

### Budgets
![Budgets](screenshots/budgets.png)

## Tech Stack

| Layer | Tools |
| --- | --- |
| Frontend | React, Vite, Tailwind CSS, React Router, Axios |
| Backend | Node.js, Express, MongoDB, Mongoose, JWT |
| Services | Google Gemini, Cloudinary, node-cron |
| Testing | Jest, Supertest, mongodb-memory-server |
| Deployment | Vercel (client), Render (server) |

## Technical Highlights

- **Settlement suggestions:** greedy algorithm that settles a group in at most n−1 payments
- **Top-K expenses:** min-heap
- **Money accuracy:** split calculations use integer paise to avoid floating-point errors
- **Reliable AI calls:** retry with backoff and per-user rate limits
- **Recurring jobs:** catches up on missed cycles and guards against duplicates

## Run Locally

```bash
git clone https://github.com/ShubhangiMishra215/Smart-Expense-Tracker.git
cd Smart-Expense-Tracker
```

**Server**

```bash
cd server
npm install
cp .env.example .env   # fill in your values
npm run dev
```

**Client** (in a second terminal, from the root)

```bash
cd client
npm install
cp .env.example .env
npm run dev
```

The app runs at http://localhost:5173.

## Tests

```bash
cd server
npm test
```
