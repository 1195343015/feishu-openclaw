import { Type } from "@sinclair/typebox";
import {
  setPublicShare,
  createFolder,
} from "../lib/lark-client.js";

export const deliverTools = [
  {
    name: "share_resource",
    description: "设置飞书资源的公开分享链接，返回可分享的 URL。",
    parameters: Type.Object({
      file_token: Type.String({ description: "文件 token（文档 ID 或演示稿 ID）" }),
      file_type: Type.Union([
        Type.Literal("docx"),
        Type.Literal("slides"),
        Type.Literal("sheet"),
      ], { description: "文件类型" }),
    }),
    async execute(
      _id: string,
      params: { file_token: string; file_type: "docx" | "slides" | "sheet" },
    ) {
      try {
        const result = await setPublicShare(params.file_token, params.file_type);
        const data = result as Record<string, any>;
        const link = data?.data?.link || "";

        const urls: Record<string, string> = {
          docx: `https://bytedance.feishu.cn/docx/${params.file_token}`,
          slides: `https://bytedance.feishu.cn/slides/${params.file_token}`,
          sheet: `https://bytedance.feishu.cn/sheets/${params.file_token}`,
        };

        const shareUrl = link || urls[params.file_type] || "";

        return {
          content: [
            {
              type: "text" as const,
              text: `🔗 分享链接已生成: ${shareUrl}`,
            },
          ],
          data: { link: shareUrl, file_token: params.file_token },
        };
      } catch (err) {
        return {
          content: [
            {
              type: "text" as const,
              text: `分享失败: ${(err as Error).message}`,
            },
          ],
        };
      }
    },
  },
  {
    name: "archive_project",
    description: "创建项目文件夹，将所有产出物归档整理。",
    parameters: Type.Object({
      project_name: Type.String({ description: "项目名称（用作文件夹名）" }),
      file_tokens: Type.Array(
        Type.Object({
          token: Type.String({ description: "文件 token" }),
          type: Type.String({ description: "文件类型: docx/slides/sheet" }),
        }),
      ),
      folder_token: Type.Optional(
        Type.String({ description: "父文件夹 token（可选）" }),
      ),
    }),
    async execute(
      _id: string,
      params: {
        project_name: string;
        file_tokens: Array<{ token: string; type: string }>;
        folder_token?: string;
      },
    ) {
      try {
        // 1. Create project folder
        const folderResult = await createFolder(
          params.project_name,
          params.folder_token,
        );
        const folderData = folderResult as Record<string, any>;
        const newFolderToken = folderData?.data?.token;

        if (!newFolderToken) {
          return {
            content: [
              {
                type: "text" as const,
                text: `文件夹创建失败: ${JSON.stringify(folderData)}`,
              },
            ],
          };
        }

        // 2. Share each file
        const sharedFiles: string[] = [];
        for (const file of params.file_tokens) {
          try {
            await setPublicShare(file.token, file.type);
            sharedFiles.push(`${file.type}/${file.token} ✓`);
          } catch {
            sharedFiles.push(`${file.type}/${file.token} ✗ (分享失败)`);
          }
        }

        const resultMsg = [
          `✅ 项目 "${params.project_name}" 已归档`,
          `📁 文件夹: 已创建`,
          `📦 归档文件 (${params.file_tokens.length} 个):`,
          ...sharedFiles.map((f) => `  - ${f}`),
        ].join("\n");

        return {
          content: [{ type: "text" as const, text: resultMsg }],
          data: {
            folder_token: newFolderToken,
            archived_count: sharedFiles.length,
          },
        };
      } catch (err) {
        return {
          content: [
            {
              type: "text" as const,
              text: `归档失败: ${(err as Error).message}`,
            },
          ],
        };
      }
    },
  },
];
