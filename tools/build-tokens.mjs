import { readFile, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const root = fileURLToPath(new URL('../', import.meta.url));
const sizes = ['body-m', 'body-s', 'body-xs', 'heading-xxl', 'heading-xl',
  'heading-l', 'heading-m', 'heading-s', 'heading-xs'];
const required = {
  ...Object.fromEntries(['background', 'surface', 'text', 'muted', 'accent', 'accent-hover']
    .map((name) => [`semantic.color.${name}`, 'color'])),
  'semantic.font.body': 'fontFamilies',
  'semantic.font.heading': 'fontFamilies',
  ...Object.fromEntries(['size', 'desktop-size'].flatMap((group) => sizes
    .map((name) => [`semantic.${group}.${name}`, 'fontSizes']))),
  ...Object.fromEntries(['small', 'medium', 'large']
    .map((name) => [`semantic.space.${name}`, 'spacing'])),
  'semantic.radius': 'borderRadius',
  'semantic.nav-height': 'sizing',
};

const validators = {
  color: (value) => /^#(?:[\da-f]{3}|[\da-f]{4}|[\da-f]{6}|[\da-f]{8})$/i.test(value),
  fontFamilies: (value) => value.split(',').every((family) => (
    /^(?:[a-z][a-z -]*|'[a-z][a-z -]*')$/i.test(family.trim())
  )),
  fontSizes: (value) => /^(?:\d+(?:\.\d+)?)(?:px|rem|em)$/.test(value) && parseFloat(value) > 0,
  spacing: (value) => /^(?:\d+(?:\.\d+)?)(?:px|rem|em)$/.test(value),
  borderRadius: (value) => /^(?:\d+(?:\.\d+)?)(?:px|rem|em)$/.test(value),
  sizing: (value) => /^(?:\d+(?:\.\d+)?)(?:px|rem|em)$/.test(value) && parseFloat(value) > 0,
};

export default function compileTokens(document) {
  const tokens = new Map();
  const aliases = new Map();
  const cssNames = new Set();
  if (!document || typeof document !== 'object' || Array.isArray(document)) {
    throw new Error('Expected a Tokens Studio single-file object');
  }
  if (!Array.isArray(document.$themes) || document.$themes.length) {
    throw new Error('Milestone 1 requires $themes: []; named themes are not yet supported');
  }
  const order = document.$metadata?.tokenSetOrder;
  if (!Array.isArray(order) || order.join(',') !== 'primitive,semantic'
    || Object.keys(document).filter((key) => !key.startsWith('$')).sort().join(',') !== 'primitive,semantic') {
    throw new Error('Expected primitive and semantic sets, in that tokenSetOrder');
  }

  function collect(node, parts = []) {
    if (!node || typeof node !== 'object' || Array.isArray(node)) {
      throw new Error(`Invalid token group: ${parts.join('.')}`);
    }
    if (Object.hasOwn(node, 'value') || Object.hasOwn(node, '$value')) {
      const name = parts.join('.');
      if (!Object.hasOwn(validators, node.type) || typeof node.value !== 'string'
        || Object.hasOwn(node, '$value')) {
        throw new Error(`Unsupported token type/format at ${name}; use legacy type/value scalar tokens`);
      }
      const cssName = parts.join('-');
      if (cssNames.has(cssName)) throw new Error(`CSS name collision: ${name}`);
      const aliasName = parts.slice(1).join('.');
      if (aliases.has(aliasName)) throw new Error(`Duplicate token across sets: ${aliasName}`);
      aliases.set(aliasName, name);
      cssNames.add(cssName);
      tokens.set(name, node);
      return;
    }
    Object.entries(node).forEach(([key, value]) => {
      if (!/^[a-z][a-z0-9]*(?:-[a-z0-9]+)*$/.test(key)) {
        throw new Error(`Invalid token name: ${[...parts, key].join('.')}`);
      }
      collect(value, [...parts, key]);
    });
  }
  order.forEach((set) => collect(document[set], [set]));
  Object.entries(required).forEach(([name, type]) => {
    if (tokens.get(name)?.type !== type) throw new Error(`Required ${type} token missing: ${name}`);
  });

  function resolve(name, visited = new Set()) {
    if (visited.has(name)) throw new Error(`Circular alias: ${name}`);
    const token = tokens.get(name);
    if (!token) throw new Error(`Unknown alias: ${name}`);
    const alias = token.value.match(/^\{([^{}]+)\}$/);
    if (alias) {
      // Tokens Studio references token paths without their set names.
      const target = aliases.get(alias[1]);
      if (!target) throw new Error(`Unknown alias: ${alias[1]}`);
      if (tokens.get(target).type !== token.type) throw new Error(`Alias type mismatch: ${name}`);
      return resolve(target, new Set([...visited, name]));
    }
    if (!validators[token.type](token.value)) throw new Error(`Invalid ${token.type} value: ${name}`);
    if (token.type === 'color') {
      return token.value.toLowerCase()
        .replace(/^#([\da-f])\1([\da-f])\2([\da-f])\3(?:([\da-f])\4)?$/, '#$1$2$3$4');
    }
    return token.type === 'fontFamilies' ? token.value.toLowerCase() : token.value;
  }
  const declarations = [...tokens.keys()].sort().map((name) => (
    `  --ds-${name.replaceAll('.', '-')}: ${resolve(name)};`
  ));
  return `/* Generated from tokens/tokens.json. Do not edit. */\n:root,\n:host {\n${declarations.join('\n')}\n}\n`;
}

async function main() {
  const args = process.argv.slice(2);
  if (args.some((arg) => arg !== '--check')) throw new Error('Usage: node tools/build-tokens.mjs [--check]');
  const source = path.join(root, 'tokens/tokens.json');
  const output = path.join(root, 'styles/tokens.css');
  const css = compileTokens(JSON.parse(await readFile(source, 'utf8')));
  if (args.includes('--check')) {
    if (await readFile(output, 'utf8') !== css) throw new Error('Stale styles/tokens.css; run npm run tokens:build');
    console.log('Token CSS is current.');
  } else {
    await writeFile(output, css);
    console.log('Generated styles/tokens.css');
  }
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main().catch((error) => {
    console.error(error.message);
    process.exitCode = 1;
  });
}
