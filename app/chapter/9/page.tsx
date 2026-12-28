import type { Metadata } from "next";
import StoryChapterGame from "../StoryChapterGame";

export const metadata: Metadata = {
  title: "终焉之地 | 第九章：上等零件",
  description: "《十日终焉》单机桌游第九章：地狗旅馆、双面奸细与凯撒密码。",
};

export default function ChapterNinePage() {
  return <StoryChapterGame chapterId={9} />;
}
