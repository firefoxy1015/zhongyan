import { createRoot } from "react-dom/client";
import "./reset.css";
import "../app/game/game.css";
import Home from "../app/page";
import ChapterOne from "../app/chapter/1/ChapterOneGame";
import ChapterTwo from "../app/chapter/2/ChapterTwoGame";
import StoryChapter from "../app/chapter/StoryChapterGame";
import { chapterLabel, chapterName } from "../app/lib/journey";
import { SOLO_CHAPTER_IDS } from "../app/lib/story-chapters/types";

const root = createRoot(document.getElementById("game")!);

function enter() {
  const route = window.location.hash.split("?")[0];
  const chapter = SOLO_CHAPTER_IDS.find(id => route === "#/chapter/" + id);
  document.title = chapter ? chapterLabel(chapter) + " · " + chapterName(chapter) : "十日终焉 · 终焉之地";
  root.render(<div key={window.location.hash}>
    {!chapter ? <Home/> : chapter === 1 ? <ChapterOne/> :
      chapter === 2 ? <ChapterTwo/> : <StoryChapter chapterId={chapter}/>}
  </div>);
}

window.addEventListener("hashchange", enter);
enter();
