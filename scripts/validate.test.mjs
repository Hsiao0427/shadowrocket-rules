import test from 'node:test';
import assert from 'node:assert/strict';
import { readLists, validate } from './validate.mjs';

const current = await readLists();
const append = (name, line) => ({ ...current, [name]: current[name] + '\n' + line + '\n' });

test('AI exceptions match before parent services', () => {
  const rules = validate(current).filter(r => !['Direct.list', 'Proxy.list'].includes(r.file));
  const match = host => rules.find(r => host === r.value ||
    (r.type === 'DOMAIN-SUFFIX' && host.endsWith('.' + r.value)))?.file;
  for (const [file, hosts] of Object.entries({
    'Grok.list': ['grok.x.com', 'grok.com'],
    'X.list': ['x.com', 'www.x.com'],
    'Muse.list': ['ai.meta.com', 'aidemos.meta.com', 'agent.meta.ai', 'muse.ai'],
    'Meta.list': ['accounts.meta.com', 'instagram.com'],
    'AppleIntelligence.list': ['apple-relay.apple.com', 'guzzoni.apple.com'],
    'OpenAI.list': ['chatgpt.com', 'api.openai.com', 'files.oaiusercontent.com'],
    'Claude.list': ['api.anthropic.com', 'claude.ai'],
    'Cursor.list': ['api.cursor.com'],
    'PlayStation.list': ['store.playstation.com'],
  })) for (const host of hosts) assert.equal(match(host), file, host);
  for (const host of ['push.apple.com', 'icloud.com', 'other.s3.amazonaws.com', 'notx.com']) {
    assert.equal(match(host), undefined, host);
  }
});

test('invalid syntax, policies, ASN and broad suffixes fail', () => {
  for (const line of [
    'DOMAIN,https://test.org', 'DOMAIN,test.org:443', 'DOMAIN,test.org,PROXY',
    'DOMAIN,*.test.org', 'DOMAIN,127.0.0.1', 'DOMAIN,bad..org', 'DOMAIN,bad-.org',
    'DOMAIN,UPPER.org', 'DOMAIN-SUFFIX,com', 'DOMAIN-SUFFIX,co.uk', 'DOMAIN-SUFFIX,com.cn',
    'DOMAIN-SUFFIX,apple.com', 'DOMAIN-SUFFIX,cloudflare.com', 'DOMAIN-SUFFIX,s3.amazonaws.com',
    'IP-ASN,123', 'IP-ASN,4294967296,no-resolve', 'MATCH,DIRECT',
  ]) assert.throws(() => validate(append('Proxy.list', line)), /格式|过宽|ASN/, line);
});

test('duplicates, wider parents and unexpected overlap fail', () => {
  for (const [file, line] of [
    ['X.list', 'DOMAIN-SUFFIX,x.com'], ['Proxy.list', 'DOMAIN,x.com'],
    ['X.list', 'DOMAIN,cdn.x.com'], ['X.list', 'IP-ASN,32934,no-resolve'],
    ['Grok.list', 'DOMAIN,extra.x.com'], ['Direct.list', 'DOMAIN-SUFFIX,sony.com'],
  ]) assert.throws(() => validate(append(file, line)), /重复|覆盖/);
});

test('empty manual lists and explicit narrow overrides are permitted', () => {
  const files = {...current, 'Direct.list': '# empty\n', 'Proxy.list': ''};
  validate(files);
  validate({...files, 'Direct.list': 'DOMAIN,special.x.com\r\n'});
  assert.throws(() => validate({...files, 'Proxy.list': 'DOMAIN,foo.net', 'Direct.list': 'DOMAIN,foo.net'}), /重复/);
});

test('missing, empty and stale service files fail', () => {
  assert.throws(() => validate({...current, 'X.list': undefined}), /缺少/);
  assert.throws(() => validate({...current, 'X.list': '# empty'}), /没有有效/);
  assert.throws(() => validate({...current, 'Legacy.list': ''}), /未登记/);
});
