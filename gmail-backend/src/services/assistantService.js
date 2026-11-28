import { GoogleGenAI } from "@google/genai";

export async function askAssistant(question) {
  try {
    const apiKey = process.env.GEMINI_API_KEY?.trim();

    if (!apiKey) {
      throw new Error("GEMINI_API_KEY is missing from backend environment.");
    }

    const ai = new GoogleGenAI({ apiKey });

    const response = await ai.models.generateContent({
      model: "gemini-2.5-flash",
      contents: `
You are an AI support assistant for a customer support dashboard.

Help the support agent with:
- ticket summaries
- reply suggestions
- troubleshooting steps
- customer support workflows

Question:
${question}
      `,
    });

    const answer = response.text;

    if (!answer) {
      throw new Error("Gemini returned an empty response.");
    }

    return answer;
  } catch (error) {
    console.error("Assistant service error:", error.message);
    throw error;
  }
}