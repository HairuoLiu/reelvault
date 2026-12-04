#!/usr/bin/env node
// ingest.js — 入库：把文件复制进项目，算 sha256，更新 catalog/checksums，渲染 md
// 用法：
//   node scripts/ingest.js <源文件或目录> <项目名> [--type raw|audio|graphic|export] [--apply]
// 例：
//   node scripts/ingest.js /path/to/C0001.MOV 2026-12-05_my-project --type raw --apply
// 安全：默认 dry-run；复制后校验 sha256 一致才更新索引；原文件名不改。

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

function readJson(p) {
  if (!fs.existsSync(p)) return null;
  return JSON.parse(fs.readFileSync(p, 'utf8'));
}

function writeJson(p, obj) {
  fs.writeFileSync(p, JSON.stringify(obj, null, 2), 'utf8');
}

async function main() {
  const args = process.argv.slice(2);
  const apply = args.includes('--apply');
  const typeIdx = args.indexOf('--type');
  const type = typeIdx >= 0 ? args[typeIdx + 1] : 'raw';
  const positional = args.filter((a, i) => a !== '--apply' && a !== '--type' && i !== typeIdx && (typeIdx < 0 || i !== typeIdx + 1));
  const src = positional[0];
  const project = positional[1];

  if (!src || !project) {
    console.error('用法：node scripts/ingest.js <源文件或目录> <项目名> [--type raw|audio|graphic|export] [--apply]');
    process.exit(1);
  }

  if (!fs.existsSync(src)) {
    console.error('源不存在：' + src);
    process.exit(1);
  }

  // 收集要入库的文件
  const files = [];
  const st = fs.statSync(src);
  if (st.isDirectory()) {
    const walk = d => {
      for (const e of fs.readdirSync(d)) {
        const p = path.join(d, e);
        const s = fs.statSync(p);
        if (s.isDirectory()) walk(p);
        else files.push(p);
      }
    };
    walk(src);
  } else {
    files.push(src);
  }

  const projectDir = vol.volPath('10_projects/' + project);
  const footageDir = path.join(projectDir, '01_footage');
  const date = new Date().toISOString().slice(0, 10);

  console.log((apply ? '[APPLY]' : '[DRY-RUN]') + ' 将入库 ' + files.length + ' 个文件到 ' + project);

  const catalogPath = vol.volPath('_verify/catalog.json');
  const checksumsPath = vol.volPath('_verify/checksums.json');

  // dry-run 阶段先算哈希（入库本就该算，不算多浪费）
  const newCatalogEntries = [];
  const newChecksumEntries = [];

  for (const f of files) {
    const base = path.basename(f); // 原文件名不改
    const dest = path.join(footageDir, base);
    const size = fs.statSync(f).size;
    const hash = await sha256File(f);
    console.log('  ' + base + ' → ' + vol.relPath(dest) + '  (' + size + ' B, ' + hash.slice(0, 12) + '…)');
    newCatalogEntries.push({
      id: project + '/' + base,
      path: vol.relPath(dest),
      project: project,
      type: type,
      size: size,
      sha256: hash,
      date: date,
      tags: [],
      notes: ''
    });
    newChecksumEntries.push({
      id: project + '/' + base,
      sha256: hash,
      size: size,
      verified_at: new Date().toISOString(),
      algo: 'sha256'
    });
  }

  if (!apply) {
    console.log('\n（未加 --apply，未做任何改动。确认后加 --apply 执行。）');
    return;
  }

  // 创建目录 + 复制
  if (!fs.existsSync(footageDir)) fs.mkdirSync(footageDir, { recursive: true });
  for (const f of files) {
    const dest = path.join(footageDir, path.basename(f));
    fs.copyFileSync(f, dest);
  }

  // 复制后校验
  let allOk = true;
  for (const f of files) {
    const dest = path.join(footageDir, path.basename(f));
    const h = await sha256File(dest);
    const orig = await sha256File(f);
    if (h !== orig) { allOk = false; console.error('  校验失败：' + path.basename(f) + ' 目标哈希不一致'); }
  }
  if (!allOk) { console.error('存在校验失败，未更新索引。请检查后重试。'); process.exit(1); }

  // 更新 catalog.json（按 id 去重追加）
  let catalog = readJson(catalogPath) || { schema: 'catalog', version: 1, generated_at: '', files: [] };
  const existingIds = new Set((catalog.files || []).map(f => f.id));
  for (const e of newCatalogEntries) {
    if (existingIds.has(e.id)) { catalog.files = catalog.files.filter(f => f.id !== e.id); }
    catalog.files.push(e);
  }
  catalog.generated_at = new Date().toISOString();
  writeJson(catalogPath, catalog);

  // 更新 checksums.json
  let checksums = readJson(checksumsPath) || { schema: 'checksums', version: 1, generated_at: '', entries: [] };
  for (const e of newChecksumEntries) checksums.entries.push(e);
  checksums.generated_at = new Date().toISOString();
  writeJson(checksumsPath, checksums);

  // 渲染 md
  try {
    require('child_process').execSync('node "' + vol.volPath('_verify/render.js') + '"', { stdio: 'inherit' });
  } catch (e) {
    console.error('渲染 md 失败（索引已更新，md 未刷新）：' + e.message);
  }

  console.log('\n完成：' + files.length + ' 个文件已入库，索引已更新。');
}

main().catch(e => { console.error(e.message); process.exit(1); });
