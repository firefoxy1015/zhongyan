import type { Metadata } from "next";
import ChapterOneGame from "./ChapterOneGame";

export const metadata: Metadata = { title: "终焉之地 | 第一章" };

export default function ChapterOnePage() {
  return <ChapterOneGame />;
}
