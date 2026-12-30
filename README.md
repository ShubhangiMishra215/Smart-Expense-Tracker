# Smart Expense Tracker

[![Tests](https://github.com/ShubhangiMishra215/Smart-Expense-Tracker/actions/workflows/test.yml/badge.svg)](https://github.com/ShubhangiMishra215/Smart-Expense-Tracker/actions/workflows/test.yml)

A full-stack MERN app to track expenses, scan receipts with AI, manage budgets, automate recurring expenses and split bills with friends.

🚀 **[Live Demo](https://smart-expense-tracker-liard-pi.vercel.app)**

_The backend runs on Render's free tier, so the first request may be slow while the server wakes up._

![Overview](screenshots/overview.png)

## Features

- **Natural-language entry:** Type an expense in plain English and Google Gemini extracts the details.
- **Receipt scanning:** Upload a receipt image and the expense is saved automatically.
- **Learned categories:** Category corrections are remembered for future entries.
- **Budgets:** Set monthly limits per category and get threshold alerts.
- **Recurring expenses:** Weekly, monthly and yearly rules with pause and resume.
- **Group splitting:** Split bills, track balances, record settlements and get suggested payments.
- **Monthly overview:** This month's total, expense count and a daily spending chart.
- **Insights:** Category breakdown, top expenses, weekly comparison and AI monthly summaries.

## Screenshots

### AI Insights

![AI Insights](screenshots/ai-insights.png)

### Groups & Splits

![Groups](screenshots/groups.png)

### Budgets

![Budgets](screenshots/budgets.png)

## Tech Stack

| Layer         | Technologies                                           |
| ------------- | ------------------------------------------------------ |
| Frontend      | React, Vite, Tailwind CSS, React Router, Axios         |
| Backend       | Node.js, Express.js, MongoDB, Mongoose, JWT            |
| AI & Services | Google Gemini, Cloudinary, node-cron                   |
| Testing & CI  | Jest, Supertest, mongodb-memory-server, GitHub Actions |
| Deployment    | Vercel (frontend), Render (backend)                    |

## Technical Highlights

- **Greedy debt settlement:** Matches the largest debtor with the largest creditor, settling a group in at most n−1 payments.
- **Top-K expenses:** A min-heap finds the K largest expenses in O(n log K).
- **Money precision:** Split and settlement math uses integer paise to avoid floating-point errors.
- **Resilient AI calls:** Retry with backoff, plus per-user rate limits and daily caps.
- **Recurring job:** Catches up on missed cycles and guards against duplicate expenses.

## Run Locally

```bash
git clone https://github.com/ShubhangiMishra215/Smart-Expense-Tracker.git
cd Smart-Expense-Tracker
```

**Backend**

```bash
cd server
npm install
cp .env.example .env   # fill in the values
npm run dev
```

**Frontend** (second terminal, from the project root)

```bash
cd client
npm install
cp .env.example .env
npm run dev
```

## Environment Variables

| File          | Variables                                                                                                                                       |
| ------------- | ----------------------------------------------------------------------------------------------------------------------------------------------- |
| `server/.env` | `MONGODB_URL`, `JWT_SECRET_KEY`, `PORT`, `CLIENT_URL`, `GEMINI_API_KEY`, `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET` |
| `client/.env` | `VITE_API_URL`                                                                                                                                  |

## Tests

```bash
cd server
npm test
```

## AI Evals

Small eval sets that check the real Gemini outputs against expected results. They are separate from `npm test`, which mocks Gemini.

| Eval             | Cases | What it checks                                                        |
| ---------------- | ----- | --------------------------------------------------------------------- |
| Text parsing     | 12    | Expense fields extracted from natural-language input                  |
| Receipt scanning | 6     | Amount, category, date and `dateAssumed`; rejects a non-receipt image |

The receipt set covers printed, blurry and handwritten receipts, missing dates and a sticky note.

Run from the `server` folder (needs `GEMINI_API_KEY`):

```bash
node evals/receiptEval.js
node evals/runParseEval.js
```

**Latest results** (28 December 2026)

- Text parsing: 12/12
- Receipt scanning: 6/6
