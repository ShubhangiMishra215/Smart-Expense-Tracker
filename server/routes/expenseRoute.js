import express from 'express';
import { createExpense, deleteExpense, getExpenseById, getExpenses, parseExpenseTextController, updateExpense } from '../controllers/expenseController.js';
import { authenticate } from '../middleware/auth.js';
import { aiDailyLimiter, aiLimiter } from '../middleware/rateLimiter.js';
const expenseRouter = express.Router();

expenseRouter.use(authenticate)

expenseRouter.post('/', createExpense);
expenseRouter.get('/',aiDailyLimiter, getExpenses);

expenseRouter.post('/parse', aiLimiter,aiDailyLimiter, parseExpenseTextController);

expenseRouter.get('/:id', getExpenseById);
expenseRouter.patch('/:id', updateExpense);
expenseRouter.delete('/:id', deleteExpense);


export default expenseRouter;