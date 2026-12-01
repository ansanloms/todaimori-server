import { createMiddleware } from "hono/factory";
import type { Logger } from "./logging/logging.ts";

// 1 要求につき 1 行、要求の記録を info で出す。失敗の出力ではないので、4xx・5xx でも info。
// path は query を含めない。body と header は出さない。
// 例外で 500 になった要求は onError が応答を作るので、next の後に c.res から status を読める。
// 記録の処理が投げても、応答には影響させない。
export function requestLog(deps: { logger: Logger }) {
  return createMiddleware(async (c, next) => {
    const start = performance.now();
    await next();
    try {
      deps.logger.info("要求を処理した。", {
        "http.request.method": c.req.method,
        "url.path": c.req.path,
        "http.response.status_code": c.res.status,
        "todaimori.request.duration_ms": Math.round(performance.now() - start),
      });
    } catch {
      // 記録の失敗で応答を壊さない。
    }
  });
}
