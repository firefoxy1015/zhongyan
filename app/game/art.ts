import { assetPath } from "../lib/delivery.ts";

// Only the playable stage uses delivery copies. Portrait bindings keep pointing at the masters.
export function texture(source: string, thumbnail = false) {
  if (!source.startsWith("/art/") || !source.endsWith(".png")) return assetPath(source);
  return assetPath("/art/display/" + source.slice(5, -4) + (thumbnail ? "-s.webp" : ".webp"));
}
