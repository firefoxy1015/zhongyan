import type { AnchorHTMLAttributes } from "react";
import { gamePath } from "../app/lib/delivery";

export default function Link({href="/",...attrs}: AnchorHTMLAttributes<HTMLAnchorElement>) {
  return <a {...attrs} href={gamePath(href)}/>;
}
