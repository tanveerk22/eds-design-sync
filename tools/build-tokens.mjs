import {
  mkdir, readFile, readdir, rm, writeFile,
} from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';
import path from 'node:path';

const root = fileURLToPath(new URL('../', import.meta.url));
const GENERATED = '/* Generated from tokens/';
const NAME = /^[a-z][a-z0-9]*(?:-[a-z0-9]+)*$/;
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

const aliasOf = (token) => token.value.match(/^\{([^{}]+)\}$/)?.[1];
const cssVariable = (name) => `--ds-${name.replaceAll('.', '-')}`;
const render = (file, selector, declarations) => (
  `${GENERATED}${file}. Do not edit. */\n${selector} {\n${declarations.join('\n')}\n}\n`
);

function literal(token, name) {
  if (!validators[token.type](token.value)) throw new Error(`Invalid ${token.type} value: ${name}`);
  if (token.type === 'color') {
    return token.value.toLowerCase()
      .replace(/^#([\da-f])\1([\da-f])\2([\da-f])\3(?:([\da-f])\4)?$/, '#$1$2$3$4');
  }
  return token.type === 'fontFamilies' ? token.value.toLowerCase() : token.value;
}

function walk(node, parts, visit) {
  if (!node || typeof node !== 'object' || Array.isArray(node)) {
    throw new Error(`Invalid token group: ${parts.join('.')}`);
  }
  if (Object.hasOwn(node, 'value') || Object.hasOwn(node, '$value')) {
    if (!Object.hasOwn(validators, node.type) || typeof node.value !== 'string'
      || Object.hasOwn(node, '$value')) {
      throw new Error(`Unsupported token type/format at ${parts.join('.')}; use legacy type/value scalar tokens`);
    }
    visit(parts, node);
    return;
  }
  Object.entries(node).forEach(([key, value]) => {
    if (!NAME.test(key)) throw new Error(`Invalid token name: ${[...parts, key].join('.')}`);
    walk(value, [...parts, key], visit);
  });
}

function readBase(document) {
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

  order.forEach((set) => walk(document[set], [set], (parts, node) => {
    const name = parts.join('.');
    const cssName = parts.join('-');
    if (cssNames.has(cssName)) throw new Error(`CSS name collision: ${name}`);
    const aliasName = parts.slice(1).join('.');
    if (aliases.has(aliasName)) throw new Error(`Duplicate token across sets: ${aliasName}`);
    aliases.set(aliasName, name);
    cssNames.add(cssName);
    tokens.set(name, node);
  }));
  Object.entries(required).forEach(([name, type]) => {
    if (tokens.get(name)?.type !== type) throw new Error(`Required ${type} token missing: ${name}`);
  });
  return { tokens, aliases };
}

export default function compileTokens(document) {
  const { tokens, aliases } = readBase(document);

  function resolve(name, visited = new Set()) {
    if (visited.has(name)) throw new Error(`Circular alias: ${name}`);
    const token = tokens.get(name);
    if (!token) throw new Error(`Unknown alias: ${name}`);
    const alias = aliasOf(token);
    if (alias) {
      // Tokens Studio references token paths without their set names.
      const target = aliases.get(alias);
      if (!target) throw new Error(`Unknown alias: ${alias}`);
      if (tokens.get(target).type !== token.type) throw new Error(`Alias type mismatch: ${name}`);
      return resolve(target, new Set([...visited, name]));
    }
    return literal(token, name);
  }
  return render('tokens.json', ':root,\n:host', [...tokens.keys()].sort().map((name) => (
    `  ${cssVariable(name)}: ${resolve(name)};`
  )));
}

/**
 * Compiles a theme (`theme/dark.json` overrides semantic tokens on `body.dark`) or any other
 * token file (`components/cards/cards.json` declares `--ds-cards-*` on `.cards`).
 * Aliases stay as `var()` references so that themes reach components.
 */
function compileScoped(file, document, base) {
  const segments = file.slice(0, -'.json'.length).split('/');
  const scope = segments.at(-1);
  const isTheme = segments[0] === 'theme';
  const local = new Map();
  const cssNames = new Set();
  walk(document, [], (parts, node) => {
    if (cssNames.has(parts.join('-'))) throw new Error(`CSS name collision: ${parts.join('.')}`);
    cssNames.add(parts.join('-'));
    local.set(parts.join('.'), node);
  });
  if (!local.size) return null;

  function outputName(key) {
    if (!isTheme) return `${scope}.${key}`;
    const target = base.aliases.get(key);
    if (!target?.startsWith('semantic.')) throw new Error(`Themes can only override semantic tokens: ${key}`);
    if (base.tokens.get(target).type !== local.get(key).type) throw new Error(`Theme type mismatch: ${key}`);
    return target;
  }

  function resolve(key, visited = new Set()) {
    if (visited.has(key)) throw new Error(`Circular alias: ${key}`);
    const token = local.get(key);
    const alias = aliasOf(token);
    if (!alias) return literal(token, key);
    // `radius: {radius}` in a component means the base token of the same name.
    const isLocal = alias !== key && local.has(alias);
    const target = isLocal ? local.get(alias) : base.tokens.get(base.aliases.get(alias));
    if (!target) throw new Error(`Unknown alias: ${alias}`);
    if (target.type !== token.type) throw new Error(`Alias type mismatch: ${key}`);
    if (isLocal) resolve(alias, new Set([...visited, key]));
    const reference = isLocal ? outputName(alias) : base.aliases.get(alias);
    if (reference === outputName(key)) throw new Error(`Circular alias: ${key}`);
    return `var(${cssVariable(reference)})`;
  }

  return render(file, isTheme ? `body.${scope}` : `.${scope}`, [...local.keys()].sort().map((key) => (
    `  ${cssVariable(outputName(key))}: ${resolve(key)};`
  )));
}

/** The base document: `tokens.json`, or one file per set from Tokens Studio folder sync. */
export function baseDocument(sources) {
  if (sources.has('tokens.json')) return sources.get('tokens.json');
  if (!sources.has('primitive.json') || !sources.has('semantic.json')) {
    throw new Error('Missing tokens/tokens.json');
  }
  return {
    primitive: sources.get('primitive.json'),
    semantic: sources.get('semantic.json'),
    $themes: [],
    $metadata: { tokenSetOrder: ['primitive', 'semantic'] },
  };
}

/** Maps token files (relative to tokens/) to CSS files (relative to styles/). */
export function compileAll(sources) {
  const document = baseDocument(sources);
  const outputs = new Map([['tokens.css', compileTokens(document)]]);
  const base = readBase(document);
  const baseFiles = sources.has('tokens.json') ? ['tokens.json'] : ['primitive.json', 'semantic.json'];
  const scopes = new Set();
  [...sources.keys()].filter((file) => !baseFiles.includes(file)).sort().forEach((file) => {
    try {
      const css = compileScoped(file, sources.get(file), base);
      if (!css) return;
      const scope = `${file.startsWith('theme/')}:${path.posix.basename(file)}`;
      if (scopes.has(scope)) throw new Error('Another token file has the same name');
      scopes.add(scope);
      outputs.set(file.replace(/json$/, 'css'), css);
    } catch (error) {
      throw new Error(`tokens/${file}: ${error.message}`);
    }
  });
  return outputs;
}

async function listFiles(directory, extension) {
  const entries = await readdir(directory, { recursive: true });
  return entries.map((entry) => entry.split(path.sep).join('/'))
    .filter((entry) => entry.endsWith(extension))
    .sort();
}

export async function readSources(directory) {
  // `$themes.json` and `$metadata.json` are Tokens Studio bookkeeping, not tokens.
  const files = (await listFiles(directory, '.json'))
    .filter((file) => !path.posix.basename(file).startsWith('$'));
  return new Map(await Promise.all(files.map(async (file) => {
    if (!file.slice(0, -'.json'.length).split('/').every((part) => NAME.test(part))) {
      throw new Error(`Use lowercase, hyphenated names: tokens/${file}`);
    }
    try {
      return [file, JSON.parse(await readFile(path.join(directory, file), 'utf8'))];
    } catch (error) {
      throw new Error(`tokens/${file}: ${error.message}`);
    }
  })));
}

async function main() {
  const { values } = parseArgs({
    options: { check: { type: 'boolean' }, root: { type: 'string', default: root } },
  });
  const styles = path.resolve(values.root, 'styles');
  const outputs = compileAll(await readSources(path.resolve(values.root, 'tokens')));
  const existing = new Map(await Promise.all((await listFiles(styles, '.css'))
    .map(async (file) => [file, await readFile(path.join(styles, file), 'utf8')])));

  const handWritten = [...outputs.keys()]
    .filter((file) => existing.has(file) && !existing.get(file).startsWith(GENERATED));
  if (handWritten.length) {
    throw new Error(`Refusing to overwrite hand-written CSS in styles/: ${handWritten.join(', ')}`);
  }
  const stale = [...outputs.keys()].filter((file) => existing.get(file) !== outputs.get(file));
  const orphans = [...existing.keys()]
    .filter((file) => existing.get(file).startsWith(GENERATED) && !outputs.has(file));

  if (values.check) {
    if (stale.length || orphans.length) {
      throw new Error(`Stale CSS in styles/: ${[...stale, ...orphans].join(', ')}; run npm run tokens:build`);
    }
    console.log('Token CSS is current.');
    return;
  }
  await Promise.all(stale.map(async (file) => {
    await mkdir(path.dirname(path.join(styles, file)), { recursive: true });
    await writeFile(path.join(styles, file), outputs.get(file));
    console.log(`Generated styles/${file}`);
  }));
  await Promise.all(orphans.map(async (file) => {
    await rm(path.join(styles, file));
    console.log(`Removed styles/${file}`);
  }));
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main().catch((error) => {
    console.error(error.message);
    process.exitCode = 1;
  });
}
