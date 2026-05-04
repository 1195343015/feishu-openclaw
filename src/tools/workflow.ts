import { Type } from "@sinclair/typebox";
import { plannerTool } from "./planner.js";
import { docManagerTools } from "./doc-manager.js";
import { slidesManagerTools } from "./slides-manager.js";
import { deliverTools } from "./deliver.js";

// eslint-disable-next-line @typescript-eslint/no-explicit-any
const toolMap: Record<string, any> = {};

[plannerTool, ...docManagerTools, ...slidesManagerTools, ...deliverTools].forEach(
  (tool) => {
    toolMap[tool.name] = tool.execute;
  },
);

export const workflowTool = {
  name: "execute_workflow",
  description:
    "执行预设工作流，自动串联多个场景工具。支持全流程（讨论→文档→演示稿→分享）、文档转演示稿等模式。",
  parameters: Type.Object({
    workflow_type: Type.Union(
      [
        Type.Literal("full_pipeline"),
        Type.Literal("doc_to_slides"),
        Type.Literal("discussion_to_doc"),
        Type.Literal("quick_slides"),
      ],
      { description: "工作流类型" },
    ),
    title: Type.String({ description: "项目标题" }),
    content: Type.String({ description: "源内容或需求描述" }),
    folder_token: Type.Optional(Type.String({ description: "目标文件夹 token" })),
  }),
  async execute(
    _id: string,
    params: {
      workflow_type: string;
      title: string;
      content: string;
      folder_token?: string;
    },
  ) {
    const results: Array<{ step: string; success: boolean; message: string; data?: any }> = [];

    try {
      switch (params.workflow_type) {
        case "full_pipeline": {
          // Step 1: Create document
          const docResult = await toolMap["create_doc"]("workflow", {
            title: params.title,
            topic: params.content,
            folder_token: params.folder_token,
          });
          const docData = docResult?.data;
          results.push({
            step: "创建文档",
            success: !!docData?.document_id,
            message: docData?.url || "文档创建失败",
            data: docData,
          });

          if (!docData?.document_id) break;

          // Step 2: Generate slides from document content
          const slidesResult = await toolMap["generate_slides"]("workflow", {
            title: `${params.title} - 演示稿`,
            source: params.content,
            folder_token: params.folder_token,
          });
          const slidesData = slidesResult?.data;
          results.push({
            step: "生成演示稿",
            success: !!slidesData?.presentation_id,
            message: slidesData?.url || "演示稿生成失败",
            data: slidesData,
          });

          // Step 3: Archive all
          const files = [];
          if (docData?.document_id) {
            files.push({ token: docData.document_id, type: "docx" });
          }
          if (slidesData?.presentation_id) {
            files.push({ token: slidesData.presentation_id, type: "slides" });
          }
          if (files.length > 0) {
            await toolMap["archive_project"]("workflow", {
              project_name: params.title,
              file_tokens: files,
              folder_token: params.folder_token,
            });
            results.push({
              step: "归档项目",
              success: true,
              message: "归档完成",
            });
          }
          break;
        }

        case "doc_to_slides": {
          const slidesResult = await toolMap["generate_slides"]("workflow", {
            title: params.title,
            source: params.content,
            folder_token: params.folder_token,
          });
          const slidesData = slidesResult?.data;
          results.push({
            step: "生成演示稿",
            success: !!slidesData?.presentation_id,
            message: slidesData?.url || "演示稿生成失败",
            data: slidesData,
          });

          if (slidesData?.presentation_id) {
            await toolMap["share_resource"]("workflow", {
              file_token: slidesData.presentation_id,
              file_type: "slides",
            });
            results.push({
              step: "分享演示稿",
              success: true,
              message: slidesData.url,
            });
          }
          break;
        }

        case "discussion_to_doc": {
          const docResult = await toolMap["create_doc"]("workflow", {
            title: params.title,
            topic: params.content,
            source: params.content,
            folder_token: params.folder_token,
          });
          const docData = docResult?.data;
          results.push({
            step: "创建文档",
            success: !!docData?.document_id,
            message: docData?.url || "文档创建失败",
            data: docData,
          });
          break;
        }

        case "quick_slides": {
          const slidesResult = await toolMap["generate_slides"]("workflow", {
            title: params.title,
            source: params.content,
            folder_token: params.folder_token,
          });
          const slidesData = slidesResult?.data;
          results.push({
            step: "生成演示稿",
            success: !!slidesData?.presentation_id,
            message: slidesData?.url || "演示稿生成失败",
            data: slidesData,
          });
          break;
        }

        default:
          results.push({
            step: "未知工作流",
            success: false,
            message: `不支持的工作流类型: ${params.workflow_type}`,
          });
      }
    } catch (err) {
      results.push({
        step: "工作流执行",
        success: false,
        message: `执行出错: ${(err as Error).message}`,
      });
    }

    const summary = results
      .map((r) => `${r.success ? "✅" : "❌"} ${r.step}: ${r.message}`)
      .join("\n");

    return {
      content: [{ type: "text" as const, text: `📋 工作流执行结果:\n${summary}` }],
      data: { results },
    };
  },
};
