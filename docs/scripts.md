# 脚本参考手册

> 跨 macOS 与 Windows 的 Node 脚本集，零第三方依赖，只用 Node 内置模块（Node ≥ 18）。
> 所有写操作默认 dry-run，加 `--apply` 才真正执行。

## 1. 文件清单

| 文件 | 作用 |
|---|---|
| `cli.js` | 统一命令行入口 |
| `vol.js` | 跨平台卷定位（按卷标 `WORK` 探测盘根） |
| `scaffold.js` | 建项目骨架 |
| `ingest.js` | 入库（复制 + 校验 + 更新索引） |
| `search.js` | 检索 |
| `archive.js` | 归档（三段式安全移动） |
| `rebuild.js` | 全盘重建索引 |

## 2. 卷定位（`vol.js`）

脚本不写死盘符，通过卷标 `WORK` 自动探测：

- Windows → 调 PowerShell `Get-Volume` 找卷标为 WORK 的盘符（如 `E:\`）。
- macOS → `/Volumes/WORK`。

所以同一套脚本在两端直接跑，无需改任何配置。

## 3. 命令详解

统一入口：`node scripts/cli.js <命令> [参数]`

### 3.1 scaffold — 建项目骨架

```bash
node scripts/cli.js scaffold 2026-12-05_skadis-hook --apply
```

- 创建 `10_projects/<项目名>/` 下的 4 个子目录：`01_footage / 02_audio / 03_edit / 04_docs`。
- 创建 `NOTES.md`。
- 用正则 `^\d{4}-\d{2}-\d{2}_[a-z0-9-]+$` 校验项目名，不合规则拒绝。
- 不加 `--apply` 时只打印将创建什么。

### 3.2 ingest — 入库

```bash
node scripts/cli.js ingest /path/to/C0001.MOV 2026-12-05_skadis-hook --type raw --apply
```

流程：

1. 复制文件到项目对应目录（**只用 basename，原文件名不改**）。
2. 算 sha256 对比源与目标，一致才继续。
3. 更新 `catalog.json` / `checksums.json`。
4. 运行渲染刷新 `.md`。

`--type` 可选：`raw`（默认）/ `audio` / `graphic` / `export`。

### 3.3 search — 检索

```bash
node scripts/cli.js search --project skadis-hook --type raw
node scripts/cli.js search --tag closeup --date 2026-12-04
node scripts/cli.js search --text 挂钩
```

按 `project` / `type` / `tag` / `date` / 文本过滤 `catalog.json`。不写盘。

### 3.4 archive — 归档

```bash
node scripts/cli.js archive 2026-12-05_skadis-hook --apply
node scripts/cli.js archive 2026-12-05_skadis-hook --year 2025 --apply
```

三段式安全移动（**不用系统级 move**）：

1. 复制整个项目目录到 `30_archive/<year>/`。
2. sha256 校验文件数与内容一致。
3. 确认后才删源，并递归清理空目录。

默认归档到当年目录 `30_archive/<year>/`。归档后 `path` 会变，建议跑一次 `rebuild` 刷新索引（脚本会提示）。

### 3.5 rebuild — 重建索引

```bash
node scripts/cli.js rebuild            # 快，只 stat
node scripts/cli.js rebuild --hash     # 对 >100MB 文件算 sha256
```

- 全盘扫描重建三份 `.json`（catalog / checksums / index）。
- 忽略 `.DS_Store` / `Thumbs.db` / `._*` / `$RECYCLE.BIN` 等垃圾文件。
- 全盘哈希在机械盘上需数十小时，**只在需要校验时用 `--hash`**；日常 rebuild 很快。

## 4. 安全机制

1. **默认 dry-run**：所有写操作先打印「将做什么」，`--apply` 才执行。
2. **移动一律「复制 → 校验 → 删源」**：exFAT 无日志，直接 move 中断会丢数据。
3. **原片文件名永不改**：ingest 只用 basename 复制。
4. **索引可重建**：任何不一致跑 `rebuild`，磁盘是唯一真相。
5. **human_only 动作不自动化**：删原片、提升 Library 刻意不做成脚本。

## 5. 完整工作流

```bash
# 1. 开新项目
node scripts/cli.js scaffold 2026-12-05_skadis-hook --apply

# 2. 拍完入库（先看 dry-run，再加 --apply）
node scripts/cli.js ingest /Volumes/CARD/C0001.MOV 2026-12-05_skadis-hook --type raw
node scripts/cli.js ingest /Volumes/CARD/C0001.MOV 2026-12-05_skadis-hook --type raw --apply

# 3. 找素材
node scripts/cli.js search --project skadis-hook --type raw

# 4. 结项归档（先 dry-run）
node scripts/cli.js archive 2026-12-05_skadis-hook
node scripts/cli.js archive 2026-12-05_skadis-hook --apply

# 5. 索引乱了随时重建
node scripts/cli.js rebuild

# 6. 刷新人读视图（任何 .json 改动后）
cd /Volumes/WORK/_verify && node render.js
```

## 6. 部署建议

把整个 `scripts/` 复制到盘的 `_verify/scripts/`，这样盘上自成一体 —— 未来换电脑，直接从盘里 `node _verify/scripts/cli.js ...` 就能用，不依赖这台机器上的仓库副本。
