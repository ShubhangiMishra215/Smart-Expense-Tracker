# Smart Expense Tracker

A full-stack MERN application to manage personal expenses, scan receipts using AI, track budgets, automate recurring expenses, and split bills with friends.

🚀 **[View Live Demo](https://smart-expense-tracker-liard-pi.vercel.app)**

*Note: The backend runs on Render's free tier, so the first request may take a little longer due to server spin-up.*

![Overview](screenshots/overview.png)

## Features

- **Natural-language Expense Entry:** Add expenses using plain English. Google Gemini extracts the relevant expense details automatically.
- **AI Receipt Scanning:** Upload receipt images and automatically extract expense information.
- **Learned Categories:** Remembers user category corrections to improve future expense categorization.
- **Budget Management:** Set monthly spending limits for individual categories and receive threshold alerts.
- **Recurring Expenses:** Create weekly, monthly, and yearly recurring expense rules with pause and resume functionality.
- **Group Expense Splitting:** Split bills equally, track balances, record settlements, and generate suggested payments.
- **Spending Insights:** Explore category breakdowns, top expenses, weekly comparisons, and AI-generated monthly summaries.

## Screenshots

### AI Insights
![AI Insights](screenshots/ai-insights.png)

### Groups & Splits
![Groups](screenshots/groups.png)

### Budgets
![Budgets](screenshots/budgets.png)

## Architecture

The application follows a client-server architecture:

- **Frontend:** React application communicates with the backend through REST APIs.
- **Backend:** Express.js handles routing, authentication, validation, and business logic.
- **Database:** MongoDB stores user accounts, expenses, budgets, groups, and related data.
- **AI Integration:** Google Gemini powers natural-language expense parsing, receipt processing, and monthly insights.
- **File Storage:** Cloudinary handles receipt image storage.
- **Background Jobs:** node-cron manages recurring expense processing.

## Tech Stack

| Layer | Technologies |
| --- | --- |
| Frontend | React, Vite, Tailwind CSS, React Router, Axios |
| Backend | Node.js, Express.js, MongoDB, Mongoose, JWT |
| AI & Services | Google Gemini, Cloudinary, node-cron |
| Testing | Jest, Supertest, mongodb-memory-server |
| Deployment | Vercel (Frontend), Render (Backend) |

## Technical Highlights

- **Greedy Settlement Algorithm:** Generates optimized group settlement suggestions, settling balances in at most n−1 transactions.
- **Top-K Expenses:** Uses a min-heap to efficiently identify the highest expenses.
- **Financial Precision:** Performs split calculations using integer paise to avoid floating-point precision errors.
- **Reliable AI Integration:** Implements retry with exponential backoff and per-user rate limiting for AI requests.
- **Recurring Expense Automation:** Handles missed recurring cycles and prevents duplicate expense generation.

## Run Locally

### 1. Clone the Repository

```bash
git clone https://github.com/ShubhangiMishra215/Smart-Expense-Tracker.git
cd Smart-Expense-Tracker
```

### 2. Start the Backend

```bash
cd server
npm install
cp .env.example .env
```

Configure the required environment variables in the `.env` file, then run:

```bash
npm run dev
```

### 3. Start the Frontend

Open a second terminal from the project root:

```bash
cd client
npm install
cp .env.example .env
```

Configure the frontend environment variables and run:

```bash
npm run dev
```

The application should now be available at the local Vite development URL.

## Tests

```bash
cd server
npm test
```
