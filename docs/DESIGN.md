# Weektrace 设计备忘

## 数据流

```
DSH sessionQuery   OpenCode SQLite   Codex JSONL   Antigravity DBs   Pi JSONL   Claude Code JSONL
        │                 │                │                │              │              │
        └─────────────────┴── detectSourceIds() → only detected adapters in src/sources/*.js ─┘
                                          │  (全部只读；一个来源失败只产生警告)
                                          ▼
                          src/discover.js  只读、确定性摘录
                    │
                    ▼
  WeektraceStore  本地原子 JSON · 审核 · 终稿快照
       │                     │
       ▼                     ▼
  /api/weektrace      src/share.js 单文件 HTML
       │
       ▼
  client.js  main + sidebar.panellist
```

## 生命周期

- `apply` 注册同源 HTTP prefix 与 30 秒一次的轻量检查；从插件卸载时一并清理。
- 状态机的唯一键是本地周一日期 `weekStart`。每个报告有 `draft`（当前可审核修订）和 `finals[]`（每次定稿的不可变快照）。
- 定时器只处理 `lastHandledOccurrenceAt` 之后到期的编发时点。成功创建 / 跳过（已有记录）才推进游标；失败保留游标并设置 5 分钟退避，避免丢掉待办。
- 所有写入经单条 Promise 队列串行，先在副本上修改，再原子重命名文件，最后替换内存状态。
- 当前打开的页面每 30 秒静默同步一次状态；页面自己的操作都走同一条 HTTP 表面。

## 为什么不用外部数据库或 LLM

周报是低频数据（每周一份），可读的 JSON 与原子替换已经足够，避免额外依赖、服务与权限。摘要由助手当周的汇报摘录而来，不引入额外模型费用，也不让模型猜测你的工作。审核是核心，不是装饰。

## 多来源适配

- 每个适配器返回同样的 `{ source, items, warnings, stats: { daily, toolTotals, ... } }`；`src/sources/index.js` 汇总成统一的 `stats`、`scan` 和 `sources[]` 来源雷达。条目的稳定 id 是 `auto:<source>:<root-session-id>`。
- OpenCode 使用 `node:sqlite` 打开只读 `opencode.db`；Codex / Claude Code 逐行读 rollout JSONL；Antigravity 从 summaries DB 的 FTS 正文取内容，并从每个 `conversations/<id>.db` 的 protobuf 载荷中提取工具名与 `Created At` 时间。没有额外 npm 依赖。
- `WeektraceStore.refreshWeek()` 只把尚未存在的 id 追加进草稿，保留已有的审核、改写与手动项。`autoUpgradeSources()` 在插件启动时补做一次旧草稿升级，并识别旧版自动导语以刷新为多来源版；已定稿不触碰。
- `detectSourceIds()` 在每次扫描前探测本机真实存在的来源；未安装的 agent 不进入报告，也不占据界面。Pi 读取活动 leaf 分支、跳过 fork；Claude Code 仅在数据目录或 `claude` 可执行文件存在时出现。
- 数据目录从旧名 `~/.dsh/weekfold/` 迁移到 `~/.dsh/weektrace/`：只在目标文件缺失时读取一次旧 JSON 并复制，旧文件保留。
- `node:sqlite` 或某个来源不可用时，错误作为来源警告计入 `scan.warnings`，定稿前必须由用户确认知悉。

## 页面信息架构

- 顶端：只有 masthead 的品牌；不再有独立 hero、指标条或来源条，也不放设置入口。
- 工作卡：编务台左侧是一张 `WEEKLY EDITION / THE WORK` 大卡，与右侧编务台共用 `--wf-desk-h` 高度（桌面端 `clamp(640px, 100vh - 160px, 840px)`，窄屏自动改为内容高度）。
- 工作卡上部（约 1/3 或更少）：`.wf-issue-top` 两列，左为 `compact` 封面（可翻期，160×184；`.wf-issue-brief` 也固定为 184px，左右同高对齐）；右侧 `.wf-issue-brief` 把标题、期号/状态、审核进度、关键数字和来源雷达融合成同一个 brief 区。Agent 来源为两行网格（桌面每行 3 个、窄屏每行 2 个；行高 25px、两行总高 54px、`overflow: hidden` 超出两行隐藏）。每个标签内容单行：agent 名 + 仅「项 · 扫描」统计。默认降低对比度，悬停时恢复清晰；整个来源区与上方 facts 之间留出额外间隔。
- 工作卡下部（约 2/3 高）：`.wf-work-body` 两列，左为单列工作项列表（底部固定一个「补充一项」按钮），右为选中事项的聚焦详情（证据/编辑表单）；详情右下角有带 12px 锁图标的 9.5px 本机数据说明，右对齐并 sticky 在详情底部。列表和详情各自内部滚动，工作卡本身保持固定高度。
- 封面翻期：封面底部有更早/更新一期按钮与 `1 / N · 全部往期`；封面正面可点击，焦点在封面时左右方向键也可换期。换期走同一个 `chooseWeek`，正文、来源、审核区、版本一起切换。
- 无独立卷首语：自动生成的 headline / intro 不在主面板出现；数据仍用于分享页，可在编务台「分享页文案」中编辑。
- 侧栏：只保留编务台（审核进度、齿轮设置按钮、定稿、版本、分享）与下一次自动编发提示；桌面端编务台与工作卡等高。
