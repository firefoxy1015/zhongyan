// The portable edition uses a single file so every chapter shares the same
// browser storage, including on browsers that isolate individual file: URLs.
export const portable = () => typeof window !== "undefined" && window.location?.protocol === "file:";

export function gamePath(path: string) {
  return portable() ? "#" + path : path;
}

export function gameParams() {
  return new URLSearchParams(portable() ? window.location.hash.split("?")[1] : window.location?.search);
}

export function assetPath(path: string) {
  return portable() && path.startsWith("/") ? "." + path : path;
}
