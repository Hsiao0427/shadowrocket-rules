import { readdir, readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { resolve } from 'node:path';

// This order is also used by the routing examples in the tests.
export const manual = ['Direct.list', 'Proxy.list'];
export const services = [
  'AppleIntelligence.list', 'Claude.list', 'Cursor.list', 'Grok.list',
  'Muse.list', 'OpenAI.list', 'X.list', 'Meta.list', 'PlayStation.list',
];
const files = [...manual, ...services];
const exceptions = new Set([
  'Grok.list:grok.x.com>X.list:x.com',
  'Muse.list:ai.meta.com>Meta.list:meta.com',
  'Muse.list:aidemos.meta.com>Meta.list:meta.com',
]);
const protectedParents = new Set([
  'apple.com', 'icloud.com', 'mzstatic.com', 'cdn-apple.com', 'aaplimg.com',
  'apple-dns.net', 'cloudflare.com', 'cloudflare.net', 'fastly.net', 'fastly-edge.com',
  'akamaihd.net', 'akamaized.net', 'amazonaws.com', 'cloudfront.net', 'azureedge.net',
  'windows.net', 'core.windows.net', 'blob.core.windows.net', 'googleapis.com',
  'googleusercontent.com', 'github.io', 'pages.dev', 'workers.dev', 'vercel.app',
  'appspot.com', 'netlify.app', 'herokuapp.com', 'blogspot.com', 'co.com',
]);
const commonPublicSuffix = /^(?:ac|asn|co|com|edu|firm|gen|go|gob|gov|id|ind|mil|ne|net|or|org|res|sch)\.[a-z]{2}$/;
export const domainPattern = /^(?=.{1,253}$)(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z](?:[a-z0-9-]{0,61}[a-z0-9])$/;

export const root = fileURLToPath(new URL('../', import.meta.url));
export const personalDir = resolve(root, 'sources', 'personal');

export async function readLists() {
  const misplaced = (await readdir(root)).filter(name => /\.list$/i.test(name));
  if (misplaced.length) throw new Error('请将根目录清单放入 sources/personal/ ' + misplaced.join(', '));
  const names = (await readdir(personalDir)).filter(name => /\.list$/i.test(name));
  return Object.fromEntries(await Promise.all(names.map(async name => [name, await readFile(resolve(personalDir, name), 'utf8')])));
}

export function validate(contents) {
  const issues = [];
  const seen = new Map();
  const domains = new Map();
  const rules = [];
  for (const name of Object.keys(contents)) {
    if (!files.includes(name)) issues.push('未登记清单 ' + name);
  }
  for (const file of files) {
    const content = contents[file];
    if (content === undefined) {
      issues.push('缺少 ' + file);
      continue;
    }
    const start = rules.length;
    for (const [index, line] of content.split(/\r?\n/).entries()) {
      if (!line.trim() || line.startsWith('#')) continue;
      const at = file + ':' + (index + 1);
      const [type, value] = line.split(',');
      const asn = type === 'IP-ASN';
      if (asn) {
        if (!/^IP-ASN,[1-9][0-9]{0,9},no-resolve$/.test(line) || +value >= 4294967295 || +value === 23456) {
          issues.push(at + ' 无效 ASN 或缺少 no-resolve');
          continue;
        }
      } else {
        const sony = file === 'PlayStation.list' && line === 'DOMAIN-SUFFIX,playstation';
        if (!/^DOMAIN(?:-SUFFIX)?,[^,]+$/.test(line) || !(sony || domainPattern.test(value))) {
          issues.push(at + ' 规则格式错误或域名过宽');
          continue;
        }
        if (commonPublicSuffix.test(value) || (type === 'DOMAIN-SUFFIX' &&
            (protectedParents.has(value) || /(?:^|\.)s3(?:[.-][a-z0-9-]+)?\.amazonaws\.com$/.test(value)))) {
          issues.push(at + ' 公共后缀或共享域名过宽');
        }
        if (file === 'AppleIntelligence.list' && type !== 'DOMAIN') issues.push(at + ' Apple AI 仅允许精确主机');
      }
      const key = (asn ? 'asn:' : 'host:') + value;
      if (seen.has(key)) {
        issues.push(at + ' 重复或冲突，见 ' + seen.get(key));
        continue;
      }
      seen.set(key, at);
      const rule = {file, type, value, at};
      rules.push(rule);
      if (!asn) domains.set(value, rule);
    }
    if (rules.length === start && !manual.includes(file)) issues.push(file + ' 没有有效规则');
  }
  for (const child of domains.values()) {
    const labels = child.value.split('.');
    for (let i = 1; i < labels.length; i++) {
      const parent = domains.get(labels.slice(i).join('.'));
      if (parent?.type !== 'DOMAIN-SUFFIX') continue;
      const pair = child.file + ':' + child.value + '>' + parent.file + ':' + parent.value;
      if (child.type === 'DOMAIN' && exceptions.has(pair)) continue;
      if (manual.includes(child.file) && services.includes(parent.file)) continue;
      issues.push(child.at + ' 被 ' + parent.at + ' 的后缀覆盖');
    }
  }
  if (issues.length) throw new Error(issues.join('\n'));
  return rules;
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const rules = validate(await readLists());
  for (const file of files) console.log(file, rules.filter(rule => rule.file === file).length);
  console.log('校验通过，共 ' + rules.length + ' 条规则');
}
