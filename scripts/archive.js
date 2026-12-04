#!/usr/bin/env node
// archive.js — 归档：把项目从 10_projects 移到 30_archive/<年>/
// 三段式：复制 → sha256 校验 → 删源（安全，非系统 move）
// 用法：
//   node scripts/archive.js 2026-12-05_my-project          # dry-run
//   node scripts/archive.js 2026-12-05_my-project --apply  # 执行
// 默认归档到当年目录；--year 2025 可指定。

const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const vol = require('./vol');

function sha256File(p) {
  return new Promise((resolve, reject) => {
    const h = crypto.createHash('sha256');
    const s = fs.createReadStream(p);
    s.on('data', d => h.update(d));
    s.on('end', () => resolve(h.digest('hex')));
    s.on('error', reject);
  });
}

function walkFiles(dir, base) {
  const out = [];
  for (const e of fs.readdirSync(dir)) {
    const p = path.join(dir, e);
    const s = fs.statSync(p);
    if (s.isDirectory()) out.push(...walkFiles(p, path.join(base, e)));
    else out.push({ src: p, rel: path.join(base, e) });
  }
  return out;
}

async function main() {
  const args = process.argv.slice(2);
  const apply = args.includes('--apply');
  const yIdx = args.indexOf('--year');
  const year = yIdx >= 0 ? args[yIdx + 1] : new Date().getFullYear().toString();
  const name = args.filter((a, i) => a !== '--apply' && a !== '--year' && i !== yIdx && (yIdx < 0 || i !== yIdx + 1))[0];

  if (!name) {
    console.error('用法：node scripts/archive.js <项目名> [--year YYYY] [--apply]');
    process.exit(1);
  }

  const srcDir = vol.volPath('10_projects/' + name);
  const destDir = vol.volPath('30_archive/' + year + '/' + name);

  if (!fs.existsSync(srcDir)) {
    console.error('项目不存在：' + name);
    process.exit(1);
  }

  const files = walkFiles(srcDir, '');
  console.log((apply ? '[APPLY]' : '[DRY-RUN]') + ' 将归档 ' + files.length + ' 个文件：');
  console.log('  ' + vol.relPath(srcDir) + ' → ' + vol.relPath(destDir));

  if (!apply) {
    console.log('\n（未加 --apply，未做任何改动。确认后加 --apply 执行。）');
    return;
  }

  // 1. 复制
  if (!fs.existsSync(destDir)) fs.mkdirSync(destDir, { recursive: true });
  for (const f of files) {
    const dest = path.join(destDir, f.rel);
    fs.mkdirSync(path.dirname(dest), { recursive: true });
    fs.copyFileSync(f.src, dest);
  }

  // 2. 校验
  let allOk = true;
  for (const f of files) {
    const dest = path.join(destDir, f.rel);
    const hSrc = await sha256File(f.src);
    const hDst = await sha256File(dest);
    if (hSrc !== hDst) { allOk = false; console.error('  校验失败：' + f.rel); }
  }
  if (!allOk) {
    console.error('\n校验失败，已停止删源。请检查归档副本后重试（重跑会跳过已存在的相同文件）。');
    process.exit(1);
  }

  // 3. 删源（递归删空目录）
  for (const f of files) fs.unlinkSync(f.src);
  const removeEmpty = d => {
    if (!fs.existsSync(d)) return;
    for (const e of fs.readdirSync(d)) {
      const p = path.join(d, e);
      if (fs.statSync(p).isDirectory()) removeEmpty(p);
    }
    const remain = fs.readdirSync(d);
    if (remain.length === 0) fs.rmdirSync(d);
  };
  removeEmpty(srcDir);

  // 读回验证
  console.log('\n归档完成。源目录存在：' + fs.existsSync(srcDir) + '，目标目录文件数：' + walkFiles(destDir, '').length + '/' + files.length);
  console.log('提示：请更新 _verify/catalog.json 中该项目文件的 path（可用 node scripts/rebuild.js 全量重建）。');
}

main().catch(e => { console.error(e.message); process.exit(1); });
