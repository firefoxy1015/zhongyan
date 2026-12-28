# 真实浏览器 E2E Smoke

`npm run e2e` 使用 Playwright 驱动真实 Chromium 浏览器，不读取源码来代替点击验收。默认流程为：

1. 执行生产构建；
2. 在 `127.0.0.1:4317` 启动本地站点；Windows 默认使用读取 `dist` 的 production harness，其他平台默认使用 `vinext start`；
3. 用Playwright Chromium（备用系统 Chrome、Edge） 运行 `tests/e2e/e2e-smoke.test.mjs`；
4. 测试结束后关闭本地服务器。

首次运行时建议安装 Playwright Chromium：

```powershell
npm.cmd run e2e:install
npm.cmd run e2e
```

## 固定验收内容

- 从首页开始，用真实按钮、拖放替代操作和键盘，在 1366×768、320×568 各走完第 1–11 章。每次跨章前故意写入下一章的旧完成档，确认进入第一幕。测试会核对关键余额、闯关和结算，不只看 URL。
- 布局矩阵：320×568、360×800、390×844、430×932、768×1024、1024×768、1366×768、1920×1080、1024×600、600×600、568×320、844×390。逐场检查载图、裁剪、人物与物证间距、调查点可点性、横向溢出；操作台在两轮通关中另查。横向人物带可以内部滚动，页面本身不可左右漂移。
- 测试入口用 sessionStorage；正式玩家用 localStorage。验收持久化、静音与真实音频时间推进、手动停止与自然播完的不同后果、写入失败后的显式重试。
- 额外走错路，核查压力、死亡提示、检查点、半途存档、重复扣罚保护；用非减效路径检查抽牌、四次发问、枪响及关键过场。非全覆盖人工试听，不能代替真机扬声器、手势或特定浏览器验收。
- 自查材料在 `outputs/playwright/`，包括按场景命名的 PNG 和 `geometry-failures.json`。检查日志的实际失败条目，不以截图文件存在代替断言。该目录不参与运行或打包。

## 离线交付验收

1. 先在仓库根目录运行 `npm run portable`，再运行 `npm run portable:test`。后者不重新打包，不使用开发服务器，避免误测另一个版本。
2. 测试先在内存解压 `outputs/zhongyan-offline.zip`，检查允许的目录、文件类型、配音数量，并把每个文件与 `outputs/zhongyan/` 逐字节比较。任何差异都不能交付。
3. 浏览器上下文强制断网，直接载入 `file:` 下的入口；共用网页验收的全部操作路径。首页另测首次锁章、取消重玩、继续本章以及十一张章节封面解码。配额不足测试在当前文档直接安装模拟故障，不能依赖 hash 导航重新载入页面。
4. 离线截图和几何检查写入 `outputs/playwright/portable/`。浏览器窗口尺寸模拟不等于 iOS、Android 或真机音量验收。网页和离线版单独验收，一边通过不代表另一边通过。

## 可选环境变量

| 变量 | 作用 |
| --- | --- |
| `E2E_BASE_URL` | 对已经部署或已经启动的网站运行；设置后不构建、不启动本地服务。 |
| `E2E_PORT` | 修改本地 smoke 端口，默认 `4317`。 |
| `E2E_SKIP_BUILD=1` | 跳过构建，直接启动所选本地服务模式。 |
| `E2E_SERVER_MODE=harness` | 强制本地服务模式为 `harness`、`dev` 或 `start`。Vinext 0.0.50 的 Windows production static cache 使用反斜线键，`start` 会让 `/assets/*` 返回 404，因此 Windows 默认由 harness 提供同一份 `dist/client` 静态文件并调用 `dist/server`。部署验收应使用 `E2E_BASE_URL`。 |
| `E2E_BROWSER_CHANNEL=chrome` | 强制浏览器通道；也可用 `msedge` 或 `bundled`。 |
| `E2E_HEADED=1` | 显示浏览器窗口，便于人工观察。 |

部署后验收示例：

```powershell
$env:E2E_BASE_URL='https://zhongyan.onrender.com'
npm.cmd run e2e
```

E2E 与普通单元测试分开执行，因为它会启动生产服务并改写隔离浏览器上下文中的 `localStorage`。测试不会读取或改动用户日常 Chrome 配置。
