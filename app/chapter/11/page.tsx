import type { Metadata } from "next";
import StoryChapterGame from "../StoryChapterGame";

export const metadata: Metadata = {
  title: "终焉之地 | 第十一章：未曾改变",
  description: "《十日终焉》单机桌游第十一章：现实表象、第二轮面试与最初的四颗道。",
};

export default function ChapterElevenPage() {
  return <StoryChapterGame chapterId={11} />;
}
