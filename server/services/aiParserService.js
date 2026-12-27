import { GoogleGenAI } from "@google/genai";
import dotenv from "dotenv/config";
import AppError from "../utils/AppError.js";
import { withRetry, isDailyQuotaError } from "../utils/withRetry.js";

const toAppError = (error) => {
  if (isDailyQuotaError(error)) {
    return new AppError(
      "AI limit reached for today. Please try again later.",
      429,
    );
  }
  if (error.status === 503 || error.status === 429) {
    return new AppError(
      "AI service is busy. Please try again in a minute.",
      503,
    );
  }
  return new AppError("AI service unavailable", 502);
};

const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });
const CATEGORIES = [
  "Groceries",
  "Leisure",
  "Electronics",
  "Utilities",
  "Clothing",
  "Health",
  "Others",
  "Food",
  "Transport",
];

const schema = {
  type: "array",
  items: {
    type: "object",
    properties: {
      amount: { type: "number" },
      category: { type: "string", enum: CATEGORIES },
      description: { type: "string" },
      date: { type: "string", format: "date" },
    },
    required: ["amount", "category", "description", "date"],
  },
};

const summarySchema = {
  type: "object",
  properties: {
    summary: { type: "string" },
    tips: { type: "array", items: { type: "string" } },
  },
  required: ["summary", "tips"],
};

const receiptSchema = {
  type: "object",
  properties: {
    amount: { type: "number", nullable: true },
    date: { type: "string", nullable: true },
    description: { type: "string", nullable: true },
    category: { type: "string", enum: CATEGORIES },
  },
  required: ["amount", "date", "description", "category"],
};

export const parseExpenseText = async (text) => {
  const today = new Date().toLocaleDateString("en-CA", {
    timeZone: "Asia/Kolkata",
  }); // Format: YYYY-MM-DD

  const prompt = `Extract every expense from the text below.
    Today's date is ${today}. Resolve "today" and "yesterday" to YYYY-MM-DD.
    Amounts are in INR. Use only these categories: ${CATEGORIES.join(", ")}.
    If there are no expenses, return an empty array.
    If a single amount covers items from different categories, use "Others".
    Text: ${text}`;

  let interaction;

  try {
    interaction = await withRetry(() =>
      ai.interactions.create({
        model: "gemini-3.8-flash",
        input: prompt,
        response_format: {
          type: "text",
          mime_type: "application/json",
          schema: schema,
        },
      }),
    );
  } catch (error) {
    console.error("Error parsing expense text:", error);
    throw toAppError(error);
  }

  let parsed;

  try {
    parsed = JSON.parse(interaction.output_text);
  } catch (error) {
    throw new AppError("Could not understand the AI response", 502);
  }

  if (!Array.isArray(parsed)) {
    throw new AppError("AI response cannot be understood", 502);
  }

  const validated = parsed
    .filter((item) => typeof item.amount === "number" && item.amount > 0)
    .map((item) => ({
      amount: item.amount,
      category: CATEGORIES.includes(item.category) ? item.category : "Others",
      description: typeof item.description === "string" ? item.description : "",
      date: item.date || today,
    }));

  if (validated.length === 0) {
    throw new AppError("No valid expenses found in the text", 400);
  }

  return validated;
};

export const generateSummaryData = async (data) => {
  const monthName = new Date(data.year, data.month - 1, 1).toLocaleString(
    "en-IN",
    { month: "long" },
  );

  const prompt = `You are a friendly personal finance assistant.
Below is a user's spending data for ${monthName} ${data.year}. All amounts are in INR.

Data:
${JSON.stringify(data)}

Write "summary": 2-3 sentences describing the month's spending. Mention the total and the biggest category.
${
  data.prevTotal === 0
    ? "There is no spending data for the previous month, so do NOT compare with it or say spending went up or down."
    : "Compare the total with prevTotal (the previous month's total)."
}
Write "tips": exactly 3 short, specific tips based on the categories shown.
Rules: use only the numbers provided, do not invent figures, say "spending" and never "budget" (no budget data is provided), no markdown.`;

  let interaction;

  try {
    interaction = await withRetry(() =>
      ai.interactions.create({
        model: "gemini-3.8-flash",
        input: prompt,
        response_format: {
          type: "text",
          mime_type: "application/json",
          schema: summarySchema,
        },
      }),
    );
  } catch (error) {
    console.error("Error generating summary:", error);
    throw toAppError(error);
  }

  let parsed;

  try {
    parsed = JSON.parse(interaction.output_text);
  } catch (error) {
    throw new AppError("Could not understand the AI response", 502);
  }

  if (
    typeof parsed.summary !== "string" ||
    !Array.isArray(parsed.tips) ||
    !parsed.tips.every((t) => typeof t === "string")
  ) {
    throw new AppError("AI response cannot be understood", 502);
  }

  return { summary: parsed.summary, tips: parsed.tips };
};


export const parseReceipt = async (image) => {
  const today = new Date().toLocaleDateString("en-CA", {
    timeZone: "Asia/Kolkata",
  }); // YYYY-MM-DD

  const prompt = `This is an image of a receipt. Extract ONE expense from it.
    - amount: the final total paid, in INR, as a plain number (no symbols or commas). Not an individual item price.
    - date: the receipt date as YYYY-MM-DD. Today is ${today}; use it only to resolve ambiguous years.
    - description: the merchant name or a short summary.
    - category: one of ${CATEGORIES.join(", ")}.
    If you cannot clearly find the amount or the date, return null for that field. Do not guess.`;

  let interaction;

  try {
    interaction = await withRetry(() =>
      ai.interactions.create({
        model: "gemini-3.8-flash",
        input: [
          { type: "text", text: prompt },
          {
            type: "image",
            data: image.buffer.toString("base64"),
            mime_type: image.mimetype,
          },
        ],
        response_format: {
          type: "text",
          mime_type: "application/json",
          schema: receiptSchema,
        },
      }),
    );
  } catch (error) {
    console.error("Error parsing receipt:", error);
    throw toAppError(error);
  }
  let parsed;
  try {
    parsed = JSON.parse(interaction.output_text);
  } catch (error) {
    throw new AppError("Could not understand the AI response", 502);
  }

  const validDate =
    typeof parsed.date === "string" &&
    /^\d{4}-\d{2}-\d{2}$/.test(parsed.date) &&
    !isNaN(new Date(parsed.date).getTime());

  if (typeof parsed.amount !== "number" || parsed.amount <= 0) {
    throw new AppError("Could not read the amount from the receipt", 422);
  }

  return {
    amount: parsed.amount,
    date: validDate ? parsed.date : today,
    dateAssumed: !validDate,
    category: CATEGORIES.includes(parsed.category) ? parsed.category : "Others",
    description:
      typeof parsed.description === "string" ? parsed.description : "",
  };
};
