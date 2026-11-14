import User from "../models/User.js";
import AppError from "../utils/AppError.js";

export const findUserByEmail = async (email, requesterId) => {
  if (!email || !email.trim()) throw new AppError("Email is required", 400);

  const user = await User.findOne({
    email: email.trim().toLowerCase(),
    _id: { $ne: requesterId },
  }).select("name email");

  if (!user) throw new AppError("No user found with this email", 404);
  return user;
};