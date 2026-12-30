import express from 'express';
import { loginUser, registerUser, searchUserController } from '../controllers/userController.js';
import { authenticate } from '../middleware/auth.js';
import { loginLimiter, registerLimiter } from '../middleware/rateLimiter.js';

const userRouter = express.Router();

userRouter.post('/register', registerLimiter, registerUser);
userRouter.post('/login', loginLimiter, loginUser);
userRouter.get("/search", authenticate, searchUserController);

export default userRouter