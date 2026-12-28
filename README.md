# 十日终焉 · 终焉之地

非官方同人游戏。当前主线是单机剧情推理桌游，第 1–11 章对应所提供原文的第 1–105 章。不是 1496 个发布单元都已做成游戏。旧联机实验仍在 `/room`，与单机存档无关。

- **从这里开始**：`npm ci`，然后 `npm run dev`。在终端提示的地址进入主菜单。普通玩家选择「开始游戏」；测试人员可用右下角的独立入口，跳章不解锁主存档。
- **给玩家的离线版**：开发机执行 `npm run portable` 和 `npm run portable:test`。只需交付 `outputs/zhongyan-offline.zip`。玩家完整解压后用桌面浏览器打开 `zhongyan/index.html`，不需要 Node、联网、账号或 API 密钥。存档在当前浏览器中，与在线版分开。移动目录前注意保存路径可能变化。
- **接手开发**：先读 [重制版地图与不变量](docs/solo-rebuild.md)、[浏览器验收](docs/e2e-smoke.md)，再查 [原技术交接](docs/technical-handoff.md) 的正史、人物与资产资料。旧界面步骤、测试和路径以重制版为准。
- **进度**：第一章环顾圆桌、辨认身份、听证、标记疑点与投票；第二章连地图、拼挡板和营救；第三至十一章 71 个场景，包含翻找货架、黑熊围猎、棋碗分配、铁盒交接、彩票账与轮回抉择。第十二章从原文第 106 章 / L14737 起，尚未开放。
- **后果**：允许尝试和撤回，提交前说明代价。错误指出证据或具体位置，重复提交未改变的错误摆法不会连续扣罚。致命错误解释死因并允许从检查点重试；剧情中的人物死亡不等同于本局失败。
- **演出**：角色语音固定为本地文件（18 + 23 + 114），运行时不合成、不请求第三方密钥。设置可调整音量、自动对白、字级和动效。项目自制画面及比例不变的显示纹理分别记录在 `content/requiem-art.json` 与 `content/display-art.json`，不作为官方素材宣传。
- **原作索引**：`content/canon-manifest.json` 记录正篇 1359、番外 136、完结感言 1 的来源行与校验信息，不把原文全文打包到 Web 端。

## 原文与视觉规则

原文基线已随仓库保存于：

[`reference/canon/十日终焉 1--1496 完结 杀虫队队员.txt`](reference/canon/%E5%8D%81%E6%97%A5%E7%BB%88%E7%84%89%201--1496%20%E5%AE%8C%E7%BB%93%20%E6%9D%80%E8%99%AB%E9%98%9F%E9%98%9F%E5%91%98.txt)

所有工作人员克隆仓库后即可生成正史清单，无需访问原开发电脑：

```powershell
npm.cmd run canon:manifest
```

只有在审计另一份原文版本时，才用环境变量覆盖默认路径：

```powershell
$env:CANON_SOURCE = "C:\\path\\to\\十日终焉.txt"
npm.cmd run canon:manifest
```

视觉出处与允许用途位于 `content/official-visual-reference.json`：

1. 实体书与官方出版物：标题、封面与卷册语汇。
2. 腾讯视频与番茄动漫官方动画物料：人物、生肖、终焉之地与回响表现。
3. 腾讯视频与柠萌影视官方剧集物料：建筑、服化道与写实材质；不混入默认动画桌游皮肤。

## 开发命令

```powershell
npm ci
npm run dev
npm test
npm run lint
npm run art:check
npm run voice:check
npm run chapter2:voices:check
npm run story:voices:check
npx playwright install chromium
npm run e2e
```

`npm run art:pack` 会从已有角色与背景图重新生成显示纹理，日常检验用只读的 `art:check`。浏览器验收包含 12 种屏幕尺寸和两轮完整流程。本地通过不表示已经发布，线上版本须另行核验。

## 下一章

先按第 106 章起点冻结原文范围、入章余额与角色状态、可亲手操作的物件、风险与错因、立绘动画和固定台词，再接入章节注册和存档。禁止复用第十一章结算伪造入口，禁止重生成已锁定的角色语音。
