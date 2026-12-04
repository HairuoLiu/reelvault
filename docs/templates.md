# 双版本文件模板

> 每个索引文件有两个版本：`.json`（机器真相，agent 写）与 `.md`（人读视图，从 `.json` 渲染）。
> 人永远只读 `.md`、只改 `.json`（或让 agent 改）。

## 核心机制：单一真相源 + 派生视图

```
agent 改 .json  →  node _verify/render.js  →  自动刷新 .md
```

- `.json` 是权威，`.md` 是投影。
- 不存在「两份文件各改各的、最后漂移」—— 因为 `.md` 永远从 `.json` 生成，人从不手改 `.md`。
- `.md` 被误删或搞乱，跑一次 `render.js` 就从 `.json` 重建，零损失。

---

## 1. catalog.json / catalog.md — 全盘文件清单

### catalog.json（机器真相）

```json
{
  "schema": "catalog",
  "version": 1,
  "generated_at": "2026-12-04T13:00:00Z",
  "files": [
    {
      "id": "skadis-hook/A001/C0001.MOV",
      "path": "10_projects/2026-12-04_skadis-hook/01_footage/2026-12-04_shoot-a/A001/C0001.MOV",
      "project": "2026-12-04_skadis-hook",
      "type": "raw",
      "size": 1183744000,
      "sha256": "a3f1c9...",
      "date": "2026-12-04",
      "tags": ["product", "closeup"],
      "notes": "挂钩静物特写"
    },
    {
      "id": "skadis-hook/A001/C0001.MOV#proxy",
      "path": "10_projects/2026-12-04_skadis-hook/01_footage/2026-12-04_shoot-a/A001/proxy/C0001.MOV",
      "project": "2026-12-04_skadis-hook",
      "type": "proxy",
      "size": 94371840,
      "sha256": "b7e2...",
      "date": "2026-12-04",
      "tags": [],
      "notes": ""
    }
  ]
}
```

### catalog.md（人读视图，渲染生成）

```markdown
# 全盘文件清单

> 生成时间：2026-12-04 13:00 UTC · 共 2 个文件

| 项目 | 类型 | 文件 | 大小 | 日期 | 标签 | 备注 |
|---|---|---|---|---|---|---|
| 2026-12-04_skadis-hook | raw | 01_footage/.../A001/C0001.MOV | 1.1 GB | 2026-12-04 | product, closeup | 挂钩静物特写 |
| 2026-12-04_skadis-hook | proxy | 01_footage/.../A001/proxy/C0001.MOV | 90 MB | 2026-12-04 | | |
```

---

## 2. checksums.json / checksums.md — 大文件哈希清单

> 只收录「移动 / 复制后需要验证完整性」的文件：原片、成片、工程文件。
> 代理、渲染缓存等可再生数据不收录。

### checksums.json

```json
{
  "schema": "checksums",
  "version": 1,
  "generated_at": "2026-12-04T13:00:00Z",
  "entries": [
    {
      "id": "skadis-hook/A001/C0001.MOV",
      "sha256": "a3f1c9d2...",
      "size": 1183744000,
      "verified_at": "2026-12-04T12:30:00Z",
      "algo": "sha256"
    }
  ]
}
```

### checksums.md

```markdown
# 文件校验清单

> 生成时间：2026-12-04 13:00 UTC · 共 1 条

| 文件 | 大小 | SHA-256 | 校验时间 |
|---|---|---|---|
| .../A001/C0001.MOV | 1.1 GB | a3f1c9d2... | 2026-12-04 12:30 |
```

---

## 3. index.json / index.md — 目录树索引

### index.json

```json
{
  "schema": "index",
  "version": 1,
  "generated_at": "2026-12-04T13:00:00Z",
  "dirs": [
    { "path": "10_projects/2026-12-04_skadis-hook", "kind": "project", "depth": 1 },
    { "path": "10_projects/2026-12-04_skadis-hook/01_footage", "kind": "footage", "depth": 2 },
    { "path": "10_projects/2026-12-04_skadis-hook/01_footage/2026-12-04_shoot-a", "kind": "shoot", "depth": 3 }
  ]
}
```

### index.md

```markdown
# 目录树索引

> 生成时间：2026-12-04 13:00 UTC

- 10_projects/
  - 2026-12-04_skadis-hook/
    - 01_footage/
      - 2026-12-04_shoot-a/
```

---

## 4. 人写的文本文件

### README.md — 拍摄日说明

```markdown
# 2026-12-04 shoot-a

Skådis 挂钩产品外观与安装演示，单机位 A001，室内柔光。
拍了什么：42 段原片，产品静物 + 安装过程。
```

### NOTES.md — 项目随手记

```markdown
# skadis-hook 项目笔记

- 目标：Skådis 挂钩产品视频，60 秒。
- 拆片：长素材拆成 42 段，放在 01_footage/2026-12-04_shoot-a/。
- 2026-12-04：粗剪 v001 完成，选定前 20 段。
```

> README 只保留「用途（≤3 行）+ 禁止操作」是最初 16 专家评审的结论，避免数百份模板无人维护、漂移比缺失更糟。落盘版进一步简化为纯人写说明。

---

## 5. 字段说明（给 agent 的约定）

| 字段 | 含义 | 必填 |
|---|---|---|
| `id` | 稳定唯一标识，`<项目>/<卷号>/<文件名>`，不随移动改变 | 是 |
| `path` | 相对卷根的完整路径，用 `/` 分隔（**不写盘符**） | 是 |
| `project` | 所属项目目录名 | 是 |
| `type` | `raw` / `proxy` / `audio` / `graphic` / `edit` / `export` / `doc` | 是 |
| `size` | 字节数 | 是 |
| `sha256` | 64 位十六进制哈希（仅大文件） | 原片 / 成片必填 |
| `date` | `YYYY-MM-DD` | 是 |
| `tags` | 标签数组，ASCII slug | 否 |
| `notes` | 一句话说明 | 否 |

**路径不写盘符**：Windows 是 `E:\...`，macOS 是 `/Volumes/WORK/...`。统一存相对卷根的路径、用 `/` 分隔，比较前归一化。

---

## 6. 空间占用估算

索引只存文字，一条记录约 300 字节，哈希串固定 64 字符（与视频大小无关）：

| 视频数 | catalog.json | catalog.md | checksums | 全部合计 |
|---|---|---|---|---|
| 200 | ~60 KB | ~50 KB | ~20 KB | ≈ 130 KB |
| 1,000 | ~300 KB | ~250 KB | ~100 KB | ≈ 650 KB |

万级参照：10,000 → ~6 MB，50,000 → ~30 MB，100,000 → ~60 MB（占视频本体约 0.0003%）。

到 5 万条以上时单个 `.json` 会大到「查一条要读整文件」，届时应按项目 / 年份分片 —— 但那是未来问题，现阶段单文件绰绰有余。
