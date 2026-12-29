// DeepSeek through Modal's shared Model API: paid per token, no machines of
// ours running. Modal gives every Model API its own address, and a proxy
// token (an id that starts with wk- and a secret that starts with ws-)
// opens it. https://modal.com/docs/guide/model-apis

export const DEEPSEEK_MODEL = "deepseek-ai/DeepSeek-V4.1-Flash-1214";

/** Where and how to call it, or null until all three secrets are saved. */
export function deepseekConfig(
  env: (name: string) => string | undefined,
): { url: string; apiKey: string; model: string } | null {
  const get = (name: string) => String(env(name) ?? "").trim();
  const id = get("MODAL_PROXY_TOKEN_ID");
  const secret = get("MODAL_PROXY_TOKEN_SECRET");
  let url: URL;
  try {
    url = new URL(get("MODAL_DEEPSEEK_URL"));
  } catch {
    return null;
  }
  if (!id || !secret || url.protocol !== "https:") return null;
  // The dashboard shows the address with or without the path.
  const base = url.pathname.replace(/\/+$/, "")
    .replace(/\/chat\/completions$/, "").replace(/\/v1$/, "");
  return {
    url: `${url.origin}${base}/v1/chat/completions`,
    apiKey: `${id}.${secret}`,
    model: get("MODAL_DEEPSEEK_MODEL") || DEEPSEEK_MODEL,
  };
}

/** An agent set to DeepSeek tries it first; the others stay as its backup. */
export function preferredFirst<T extends { name: string }>(
  providers: T[],
  agentModel: unknown,
): T[] {
  if (!/deepseek/i.test(String(agentModel ?? ""))) return providers;
  return [
    ...providers.filter((p) => p.name === "deepseek"),
    ...providers.filter((p) => p.name !== "deepseek"),
  ];
}
