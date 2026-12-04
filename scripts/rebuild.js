#!/usr/bin/env node
// rebuild.js — 全盘扫描重建索引（catalog / checksums / index 三份 .json）
// 磁盘是唯一真相，索引是可重建缓存。任何不一致时跑这个。
// 用法：
//   node scripts/rebuild.js              # 全盘扫描（不含哈希，快）
//   node scripts/rebuild.js --hash       # 顺带算大文件 sha256（慢，入库/归档才需要）
// 说明：默认不计算哈希（全盘哈希在机械盘上需数十小时）；--hash 只对 >100MB 文件算。

const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const vol = require('./vol');

// 忽略的垃圾/系统文件
const IGNORE = new Set(['.DS_Store', 'Thumbs.db', 'desktop.ini', '.Spotlight-V100', '.fseventsd', '$RECYCLE.BIN']);
const IGNORE_PREFIX = ['.', '._'];

function sha256File(p) {
  return new Promise((resolve, reject) => {
    const h = crypto.createHash('sha256');
    const s = fs.createReadStream(p);
    s.on('data', d => h.update(d));
    s.on('end', () => resolve(h.digest('hex')));
    s.on('error', reject);
  });
}

function shouldIgnore(name) {
  if (IGNORE.has(name)) return true;
  for (const p of IGNORE_PREFIX) if (name.startsWith(p)) return true;
  return false;
}

function typeOf(rel) {
  const parts = rel.split('/');
  const top = parts[0];
  if (top === '_verify') return 'meta';
  if (rel.endsWith('.MOV') || rel.endsWith('.mov') || rel.endsWith('.mp4') || rel.endsWith('.MXF')) {
    return rel.includes('/proxy/') ? 'proxy' : 'raw';
  }
  if (rel.endsWith('.wav') || rel.endsWith('.mp3') || rel.endsWith('.m4a')) return 'audio';
  if (rel.endsWith('.png') || rel.endsWith('.jpg') || rel.endsWith('.psd') || rel.endsWith('.ai')) return 'graphic';
  if (rel.endsWith('.prproj') || rel.endsWith('.drp') || rel.endsWith('.fcpxml') || rel.endsWith('.edl')) return 'edit';
  if (rel.endsWith('.md') || rel.endsWith('.json') || rel.endsWith('.js')) return 'doc';
  return 'other';
}

async function main() {
  const args = process.argv.slice(2);
  const withHash = args.includes('--hash');
  const root = vol.detectVolume();

  const files = [];
  const dirs = [];

  const walk = (dir, depth) => {
    for (const e of fs.readdirSync(dir)) {
      if (shouldIgnore(e)) continue;
      const p = path.join(dir, e);
      const s = fs.statSync(p);
      const rel = vol.relPath(p);
      if (s.isDirectory()) {
        dirs.push({ path: rel, kind: 'dir', depth });
        walk(p, depth + 1);
      } else {
        files.push({ abs: p, rel, size: s.size });
      }
    }
  };

  console.log('扫描中（' + (withHash ? '含哈希' : '不含哈希') + '）…');
  walk(root, 0);
  console.log('发现 ' + files.length + ' 个文件，' + dirs.length + ' 个目录');

  // 推断项目归属（10_projects 下第一层子目录名）
  const projectOf = rel => {
    const m = rel.match(/^10_projects\/([^/]+)/);
    return m ? m[1] : '';
  };

  const catalogFiles = [];
  const checksumEntries = [];

  for (const f of files) {
    const type = typeOf(f.rel);
    if (type === 'meta') continue; // 跳过 _verify 自身
    const entry = {
      id: f.rel,
      path: f.rel,
      project: projectOf(f.rel),
      type,
      size: f.size,
      sha256: '',
      date: '',
      tags: [],
      notes: ''
    };
    // 从路径里提取日期 YYYY-MM-DD
    const dm = f.rel.match(/(\d{4}-\d{2}-\d{2})/);
    if (dm) entry.date = dm[1];

    if (withHash && f.size > 100 * 1024 * 1024) {
      const h = await sha256File(f.abs);
      entry.sha256 = h;
      checksumEntries.push({ id: f.rel, sha256: h, size: f.size, verified_at: new Date().toISOString(), algo: 'sha256' });
    }
    catalogFiles.push(entry);
  }

  const now = new Date().toISOString();
  const catalog = { schema: 'catalog', version: 1, generated_at: now, files: catalogFiles };
  const checksums = { schema: 'checksums', version: 1, generated_at: now, entries: checksumEntries };
  const index = { schema: 'index', version: 1, generated_at: now, dirs };

  const vdir = vol.volPath('_verify');
  fs.writeFileSync(path.join(vdir, 'catalog.json'), JSON.stringify(catalog, null, 2), 'utf8');
  fs.writeFileSync(path.join(vdir, 'checksums.json'), JSON.stringify(checksums, null, 2), 'utf8');
  fs.writeFileSync(path.join(vdir, 'index.json'), JSON.stringify(index, null, 2), 'utf8');

  console.log('已写入 catalog.json（' + catalogFiles.length + ' 条）、checksums.json（' + checksumEntries.length + ' 条）、index.json（' + dirs.length + ' 目录）');
  console.log('运行 node _verify/render.js 生成 .md 视图');
}

main().catch(e => { console.error(e.message); process.exit(1); });
