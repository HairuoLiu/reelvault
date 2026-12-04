#!/usr/bin/env node
/*
 * render.js — 把 _verify/ 下的 .json 真相渲染成 .md 人读视图
 *
 * 用法：
 *   node render.js            # 渲染全部
 *   node render.js catalog    # 只渲染 catalog
 *   node render.js checksums  # 只渲染 checksums
 *   node render.js index      # 只渲染 index
 *
 * 零依赖，只用 Node 内置模块。macOS / Windows 装了 Node 即可跑。
 * 铁律：只读 .json，写 .md。绝不反向。
 */

const fs = require('fs');
const path = require('path');

const DIR = __dirname; // 即 _verify/ 目录

// ---------- 工具函数 ----------
function readJson(name) {
  const p = path.join(DIR, name + '.json');
  if (!fs.existsSync(p)) return null;
  return JSON.parse(fs.readFileSync(p, 'utf8'));
}

function writeMd(name, text) {
  const p = path.join(DIR, name + '.md');
  fs.writeFileSync(p, text, 'utf8');
  console.log('  生成 ' + name + '.md');
}

function fmtSize(bytes) {
  if (bytes == null) return '';
  const gb = bytes / 1024 / 1024 / 1024;
  if (gb >= 1) return gb.toFixed(1) + ' GB';
  const mb = bytes / 1024 / 1024;
  if (mb >= 1) return mb.toFixed(0) + ' MB';
  return bytes + ' B';
}

function escapeCell(s) {
  if (s == null) return '';
  return String(s).replace(/\|/g, '\\|').replace(/\n/g, ' ');
}

// ---------- catalog ----------
function renderCatalog() {
  const data = readJson('catalog');
  if (!data) { console.log('  catalog.json 不存在，跳过'); return; }
  const files = data.files || [];
  const lines = [];
  lines.push('# 全盘文件清单');
  lines.push('');
  lines.push('> 生成时间：' + (data.generated_at || '') + ' · 共 ' + files.length + ' 个文件');
  lines.push('');
  lines.push('| 项目 | 类型 | 文件 | 大小 | 日期 | 标签 | 备注 |');
  lines.push('|---|---|---|---|---|---|---|');
  for (const f of files) {
    const tags = (f.tags || []).join(', ');
    lines.push(
      '| ' + [f.project || '', f.type || '', f.path || '',
             fmtSize(f.size), f.date || '', tags,
             escapeCell(f.notes || '')].join(' | ') + ' |'
    );
  }
  writeMd('catalog', lines.join('\n') + '\n');
}

// ---------- checksums ----------
function renderChecksums() {
  const data = readJson('checksums');
  if (!data) { console.log('  checksums.json 不存在，跳过'); return; }
  const entries = data.entries || [];
  const lines = [];
  lines.push('# 文件校验清单');
  lines.push('');
  lines.push('> 生成时间：' + (data.generated_at || '') + ' · 共 ' + entries.length + ' 条');
  lines.push('');
  lines.push('| 文件 | 大小 | ' + ((entries[0] && entries[0].algo) || 'SHA-256') + ' | 校验时间 |');
  lines.push('|---|---|---|---|');
  for (const e of entries) {
    lines.push(
      '| ' + [escapeCell(e.id || ''), fmtSize(e.size),
             escapeCell(e.sha256 || ''), e.verified_at || ''].join(' | ') + ' |'
    );
  }
  writeMd('checksums', lines.join('\n') + '\n');
}

// ---------- index ----------
function renderIndex() {
  const data = readJson('index');
  if (!data) { console.log('  index.json 不存在，跳过'); return; }
  const dirs = data.dirs || [];
  const lines = [];
  lines.push('# 目录树索引');
  lines.push('');
  lines.push('> 生成时间：' + (data.generated_at || '') + ' · 共 ' + dirs.length + ' 个目录');
  lines.push('');
  // 按 depth 缩进，输出树状
  for (const d of dirs) {
    const name = d.path.split('/').pop() || d.path;
    const indent = '  '.repeat(d.depth || 0);
    lines.push(indent + '- ' + name + '/');
  }
  writeMd('index', lines.join('\n') + '\n');
}

// ---------- 主流程 ----------
const which = process.argv[2];

if (which) {
  if (which === 'catalog') renderCatalog();
  else if (which === 'checksums') renderChecksums();
  else if (which === 'index') renderIndex();
  else { console.error('未知参数：' + which + '（可用：catalog / checksums / index，或省略渲染全部）'); process.exit(1); }
} else {
  renderCatalog();
  renderChecksums();
  renderIndex();
}
console.log('完成。');
