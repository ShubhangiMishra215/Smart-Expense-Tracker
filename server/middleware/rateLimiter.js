import {rateLimit} from "express-rate-limit";
import AppError from '../utils/AppError.js';

export const aiLimiter = rateLimit({
    windowMs:60*1000,
    limit:5,
    standardHeaders:true,
    legacyHeaders:false,
    keyGenerator:(req)=>req.user.id,
    handler: (req,res,next)=>{
        next(new AppError("Too many AI requests. Please wait a minute and try again.",429));
    }
})

export const aiDailyLimiter = rateLimit({
    windowMs:24*60*60*1000,
    limit:20,
    standardHeaders:true,
    legacyHeaders:false,
    keyGenerator:(req)=>req.user.id,
    handler: (req,res,next)=>{
        next(new AppError("Daily AI limit reached. Try again tomorrow.",429));
    }
})

export const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,      
  limit: 10,                     
  skipSuccessfulRequests: true,  
  skip: () => process.env.NODE_ENV === "test", 
  handler: (req, res, next) =>
    next(new AppError("Too many login attempts, try again later", 429)),
});

export const registerLimiter = rateLimit({
  windowMs: 60 * 60 * 1000,      // 1 hour
  limit: 5,                      // successes count too, to stop spam accounts
  skip: () => process.env.NODE_ENV === "test",
  handler: (req, res, next) =>
    next(new AppError("Too many accounts created, try again later", 429)),
});