#!/usr/bin/env node
// scaffold.js — 建项：创建项目骨架（5 子目录 + NOTES.md）
// 用法：
//   node scripts/scaffold.js 2026-12-05_my-project          # 只打印将创建什么（dry-run）
//   node scripts/scaffold.js 2026-12-05_my-project --apply  # 实际创建
// 命名校验：^YYYY-MM-DD_[a-z0-9]+(-[a-z0-9]+)*$

const fs = require('fs');
const path = require('path');
const vol = require('./vol');

const PROJECT_RE = /^\d{4}-\d{2}-\d{2}_[a-z0-9]+(?:-[a-z0-9]+)*$/;

// 项目内固定 5 项
const SUBDIRS = ['01_footage', '02_audio', '03_edit', '04_docs'];

function notesTemplate(projectName) {
  return [
    '# ' + projectName,
    '',
    '## 项目笔记',
    '',
    '- 目标：（一句话说明这个项目要做什么）',
    '- 状态：active',
    '',
    '## 变更记录',
    '',
    '- ' + new Date().toISOString().slice(0, 10) + ' 创建项目。',
    ''
  ].join('\n');
}

function main() {
  const args = process.argv.slice(2);
  const apply = args.includes('--apply');
  const name = args.filter(a => a !== '--apply')[0];

  if (!name) {
    console.error('用法：node scripts/scaffold.js <项目名> [--apply]');
    console.error('项目名格式：YYYY-MM-DD_小写slug（如 2026-12-05_my-project）');
    process.exit(1);
  }

  if (!PROJECT_RE.test(name)) {
    console.error('项目名不合规：' + name);
    console.error('须匹配 ^\\d{4}-\\d{2}-\\d{2}_[a-z0-9]+(-[a-z0-9]+)*$');
    console.error('例：2026-12-05_skadis-hook');
    process.exit(1);
  }

  const root = vol.volPath('10_projects/' + name);
  const dirs = [root].concat(SUBDIRS.map(d => path.join(root, d)));
  const notesPath = path.join(root, 'NOTES.md');

  console.log((apply ? '[APPLY] 将创建' : '[DRY-RUN] 将创建') + '：');
  for (const d of dirs) console.log('  ' + vol.relPath(d) + '/');
  console.log('  ' + vol.relPath(notesPath));

  if (!apply) {
    console.log('\n（未加 --apply，未做任何改动。确认后加 --apply 执行。）');
    return;
  }

  for (const d of dirs) {
    if (!fs.existsSync(d)) fs.mkdirSync(d, { recursive: true });
  }
  if (!fs.existsSync(notesPath)) {
    fs.writeFileSync(notesPath, notesTemplate(name), 'utf8');
  }

  // 读回验证
  const created = dirs.filter(d => fs.existsSync(d));
  console.log('\n创建完成，读回验证：' + created.length + '/' + dirs.length + ' 个目录存在，NOTES.md ' + (fs.existsSync(notesPath) ? '已生成' : '缺失'));
}

main();
