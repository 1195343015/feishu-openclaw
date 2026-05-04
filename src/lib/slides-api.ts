import { execFile } from "node:child_process";
import { promisify } from "node:util";
import { getTenantAccessToken } from "./lark-client.js";

const execAsync = promisify(execFile);

const FEISHU_BASE = "https://open.feishu.cn/open-apis";

async function apiCall(
  method: string,
  path: string,
  body?: Record<string, unknown>,
): Promise<Record<string, unknown>> {
  const token = await getTenantAccessToken();
  const url = `${FEISHU_BASE}${path}`;
  const resp = await fetch(url, {
    method,
    headers: {
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json",
    },
    body: body ? JSON.stringify(body) : undefined,
  });
  return resp.json() as Promise<Record<string, unknown>>;
}

// ---------- Slides API ----------

export async function createPresentation(title: string, folderToken?: string) {
  return apiCall("POST", "/slides/v1/presentations", {
    title,
    folder_token: folderToken,
  });
}

export async function getPresentation(presentationId: string) {
  return apiCall("GET", `/slides/v1/presentations/${presentationId}`);
}

export async function createSlidePage(
  presentationId: string,
  layoutIndex?: number,
  title?: string,
) {
  return apiCall(
    "POST",
    `/slides/v1/presentations/${presentationId}/slides`,
    {
      layout_index: layoutIndex ?? 0,
      title: title ?? "",
    },
  );
}

export async function batchCreateSlidePages(
  presentationId: string,
  slidesData: Array<{ title: string; content: string }>,
) {
  const results: Record<string, unknown>[] = [];
  for (const slide of slidesData) {
    const res = await createSlidePage(presentationId, 0, slide.title);
    results.push(res);
  }
  return results;
}

export async function updateSlideElement(
  presentationId: string,
  pageId: string,
  elementId: string,
  content: Record<string, unknown>,
) {
  return apiCall(
    "PUT",
    `/slides/v1/presentations/${presentationId}/slides/${pageId}/elements/${elementId}`,
    content,
  );
}

// ---------- Fallback via lark-cli ----------

export async function cliApi(
  method: string,
  path: string,
  body?: string,
): Promise<string> {
  const args = ["api", method, path];
  if (body) {
    args.push("--body", body);
  }
  const { stdout } = await execAsync("lark-cli", args, {
    timeout: 30000,
  });
  return stdout;
}
