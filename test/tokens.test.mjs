import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { test } from 'node:test';
import compileTokens from '../tools/build-tokens.mjs';

const fixture = JSON.parse(await readFile(new URL('../tokens/tokens.json', import.meta.url), 'utf8'));
const fresh = () => structuredClone(fixture);

test('resolves aliases and changes the CSS consumed by the page', () => {
  const tokens = fresh();
  tokens.primitive.palette.green.value = '#284b63';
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
    ['{space-scale.small}', /Alias type mismatch/],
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

test('every CSS token binding resolves and token CSS is loaded first', async () => {
  const css = compileTokens(fixture);
  const styles = await readFile(new URL('../styles/styles.css', import.meta.url), 'utf8');
  const specimen = await readFile(new URL('../styles/specimen.css', import.meta.url), 'utf8');
  [...`${styles}\n${specimen}`.matchAll(/var\((--ds-[a-z0-9-]+)\)/g)].forEach(([, name]) => {
    assert.ok(css.includes(`${name}:`), `Missing CSS declaration: ${name}`);
  });
  const head = await readFile(new URL('../head.html', import.meta.url), 'utf8');
  assert.ok(head.indexOf('/styles/tokens.css') < head.indexOf('/styles/styles.css'));
});
