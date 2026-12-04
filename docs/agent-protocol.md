# AI Agent 读写协议

> 目标：让一个从未见过这块盘的 AI agent，读完少量文件就能正确浏览、检索、增删，且不弄丢素材。

## 1. 三层读取顺序

新 agent 只需按顺序读，不必遍历每个文件夹：

| 顺序 | 文件 | 作用 | 何时读 |
|---|---|---|---|
| 1 | `AGENTS.md` | 唯一规则源：结构、命名、铁律、出错重建 | **每次进入必读，读完即懂全局** |
| 2 | `_verify/index.md` | 定位具体文件的目录树索引 | 需要找东西时 |
| 3 | 各层 `README.md` / `NOTES.md` | 本层特有的说明 | 进入具体目录操作时 |

`AGENTS.md` 已覆盖所有全局规则，其余 README 不重复它，只写本层特有内容。这是「单一规则源」原则 —— agent 不会读到自相矛盾的多份规则。

## 2. 不可变规则源

- `AGENTS.md` 是**不可变规则源**，任何 agent（包括规则作者自己）都不得修改。
- 规则变更的唯一方式：由**人**（磁盘所有者）修改这一份文件，再让 agent 据此执行。
- 结构或命名需要变更：人先改 `AGENTS.md` 对应小节 → agent 据此统一执行（含批量重命名、目录调整）。
- **单一规则源 = 全局一致变更的唯一落点** —— 这是「所有同名文件按同一方式重命名、结构改了 agent 也知道怎么改」的关键机制。

> 边界：这是约定，不是文件系统级强制。exFAT 无权限位，没有技术手段能真正阻止 agent 改写它。需要更强约束时用 git 版本化或单独备份。

## 3. 铁律（违反会丢数据）

1. **原片永不改名。** 相机原始文件名一字不改，改名会断剪辑软件链接。
2. **代理与原片逐字符同名。** 代理放同目录 `proxy/` 下，文件名与原片完全一致（含扩展名大小写）。
3. **`.json` 是唯一真相源，`.md` 是自动渲染的视图。** 只改 `.json`，改完运行 `node _verify/render.js` 刷新 `.md`。永远不要手改 `.md`。
4. **移动只在两处发生**：① `00_inbox` → 项目 `01_footage`；② 项目 → `30_archive`。其余位置一律只复制、不移动。
5. **复制 / 移动大视频后必须校验**：对比源与目标的哈希，不一致就重拷。
6. **删除必须谨慎**：exFAT 无回收站。只有派生数据（代理、渲染缓存）可删；原片、工程文件、成片绝不删，除非有退役单。
7. **禁止双端同时打开或写 `_verify/`**：exFAT 无锁，并发写会损坏索引。

## 4. 标准操作

### 新增文件（入库）

1. 把文件放进正确位置（`00_inbox` 或项目 `01_footage`）。
2. 用 `sha256sum` 或等效命令算哈希。
3. 在 `_verify/catalog.json` 追加一条记录，在 `_verify/checksums.json` 追加哈希。
4. 运行 `node _verify/render.js` 刷新 `.md`。

### 移动文件

1. 只允许「inbox → footage」和「project → archive」两种移动。
2. 移动 = 复制 → 校验哈希一致 → 确认后才删源。
3. 更新 `catalog.json` 里的 `path`，再渲染。

### 检索文件

1. 先读 `_verify/index.md`（或 `catalog.md`）定位，不要遍历全盘。
2. 需要精确匹配时读 `catalog.json`，用 `project` / `tags` / `date` 字段过滤。

## 5. 为什么护栏要机器可校验

16 专家评审收敛出一条核心洞见：**文字约定 agent 不会遵守，护栏必须由工具在 dry-run 阶段拦下。**

因此完整设计里定义了（未在简化落盘版全部实现，作为未来自动化参考）：

- **`kinds.json` 的 `actor` 分档**：`copy cam→library` = human_only；`delete cam/finecut/deliver` = human_only；`delete derived` = agent。
- **`decommission` 独立 op**：`delete` 保持 human_only 且无前置条件；`decommission` 是唯一例外，需退役单存在 + `retention_until < today` + file_id 在索引中。防止 agent 从一次合规删除学到「原片其实可以删」。
- **`status_gates` 三维门控** `(status × kind × op)`：`archiving` 只允许 verify / finalize_archive（只读降级，防归档中途新写入）；`archived` 只允许 read / copy_out。
- **`approvals/<op>_<file_id>.json`**：含 `approved_by` / `approved_at`，否则「人工确认」与「agent 自己盖章」在文件层面无法区分。
- **`derived=true` 删除白名单**：proxy / render 可删；原片 / finecut / deliver / archive 永不可删。

当前落盘脚本集实现的是五个核心动作（建项、入库、检索、归档、重建索引），删除原片与提升 Library 被刻意排除在自动化之外。

## 6. 出错怎么办

- **索引与磁盘不一致**：索引永远可重建。跑 `node _verify/render.js`，或删除 `.json` 后重新扫描生成。磁盘是唯一真相，索引只是缓存。
- **不确定操作是否安全**：先 dry-run 列出将发生什么，不要直接执行。
- **遇到冲突（同名、路径歧义）**：停下来问人，不要猜。
- **写入后**：必须读回确认文件真的存在，否则索引会与磁盘脱节。这是所有后续检索正确性的前提。
