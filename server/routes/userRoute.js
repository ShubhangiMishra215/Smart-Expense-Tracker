import express from 'express';
import { loginUser, registerUser, searchUserController } from '../controllers/userController.js';
import { authenticate } from '../middleware/auth.js';

const userRouter = express.Router();

userRouter.post('/register', registerUser);
userRouter.post('/login', loginUser);
userRouter.get("/search", authenticate, searchUserController);

export default userRouter