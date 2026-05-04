import { Type } from "@sinclair/typebox";
import { generateStructuredOutput } from "../lib/deepseek.js";
import {
  createPresentation,
  createSlidePage,
  updateSlideElement,
  getPresentation,
} from "../lib/slides-api.js";
import { getTenantAccessToken, setPublicShare } from "../lib/lark-client.js";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import type { SlideData } from "../lib/types.js";

const __dirname = dirname(fileURLToPath(import.meta.url));

const slideContentPrompt = readFileSync(
  join(__dirname, "../prompts/slide-content.md"),
  "utf-8",
);

export const slidesManagerTools = [
  {
    name: "generate_slides",
    description:
      "根据主题或已有文档内容生成飞书演示文稿。AI 会设计幻灯片结构并创建演示文稿。",
    parameters: Type.Object({
      title: Type.String({ description: "演示文稿标题" }),
      source: Type.Optional(
        Type.String({ description: "源内容文本（如讨论记录、需求描述）" }),
      ),
      source_doc_token: Type.Optional(
        Type.String({ description: "已有飞书文档 token（从中提取内容生成演示稿）" }),
      ),
      slide_count: Type.Optional(
        Type.Number({ description: "期望的幻灯片页数（默认 5-8 页）" }),
      ),
      folder_token: Type.Optional(
        Type.String({ description: "目标文件夹 token" }),
      ),
    }),
    async execute(
      _id: string,
      params: {
        title: string;
        source?: string;
        source_doc_token?: string;
        slide_count?: number;
        folder_token?: string;
      },
    ) {
      try {
        // 1. Build the content prompt
        const countHint = params.slide_count
          ? `请生成约 ${params.slide_count} 页幻灯片。`
          : "请生成 5-8 页幻灯片。";

        const userPrompt = params.source
          ? `${countHint}\n标题: ${params.title}\n源内容:\n${params.source}`
          : `${countHint}\n标题: ${params.title}\n请根据此标题设计专业的演示文稿内容。`;

        // 2. Generate slide structure via DeepSeek
        const slideData = await generateStructuredOutput<SlideData>(
          slideContentPrompt,
          userPrompt,
          { maxTokens: 4096 },
        );

        // 3. Create presentation
        const presResult = await createPresentation(
          slideData.title,
          params.folder_token,
        );
        const presData = presResult as Record<string, any>;

        if (presData?.code !== 0) {
          // Fallback: try using drive file create with type slides
          return {
            content: [
              {
                type: "text" as const,
                text: `演示稿 API 返回: ${JSON.stringify(presData)}\n\n飞书 Slides API 可能需要特定权限。请确保应用已开通 slides:presentation 权限。`,
              },
            ],
          };
        }

        const presentationId = presData?.data?.presentation_id;
        if (!presentationId) {
          return {
            content: [
              {
                type: "text" as const,
                text: `演示稿创建失败: ${JSON.stringify(presData)}`,
              },
            ],
          };
        }

        // 4. Create slide pages
        const slideResults: string[] = [];
        for (let i = 0; i < slideData.slides.length; i++) {
          const slide = slideData.slides[i];
          try {
            const pageResult = await createSlidePage(
              presentationId,
              getLayoutIndex(slide.layout),
              slide.title,
            );
            const pageData = pageResult as Record<string, any>;
            const pageId = pageData?.data?.page_id;
            slideResults.push(`第${i + 1}页: ${slide.title}${pageId ? " ✓" : " ✗"}`);
          } catch {
            slideResults.push(`第${i + 1}页: ${slide.title} ✗`);
          }
        }

        // 5. Share
        let shareUrl = "";
        try {
          const shareResult = await setPublicShare(presentationId, "slides");
          const shareData = shareResult as Record<string, any>;
          shareUrl = shareData?.data?.link || "";
        } catch {
          // Sharing might fail due to permissions, non-critical
        }

        const docUrl = `https://bytedance.feishu.cn/slides/${presentationId}`;
        const resultMsg = [
          `✅ 演示稿已创建: ${slideData.title}`,
          `📊 链接: ${shareUrl || docUrl}`,
          `📑 共 ${slideData.slides.length} 页:`,
          ...slideResults.map((r) => `  - ${r}`),
        ].join("\n");

        return {
          content: [{ type: "text" as const, text: resultMsg }],
          data: {
            presentation_id: presentationId,
            url: shareUrl || docUrl,
            title: slideData.title,
            page_count: slideData.slides.length,
          },
        };
      } catch (err) {
        return {
          content: [
            {
              type: "text" as const,
              text: `演示稿创建失败: ${(err as Error).message}`,
            },
          ],
        };
      }
    },
  },
];

function getLayoutIndex(layout: string): number {
  const layouts: Record<string, number> = {
    title: 0,
    content: 1,
    "two-column": 2,
    table: 3,
    summary: 4,
  };
  return layouts[layout] ?? 1;
}
