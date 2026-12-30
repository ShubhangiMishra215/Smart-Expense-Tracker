import { loginService, registerService } from "../services/authService.js";
import { generateToken } from "../utils/generateToken.js";
import { findUserByEmail } from "../services/user.js";

export const registerUser = async (req, res, next) => {
  try {
    const { name, email, password } = req.body;
    const user = await registerService({ name, email, password });
    const token = generateToken(user._id);

    return res.status(201).json({
      success: true,
      message: "User created successfully",
      user,
      token,
    });
  } catch (error) {
    next(error);
  }
};

export const loginUser = async (req, res, next) => {
  try {
    const { email, password } = req.body;
    const user = await loginService({ email, password });
    const token = generateToken(user._id);
    console.log("CLIENT IP:", req.ip);
    return res.status(200).json({
      success: true,
      message: "User logged in successfully",
      user,
      token,
    });
  } catch (error) {
    next(error);
  }
};

export const searchUserController = async (req, res, next) => {
  try {
    const user = await findUserByEmail(req.query.email, req.user.id);
    return res.status(200).json({
      success: true,
      message: "User found",
      user: { id: user._id, name: user.name, email: user.email },
    });
  } catch (error) {
    next(error);
  }
};
