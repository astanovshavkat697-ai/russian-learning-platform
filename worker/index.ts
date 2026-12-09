/// <reference types="@cloudflare/workers-types" />
import { competitionWorker } from "./competition";
export interface Env {
  COMPETITION_KV: KVNamespace;
  ASSETS: Fetcher;
}
export default {
  async fetch(
    request: Request,
    env: Env,
    ctx: ExecutionContext,
  ): Promise<Response> {
    const url = new URL(request.url);
    if (url.pathname.startsWith("/api/competition"))
      return competitionWorker(request, env, ctx);
    if (url.pathname === "/api/health")
      return Response.json({
        ok: true,
        competition: Boolean(env.COMPETITION_KV),
      });
    return env.ASSETS.fetch(request);
  },
};
