# 固定角色语音与 manifest 规则

运行时只播放仓库内的静态音频，点击按钮不得调用语音合成 API。合成 API 只允许在明确的一次性构建命令中使用。

## 三套现行真相源

| 范围 | 真相源 | 生成与校验命令 |
| --- | --- | --- |
| 第一章 | `content/chapter-01-voice-manifest.json` | `node scripts/warm-voice-assets.mjs --check` |
| 第二章 | `content/chapter-02-voice-manifest.json` | `node scripts/render-chapter-two-voices.mjs --check` |
| 共用章节系统 | `content/story-chapters-voice-manifest.json` | `npm run story:voices:check` |

`content/chapter-03-05-voice-manifest.json` 只保留为历史指针，不能作为回退数据源。第 3 章及之后的语音、构建、测试和孤儿清理一律读取共用 manifest。

共用 manifest 同时区分两种状态：

- `assets`：音频已在仓库内，字幕、音色输入锁和文件 SHA-256 均已校验；运行时可以播放。
- `pending`：字幕与固定音色输入已锁定，但尚未执行一次性构建，仓库内没有音频；条目不得包含 `src`、`sha256` 或 `bytes`，运行时也不得联网补生成。当前 manifest 的 `pending` 为空。

新增台词后先运行 `node scripts/render-story-voices.mjs --prepare-pending`，只登记待生成输入，不请求供应商。取得有效 `LINGKE_API_KEY` 后运行 `node scripts/render-story-voices.mjs`，脚本默认只处理 `pending`，每成功下载并校验一条才将其移入 `assets`。`STORY_VOICE_ID=<line-id>` 可只补一条。

## 永久音色锁

每条语音的 `inputHash` 覆盖字幕、speaker、model、voiceId、voiceVersion、演绎方向和实际传给供应商的参数。只有 input hash、全部元数据和本地文件 SHA-256 同时一致，构建脚本才允许跳过。任何人物音色迁移都必须显式开启 repair 参数并生成新的哈希文件名；旧音频不能冒充新音色。

## 第二章已完成音色迁移

`app/lib/chapter-two/voice-audit.ts` 是当前冲突审计入口。此前两组冲突已于 2026-08-11 用真实供应商任务重新生成并解除：

- 人蛇的 4 条台词固定为 `doubao-tts-2.0 / zh_male_gaolengchenwen_uranus_bigtts / renshe-locked-v2`。
- 人龙的 3 条台词固定为 `doubao-tts-2.0 / zh_male_cixingjieshuonan_uranus_bigtts / renlong-locked-v2`。

七条全部在供应商返回 `task success` 后下载为新的哈希命名 MP3，再一次性提交 manifest；旧的 7 个冲突音色文件已按未引用 orphan 精确删除。`auditChapterTwoVoiceCollisions()` 当前必须返回空数组，`BLOCKED_CHAPTER_TWO_VOICE_MIGRATIONS` 也必须为空。

## 第 9-11 章已生成语音

第 9-11 章的 37 条新台词已完成一次性供应商生成，和第 3-8 章原有 77 条一起构成 `assets` 中的 114 条本地锁；`pending` 当前为空。脚本先完成整批 37 条生成、下载和 SHA-256 校验，再统一提交 manifest；任一条失败都会删除本批新文件且不提交锁。

- `human-snake` 严格复用第二章人蛇当前真实身份 `doubao-tts-2.0 / zh_male_gaolengchenwen_uranus_bigtts`。
- `human-dragon` 严格复用第二章人龙当前真实身份 `doubao-tts-2.0 / zh_male_cixingjieshuonan_uranus_bigtts`。
- 第一章从未给人羊生成或登记 TTS；因此 `human-sheep` 不是“沿用第一章音色”。第 11 章是人羊首次有声台词，现已固定为 `doubao-tts-2.0 / zh_male_aojiaobazong_uranus_bigtts`。
- 其余新角色各自占用全库未用的固定 `model + voiceId`；金元勋跨第 10、11 章使用同一 profile。

## 清理

先运行 `node scripts/clean-story-voice-orphans.mjs` 查看逐文件 SHA-256 清单；确认后才运行 `node scripts/clean-story-voice-orphans.mjs --apply`。脚本只会处理 `public/audio/story-chapters/voice` 中未被现行共用 manifest 引用的 MP3，并在删除前验证绝对路径仍位于该目录内。
