import fs from "fs";
import path from "path";

export type ChatMsg = { role: "user" | "assistant"; content: string; ts: number };

const FILE = path.join(process.cwd(), ".chat-store.json");

function readAll(): Record<string, ChatMsg[]> {
  try {
    return JSON.parse(fs.readFileSync(FILE, "utf8"));
  } catch {
    return {};
  }
}

function writeAll(data: Record<string, ChatMsg[]>) {
  fs.writeFileSync(FILE, JSON.stringify(data, null, 2), "utf8");
}

export function getChat(tenantId: string, limit = 20): ChatMsg[] {
  const data = readAll();
  const msgs = data[tenantId] ?? [];
  return msgs.slice(-limit);
}

export function appendChat(tenantId: string, msg: ChatMsg) {
  const data = readAll();
  const arr = data[tenantId] ?? [];
  arr.push(msg);
  data[tenantId] = arr;
  writeAll(data);
}
