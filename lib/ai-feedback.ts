import "server-only";
import { z } from "zod";

export const PROMPT_VERSION = "2026-11-23.1";
export const FeedbackSchema = z.object({
  strengths: z.array(z.string().min(1).max(500)).max(4),
  problems: z.array(z.string().min(1).max(500)).max(4),
  explanation: z.string().min(1).max(1200),
  nextStep: z.string().min(1).max(500),
}).strict();
export type AiFeedback = z.infer<typeof FeedbackSchema>;

export async function feedback(description: string, code: string, score: number | null, results: unknown): Promise<AiFeedback> {
  const response = await fetch("https://api.openai.com/v1/chat/completions", {
    method: "POST", signal: AbortSignal.timeout(15000),
    headers: { Authorization: `Bearer ${process.env.OPENAI_API_KEY}`, "Content-Type": "application/json" },
    body: JSON.stringify({ model: process.env.OPENAI_MODEL, max_completion_tokens: 800,
      response_format: { type: "json_schema", json_schema: { name: "codalyze_feedback", strict: true, schema: { type: "object", additionalProperties: false, properties: {
        strengths: { type: "array", items: { type: "string" } }, problems: { type: "array", items: { type: "string" } }, explanation: { type: "string" }, nextStep: { type: "string" }
      }, required: ["strengths", "problems", "explanation", "nextStep"] } } },
      messages: [{ role: "system", content: "Ты наставник по Python. Оцени конкретную попытку ученика по условию, коду и результатам тестов. Для пробного запуска оценка может отсутствовать; тогда опирайся на результаты тестов. Назови сильные стороны, проблемы, объяснение и один следующий шаг. Не раскрывай готовое решение или полный код. Отвечай на языке задания." },
        { role: "user", content: JSON.stringify({ description: description.slice(0, 8000), code: code.slice(0, 16000), score, results }) }] })
  });
  if (!response.ok) throw new Error("provider_error");
  const data = await response.json();
  const content = data.choices?.[0]?.message?.content;
  if (typeof content !== "string") throw new Error("invalid_response");
  return FeedbackSchema.parse(JSON.parse(content));
}
