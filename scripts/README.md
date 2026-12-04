# 视频素材盘 — 自动化脚本使用说明

> 一套跨 macOS 与 Windows 的 Node 脚本，用于维护 18.6TB 素材盘（卷标 `WORK`）。
> 零第三方依赖，只需 Node.js（≥18）。所有写操作默认 dry-run，加 `--apply` 才真正执行。

---

## 一、安装

1. 装 Node.js（macOS 与 Windows 官方安装包，或 `brew install node`）。
2. 把整个 `scripts/` 文件夹复制到盘的 `_verify/` 里（或任意你方便的位置）。
3. 无需 `npm install`，脚本只用 Node 内置模块。

## 二、快速上手

统一入口：

```bash
node scripts/cli.js <命令> [参数]
```

五个命令：

| 命令 | 作用 | 示例 |
|---|---|---|
| `scaffold` | 建项目骨架 | `node scripts/cli.js scaffold 2026-12-05_skadis-hook --apply` |
| `ingest` | 入库（复制+校验+更新索引） | `node scripts/cli.js ingest /path/to/C0001.MOV 2026-12-05_skadis-hook --type raw --apply` |
| `search` | 检索 | `node scripts/cli.js search --project 2026-12-05_skadis-hook` |
| `archive` | 归档（三段式安全移动） | `node scripts/cli.js archive 2026-12-05_skadis-hook --apply` |
| `rebuild` | 全盘重建索引 | `node scripts/cli.js rebuild` |

## 三、跨平台说明

- 脚本**不写死盘符**。通过卷标 `WORK` 自动定位：
  - Windows → `E:\`（或任意盘符，只要卷标是 WORK）
  - macOS → `/Volumes/WORK`
- 所以同一套脚本在两端**直接跑，无需改任何配置**。

## 四、安全机制（与 AGENTS.md 铁律一致）

1. **默认 dry-run**：所有写操作先打印「将做什么」，加 `--apply` 才执行。
2. **入库/归档先复制、后校验 sha256、再删源**——exFAT 无日志，绝不直接 move。
3. **原片文件名永不改**：ingest 只用 `basename` 复制，不重命名。
4. **索引可重建**：任何不一致，跑 `rebuild` 从磁盘全量重建，磁盘是唯一真相。

## 五、典型工作流

```bash
# 1. 开新项目
node scripts/cli.js scaffold 2026-12-05_skadis-hook --apply

# 2. 拍完入库（先看 dry-run）
node scripts/cli.js ingest /path/to/card/C0001.MOV 2026-12-05_skadis-hook --type raw
# 确认无误后
node scripts/cli.js ingest /path/to/card/C0001.MOV 2026-12-05_skadis-hook --type raw --apply

# 3. 找素材
node scripts/cli.js search --project 2026-12-05_skadis-hook --type raw

# 4. 结项归档（先 dry-run）
node scripts/cli.js archive 2026-12-05_skadis-hook
node scripts/cli.js archive 2026-12-05_skadis-hook --apply

# 5. 索引乱了随时重建
node scripts/cli.js rebuild
```

## 六、注意事项

- `ingest` 的 `--type` 可选值：`raw`（原片）/ `audio` / `graphic` / `export`（默认 `raw`）。
- `rebuild --hash` 只对 >100MB 文件算 sha256，全盘哈希在机械盘上需数十小时，**只在需要校验时用**；日常 `rebuild`（不含 --hash）很快。
- `archive` 默认归档到当年目录 `30_archive/2026/`，可用 `--year 2025` 指定。
- 归档后索引里的 `path` 会变，**建议归档后跑一次 `rebuild`** 刷新索引（archive 脚本已提示）。
