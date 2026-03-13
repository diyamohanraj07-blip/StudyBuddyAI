import { GoogleGenAI, Type } from "@google/genai";

const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY || "" });

export const geminiModel = "gemini-3-flash-preview";

export interface SummaryResult {
  summary: string;
  notes: string[];
  keyConcepts: { concept: string; definition: string }[];
  chartData: { name: string; value: number }[];
  quiz: { question: string; options: string[]; answer: string }[];
  suggestedTasks: string[];
}

export async function processLecture(content: string): Promise<SummaryResult> {
  const response = await ai.models.generateContent({
    model: geminiModel,
    contents: `Analyze the following lecture content and provide:
    1. A concise summary.
    2. Bullet-point study notes.
    3. Key concepts for flashcards (concept and definition).
    4. Data for a simple bar chart representing the importance or frequency of main topics (name and value 1-100).
    5. A 3-question multiple-choice quiz.
    6. 3 suggested daily tasks to master this content.

    Lecture Content: ${content}`,
    config: {
      responseMimeType: "application/json",
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          summary: { type: Type.STRING },
          notes: { type: Type.ARRAY, items: { type: Type.STRING } },
          keyConcepts: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                concept: { type: Type.STRING },
                definition: { type: Type.STRING },
              },
              required: ["concept", "definition"],
            },
          },
          chartData: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                name: { type: Type.STRING },
                value: { type: Type.NUMBER },
              },
              required: ["name", "value"],
            },
          },
          quiz: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                question: { type: Type.STRING },
                options: { type: Type.ARRAY, items: { type: Type.STRING } },
                answer: { type: Type.STRING },
              },
              required: ["question", "options", "answer"],
            },
          },
          suggestedTasks: { type: Type.ARRAY, items: { type: Type.STRING } },
        },
        required: ["summary", "notes", "keyConcepts", "chartData", "quiz", "suggestedTasks"],
      },
    },
  });

  return JSON.parse(response.text || "{}");
}

export async function generateMindGame(): Promise<{ question: string; answer: string; hint: string }> {
  const response = await ai.models.generateContent({
    model: geminiModel,
    contents: "Generate a logic puzzle or lateral thinking riddle for a student. Provide the question, the answer, and a hint.",
    config: {
      responseMimeType: "application/json",
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          question: { type: Type.STRING },
          answer: { type: Type.STRING },
          hint: { type: Type.STRING },
        },
        required: ["question", "answer", "hint"],
      },
    },
  });

  return JSON.parse(response.text || "{}");
}
