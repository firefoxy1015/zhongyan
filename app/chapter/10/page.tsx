import type { Metadata } from "next";
import StoryChapterGame from "../StoryChapterGame";

export const metadata: Metadata = {
  title: "终焉之地 | 第十章：不瞑目",
  description: "《十日终焉》单机桌游第十章：伤口、旧债与没有边缘的城市。",
};

export default function ChapterTenPage() {
  return <StoryChapterGame chapterId={10} />;
}
