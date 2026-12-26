import { requireMethod, sendJson, type ApiRequest, type ApiResponse } from "./_lib/runtime.ts";

export default function handler(req: ApiRequest, res: ApiResponse): void {
  if (!requireMethod(req, res, "GET")) return;
  sendJson(res, 200, { status: "ok" });
}
