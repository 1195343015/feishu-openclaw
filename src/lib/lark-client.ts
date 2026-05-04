import * as lark from "@larksuiteoapi/node-sdk";

const domain = (process.env.LARK_DOMAIN as unknown as lark.Domain) || lark.Domain.Feishu;

const client = new lark.Client({
  appId: process.env.LARK_APP_ID!,
  appSecret: process.env.LARK_APP_SECRET!,
  domain,
});

export default client;

// ---------- IM helpers ----------

export async function sendMessage(chatId: string, text: string) {
  return client.im.message.create({
    data: {
      receive_id: chatId,
      content: JSON.stringify({ text }),
      msg_type: "text",
    },
    params: { receive_id_type: "chat_id" },
  });
}

export async function replyMessage(messageId: string, text: string) {
  return client.im.message.reply({
    data: {
      content: JSON.stringify({ text }),
      msg_type: "text",
    },
    path: { message_id: messageId },
  });
}

// ---------- Docx helpers ----------

export async function createDocument(title: string, folderToken?: string) {
  const data: Record<string, unknown> = {};
  if (title) data.title = title;
  if (folderToken) data.folder_token = folderToken;
  return client.docx.v1.document.create({ data });
}

export async function createDocumentBlocks(
  documentId: string,
  blocks: Array<Record<string, unknown>>,
  index?: number,
) {
  const payload: Record<string, unknown> = { children: blocks };
  if (index !== undefined) payload.index = index;
  return client.docx.v1.documentBlockChildren.create({
    data: payload as any,
    path: { document_id: documentId, block_id: documentId },
  });
}

// ---------- Drive helpers ----------

export async function createFolder(name: string, folderToken: string = "") {
  return client.drive.v1.file.createFolder({
    data: { name, folder_token: folderToken },
  });
}

// ---------- Permission / sharing (direct HTTP) ----------

export async function setPublicShare(fileToken: string, fileType: string) {
  const token = await getTenantAccessToken();
  const resp = await fetch(
    `https://open.feishu.cn/open-apis/drive/v1/permissions/${fileToken}/public`,
    {
      method: "PATCH",
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        external_access_entity: "open",
        security_entity: "anyone_with_link",
        comment_entity: "anyone_can_comment",
        share_entity: "anyone",
        link_share_entity: "anyone_readable",
      }),
    },
  );
  return resp.json();
}

// ---------- Utility ----------

export async function getTenantAccessToken(): Promise<string> {
  const resp = await fetch(
    "https://open.feishu.cn/open-apis/auth/v3/tenant_access_token/internal",
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        app_id: process.env.LARK_APP_ID,
        app_secret: process.env.LARK_APP_SECRET,
      }),
    },
  );
  const data = (await resp.json()) as { tenant_access_token: string };
  return data.tenant_access_token;
}
