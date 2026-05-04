import { Type } from "@sinclair/typebox";
import { generateStructuredOutput } from "../lib/deepseek.js";
import {
  createDocument,
  createDocumentBlocks,
  setPublicShare,
} from "../lib/lark-client.js";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import type { DocContent } from "../lib/types.js";

const __dirname = dirname(fileURLToPath(import.meta.url));

const docContentPrompt = readFileSync(
  join(__dirname, "../prompts/doc-content.md"),
  "utf-8",
);

export const docManagerTools = [
  {
    name: "create_doc",
    description:
      "根据主题和内容创建飞书文档。AI 会自动生成结构化内容并创建文档，返回文档链接。",
    parameters: Type.Object({
      title: Type.String({ description: "文档标题" }),
      topic: Type.String({ description: "文档主题或需求描述" }),
      source: Type.Optional(
        Type.String({ description: "源材料内容（如讨论记录、需求描述等）" }),
      ),
      folder_token: Type.Optional(
        Type.String({ description: "目标文件夹 token（可选）" }),
      ),
      share: Type.Optional(
        Type.Boolean({ description: "是否立即设置公开分享链接（默认 true）" }),
      ),
    }),
    async execute(
      _id: string,
      params: {
        title: string;
        topic: string;
        source?: string;
        folder_token?: string;
        share?: boolean;
      },
    ) {
      try {
        // 1. Generate document content via DeepSeek
        const userPrompt = params.source
          ? `主题: ${params.topic}\n标题: ${params.title}\n源材料:\n${params.source}`
          : `主题: ${params.topic}\n标题: ${params.title}`;

        const docContent = await generateStructuredOutput<DocContent>(
          docContentPrompt,
          userPrompt,
          { maxTokens: 4096 },
        );

        // 2. Create the document in Feishu
        const doc = await createDocument(docContent.title, params.folder_token);
        const docData = doc as Record<string, any>;
        const documentId = docData?.data?.document?.document_id;

        if (!documentId) {
          return {
            content: [
              {
                type: "text" as const,
                text: `文档创建失败: ${JSON.stringify(docData)}`,
              },
            ],
          };
        }

        // 3. Build all blocks and write to the document
        const allBlocks: Array<Record<string, unknown>> = [];
        for (const section of docContent.sections) {
          allBlocks.push({
            block_type: section.level === 1 ? 3 : section.level === 2 ? 4 : 5,
            heading: {
              elements: [{ text_run: { content: section.heading } }],
            },
          });
          if (section.content) {
            allBlocks.push({
              block_type: 2,
              text: {
                elements: [{ text_run: { content: section.content } }],
              },
            });
          }
          if (section.children) {
            for (const child of section.children) {
              allBlocks.push({
                block_type: child.level === 1 ? 3 : child.level === 2 ? 4 : 5,
                heading: {
                  elements: [{ text_run: { content: child.heading } }],
                },
              });
              if (child.content) {
                allBlocks.push({
                  block_type: 2,
                  text: {
                    elements: [{ text_run: { content: child.content } }],
                  },
                });
              }
            }
          }
        }
        await createDocumentBlocks(documentId, allBlocks);

        // 4. Optionally share
        const shouldShare = params.share !== false;
        let shareUrl = "";
        if (shouldShare) {
          const shareResult = await setPublicShare(documentId, "docx");
          const shareData = shareResult as Record<string, any>;
          shareUrl = shareData?.data?.link || "";
        }

        const docUrl = `https://bytedance.feishu.cn/docx/${documentId}`;
        const resultMsg = [
          `✅ 文档已创建: ${docContent.title}`,
          `📄 链接: ${shareUrl || docUrl}`,
          `📝 共 ${docContent.sections.length} 个章节`,
        ].join("\n");

        return {
          content: [
            {
              type: "text" as const,
              text: resultMsg,
            },
          ],
          data: {
            document_id: documentId,
            url: shareUrl || docUrl,
            title: docContent.title,
          },
        };
      } catch (err) {
        return {
          content: [
            {
              type: "text" as const,
              text: `文档创建失败: ${(err as Error).message}`,
            },
          ],
        };
      }
    },
  },
];
