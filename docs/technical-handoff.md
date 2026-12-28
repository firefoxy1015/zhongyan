# 《十日终焉》单机剧情桌游技术交接文档

> **2026-12-28 单机全章重制交接**：请先读 [现行实现与存档不变量](solo-rebuild.md) 和 [浏览器验收步骤](e2e-smoke.md)。下文是旧版底稿，用于追溯剧情、音色、原始资产和规则；章节页面、交互、布局、测试数量及发布状态不能照搬。新实现未改变原著第 105 章的交接边界。本地重制与线上版本分开验证。

- 旧版核对日期：2026-08-11
- 项目目录：克隆仓库后的项目根目录
- 代码仓库：`https://github.com/firefoxy1015/zhongyan`
- 生产环境：`https://zhongyan.onrender.com`
- 当前主分支：`main`
- 本交接对应的游戏代码基线：第 1 至 11 章单机流程（以交接所在 commit / 工作树为准；生产 `main` 是否已经包含同一版本必须另行验证）

> 这是一份给下一位技术人员直接接手的实施说明，不是宣传稿。凡是本文与实际运行结果冲突，按“线上运行行为 > 当前代码 > 清单与测试 > 本文 > 旧计划”的顺序回查。

---

## 1. 先读这一页：项目到底要做什么

这是《十日终焉》的**非官方同人单机剧情 RPG / 桌游化推理游戏**。

当前优先级不是联机，而是：

1. 用桌游式操作让玩家亲手完成原著中的观察、推理、选择、合作和死亡游戏。
2. 严格复刻原著事件顺序、角色身份、行为、伤情、游戏规则、关键台词、伏笔和结局。
3. 立绘、场景、动画、固定角色语音、BGM 和音效必须成为游戏体验的一部分，不能退化成资料展示页或语音素材验收页。
4. 玩家主要扮演齐夏；错误选择可以死亡，但成功路线必须回到原著正史。
5. 当前先完成单机章节。`/room` 联机房仍保留在代码中，但不要把开发资源重新转回联机，除非产品负责人明确改优先级。

### 1.1 不可违反的产品命令

- **原著优先**：用户提供的全文是剧情事实的最高来源。
- **先 PLAN 后编码**：每个新章节必须先冻结原文范围、角色状态、证据链、玩法、资产、动画、语音、失败分支和验收标准，确认后再写代码。
- **不得原创替换正史**：不能新增原创主角、隐藏身份、规则或结局来代替原著内容。
- **所有追问由齐夏发出**：齐夏是成年男性，不能出现女声或把追问归给证词角色。
- **角色永久锁定**：角色姓名、性别、职业、口音、服装方向、立绘和音色一旦进入角色圣经，不得在下一章随意改变。
- **静态语音**：固定对白只生成一次，保存为本地文件；运行时禁止临时 TTS、禁止每次点击重新生成、禁止失败后换音色。
- **错误必须说明白**：游戏可以死亡，但错误提交必须指出具体错项与原因，不能只扣时间或直接判死。
- **不泄露答案**：观察层只显示原始事实；答案只能由玩家在推演层闭合。
- **移动端是正式平台**：必须按 9 视口矩阵验收 320-1920px 的遮挡、裁切、滚动、按钮可达和音频播放，不能只看 390px 单一截图。
- **调试入口只能在首页**：测试入口不得覆盖房间、角色按钮、抽屉、投票或章节二界面。

---

## 2. 正史来源与内容审计

### 2.1 唯一主底稿

原文已提交到仓库，所有工作人员克隆后可直接读取：

`reference/canon/十日终焉 1--1496 完结 杀虫队队员.txt`

禁止再把某台电脑上的绝对路径当作交接依赖。

当前锁定信息：

| 项目 | 值 |
|---|---|
| 文件大小 | `9,879,825` bytes |
| 行数 | `186,349` |
| SHA-256 | `CE65EEC84123E2DAB72EDE9C13A0E91C7F7B1A803356A701148A178FEFE892E1` |
| 正篇节点 | `1,359` |
| 人物番外 | `136` |
| 完结感言 | `1` |
| 发布单元合计 | `1,496` |
| 异常编号 | `1357` 重复 |

不要把文件名中的“1--1496”理解为 1496 个普通章节。章节主键不能只用章节号，因为第 1357 章重复。正确主键至少包含：

```text
顺序 ID + 标题文本 + 原文起止行 + 原文文件哈希
```

### 2.2 相关文件

- `scripts/generate-canon-manifest.mjs`：默认从仓库内原文生成清单。
- `content/canon-manifest.json`：正篇、番外、分卷、行号与源文件哈希。
- `content/chapter-02-canon-audit.json`：第二章已使用的原文锚点。
- `content/official-visual-reference.json`：官方视觉参考来源和使用边界。
- `content/visual-asset-manifest.json`：第一章项目资产来源、状态和用途。
- `content/chapter-02-asset-manifest.json`：第二章 16 个视觉资产的锁定清单。

默认直接使用仓库内原文重新生成正史清单：

```powershell
npm.cmd run canon:manifest
```

只有在对比另一份原文版本时才覆盖路径：

```powershell
$env:CANON_SOURCE = "C:\path\to\十日终焉.txt"
npm.cmd run canon:manifest
```

生成后必须先检查源文件哈希、节点数、重复编号和 diff；不能无审查覆盖现有清单。

### 2.3 事实冲突处理顺序

1. 当前可复现的游戏行为。
2. 当前代码中的状态机和验证逻辑。
3. 原文逐行锚点。
4. `content/*manifest*.json` 和自动测试。
5. `docs/chapter-02-plan.md` 等计划文档。
6. 旧截图、旧网页、评论和已废弃资产。

原著内容本身仍以用户提供的本地全文为最高剧情事实源。这里的顺序是解决“代码现在到底怎么跑”的工程冲突，不是让代码覆盖原著。

---

## 3. 当前完成度

### 3.1 已完成

- 第一章“说谎者”完整单机推理闭环。
- 第一章九人证词、九次齐夏追问、四页草稿、投票、死亡与成功结算。
- 第一章 9 个固定角色立绘和 18 个固定语音文件。
- 第一章行动座钟、明确教程、错项标红、手机滚动与立绘无裁切。
- 第一章成功后写入本地单机档案并解锁第二章。
- 第二章“四面杀机”从原著第 11 章衔接至第 21 章前半。
- 第二章 6 个主要推理/操作模块、检查点死亡和完整成功路线。
- 第二章 16 个视觉资产、14 段动画、3 条 BGM、14 个 SFX、23 个固定对白文件。
- 第三至第十一章共 71 个可操作场景（原 41 + 新增 30）和完整正史成功路线；第九至第十一章新增“上等零件”“不瞑目”“未曾改变”。
- 第 3 至 11 章共享数据驱动 reducer、具体错项、全章压力、局部 `puzzleAttempts`、固定剧情死亡、可重试错误死亡、六账户“道”账本、旧存档迁移和逐章门禁。
- 第 3 至 11 章共 64 段专属事件动画（原 34 + 新增 30）、9 条 BGM、27 个 SFX 和 114 个固定对白文件；第 9 至 11 章新增的 37 条对白已经一次生成并永久复用。
- 第 9 章锁定原著第 72-82 章 / L9969-11438，第 10 章锁定第 83-90 章 / L11439-12582，第 11 章锁定第 91-105 章 / L12583-14736。
- 首页测试人员调试入口可直接进入第一至第十一章，并写入不含答案的合法测试档。
- 真实 Chromium E2E 使用 9 个视口：320×568、360×800、390×844、430×932、768×1024、1024×768、1366×768、1920×1080、844×390；超过四人的舞台使用横向人物 rail，不再把第五人以后叠到同一个槽位。
- 自动测试覆盖仓库原文哈希与逐字引用、正史、引擎、存档、素材哈希、语音输入/文件哈希锁与已知冲突审计、SSR 和联机房纯逻辑；另有真实 Chromium E2E。
- Render 生产站点已建立并从 GitHub `main` 部署。

### 3.2 尚未完成

- 第十二章及后续正史章节；第十二章当前制作中，正史起点固定为原著第 106 章 / L14737，不能建立复用第十一章完成状态的假页面。
- 全剧情数据引擎。目前第一章主要由 React 局部状态驱动，第二章已有独立 reducer；两章架构尚未完全统一。
- 完整角色圣经文件。目前角色锁分散在 `liar-game.ts`、`testimony-speech.ts`、`chapter-two/canon.ts`、语音清单和资产清单中。
- 第一、二章与第 3 至 11 章仍使用不同状态模型；不要为了统一架构先破坏已验收章节。
- 完整游玩流程 E2E 仍需随新章扩充；当前矩阵固化首页调试入口、fresh 进入、刷新存档、9 视口溢出、立绘边界和多人横向 rail 回归。

### 3.3 已知文档状态

`docs/chapter-02-plan.md`、`docs/chapter-03-05-plan.md`、`docs/chapter-06-08-plan.md` 和 `docs/chapter-09-11-plan.md` 是已实现章节的详细契约。判断现状仍以当前代码、测试和线上版本为准。

---

## 4. 技术栈与运行方式

| 层 | 技术 |
|---|---|
| UI | React 19 + TypeScript |
| 路由/SSR | Next 16 API 形态，实际由 Vinext 构建 |
| 构建 | Vinext + Vite |
| 样式 | 全局 CSS（第一章）+ CSS Module（第二章） |
| 单机状态 | React state / reducer + `localStorage` |
| 联机遗留 | Cloudflare D1 + API routes |
| 测试 | Node `node:test` + 构建后 SSR 请求 |
| 生产 | GitHub `firefoxy1015/zhongyan` -> Render |

Node 版本要求：`>=22.13.0`。

首次运行：

```powershell
cd <克隆后的 zhongyan 项目目录>
npm.cmd install
npm.cmd run dev
```

质量门：

```powershell
npm.cmd run lint
npm.cmd test
git diff --check
```

`npm.cmd test` 会先执行完整构建，再运行全部测试。不要只跑某一个测试后宣称章节完成。

如果 Git 报 `dubious ownership`，不要修改全局 Git 配置；使用单次命令：

```powershell
$repo = (Resolve-Path ".").Path.Replace("\", "/")
git -c "safe.directory=$repo" status
```

---

## 5. 代码结构和依赖方向

```text
app/
  page.tsx                         第一章完整 UI 与局部状态流程
  globals.css                      第一章及全局视觉规则
  chapter/2/
    page.tsx                       第二章路由入口
    ChapterTwoGame.tsx             第二章客户端编排与 UI
    SceneDialogue.tsx              场景对白播放器
    CinematicOverlay.tsx           14 段动画覆盖层
    chapter-two.module.css         第二章全部场景样式
  chapter/3..11/page.tsx           第三至第十一章薄路由，只传 chapterId
  chapter/StoryChapterGame.tsx     第三至第十一章共享客户端编排与 UI
  chapter/story-chapter.module.css 320-1920px 布局、多人 rail 与事件动画
  lib/
    liar-game.ts                   第一章人物、证词、证据、结算
    deduction-game.ts              第一章观察、追问、四页草稿
    testimony-speech.ts            第一章角色/立绘/音色圣经与播放器
    voice-assets.ts                第一章 18 条静态语音 URL/哈希/说话者
    suspense-bgm.ts                第一章程序化紧迫声场
    chapter-two/
      types.ts                     第二章状态、动作、场景、失败类型
      canon.ts                     第二章正史事实与固定解法
      engine.ts                    纯 reducer、验证、检查点、死亡
      selectors.ts                 HUD/伤情/失败展示投影
      save.ts                      单机存档 envelope 与门禁
      assets.ts                    16 个视觉资产注册
      animation.ts                 14 个动画时长/字幕/SFX
      audio-assets.ts              3 BGM + 14 SFX 清单
      audio.ts                     BGM、语音、SFX 音频导演
      voice-lines.ts               23 条对白与原文行号
      voice-assets.ts              23 个固定文件与哈希
    story-chapters/
      types.ts                     第三至第十一章场景、谜题、六账户和 schema 3 状态
      canon.ts                     公共人物、第三至第五章正史与章节总注册表
      canon-06-08.ts               第六至第八章正史数据
      canon-09-11.ts               第九至第十一章 30 幕正史数据
      engine.ts                    纯 reducer、局部尝试、动画、死亡与检查点
      save.ts                      v3 envelope、内部 schema 1/2→3 迁移与门禁
      assets.ts                    视觉资产注册与 provenance
      animation.ts                 64 段事件动画注册
      audio.ts                     9 BGM、27 SFX 与静态对白播放器
      voice-assets.ts              现有 77 条本地固定语音锁
content/                           正史、视觉、声音和资产审计清单
public/art/                        第一章固定图
public/art/chapter-02/             第二章固定图和解谜 SVG
public/art/chapter-03..11/         第三至第十一章固定场景和角色图
public/audio/                      固定语音、BGM、SFX
scripts/                           正史清单与离线音频生成脚本
tests/                             Node 回归测试与真实浏览器 E2E
docs/chapter-02-plan.md            第二章实现契约
docs/chapter-03-05-plan.md         第三至第五章实现契约
docs/chapter-06-08-plan.md         第六至第八章实现契约
docs/chapter-09-11-plan.md         第九至第十一章实现契约
docs/e2e-smoke.md                  真实浏览器验收说明
```

### 5.1 推荐依赖方向

```mermaid
flowchart LR
  Source["原文与正史审计"] --> Canon["canon.ts / liar-game.ts"]
  Canon --> Engine["纯规则引擎"]
  Engine --> Selectors["选择器与展示模型"]
  Selectors --> UI["React 场景 UI"]
  Assets["固定资产清单"] --> UI
  Voices["固定语音清单"] --> Audio["音频导演"]
  Audio --> UI
  Engine --> Save["版本化单机存档"]
  Tests["正史/规则/资产测试"] --> Canon
  Tests --> Engine
  Tests --> Assets
```

第 9 至 11 章已经沿用第 3 至 8 章方向：**正史数据 -> 纯 reducer -> UI 投影**。第 12 章继续使用同一依赖方向，不要把规则堆进页面组件。

---

## 6. 第一章：说谎者

### 6.1 玩家流程

```mermaid
stateDiagram-v2
  [*] --> Identity
  Identity --> Rules: 翻牌并开始
  Rules --> Observation
  Observation --> Testimony: 记录 6 个房间观察
  Testimony --> Notebook: 记录并追问 9 人
  Notebook --> Vote: 闭合推演
  Vote --> Success: 投人羊
  Vote --> WrongVote: 投其他人
  Observation --> Timeout: 座钟耗尽
  Testimony --> Timeout
  Notebook --> Timeout
  Success --> Chapter2: 写入存档
  WrongVote --> Identity: 重开
  Timeout --> Identity: 重开
```

主文件：`app/page.tsx`。

页面级屏幕：

```ts
type GameScreen = "identity" | "room" | "vote" | "ending";
```

房间抽屉：

```ts
type Drawer = "witness" | "observation" | "notebook" | "rules" | null;
```

### 6.2 第一章规则与正确答案

- 地点：密闭面试房。
- 参与者：9 人；主持者人羊站在桌外。
- 玩家身份牌：说谎者。
- 人羊宣布：所有讲故事的人中有且只有一位说谎者。
- 九名参与者都把死亡改写成“失去意识”或回避死亡过程。
- 人羊也讲述了“聚集众人是为了创造神”的故事。
- 因此唯一能被规则百分之百确认的说谎者是：**人羊**。

“二百万元”链条是重要旁证，但不是唯一、充分的定罪理由。它连接：

- 乔家劲：债主被骗二百万元。
- 章晨泽：当事人被骗二百万元。
- 李尚武：诈骗犯涉案二百万元。
- 齐夏：正在洗二百万元，最终拿到一百四十万元。

不能把这四人的城市/案件进度矛盾直接写成最终答案。

### 6.3 九名角色锁

| ID | 姓名 | 第一章职业/身份 | 立绘 | 语音要求 |
|---|---|---|---|---|
| `tiantian` | 甜甜 | 陪酒小姐 | `tiantian-v2.png` | 成年甜美女声，不幼态 |
| `qiao` | 乔家劲 | 收债人 | `qiaojiajin-v1.png` | 男声，固定香港普通话方向 |
| `xiao` | 肖冉 | 幼师 | `xiaoran-v1.png` | 年轻、紧张、柔软女声 |
| `zhao` | 赵海博 | 医生 | `zhaohaibo-v1.png` | 成熟稳重男声 |
| `han` | 韩一墨 | 网络小说作家 | `hanyimo-v1.png` | 文气、迟疑男声 |
| `zhang` | 章晨泽 | 律师 | `zhangchenze-v1.png` | 清冷理性女声 |
| `li` | 李尚武 | 刑警 | `lishangwu-v1.png` | 低沉强势男声 |
| `lin` | 林檎 | 心理咨询师 | `linqin-v1.png` | 温和平静女声 |
| `qixia` | 齐夏 | 职业骗子 | `qixia-v1.png` | 成年冷静低沉男声 |

`tiantian-v1.png` 已废弃，原因是形象与职业不符；正式界面只能使用 `tiantian-v2.png`。

### 6.4 房间观察

六个必须记录的热点：

1. 人羊说过的话。
2. 墙面与地板刻线。
3. 桌中央座钟。
4. 桌边人数。
5. 齐夏对正常耗气量的常识。
6. 桌边无头尸体与人羊异常力量。

观察层只写事实，不写空气账答案。

### 6.5 九人证词与追问

- 每人先记录证词，再选择一个追问裂痕。
- 每位参与者只有一个正史追问选项。
- 所有追问语句都由齐夏发出。
- 选错追问会告诉玩家该问题只能制造怀疑，不能击穿故事。
- 乔家劲证词使用乔家劲固定港普音色；对乔家劲的追问仍使用齐夏男声。

数据来源：

- 证词：`app/lib/liar-game.ts`。
- 追问选项：`app/lib/deduction-game.ts`。
- 音色和立绘：`app/lib/testimony-speech.ts`。
- 文件映射：`app/lib/voice-assets.ts`。

### 6.6 四页草稿

| 页 | ID | 职责 | 当前解锁条件 |
|---|---|---|---|
| 草稿甲 | `case-thread` | 二百万元案件链，明确“不能百分百定罪” | 已记录乔家劲、章晨泽、李尚武、齐夏 |
| 草稿乙 | `air-ledger` | 4×4×3 房间、10 人、13 小时、0.42 m³/人/小时 | 六个房间观察完成 |
| 草稿丙 | `last-moment` | 九人共同把死亡改写成失去意识 | 九人全部正确追问 |
| 纸背 | `rule-reversal` | 把人羊纳入“讲故事的人”范围 | 草稿乙和草稿丙成立 |

空气账固定值：

```text
房间体积 = 4 × 4 × 3 = 48 m³
正常人耗气 = 0.007 × 60 = 0.42 m³/小时
10 人 13 小时 = 54.6 m³
排除人羊的 9 人 13 小时 = 49.14 m³
```

### 6.7 行动座钟

这不是现实倒计时；只有玩家操作推进。

| 操作 | 代价 |
|---|---:|
| 记录房间观察 | +1 分钟 |
| 记录证词 | +1 分钟 |
| 正确追问 | +1 分钟 |
| 错误追问 | +3 分钟 |
| 错误提交草稿 | +4 分钟，并逐项标红 |

达到 60 分钟进入死亡结算。错误草稿必须显示每个 `此项错误`，不能只显示“答案不正确”。

### 6.8 第一章四页草稿门禁（已修复）

`app/lib/deduction-game.ts` 现在集中声明：

```ts
RULE_REVERSAL_PREREQUISITES = ["case-thread", "air-ledger", "last-moment"];
```

`ruleReversalIsAvailable()` 要求草稿甲、乙、丙全部闭合后才允许打开规则反转页；最终投票仍要求规则反转完成。`tests/liar-game.test.mjs` 分别覆盖缺任意一页都不能解锁，以及三页齐全才可解锁。不要把此前只检查乙、丙的旧条件写回页面。

### 6.9 第一章成功与存档

投票 `renyang`：

1. `resolveCanonicalVote()` 返回正确。
2. `markChapterOneComplete(window.localStorage)` 写入第一章完成标记。
3. 结算页显示“进入第二章：四面杀机”。

其他投票或座钟耗尽：进入死亡页面，允许回到抽牌前重开。

---

## 7. 第二章：四面杀机

### 7.1 正史范围

- 起点：原著第 11 章《继续吧》，第 1237 行。
- 主体：原著第 11–20 章。
- 收束：第 21 章《腹地》前半，第 2927 行结束。
- 终点画面：暗红天空、土色太阳、破败城市、电子屏、铜钟和“招灾”的回响。
- 不进入便利店、女店员和九人分队；这些内容留给下一章。

原文审计：`content/chapter-02-canon-audit.json`。  
完整实施契约：`docs/chapter-02-plan.md`。

### 7.2 状态机

第二章使用纯 reducer：`app/lib/chapter-two/engine.ts`。

```mermaid
stateDiagram-v2
  [*] --> entry
  entry --> aftermath
  aftermath --> hometown_map: 保护面具推理成立
  hometown_map --> shield_assembly: 九地成“右”并向右转百次
  shield_assembly --> harpoon_rescue: 九小板成锥体
  harpoon_rescue --> sky_death: 留叉并救韩一墨
  sky_death --> yes_no: 九孔和方板方案成立
  yes_no --> zodiac_corridor: 元问题迫使人蛇拉杆
  zodiac_corridor --> termination_reveal: 人龙发放四颗道
  termination_reveal --> complete
  hometown_map --> death: 1:15 超时
  shield_assembly --> death: 结构错误后提交
  harpoon_rescue --> death: 危机条耗尽
  sky_death --> death: 错误站位或 1:30 超时
  yes_no --> death: 三问耗尽
  death --> checkpoint: 当前检查点重试
```

场景 ID：

```text
entry
aftermath
hometown-map
shield-assembly
harpoon-rescue
sky-death
yes-no
zodiac-corridor
termination-reveal
complete
death
```

### 7.3 六个玩法模块

#### A. 人羊死后 / 保护面具

- 观察心口枪伤、完好面具和面具内文字。
- 正确结论：人羊朝心脏开枪是为了保护面具。
- 错误会标出该解释为什么与现场不符，并推进剧情钟。

#### B. 家乡地图

九个固定地点：

| 角色 | 地点 | 注意 |
|---|---|---|
| 李尚武 | 内蒙 | 原话身份 |
| 章晨泽 | 四川 | 原话身份 |
| 甜甜 | 陕西 | 当时所在 |
| 肖冉 | 云南大理 | 原话地点 |
| 乔家劲 | 广东 | 原话身份 |
| 林檎 | 宁夏 | 原话身份 |
| 赵海博 | 江苏 | **是在江苏工作，不是江苏老家** |
| 齐夏 | 山东 | 原话身份 |
| 韩一墨 | 广西 | 原话身份 |

九点构成“右”，桌面必须向右转一百次。错误地点、笔划或方向均要具体反馈。

#### C. 雨后春笋 / 盾牌拼装

正确结构：

- 丢弃 `large-decoy` 大桌板。
- 使用 9 块小桌板。
- 9 个槽位各放一块。
- 所有小板 `tip-in`，形成闭合锥体。

正确结构也必须保留固定伤情：

- 甜甜右手掌被刺穿。
- 韩一墨肩膀被鱼叉贯穿并失血。
- 肖冉眼前有鱼叉险停。
- 乔家劲、李尚武分担和支撑。

不得把伤者随机化，也不能在换场景时自动治愈。

#### D. 留下一枚鱼叉

固定行动顺序：

```text
knot-opposing-ropes
lin-release-knot
li-cut-rope
qiao-brace-han
```

错误行动必须解释失败机制，例如倒钩扩大伤口、回收力无法徒手抵消、错误角色无法稳定切割。

#### E. 天降死亡

正确字段：

```text
gameType = sheep-can-lie
position = under-holes
boardUse = ceiling-anchor
insertion = vertical-then-horizontal
```

不能把答案提前写在观察文本。站墙边并坚持提交会死亡；达到 1:30 仍未闭合也会死亡。

#### F. 是与非

- 全员合计三问。
- 肖冉已经用掉第一问。
- 人蛇只能回答“是”或“否”，且不说假话。
- 玩家用词块构造齐夏的元问题。

固定问题：

```text
假如我的下一个问题是“你会不会拉下拉杆”，你的回答会跟这个问题一样吗？
```

引擎会分析回答分支；普通问题必须保留不确定分支，元问题必须在两个回答分支中都迫使拉杆。

### 7.4 死亡与检查点

| Failure ID | 说明 | 返回检查点 |
|---|---|---|
| `harpoon-volley` | 1:15 前未完成 | `c2-b` |
| `shield-breach` | 锥体存在缺口 | `c2-c` |
| `han-pinned-to-wall` | 未及时割断绳索 | `c2-d` |
| `wall-position-crush` | 相信羊的文字贴墙站 | `c2-e` |
| `floor-collapse` | 1:30 前未找到方板用途 | `c2-e` |
| `yes-no-exhausted` | 三问耗尽仍未迫使拉杆 | `c2-f` |

死亡页面必须写清：

1. 死亡标题。
2. 具体失败原因。
3. 返回哪个检查点。
4. “错误已写清楚；死亡保留”。

### 7.5 章节二 UI 组织

`ChapterTwoGame.tsx` 负责：

- 从 `localStorage` 检查门禁并恢复存档。
- 创建 `ChapterTwoAudioDirector`。
- 根据场景切换 BGM。
- 根据 reducer 状态播放动画和 SFX。
- 用 `SceneDialogue` 展示已解锁对白。
- 用 `SceneBody` 渲染当前解谜组件。
- 用 `CharacterLayer` 显示当前角色和伤情姿态。
- 用 `caseLog` 显示最近事实、推理和具体错误。

`CinematicOverlay.tsx` 只负责视觉动画，不应直接推进正史状态；动画完成后通过 `ANIMATION_FINISHED` 回到 reducer。

---

## 8. 第三至第十一章：通用单机剧情引擎

### 8.1 正史范围与场景数

| 游戏章 | 原文章节 | 原文行 | 场景 | 正史结算 |
|---|---|---:|---:|---|
| 第三章“七黑剑” | 22-29 | 3001-4142 | 5 | 韩一墨死亡；探索队带两颗“道”，李尚武留一颗 |
| 第四章“仓库寻道” | 30-35 | 4143-4986 | 5 | 人鼠赌命失败后返还门票并赔三颗，探索队共五颗 |
| 第五章“地牛” | 36-48 | 4987-6744 | 8 | 十九人通关；四人队按交易与归还结算为九十六颗 |
| 第六章“极道” | 49-57 | 6745-8060 | 9 | 乔家劲、甜甜固定死亡；九十六颗全部焚毁 |
| 第七章“百分百” | 58-64 | 8061-9016 | 7 | `74/99` 概率策略与真假话赌命闭合；老吕个人十颗 |
| 第八章“舍己” | 65-71 | 9017-9968 | 7 | 李尚武舍手救人后死亡；章晨泽交付四颗，新四人队成立 |
| 第九章“上等零件” | 72-82 | 9969-11438 | 8 | 地狗游戏结束；老吕死亡；江若雪说明她所知的回响边界后离开 |
| 第十章“不瞑目” | 83-90 | 11439-12582 | 8 | 齐夏确认城市没有可见边缘，因肩伤、失血和感染固定死亡 |
| 第十一章“未曾改变” | 91-105 | 12583-14736 | 14 | 第二轮九人加入天堂口，四颗“道”由李尚武暂持 |

第 3 至 11 章合计 71 个场景（原 41 + 第 9 至 11 章新增 30）。连续边界必须保持：L9968→L9969、L11438→L11439、L12582→L12583；第 11 章止于 L14736，第 12 章从原著第 106 章 / L14737 开始。

实现契约：`docs/chapter-03-05-plan.md`、`docs/chapter-06-08-plan.md` 与 `docs/chapter-09-11-plan.md`。正史数据位于 `app/lib/story-chapters/canon.ts`、`canon-06-08.ts`、`canon-09-11.ts`；全部来源坐标由 `tests/story-chapters-source.test.mjs` 对仓库原文自动核验。

### 8.2 通用章节架构

```text
app/chapter/StoryChapterGame.tsx       第3至11章共享UI和音频编排
app/chapter/story-chapter.module.css   320-1920px布局、多人横向rail和事件动画
app/lib/story-chapters/types.ts        通用场景、谜题、观察、失败和状态类型
app/lib/story-chapters/canon.ts        第3至5章正史与总注册表
app/lib/story-chapters/canon-06-08.ts  第6至8章正史、对白、观察、答案和行号
app/lib/story-chapters/canon-09-11.ts  第9至11章30幕正史、对白、观察、答案和行号
app/lib/story-chapters/engine.ts       纯reducer、错项、局部尝试、动画、死亡、检查点
app/lib/story-chapters/save.ts         v3 envelope、内部schema1/2→3迁移、全前置门禁、调试解锁
app/lib/story-chapters/audio.ts        BGM/SFX/静态对白播放器
app/lib/story-chapters/voice-assets.ts 现有77条本地固定语音及完整配置哈希
content/story-chapters-asset-manifest.json 第3至11章视觉与关联声音清单
content/story-chapters-voice-manifest.json 一次生成后永久复用的语音锁
```

页面只传 `chapterId`，不复制规则：`/chapter/3` 至 `/chapter/11` 都渲染 `StoryChapterGame`。章节集合只从 `STORY_CHAPTER_IDS` 读取，禁止再次散落硬编码章节数组。第 11 章不声明 `nextChapterId`；完成页只显示“第 12 章制作中”，不能把 `/chapter/12` 接到第 11 章完成状态。

### 8.3 玩家规则

- 先点现场观察；未观察或未选完整时只逐项提示“先检查什么”，不消耗局部尝试次数。
- 每个单选字段有独立错误文本，不能只显示“答案错误”。
- 正确推演触发对应事件动画和 SFX；`skippableAfterMs` 到达前跳过按钮必须禁用，动画结束后才允许推进。
- 非谜题正史事件也必须先播放动画，再自动进入下一幕。
- 明确的玩家错误致死选择保留可重试死亡：第三章独自跟店员进里屋、第四章赌命后找错位置、第五章黑熊前装死等。死亡页必须显示失败 ID、具体原因和返回检查点；重试重建该检查点之前的正史账面。
- 固定剧情死亡不是玩家失败：第十章齐夏死亡、第十一章公寓坍塌等通过 `canonicalEvent + animation + ADVANCE` 继续正史，不进入可重试死亡页。
- 带次数限制的谜题使用 `puzzleAttempts`：只有“字段已填完整但答案错误”才累计；达到 `attemptLimit` 才按 `exhaustedFailure` 死亡，检查点恢复会清除当前谜题的局部次数。
- 普通错误仍会累计压力；达到章节 `pressureLimit` 时死亡，但死亡原因必须包含最后一次具体错项。
- “道”禁止再用单一总数覆盖。六个账户分别是 `qixiaParty`、`liZhang`、`oldLu`、`burned`、`rewardBag`、`interviewGroup`；场景 delta 计算结果必须与结算 ledger 完全相等，否则引擎直接报数据错误。第十一章轮回重置不能把上轮账目带入新九人组。
- 同幕人物超过四人时必须切换为可横向滚动的 portrait rail；每人保持独立槽位、完整 `contain` 立绘和可见标签，禁止把第五人以后全部堆在第四槽。

### 8.4 资产、语音和动画锁

- 图片注册：`app/lib/story-chapters/assets.ts` 的运行时资产全部记录版本、尺寸、安全区、来源 ID 与 SHA-256；目录覆盖 `chapter-03` 至 `chapter-11`。
- 现有静态对白：114 条，路径 `public/audio/story-chapters/voice/`，运行时不调用 TTS；完整 model、voiceId、voiceVersion、delivery、参数和文本共同进入 input hash。第 9 至 11 章新增 37 条均已落为本地哈希文件，现行 manifest 的 `pending` 为空。
- 回归角色必须继续复用锁定音色。乔家劲保持 MiniMax 港普克隆；齐夏固定成年男声；甜甜固定甜美女声。人蛇 4 条与人龙 3 条已迁移到各自独立固定音色，不再与赵海博、李尚武共享 `model + voiceId`。
- 九章 BGM：原六章 `urban-dread`、`warehouse-deception`、`bear-pressure`、`echo-grief`、`probability-dread`、`sacrifice-tension`，加第 9 至 11 章三条章节声场；SFX 仍为 27 个本地锁定文件。
- 64 段动画（原 34 + 第 9 至 11 章新增 30）全部有独立 ID、专属 CSS 选择器、受保护的开头、字幕和本地 SFX；测试禁止退回统一红线占位。
- 语音重新生成命令只用于离线制作；执行需要本机环境变量，API key 禁止进入代码、manifest、日志文档或 Git。

---

## 9. 角色连续性与伤情

### 9.1 角色状态必须跨章节继承

新章节 PLAN 至少要冻结：

```ts
interface CharacterContinuity {
  characterId: string;
  alive: boolean;
  location: string;
  injuries: string[];
  clothingVersion: string;
  portraitVersion: string;
  voiceVersion: string;
  knowledge: string[];
  relationships: string[];
  inventory: string[];
}
```

不要只保存“角色活着”，否则伤情、道具、认知和关系会在后续章节断裂。

### 9.2 第二章结束时的关键状态

- 九人全部存活。
- 甜甜右手掌有伤。
- 韩一墨肩部仍有鱼叉相关重伤和失血状态。
- 齐夏持有 4 颗“道”。
- 齐夏与乔家劲建立初步合作和信任。
- 林檎口罩/捂口鼻相关伏笔只展示，不解释。
- “回响”“招灾”“诅咒”“人狗”的完整含义仍未揭示。

新章节不能把这些状态重置为默认值。

### 9.3 第八至第十一章关键连续性

- 第八章结算后齐夏、林檎、章晨泽、老吕组成行动队；李尚武固定死亡，章晨泽交付四颗“道”。
- 第九章老吕用个人账户支付门票并固定死亡；尸身已知的“道”不能自动并入齐夏队。地狗二十颗奖励进入 `rewardBag`。
- 第十章齐夏独自行动且不携带个人“道”；本章结尾的死亡是固定剧情事件，完成后进入下一轮，不允许玩家从死亡页撤销。
- 第十一章以 `cycleReset` 开启第二轮，六账户先归零；人龙发放的四颗进入 `interviewGroup`，由李尚武暂持。
- 第十一章完成后九人加入天堂口；第十二章从原著第 106 章 / L14737 继续，不能携带未由正史确认的旧轮回物品或账目。

---

## 10. 视觉资产规则

### 10.1 来源和表述

- 官方物料决定方向、色板、气质和世界观尺度。
- 仓库内现有图片是项目原创伴生资产或确定性谜题图，不是官方动画帧或剧集剧照。
- 不能把生成资产标成官方截图。
- 不使用无来源二传图、其他同人图或演员肖像复制。
- 新视觉必须先登记来源、用途、版本和状态，再接入 UI。

### 10.2 第一章资产

- `public/art/` 下 13 个一级图片文件。
- `content/visual-asset-manifest.json` 标记 active/superseded。
- 甜甜正式版本为 `tiantian-v2`。

立绘展示硬规则：

```css
object-fit: contain;
object-position: center bottom;
```

同时必须：

- 写真实 intrinsic `width` / `height`。
- 图片 `loading="eager"`。
- `fetchPriority="high"`。
- 容器不能使用可能塌陷的 `height: 0` flex 技巧。
- 桌面和手机都不能裁头。

第一章关键 CSS：`.witness-portrait`。  
移动端已验证基准：390×844 视口，甜甜图自然尺寸 1086×1448，渲染 375×439，横向溢出为 0。

### 10.3 第二章资产

`public/art/chapter-02/` 有 16 个锁定资产，包括：

- 损坏的面试房。
- 面具内文字。
- 鱼叉墙机构。
- 家乡地图板。
- 九小一大桌板。
- 春笋锥体。
- 鱼叉雨特效。
- 方板与天花板九孔。
- 深坑、人蛇、人龙、生肖长廊、道、广场和终焉城。

文件、哈希和尺寸由 `tests/chapter-two-assets.test.mjs` 锁定。换图时不能只改文件；必须同步资产模块、清单、版本和测试，并得到视觉确认。

---

## 11. 语音、BGM、音效和动画

### 11.1 固定语音总原则

- 一人一固定音色。
- 一句一文件。
- 文件名带内容哈希。
- 文本、说话者、voiceVersion、模型、输入哈希和输出哈希必须一一对应。
- 运行时只播放本地文件。
- 文件缺失时显示错误，不得调用 TTS 补生成，也不得换成浏览器系统音色。

### 11.2 第一章语音

- 目录：`public/audio/chapter-01/voice/`。
- 文件数：18。
- 9 条证词 + 9 条追问。
- 所有 `followUp` 的 `speakerId` 均为 `qixia`。
- API `app/api/voice/route.ts` 只返回已存在的静态 URL，并设置一年 immutable cache；它不是生成接口。

乔家劲：

- 证词语音版本：`qiao-hk-clone-v1` 方向。
- 参考母带：`public/voice-references/qiao-hk-mandarin-reference-v1.mp3`。
- 授权记录：`public/voice-references/ATTRIBUTION.md`。
- 不能改回北方普通话或普通男声占位。

### 11.3 第二章语音

- 目录：`public/audio/chapter-02/voice/`。
- 文件数：23。
- 文本和原文行号：`app/lib/chapter-two/voice-lines.ts`。
- 文件与哈希：`app/lib/chapter-two/voice-assets.ts`。
- 审计清单：`content/chapter-02-voice-manifest.json`。

固定版本：

- 齐夏：`qixia-locked-v2`。
- 乔家劲：`qiao-hk-clone-v1`。
- 其余第一章角色：各自 `*-locked-v2`。
- 人蛇：`renshe-locked-v2`，`zh_male_gaolengchenwen_uranus_bigtts`。
- 人龙：`renlong-locked-v2`，`zh_male_cixingjieshuonan_uranus_bigtts`。

上述版本均有完整 input hash 和本地文件 SHA-256。2026-08-11 已完成原有两组撞音迁移：

- 人蛇 4 条、人龙 3 条均通过真实供应商 `task success`，重新下载为新哈希文件并一次性更新 manifest。
- `auditChapterTwoVoiceCollisions()` 当前返回空数组；旧 7 个冲突音色文件已作为未引用 orphan 删除。
- 完整清单位于 `docs/voice-asset-locks.md`。

### 11.4 第三至第十一章语音

- 当前现行真相源：`content/story-chapters-voice-manifest.json`。
- 当前已锁且可播放：114 条，路径 `public/audio/story-chapters/voice/`。
- 第九至第十一章新增的 37 条对白已完成整批一次性生成，现行 manifest 的 `pending` 为空。
- 运行时必须明确报告文件缺失，不能以系统 TTS、旧角色声音或远程临时 URL 代替。
- 返回人物继续复用既有 profile；新人物已经写入固定 profile、input hash 和输出 SHA-256，后续不得临时换声。

### 11.5 离线生成脚本

- 第一章：`scripts/warm-voice-assets.mjs`。
- 第二章：`scripts/render-chapter-two-voices.mjs`。
- 第三章起的共用章节：`scripts/render-story-voices.mjs`；校验使用 `npm.cmd run story:voices:check`。
- 示例环境变量：`config/lingke-tts.example.env`。

真实 API key 不能提交、不能写进文档、不能放在前端。生成只在新增或经批准重做台词时执行。

### 11.6 BGM 与 SFX

- 3 条 BGM：`room-tension`、`harpoon-crisis`、`termination-reveal`。
- 14 个 SFX：面具、墙体、链条、座钟光束、木裂、盾牌闭合、鱼叉雨、受伤、断绳、地板升降/坍塌、拉杆、门、钟声。
- 文件与哈希：`content/chapter-02-audio-manifest.json`。
- 音频导演会在语音播放时压低 BGM，结束后恢复。
- 共用章节系统第 3 至 11 章合计 9 条 BGM、27 个 SFX；均为本地静态文件并进入资产清单。

浏览器自动播放限制要求：第一次用户点击必须真正启动声音。不能在首次点击时因为状态反转而变成“静音”。

### 11.7 动画

动画 ID：

```text
mask-writing-reveal
wall-holes-open
table-turn-right
table-split
shield-lock
harpoon-volley
rope-retract
rope-cut-release
ceiling-holes-open
floor-rise
floor-collapse
snake-lever
corridor-doors
city-reveal
```

定义在 `app/lib/chapter-two/animation.ts`。每个动画有：

- 时长。
- 最早可跳过时间。
- SFX 列表。
- 无障碍字幕。

当系统启用 `prefers-reduced-motion` 时，逻辑仍完整，只把动画压缩到约 80ms，不能跳过状态转换。

共用章节系统第 3 至 11 章合计 64 段事件动画：第 3 至 8 章原有 34 段，第 9 至 11 章新增 30 段。每个 ID 都必须有独立 CSS 选择器、字幕、跳过门槛和状态完成回调。

---

## 12. 单机存档

存档键：

```text
zhongyan:solo-save:v2  第一、二章旧档，继续读取
zhongyan:solo-save:v3  第三至第十一章主档（envelope version 3；内部章节状态 schema 3）
```

envelope：

```ts
interface StorySaveEnvelope {
  version: 3;
  updatedAt: string;
  completedChapters: number[];
  activeChapter: SoloChapterId; // 1..11
  chapters: Partial<Record<StoryChapterId, StoryChapterState>>; // 3..11
  lockedAssetVersions: {
    portraits: string;
    voices: string;
  };
}
```

门禁：

- 第一章正确结算后 `completedChapters` 加入 `1`。
- 第二章只允许在 `canEnterChapterTwo()` 为真时进入。
- `loadStorySave()` 会迁移并持续合并 v2 的第一、二章完成标记，避免先创建 v3 后丢失旧进度。
- 第三至第十一章要求此前全部章节都出现在 `completedChapters`，不能只信任紧邻前一章标记。
- `saveStoryChapter()` 只在章节状态为 `complete` 时写入完成标记。
- 调试解锁会写入合法章节状态和前置完成标记，但不写答案。
- 畸形 JSON、未知场景或不匹配 schema 会回退到安全初始状态。
- envelope 的版本仍为 3，不要与章节内部 `schemaVersion: 3` 混淆。章节状态迁移链为 schema 1 单一 `daoCount` → schema 2 分账户 ledger → schema 3 六账户 ledger + `puzzleAttempts`。
- schema 1/2 旧档迁移时初始化 `puzzleAttempts = {}`；恢复时只接受当前章节可达谜题 ID 的非负整数，不能信任存档中伪造的未来谜题次数。
- 第十一章的 `cycleReset` 必须把六账户归零后再记录第二轮账目，不能把第九、十章的奖励袋、尸身“道”或已焚毁数量带入新轮回。

---

## 13. 首页调试入口

实现：`ChapterDebugPortal`，位于 `app/page.tsx`。

要求：

- 首页显示“测试人员调试入口 / 普通用户请勿点击”。
- 可直接进入第一至第十一章。
- 第二章沿用 v2 测试档；第三至第十一章调用 `unlockStoryChapterForTesting()` 写入 v3 合法测试档。
- 不显示谜底。
- 不上传测试档。
- **只在 `screen === "identity"` 渲染一次。**
- 进入 room、vote、ending 后完全从 DOM 移除。

历史故障：固定定位调试入口曾覆盖第一章角色按钮，导致玩家点甜甜时打开调试面板，看起来像角色图丢失。测试必须继续保证 `<ChapterDebugPortal />` 只有一个首页 render。

---

## 14. 联机代码：保留但暂不优先

现有路径：

- `/room`：九人联机房 UI。
- `/api/rooms`：创建房间。
- `/api/room`：加入、读取和房间动作。
- `app/lib/room-store.ts`：D1 持久化。
- `app/lib/room-logic.ts`：阶段与九票结算纯逻辑。
- `db/schema.ts`：房间、席位、投票和消息表。

当前联机逻辑包括：

- 六位房间码。
- 私密 seat token。
- 9 人满员后开始。
- lobby -> rules -> identity -> stories -> deduction -> vote -> result。
- 每席独立投票，九票到齐后结算。
- 房间讨论消息。

但当前产品决定先做单机 RPG。下一位技术人员：

- 不要删除联机代码。
- 不要在首页重新推广联机入口。
- 不要让 D1/Cloudflare 配置阻塞 Render 上的单机页面。
- 除非重新获得明确需求，不要先补联机断线、主持人控制或聊天功能。

---

## 15. 自动测试

`npm.cmd test` 先执行 strict typecheck 与完整构建，再运行 `tests/*.test.mjs` 的全部 Node 测试；不要维护会漏掉新测试文件的手写短列表。主要分组：

| 文件 | 重点 |
|---|---|
| `tests/liar-game.test.mjs` | 仓库原文文件与哈希、第一章答案、人物、二百万链、音色锁、静态音频、证据门禁、空气账、九次追问 |
| `tests/rendered-html.test.mjs` | SSR、首页、调试入口、第一章视觉资产、立绘尺寸、教程和惩罚文案 |
| `tests/room-logic.test.mjs` | 联机阶段顺序和九票结算 |
| `tests/chapter-two-canon.test.mjs` | 第二章范围、固定伤情、赵海博地点、观察不泄题 |
| `tests/chapter-two-engine.test.mjs` | 六段主流程、错误标记、地图、盾牌、逻辑分支、正史通关 |
| `tests/chapter-two-save.test.mjs` | 门禁、畸形档、保存恢复 |
| `tests/chapter-two-assets.test.mjs` | 16 图、3 BGM、14 SFX、23 语音、14 动画、齐夏男声、乔家劲港普 |
| `tests/story-chapters-canon.test.mjs` | 第3至11章正史结果、角色立绘和固定音色身份 |
| `tests/story-chapters-source.test.mjs` | 原文哈希、每个来源坐标所属章节、逐字 quote、adaptation/summary 契约、防泄题 |
| `tests/story-chapters-integrity.test.mjs` | 连续边界、唯一 ID、谜题完整性、人物与立绘、64段专属动画、关键数值 |
| `tests/story-chapters-engine.test.mjs` | 九章正史通关、六账户道账、局部尝试、固定剧情死亡、可重试死亡与检查点 |
| `tests/story-chapters-save.test.mjs` | 内部schema1/2→3迁移、v3 envelope合并、全前置门禁、无答案测试档、3-11章恢复 |
| `tests/story-chapters-assets.test.mjs` | 视觉 provenance、安全区、9 BGM、27 SFX、语音/图片文件哈希、音频竞态 |
| `tests/story-chapters-voice.test.mjs` | 回归角色跨章锁定、现有77条语音配置/文本/文件锁；第9-11章新增语音在完成离线生成后才纳入文件存在门禁 |
| `tests/e2e/e2e-smoke.test.mjs` | 真实 Chromium 点击、fresh/刷新恢复、1-11章9视口溢出、立绘边界与多人横向rail |

任何新章节至少增加四类测试：

1. **正史测试**：角色、伤情、道具、知识和事件顺序。
2. **规则测试**：成功、可修正错误、不可逆死亡、检查点恢复。
3. **资产测试**：每个清单条目对应真实文件、哈希和尺寸。
4. **页面测试**：SSR、入口门禁、关键提示、不能泄题。

手工浏览器验收不能被单元测试替代。

---

## 16. 浏览器验收矩阵

### 16.1 桌面

- 身份牌可翻转且文字清楚。
- 第一次用户手势可启动 BGM。
- 规则抽屉关闭后六个热点可点。
- 完成观察后九个角色按钮可点。
- 每张立绘完整，不裁头、不被文本覆盖。
- 证词、追问、草稿和投票按钮都可达。
- 错误草稿逐项标红。
- 死亡后可回到正确检查点或起点。
- 控制台无应用错误。

### 16.2 响应式 9 视口矩阵

真实 Chromium E2E 固定覆盖：

```text
320×568, 360×800, 390×844, 430×932,
768×1024, 1024×768, 1366×768, 1920×1080,
844×390
```

- 页面无横向溢出。
- 顶部 HUD 不覆盖主要按钮。
- 角色抽屉内图片完整，文本区域可继续纵向滚动。
- 同幕超过四人时启用横向 portrait rail；所有角色都有独立卡位，rail 可触摸/滚轮滚动，标签与人物不重叠。
- “齐夏即时思路/现场笔记”可触摸滚动，有可见滚动反馈。
- 固定调试控件不进入 gameplay。
- 浏览器音量不为零时，BGM、SFX、证词和追问均可听。
- 系统音量浮层不应被误认为网页遮挡，但网页必须避开自身 fixed 控件覆盖。
- 844×390 短高横屏中动画跳过按钮、死亡重试和完成页主按钮仍可滚动到达。

### 16.3 生产验证

不能以以下结果宣称上线成功：

- `git push` 成功。
- Render 返回 HTTP 200。
- 首页能打开。

必须：

1. 记录本次 commit。
2. 等待 Render 切换到新的 JS/CSS 资产哈希。
3. 使用 cache-busting 新标签页，例如 `?qa=<commit>`。
4. 验证本次修改的独特文本、类名或交互。
5. 本地先跑完整 9 视口矩阵；生产至少用代表性桌面和 390×844 手机各走一次受影响路径。
6. 检查 console error/warn。

---

## 17. Git 与 Render 发布流程

```powershell
cd <克隆后的 zhongyan 项目目录>

$repo = (Resolve-Path ".").Path.Replace("\", "/")
git -c "safe.directory=$repo" status --short
npm.cmd run lint
npm.cmd test
git diff --check

git add -- <明确的文件列表>
git commit -m "<说明真实变更>"
git -c "safe.directory=$repo" push origin main
```

发布后访问：

```text
https://zhongyan.onrender.com/?qa=<commit>
```

检查页面源代码中的新 `page-*.js` / `index-*.js` 资产名，确认不是浏览器缓存的旧包。

项目边界固定：

- 仓库：`firefoxy1015/zhongyan`。
- 服务：`zhongyan.onrender.com`。
- 不得操作 `boardgame`、`boardgame-vault` 或其他 Render 服务。

---

## 18. 新章节的标准制作流程

下一位技术人员继续第十二章时，按以下顺序，不要直接写 JSX。第十二章处于制作中；在正史、规则、资产和语音门禁全部完成前，不得把半成品路由列为已完成章节。

### 阶段 1：正史审计

1. 从第十一章终点（原文第 105 章 / L14736）继续定位，第十二章起点必须是原著第 106 章 / L14737。
2. 记录章节标题、起止行、场景、出场角色和事件。
3. 列出所有不可提前解释的伏笔。
4. 冻结开场和结束镜头。
5. 生成第十二章的 canon audit 文件。

### 阶段 2：角色状态冻结

为每位角色记录：

- 生死。
- 伤情。
- 位置。
- 已知信息。
- 关系变化。
- 道具和“道”。
- 立绘版本。
- 音色版本。

### 阶段 3：把剧情变成桌游动作

每个场景必须明确：

- 玩家观察什么。
- 玩家整理什么。
- 玩家真正推演或操作什么。
- 正确解法依赖哪些已获取事实。
- 可修正错误怎样提示、代价多少。
- 哪些行为不可逆并会死亡。
- 死亡回到哪个检查点。

不要把原文段落简单切成“下一句”按钮。

### 阶段 4：数据与引擎

优先扩展现有共享模块：

```text
app/lib/story-chapters/canon-12-*.ts
app/lib/story-chapters/canon.ts
app/lib/story-chapters/engine.ts
app/lib/story-chapters/save.ts
app/chapter/StoryChapterGame.tsx
```

先让 reducer 在无 UI 情况下可完整通关和死亡，再写界面。

### 阶段 5：视觉 PLAN

每个资产先定义：

```ts
{
  id,
  scene,
  sourceReference,
  purpose,
  dimensions,
  mobileCropRule,
  version,
  status
}
```

立绘保持角色脸、服装、年龄和气质连续，不因生成批次改变人物。

### 阶段 6：语音 PLAN

1. 先写对白与 `sourceRef`。
2. 决定说话者，不能把齐夏追问分配给证人。
3. 复用锁定 voiceVersion。
4. 使用有效供应商凭据仅在离线制作阶段生成一次；2026-08-11 已完成第二章 7 条迁移和第九至第十一章 37 条新增语音，凭据未写入仓库，运行时不请求供应商。
5. 写入静态文件和哈希清单。
6. 测试每句映射和所有文件存在。

### 阶段 7：动画和音频

动画必须服务状态变化，例如墙体打开、机关启动、伤情发生、世界揭示；不要用无意义粒子代替关键动作。

每个动画记录：

- 触发 action。
- 对应正史事件。
- 时长。
- 是否可跳过。
- SFX。
- reduced-motion 行为。
- 完成后目标状态。

### 阶段 8：验收和发布

1. 正史自动测试。
2. 纯引擎完整成功路线。
3. 每个死亡分支。
4. 资产/语音哈希。
5. SSR 和门禁。
6. 桌面实机。
7. 9 视口真实浏览器矩阵，生产再复验代表性桌面与 390×844 手机。
8. 推送并等 Render 新资产。
9. 线上再次走受影响路径。

---

## 19. 常见失败及对应修正

| 失败 | 根因 | 正确做法 |
|---|---|---|
| 做成角色档案展示页 | 没有把信息转成玩家决策 | 每段剧情必须有观察、推演或操作 |
| 巨大章名遮住画面 | 把海报构图当游戏 UI | 标题退到 HUD，场景和可交互物优先 |
| 立绘头部被裁 | 固定高度 + `cover` 或塌陷布局 | intrinsic 尺寸、非零行高、`contain`、桌面/手机实测 |
| 点击角色却打开调试入口 | fixed 调试层覆盖 gameplay | 调试入口只在身份首页渲染 |
| 没声音 | 未从用户手势启动、音量层过高/过低或资源缺失 | 首次点击启动，显式开关，静态文件检查，手机实听 |
| 看起来像有 TTS 但没有声音 | 玩家 UI 暴露“模型/音色档案”而音频未接通 | 隐藏后台元数据，玩家只看角色对白和播放状态 |
| 每次点击生成语音 | 把生成接口放进运行时 | 预生成一次、哈希文件、运行时只播放 |
| 追问声线错误 | 把 follow-up 绑定到当前证人 | 所有 follow-up speaker 固定为齐夏 |
| 乔家劲没有港普 | 用普通男声或只调音高 | 固定 `qiao-hk-clone-v1`，使用已锁参考和音频 |
| 错误只扣时间 | 只实现惩罚，没有诊断 | 标红字段并写具体机制错误，再扣时间 |
| 观察区直接放答案 | 数据层把 deduction 混入 clue | 原始观察与推导结果分开并写防泄题测试 |
| Render 仍是旧版 | 只看 push/HTTP 200 | 轮询资产哈希，cache-busting 新标签页复测 |
| 新章角色变脸/变声 | 没有角色版本锁 | 角色圣经 + portraitVersion + voiceVersion + 哈希测试 |

---

## 20. 建议的下一步优先级

### P0：交接后先验证，不立即扩章

1. 拉取 `main`。
2. 跑 typecheck、lint、全部 Node 测试、真实浏览器 E2E 和 `git diff --check`。
3. 本地走第一章、第二章以及第三至第十一章调试入口，并跑完整 9 视口矩阵。
4. 确认 Render 当前包与 `main` 一致。
5. 核对线上独有标题/资源哈希，而不是把 push 成功或 HTTP 200 当作上线完成。

### 已完成：解除语音阻塞

1. 供应商凭据只在离线制作进程中使用，未进入仓库、前端、manifest 或日志。
2. 人蛇 4 条与人龙 3 条已经重做，撞音审计返回空数组。
3. 第 9 至 11 章新增 37 条对白已经整批生成，写入本地文件、完整 input hash 与输出 SHA-256。
4. `chapter2:voices:check`、`story:voices:check` 和全套语音测试均已通过；现行 manifest 为 114 个 assets、0 pending。

### P2：建立统一角色圣经

把目前分散的角色信息集中到版本化数据模块，例如：

```text
content/character-bible.json
app/lib/characters.ts
```

同时保留旧导出兼容，避免一次大重构破坏现有章节。

### P3：第十二章完整 PLAN 与实现

从原著第 106 章 / L14737 继续审计，提交计划给产品负责人确认；没有确认不要写第十二章 UI。当前“制作中”不等于可把 `/chapter/12` 暴露给普通玩家。

### P4：继续收敛共享章节框架

第 3 至 11 章共享框架已经稳定；后续只抽取真正重复且有测试保护的能力：

- 通用 HUD。
- 通用检查点死亡页。
- 通用静态对白播放器。
- 通用资产/语音清单验证器。
- 版本化章节存档迁移。

不要为了“架构漂亮”先重写已经可用的第一章。

---

## 21. 最终交接验收清单

下一位技术人员可以在首次接手时逐项打勾：

- [ ] 工作目录是 `zhongyan-online-tabletop`，不是 boardgame 项目。
- [ ] 当前分支是 `main`。
- [ ] 仓库内 `reference/canon/` 原文存在，且已确认 SHA-256。
- [ ] 已阅读本文件、`docs/chapter-02-plan.md`、`docs/chapter-03-05-plan.md`、`docs/chapter-06-08-plan.md` 和 `docs/chapter-09-11-plan.md`。
- [ ] `npm.cmd run typecheck` 通过。
- [ ] `npm.cmd run lint` 通过。
- [ ] `npm.cmd test` 全部通过且包含 source、integrity、voice 新测试。
- [ ] `npm.cmd run e2e` 真实 Chromium 通过。
- [ ] `git diff --check` 通过。
- [ ] 第一章身份牌 -> 规则 -> 6 观察 -> 角色证词可操作。
- [ ] 第一章九张立绘在桌面和 9 视口矩阵均不裁头。
- [ ] 第一章证词使用角色音色，追问使用齐夏男声。
- [ ] 乔家劲保持港普方向。
- [ ] 第一章错误会具体标错，60 分钟仍会死亡。
- [ ] 第一章正确投人羊后第二章解锁。
- [ ] 第二章地图、盾牌、救援、天降死亡、是与非均可完成。
- [ ] 第二章固定伤情不会被清空。
- [ ] 死亡页面显示具体原因并回到正确检查点。
- [ ] 第二章 14 段动画、BGM、SFX 和静态对白能播放。
- [ ] 第三章七黑剑证据板与韩一墨正史死亡可完成。
- [ ] 第四章人鼠规则漏洞、赌命死亡和朱雀事件可完成。
- [ ] 第五章地牛八幕、黑熊死亡分支和九十六颗“道”结算可完成。
- [ ] 第六章九十六颗焚毁、乔家劲/甜甜固定死亡与静默撤退可完成。
- [ ] 第七章 `74/99`、真假话嵌套与人猪固定死亡可完成。
- [ ] 第八章空面具、异常物证、人兔残局、李尚武舍手与四颗转账可完成。
- [ ] 第九章身份牌、双锁递送、凯撒密码、走廊搏斗、老吕固定死亡、地狗结算与回响边界可完成。
- [ ] 第十章伤口处理、李尚武旧债、错误天数、夜路出租车与无边城市可完成；齐夏固定死亡继续正史而非进入重试页。
- [ ] 第十一章彩票账板、巨石可重试死亡、公寓固定剧情死亡、第二轮说谎者、鱼叉、两次配药与天堂口邀请可完成。
- [ ] 第十一章轮回开始时六账户正确重置，结算后四颗“道”只进入 `interviewGroup`。
- [ ] 第3至11章71幕、9条BGM、27个SFX和64段独立事件动画可进入；多人物舞台使用可滚动横向rail且不叠压。
- [x] 第3至11章114条固定对白通过文件与哈希锁；第9至11章新增37条均为本地静态文件，manifest 为0 pending，没有运行时TTS。
- [x] 人蛇4条与人龙3条已更换为各自独立固定音色，撞音审计为空，旧冲突文件已清理。
- [ ] 2→3 至 10→11 点击完成页链接都会重开目标首场，观察后刷新仍保留；第11章完成页不出现假的第12章入口。
- [ ] 320×568 至 1920×1080 的9视口E2E无横向溢出，844×390短高横屏的主按钮仍可达。
- [ ] 首页调试入口不会出现在 gameplay DOM。
- [ ] 生产站点加载的资源哈希与当前部署一致。
- [ ] 没有把任何真实 API key 提交进仓库。

语音阻塞已经解除；完成其余发布检查后，下一项为第十二章的正史 PLAN 与可发布实现。
