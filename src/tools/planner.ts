import { Type } from "@sinclair/typebox";
import { generateStructuredOutput } from "../lib/deepseek.js";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import type { TaskPlan } from "../lib/types.js";

const __dirname = dirname(fileURLToPath(import.meta.url));

const plannerPrompt = readFileSync(
  join(__dirname, "../prompts/planner.md"),
  "utf-8",
);

export const plannerTool = {
  name: "plan_task",
  description:
    "将用户的自然语言请求解析为结构化的执行计划，包含有序的工具调用步骤。在执行多步骤任务前调用此工具。",
  parameters: Type.Object({
    user_request: Type.String({ description: "用户的自然语言请求" }),
    context: Type.Optional(
      Type.String({ description: "对话上下文或历史消息摘要" }),
    ),
  }),
  async execute(
    _id: string,
    params: { user_request: string; context?: string },
  ) {
    const userPrompt = params.context
      ? `对话上下文:\n${params.context}\n\n用户请求:\n${params.user_request}`
      : `用户请求:\n${params.user_request}`;

    try {
      const plan = await generateStructuredOutput<TaskPlan>(
        plannerPrompt,
        userPrompt,
        { maxTokens: 2048 },
      );
      return {
        content: [
          {
            type: "text" as const,
            text: JSON.stringify(plan, null, 2),
          },
        ],
      };
    } catch (err) {
      return {
        content: [
          {
            type: "text" as const,
            text: `规划失败: ${(err as Error).message}`,
          },
        ],
      };
    }
  },
};
