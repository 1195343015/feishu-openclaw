import OpenAI from "openai";

const defaultModel = process.env.OPENAI_MODEL || "qwen-plus";
const client = new OpenAI({
  apiKey: process.env.OPENAI_API_KEY,
  baseURL: process.env.OPENAI_BASE_URL || "https://dashscope.aliyuncs.com/compatible-mode/v1",
});

export async function chatCompletion(
  messages: OpenAI.Chat.ChatCompletionMessageParam[],
  options?: { model?: string; temperature?: number; maxTokens?: number },
): Promise<string> {
  const resp = await client.chat.completions.create({
    model: options?.model || defaultModel,
    messages,
    temperature: options?.temperature ?? 0.7,
    max_tokens: options?.maxTokens ?? 4096,
  });
  return resp.choices[0]?.message?.content || "";
}

export async function generateStructuredOutput<T>(
  systemPrompt: string,
  userPrompt: string,
  options?: { model?: string; maxTokens?: number },
): Promise<T> {
  const resp = await client.chat.completions.create({
    model: options?.model || defaultModel,
    messages: [
      { role: "system", content: systemPrompt },
      { role: "user", content: userPrompt },
    ],
    temperature: 0.3,
    max_tokens: options?.maxTokens ?? 4096,
    response_format: { type: "json_object" },
  });
  const text = resp.choices[0]?.message?.content || "{}";
  return JSON.parse(text) as T;
}

export async function generateMarkdownContent(
  systemPrompt: string,
  userPrompt: string,
): Promise<string> {
  return chatCompletion(
    [
      { role: "system", content: systemPrompt },
      { role: "user", content: userPrompt },
    ],
    { temperature: 0.7 },
  );
}
