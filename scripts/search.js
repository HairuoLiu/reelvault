#!/usr/bin/env node
// search.js — 检索：按字段过滤 catalog.json
// 用法：
//   node scripts/search.js --project 2026-12-05_my-project
//   node scripts/search.js --type raw --tag product
//   node scripts/search.js --date 2026-12-05
//   node scripts/search.js --text 挂钩        # 在 path/notes 里模糊匹配
// 支持组合多个条件（AND）。

const fs = require('fs');
const vol = require('./vol');

function main() {
  const args = process.argv.slice(2);
  const catalogPath = vol.volPath('_verify/catalog.json');
  if (!fs.existsSync(catalogPath)) {
    console.error('catalog.json 不存在，请先运行 node scripts/rebuild.js 生成索引。');
    process.exit(1);
  }
  const catalog = JSON.parse(fs.readFileSync(catalogPath, 'utf8'));
  const files = catalog.files || [];

  // 解析条件
  const cond = { project: null, type: null, tag: null, date: null, text: null };
  for (let i = 0; i < args.length; i++) {
    if (args[i] === '--project') cond.project = args[++i];
    else if (args[i] === '--type') cond.type = args[++i];
    else if (args[i] === '--tag') cond.tag = args[++i];
    else if (args[i] === '--date') cond.date = args[++i];
    else if (args[i] === '--text') cond.text = args[++i];
  }

  const results = files.filter(f => {
    if (cond.project && f.project !== cond.project) return false;
    if (cond.type && f.type !== cond.type) return false;
    if (cond.tag && !(f.tags || []).includes(cond.tag)) return false;
    if (cond.date && f.date !== cond.date) return false;
    if (cond.text) {
      const hay = (f.path + ' ' + (f.notes || '')).toLowerCase();
      if (!hay.includes(cond.text.toLowerCase())) return false;
    }
    return true;
  });

  console.log('匹配 ' + results.length + ' 个文件：');
  for (const f of results) {
    const size = (f.size / 1024 / 1024 / 1024).toFixed(2) + ' GB';
    console.log('  [' + f.type + '] ' + f.path + '  (' + size + ')' + (f.tags && f.tags.length ? '  #' + f.tags.join(' #') : ''));
  }
}

main();
