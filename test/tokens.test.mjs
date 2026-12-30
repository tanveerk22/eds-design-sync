import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import {
  mkdir, mkdtemp, readFile, readdir, rm, writeFile,
} from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';
import compileTokens, { baseDocument, compileAll, readSources } from '../tools/build-tokens.mjs';

const sources = await readSources(fileURLToPath(new URL('../tokens', import.meta.url)));
const fixture = baseDocument(sources);
const fresh = () => structuredClone(fixture);
const color = (value) => ({ value, type: 'color' });
const withFile = (file, document) => new Map([['tokens.json', fixture], [file, document]]);

test('resolves aliases and changes the CSS consumed by the page', () => {
  const tokens = fresh();
  // Uses its own primitive, so designers can repoint the live accent freely.
  tokens.primitive.probe = { type: 'color', value: '#284b63' };
  tokens.semantic.color.accent.value = '{probe}';
  const css = compileTokens(tokens);
  assert.match(css, /--ds-semantic-color-accent: #284b63;/);
  assert.notEqual(css, compileTokens(fixture));
});

test('is deterministic irrespective of object insertion order', () => {
  const tokens = fresh();
  tokens.semantic.color = Object.fromEntries(Object.entries(tokens.semantic.color).reverse());
  assert.equal(compileTokens(tokens), compileTokens(fixture));
});

test('rejects broken aliases, cycles, type mismatches and CSS injection', () => {
  const cases = [
    ['{palette.missing}', /Unknown alias/],
    ['{color.accent}', /Circular alias/],
    ['{space.small}', /Alias type mismatch/],
    ['red; } body { display:none', /Invalid color/],
  ];
  cases.forEach(([value, error]) => {
    const tokens = fresh();
    tokens.semantic.color.accent.value = value;
    assert.throws(() => compileTokens(tokens), error);
  });
});

test('rejects unsupported token formats and removed required bindings', () => {
  const composite = fresh();
  composite.semantic.typography = { type: 'typography', value: { fontSize: '16px' } };
  assert.throws(() => compileTokens(composite), /Unsupported token type/);
  const dtcg = fresh();
  dtcg.semantic.color.accent = { $type: 'color', $value: '#000000' };
  assert.throws(() => compileTokens(dtcg), /Unsupported token type/);
  const missing = fresh();
  delete missing.semantic.color.text;
  assert.throws(() => compileTokens(missing), /Required color token missing/);
  const themes = fresh();
  themes.$themes = [{ name: 'unsupported' }];
  assert.throws(() => compileTokens(themes), /named themes are not yet supported/);
});

test('rejects flattened-name collisions and invalid dimensions', () => {
  const tokens = fresh();
  tokens.semantic['color-accent'] = { type: 'color', value: '#000000' };
  assert.throws(() => compileTokens(tokens), /CSS name collision/);
  const duplicate = fresh();
  duplicate.primitive.color = { accent: { type: 'color', value: '#ffffff' } };
  assert.throws(() => compileTokens(duplicate), /Duplicate token across sets/);
  const dimension = fresh();
  dimension.semantic.radius.value = 'url(https://example.com)';
  assert.throws(() => compileTokens(dimension), /Invalid borderRadius/);
});

test('mirrors token paths, scoping components and themes', () => {
  const component = compileAll(withFile('components/cards/cards.json', {
    background: color('{color.background}'), edge: color('{background}'), line: color('#ABCDEF'),
  })).get('components/cards/cards.css');
  assert.match(component, /^\.cards \{$/m);
  assert.match(component, /--ds-cards-background: var\(--ds-semantic-color-background\);/);
  assert.match(component, /--ds-cards-edge: var\(--ds-cards-background\);/);
  assert.match(component, /--ds-cards-line: #abcdef;/);

  const theme = compileAll(withFile('theme/dark.json', {
    color: { background: color('#000000'), surface: color('{color.background}') },
  })).get('theme/dark.css');
  assert.match(theme, /^body\.dark \{$/m);
  assert.match(theme, /--ds-semantic-color-background: #000;/);
  assert.match(theme, /--ds-semantic-color-surface: var\(--ds-semantic-color-background\);/);
});

test('rejects theme typos, self references and unknown component aliases', () => {
  const cases = [
    ['theme/dark.json', { color: { backgroud: color('#000000') } }, /only override semantic/],
    ['theme/dark.json', { color: { text: color('{color.text}') } }, /Circular alias/],
    ['components/cards/cards.json', { a: color('{b}'), b: color('{a}') }, /Circular alias/],
    ['components/cards/cards.json', { a: color('{color.nope}') }, /cards\.json: Unknown alias/],
  ];
  cases.forEach(([file, document, error]) => {
    assert.throws(() => compileAll(withFile(file, document)), error);
  });
});

test('reads Tokens Studio folder sync the same as a single file', () => {
  const split = new Map([['primitive.json', fixture.primitive], ['semantic.json', fixture.semantic]]);
  assert.equal(compileAll(split).get('tokens.css'), compileTokens(fixture));
});

test('writes nested CSS, removes orphans and never overwrites hand-written CSS', async (t) => {
  const dir = await mkdtemp(path.join(tmpdir(), 'tokens-'));
  t.after(() => rm(dir, { recursive: true, force: true }));
  const source = path.join(dir, 'tokens/components/cards/cards.json');
  const output = path.join(dir, 'styles/components/cards/cards.css');
  const tool = fileURLToPath(new URL('../tools/build-tokens.mjs', import.meta.url));
  const build = () => execFileSync('node', [tool, '--root', dir], { stdio: 'pipe' });
  await mkdir(path.dirname(source), { recursive: true });
  await mkdir(path.join(dir, 'styles'));
  await writeFile(path.join(dir, 'tokens/tokens.json'), JSON.stringify(fixture));
  await writeFile(source, JSON.stringify({ line: color('#000000') }));

  build();
  assert.match(await readFile(output, 'utf8'), /--ds-cards-line: #000;/);
  await rm(source);
  build();
  await assert.rejects(readFile(output), { code: 'ENOENT' });

  await writeFile(source, JSON.stringify({ line: color('#000000') }));
  await writeFile(output, '.cards { color: red; }\n');
  assert.throws(build, /Refusing to overwrite/);
});

test('every CSS token binding resolves and token CSS is loaded first', async () => {
  const css = [...compileAll(sources).values()].join('');
  const blocks = await readdir(new URL('../blocks', import.meta.url));
  const consumers = await Promise.all([
    'styles/styles.css', 'styles/specimen.css', ...blocks.map((name) => `blocks/${name}/${name}.css`),
  ].map((file) => readFile(new URL(`../${file}`, import.meta.url), 'utf8')));
  [...consumers.join('\n').matchAll(/var\((--ds-[a-z0-9-]+)\)/g)].forEach(([, name]) => {
    assert.ok(css.includes(`${name}:`), `Missing CSS declaration: ${name}`);
  });
  const head = await readFile(new URL('../head.html', import.meta.url), 'utf8');
  assert.ok(head.indexOf('/styles/tokens.css') < head.indexOf('/styles/styles.css'));
});
