# reelvault

> **A structured, AI-agent-friendly home for video projects — one format, macOS + Windows, plain text only.**

`reelvault` 是一套**视频素材盘的整理格式 + 配套工具**。它把一块（或多块）硬盘变成一个结构清晰、可快速检索、适合剪辑、并且能被 AI agent 安全读写的视频素材库。

它不要求你换文件系统、不装驱动、不用数据库。**整块盘就是普通文件夹 + 一堆纯文本 `.md` / `.json` 文件**，Mac 和 Windows 插上就能读写。

---

## 为什么需要它

视频创作者普遍遇到四个问题：

1. **素材找不到** —— 文件散落在下载、相机卡、桌面，跨项目复用靠记忆。
2. **目录要么太乱要么太死** —— 随手建文件夹三个月后成垃圾堆；订死的结构又不适合真实拍摄。
3. **剪辑软件一移动就断链** —— 原片改名、代理命名不一致，重连（relink）耗时且易错。
4. **AI agent 不敢让它自动整理** —— exFAT 无日志、无回收站，一次误操作不可逆，agent 需要一套明确且可校验的规则。

`reelvault` 用「**项目为轴 + 少量固定分区 + 双版本文本索引 + 单一 agent 规则源**」同时解决这四点。

## 核心设计原则

| 原则 | 含义 |
|---|---|
| **项目为轴，日期为键** | 一个项目的所有素材住在同一文件夹；日期前缀保证排序即时间序。 |
| **原片永不改名** | 相机原始文件名一字不改，改名会断掉剪辑软件链接。 |
| **代理与原片逐字符同名** | 代理放 `proxy/` 子目录，文件名（含大小写）与原片完全一致，一键重连。 |
| **`.json` 是真相，`.md` 是视图** | 索引只写 `.json`，`.md` 由脚本渲染；永不手改 `.md`，两份永不脱节。 |
| **磁盘是唯一真相，索引可重建** | 索引乱了跑一次 `rebuild` 即可；不把索引当宝贝。 |
| **写操作默认 dry-run** | 先看「将做什么」，加 `--apply` 才真正落盘。 |
| **单一规则源** | 根目录 `AGENTS.md` 是 agent 唯一需要读的规则文件，也是结构变更的唯一落点。 |

完整推导过程见 [`docs/design-rationale.md`](docs/design-rationale.md)（记录了 16 位领域专家的并行评审与 7 轮迭代）。

---

## 目录结构一览

```
<卷根>/                          # 例：E:\ 或 /Volumes/WORK
├─ AGENTS.md                     # AI agent 操作总纲（唯一规则源，不可改）
├─ 00_inbox/                     # 外来素材暂存（下载、收到的文件），30 天未归类即清理
├─ 10_projects/                  # 活跃项目
│   └─ 2026-12-04_skadis-hook/
│       ├─ 01_footage/           # 原始素材（只增不改），按拍摄日分子目录
│       │   └─ 2026-12-04_shoot-a/
│       │       ├─ A001/
│       │       │   ├─ C0001.MOV          # 原片，永不改名
│       │       │   └─ proxy/C0001.MOV    # 代理，与原片逐字符同名
│       │       └─ README.md              # 拍摄日说明
│       ├─ 02_audio/             # 音乐 / 音效 / 旁白
│       ├─ 03_edit/              # 剪辑工程，按版本
│       │   ├─ v001_rc/
│       │   └─ v003_fc/
│       ├─ 04_docs/              # brief / 验收 / 授权 / 退役单
│       └─ NOTES.md              # 项目随手记（人写）
├─ 20_library/                   # 跨项目复用素材（音乐 / 图形 / 字体 LUT）
├─ 30_archive/                   # 归档项目（按年）
├─ 90_exports/                   # 成片交付（唯一归属，不重复）
└─ _verify/                      # 索引与校验中心
    ├─ catalog.json / catalog.md       # 全盘文件清单
    ├─ checksums.json / checksums.md   # 哈希校验清单
    ├─ index.json / index.md           # 目录树索引
    ├─ render.js                       # .json → .md 渲染脚本
    └─ scripts/                        # 自动化脚本集
```

编号用 `00 / 10 / 20 / 30 / 90` 而非 `0 / 1 / 2`：两位定宽让字典序恒等于数值序，步长 10 留出插入位（将来加 `15_` 不必重命名已有目录）。详见 [`docs/structure.md`](docs/structure.md)。

---

## 安装

### 前置条件

- **Node.js ≥ 18**（macOS / Windows 均可，[官网下载](https://nodejs.org/) 或 `brew install node`）。脚本零第三方依赖，**不需要 `npm install`**。
- 一块硬盘，建议卷标设为 `WORK`（脚本靠卷标定位，不写死盘符）。

### 三步上手

```bash
# 1. 拿到本项目（clone 或下载 zip 都行）
git clone https://github.com/hairuoliu/reelvault.git
cd reelvault

# 2. 把文件复制到你的素材盘
#    Mac:   cp -R . /Volumes/WORK/reelvault-assets/   （或只复制需要的文件到卷根）
#    Win:   xcopy /E /I . E:\reelvault-assets\

# 3. 验证环境：脚本能找到盘
node scripts/cli.js            # 打印帮助
node -e "console.log(require('./scripts/vol').detectVolume())"
```

> 实际用法：把 `AGENTS.md` 放卷根、`_verify/` 整个目录放卷根、`scripts/` 放 `_verify/scripts/`。仓库本身是这个「盘上结构」的可版本化副本。

### 卷标如何定位

脚本不写死盘符，通过卷标 `WORK` 自动探测：

| 系统 | 卷根位置 | 示例文件 |
|---|---|---|
| Windows | 任意盘符，卷标为 `WORK` | `E:\` |
| macOS | `/Volumes/WORK` | `/Volumes/WORK` |

所以同一套脚本在两端直接跑，**无需改任何配置**。

---

## 常用命令

统一入口：`node scripts/cli.js <命令> [参数]`

| 命令 | 作用 | 示例 |
|---|---|---|
| `scaffold` | 建项目骨架（4 子目录 + NOTES.md） | `node scripts/cli.js scaffold 2026-12-05_skadis-hook --apply` |
| `ingest` | 入库（复制 → sha256 校验 → 更新索引 → 渲染） | `node scripts/cli.js ingest /path/to/C0001.MOV 2026-12-05_skadis-hook --type raw --apply` |
| `search` | 检索（按 project / type / tag / date / 文本） | `node scripts/cli.js search --project skadis-hook --type raw` |
| `archive` | 归档（复制 → 校验 → 删源，三段式） | `node scripts/cli.js archive 2026-12-05_skadis-hook --apply` |
| `rebuild` | 全盘扫描重建索引 | `node scripts/cli.js rebuild` |

**所有写操作默认 dry-run**，先打印「将做什么」，加 `--apply` 才真正执行。这是防止误操作的第一道护栏。

完整参数与工作流见 [`docs/scripts.md`](docs/scripts.md) 与 [`scripts/README.md`](scripts/README.md)。

### 一个完整片段

```bash
# 开新项目
node scripts/cli.js scaffold 2026-12-05_skadis-hook --apply

# 拍完入库（先 dry-run 看一眼，再 --apply）
node scripts/cli.js ingest /Volumes/CARD/C0001.MOV 2026-12-05_skadis-hook --type raw
node scripts/cli.js ingest /Volumes/CARD/C0001.MOV 2026-12-05_skadis-hook --type raw --apply

# 找素材
node scripts/cli.js search --project skadis-hook --type raw

# 结项归档
node scripts/cli.js archive 2026-12-05_skadis-hook --apply

# 索引乱了？随时重建
node scripts/cli.js rebuild
```

---

## `.json` 真相 + `.md` 视图：双版本如何同步

每个索引都有两个文件：

- `catalog.json` —— **机器真相**，agent 只写它。
- `catalog.md` —— **人读视图**，从 `.json` 渲染，**永不手改**。

```
agent 改 .json  →  node _verify/render.js  →  自动刷新 .md
```

这样既满足「人用文本编辑器/Obsidian 直接看」，又满足「机器精确解析」，而且**两份永不脱节**——因为只有一份真相，`.md` 只是投影。

```
cat _verify/catalog.json   # 结构化数据
cat _verify/catalog.md     # 同一份数据的人读表格
```

字段设计与模板见 [`docs/templates.md`](docs/templates.md)。

### 这些文件会很大吗？

不会。索引只存文字，不碰视频内容。一条记录约 300 字节，哈希串固定 64 字符、与视频大小无关：

| 视频数 | 全部辅助文件合计 |
|---|---|
| 200 | ≈ 130 KB |
| 1,000 | ≈ 650 KB |
| 10,000 | ≈ 6 MB |
| 100,000 | ≈ 60 MB（占视频本体约 0.0003%） |

---

## 给 AI agent 用

根目录的 `AGENTS.md` 是**唯一规则源**。新 agent 只需按顺序读三层，不必遍历每个文件夹：

1. `AGENTS.md` —— 全局规则（结构、命名、移动/删除/校验铁律、出错重建）。
2. `_verify/index.md` —— 定位具体文件。
3. 各层 `README.md` / `NOTES.md` —— 进入具体目录时才读。

**关键约定**：`AGENTS.md` 是不可变规则源，任何 agent 都不得修改；规则变更只能由人修改这一份文件。这让「结构改了 agent 也知道怎么改」有了唯一落点。

协议全文见 [`docs/agent-protocol.md`](docs/agent-protocol.md)，盘上实际文件见 [`AGENTS.md`](AGENTS.md)。

---

## 设计思考过程

这套格式不是拍脑袋定的，而是先写 v1 基线，再请 **16 位不同领域专家**（后期流程总监、DIT、NLE 工程、色彩管理、文件系统、信息架构、命名规范、PKM、AI agent 契约、索引工程、数据完整性、项目管理、一线创作者、容量规划、自动化、精益流程）并行评审，经 7 轮迭代收敛而成。

几个关键结论：

- **代理命名曾有个硬 bug**：`C0001_proxy.mov` 会导致 Premiere / Resolve / FCP 重连失败（它们按 basename 匹配）。改成 `proxy/C0001.MOV` 逐字符同名。
- **细剪版本号必须延续粗剪**：否则 `v003_RC` 和 `v001_FC` 无法判断谁更新。
- **不换文件系统**：exFAT 的缺陷（无日志、无校验、无权限位、时间戳无时区）用「更高一层的纯文本约定」绕开，而不是牺牲 Mac + Windows 双端兼容性去换 NTFS/APFS。
- **不引入 SQLite 作主索引**：`.json` 文本能被 agent 用 grep 直接定位，这是核心价值；SQLite 只作可选派生。
- **删除/提升 Library 保持 human_only**：exFAT 无回收站无 undo，不可逆动作不交给 agent 一键完成。

完整的评审记录、专家分歧与我做的裁决（含被推翻的 3 处自身说法）见 [`docs/design-rationale.md`](docs/design-rationale.md)。

---

## 文档索引

| 文档 | 内容 |
|---|---|
| [`docs/design-rationale.md`](docs/design-rationale.md) | 完整设计推导：v1 → v2.7 的 16 专家评审、关键裁决、被推翻的结论 |
| [`docs/structure.md`](docs/structure.md) | 目录结构规范、命名规则、正例/反例 |
| [`docs/templates.md`](docs/templates.md) | 双版本索引文件的字段设计与模板 |
| [`docs/agent-protocol.md`](docs/agent-protocol.md) | AI agent 读写协议与护栏 |
| [`docs/scripts.md`](docs/scripts.md) | 脚本参考手册与完整工作流 |
| [`AGENTS.md`](AGENTS.md) | 可部署到盘根的操作总纲（原样） |

---

## FAQ

**Q：为什么不用数据库？**
A：文本能被任何编辑器打开、被 agent 用 grep 定位、被 git 版本化，且文件极小。18.6 TB 素材的索引合计不到 1 MB。

**Q：为什么坚持 exFAT，不换 NTFS/APFS？**
A：硬需求是 Mac + Windows 双端读写剪辑。NTFS 在 macOS 默认只读，APFS 在 Windows 要驱动。exFAT 的缺陷用上层文本约定绕开即可，不值得牺牲兼容性。

**Q：移动大视频安全吗？**
A：`archive` 用「复制 → sha256 校验 → 确认后才删源」三段式，不用系统级 move（exFAT 无日志，move 中断会留半成品）。

**Q：这套格式适合照片、文档吗？**
A：核心是「项目为轴 + 清晰分区 + 文本索引」，对任何按项目组织的文件都适用。当前默认类型和脚本针对视频制作场景。

**Q：agent 会改坏 `AGENTS.md` 吗？**
A：约定上禁止，但 exFAT 无权限位无法强制。需要更强约束时可用 git 版本化或单独备份。这是所有此类方案的共同前提。

---

## 贡献

欢迎 issue 与 PR。如果你有不同的工作流（婚礼摄影、Vlog、纪录片、产品广告），很想听听你在目录结构和命名上的取舍。

## License

[MIT](LICENSE) © 2026 hairuoliu
