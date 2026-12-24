#!/usr/bin/env node
// Makes a Next.js static export work from any folder on a web server, with no folder name set at build time.
// Usage: node make-relocatable.mjs [path-to-out]      (run once on each fresh `npm run build:static`)
//
// Next.js only supports a sub-folder that is fixed at build time (basePath), so this edits the built files:
//   HTML, CSS, manifest  root paths ("/images/x") become relative ones
//   JavaScript, page data  asset paths and the Next router get the folder, detected in the browser on load
// Nothing is written unless every check passes.
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';

const P = path.posix;
const root = path.resolve(process.argv[2] ?? 'out');
const TOKEN = '__APP_ASSETS__';

const fail = (message) => {
  console.error(`make-relocatable: ${message}\nNothing was changed.`);
  process.exit(1);
};

const walk = (dir = '') => fs.readdirSync(path.join(root, dir), { withFileTypes: true }).flatMap((e) => {
  const rel = dir ? `${dir}/${e.name}` : e.name;
  return e.isDirectory() ? walk(rel) : [rel];
});

if (!fs.existsSync(path.join(root, 'index.html')) || !fs.existsSync(path.join(root, '_next'))) {
  fail(`${root} is not a Next.js static export (no index.html and _next/).`);
}
const files = walk();
const read = (rel) => fs.readFileSync(path.join(root, rel), 'utf8');
const dirOf = (rel) => (P.dirname(rel) === '.' ? '' : P.dirname(rel));

const webpackFiles = files.filter((f) => /^_next\/static\/chunks\/webpack-[^/]+\.js$/.test(f));
if (webpackFiles.some((f) => read(f).includes('__APP_ASSETS'))) fail('this folder has already been converted.');

// Folders that are app pages. Every other root path that points into the export is an asset.
const pages = new Set(files
  .filter((f) => P.basename(f) === 'index.txt' || (P.basename(f) === 'index.html' && read(f).includes('self.__next_f')))
  .map(dirOf));
const topLevel = new Set(fs.readdirSync(root));

const isRootPath = (url) => url.startsWith('/') && !url.startsWith('//');
const isAsset = (url) => {
  if (!isRootPath(url)) return false;
  const clean = url.split(/[?#]/)[0].slice(1);
  const trimmed = clean.replace(/\/$/, '');
  return trimmed !== '' && !pages.has(trimmed) && topLevel.has(clean.split('/')[0]);
};
// In JavaScript, _next/ is left to the webpack public path; Next's own "/_next/..." strings must stay as they are.
const isAppAsset = (url) => isAsset(url) && !/^\/_next(?=[/?#]|$)/.test(url);

const toRelative = (url, fromDir) => {
  const [, pathname, suffix] = url.match(/^([^?#]*)(.*)$/s);
  let rel = P.relative(`/${fromDir}`, pathname) || '.';
  if (rel === '.' || rel === '..' || pathname.endsWith('/')) rel += '/';
  return rel + suffix;
};

const checkSyntax = (code, where) => {
  try { new vm.Script(code); } catch (error) { fail(`the edit to ${where} produced invalid JavaScript: ${error.message}`); }
};

const changes = new Map();

// ---------- HTML ----------
// Runs before anything else on the page: works out which folder the app is in, and fills that folder into the
// page data Next downloads when moving between pages.
const bootstrap = (up, addSlash) => '<script>(function(){var l=location;'
  + (addSlash ? 'if(!/(\\/|\\.html)$/.test(l.pathname)){l.replace(l.pathname+"/"+l.search+l.hash);return}' : '')
  + `var b=new URL("${up}",l.href).pathname.replace(/\\/+$/,"").replace(/^\\/{2,}/,"/"),`
  + 'a=b.replace(/[()\']/g,function(c){return"%"+c.charCodeAt(0).toString(16)});'
  + 'self.__APP_BASE=b;self.__APP_ASSETS=a;var f=window.fetch;'
  + 'window.fetch=function(){return f.apply(this,arguments).then(function(r){'
  + 'if(!r.ok||!r.url)return r;var u=new URL(r.url);'
  + 'if(u.origin!==l.origin||!/\\/index\\.txt$/.test(u.pathname))return r;'
  + `return r.text().then(function(t){var n=new Response(t.split("${TOKEN}").join(a),`
  + '{status:r.status,statusText:r.statusText,headers:r.headers});'
  + 'Object.defineProperty(n,"url",{value:r.url});Object.defineProperty(n,"redirected",{value:r.redirected});return n})})}})()</script>';
// The browser re-reads these links later, after the address has changed, so pin them to the detected folder.
const pinHeadLinks = '<script>document.querySelectorAll(\'link[rel="manifest"],link[rel="icon"],link[rel="apple-touch-icon"]\')'
  + '.forEach(function(e){var u=new URL(e.href);e.setAttribute("href",u.pathname+u.search)})</script>';

const relativeMarkup = (markup, dir) => markup
  .replace(/(\s(?:href|src|poster|action)=")(\/(?!\/)[^"]*)(?=")/g, (_, head, url) => head + toRelative(url, dir))
  .replace(/(url\((?:'|"|&quot;|&#x27;)?)(\/(?!\/)[^'")&]*)/g, (_, head, url) => head + toRelative(url, dir));

for (const file of files.filter((f) => f.endsWith('.html'))) {
  const dir = dirOf(file);
  let html = read(file);
  const isNextPage = html.includes('self.__next_f');

  if (!isNextPage) {
    // e.g. the brochure flipbook: its own paths are relative already, apart from a hard-coded <base>.
    html = html.replace(/[ \t]*<base href="([^"]*)"\s*\/?>\r?\n?/gi, (tag, href) => {
      if (href !== `/${dir}/`) fail(`${file} has an unexpected <base href="${href}">.`);
      return '';
    });
  }

  const flight = [];
  html = html.split(/(<script\b[^>]*>[\s\S]*?<\/script>)/).map((part) => {
    const script = part.match(/^(<script\b[^>]*>)([\s\S]*?)(<\/script>)$/);
    if (!script) return relativeMarkup(part, dir);
    let [, open, body, close] = script;
    if (body.includes('self.__next_f')) {
      body = body.replace(/\\"(\/(?!\/)[^"\\]*)/g, (match, url) => (isAsset(url) ? `\\""+self.__APP_ASSETS+"${url}` : match));
      checkSyntax(body, file);
      flight.push(body);
    }
    return relativeMarkup(open, dir) + body + close;
  }).join('');

  if (isNextPage) {
    // Run the page's inline data with a marker folder and confirm no asset path was missed.
    const self = { __APP_ASSETS: '/__check__' };
    const context = vm.createContext({ self });
    flight.forEach((body) => vm.runInContext(body, context));
    const data = self.__next_f.map((chunk) => chunk[1] ?? '').join('');
    const missed = [...data.matchAll(/"(\/[^"\\]*)"/g)].map((m) => m[1]).filter(isAsset);
    if (missed.length) fail(`${file} still has root paths in its page data: ${missed.slice(0, 3).join(', ')}`);

    const charset = /<meta charset="utf-8"\s*\/?>/i;
    if (!charset.test(html) || !html.includes('</head>')) fail(`${file} does not have the expected <head>.`);
    const up = `${P.relative(`/${dir}`, '/') || '.'}/`;
    // 404.html can be served for any address, so it must not redirect.
    html = html.replace(charset, (tag) => tag + bootstrap(up, P.basename(file) === 'index.html'))
      .replace('</head>', () => `${pinHeadLinks}</head>`);
  }

  if (/\s(?:href|src|srcset|poster|action)="\/(?!\/)/i.test(html)) fail(`${file} still has root paths in its HTML.`);
  changes.set(file, html);
}

// ---------- page data fetched during navigation ----------
for (const file of files.filter((f) => P.basename(f) === 'index.txt')) {
  const text = read(file);
  if (text.includes(TOKEN)) fail(`${file} already contains ${TOKEN}.`);
  if (/^[0-9a-f]+:T[0-9a-f]+,/m.test(text)) fail(`${file} has length-prefixed text rows, which this script cannot edit safely.`);
  changes.set(file, text.replace(/"(\/(?!\/)[^"\\]*)"/g, (match, url) => (isAsset(url) ? `"${TOKEN}${url}"` : match)));
}

// ---------- JavaScript ----------
const router = { addBasePath: 0, hasBasePath: 0, removeBasePath: 0 };
let publicPaths = 0;

for (const file of files.filter((f) => f.startsWith('_next/static/') && f.endsWith('.js'))) {
  const source = read(file);

  // Asset paths in app code and in the project data bundled as JSON.parse('...').
  let code = source.split(/(JSON\.parse\('(?:[^'\\]|\\.)*'\))/).map((part) => (part.startsWith("JSON.parse('")
    ? part.replace(/"(\/(?!\/)[^"\\']*)"/g, (match, url) => (isAppAsset(url) ? `"'+self.__APP_ASSETS+'${url}"` : match))
    : part.replace(/"(\/(?!\/)[^"\\\n]*)"/g, (match, url) => (isAppAsset(url) ? `(self.__APP_ASSETS+"${url}")` : match))
  )).join('');

  const otherQuotes = [...code.matchAll(/(?:['`]|url\()(\/(?!\/)[A-Za-z0-9_][^'"`)\s]*)/g)]
    .map((m) => m[1]).filter(isAppAsset)
    // already prefixed inside a JSON.parse concatenation
    .filter((url) => !code.includes(`self.__APP_ASSETS+'${url}`));
  if (otherQuotes.length) fail(`${file} has asset paths in a form this script does not handle: ${otherQuotes.slice(0, 3).join(', ')}`);

  if (webpackFiles.includes(file)) {
    code = code.replace(/\.p="\/_next\/"/g, () => { publicPaths += 1; return '.p=(self.__APP_ASSETS||"")+"/_next/"'; });
  }

  // The Next router: these three were compiled for the domain root.
  const patched = { addBasePath: 0, hasBasePath: 0, removeBasePath: 0 };
  code = code
    .replace(/(normalizePathTrailingSlash\)\(\(0,\w+\.addPathPrefix\)\(\w+,)""\)/g, (_, head) => {
      patched.addBasePath += 1;
      return `${head}self.__APP_BASE||"")`;
    })
    .replace(/("hasBasePath",\{[^{}]*\{[^{}]*\}\}\);let \w+=\w+\(\d+\);function \w+\((\w+)\)\{return\(0,\w+\.pathHasPrefix\)\(\2,)""\)/g, (_, head) => {
      patched.hasBasePath += 1;
      return `${head}self.__APP_BASE||"")`;
    })
    .replace(/function (\w+)\((\w+)\)\{return \2\}(?=Object\.defineProperty\(\w+,"__esModule",\{value:!0\}\),Object\.defineProperty\(\w+,"removeBasePath",)/g, (_, name, arg) => {
      patched.removeBasePath += 1;
      return `function ${name}(${arg}){var b=self.__APP_BASE||"";if(!b||!(${arg}===b||${arg}.startsWith(b+"/")))return ${arg};return ${arg}.slice(b.length)||"/"}`;
    });
  for (const name of Object.keys(router)) {
    const defined = source.split(`"${name}",{enumerable`).length - 1;
    if (patched[name] !== defined) fail(`could not patch ${name} in ${file}. A different Next.js version may have changed it.`);
    router[name] += patched[name];
  }

  if (code !== source) {
    checkSyntax(code, file);
    changes.set(file, code);
  }
}
if (publicPaths !== 1) fail(`expected one webpack public path, found ${publicPaths}.`);
if (Object.values(router).some((count) => count === 0)) fail('the Next.js router base-path functions were not found.');

// ---------- CSS ----------
for (const file of files.filter((f) => f.endsWith('.css'))) {
  const source = read(file);
  const css = source.replace(/(url\(\s*['"]?)(\/(?!\/)[^'")]*)/g, (_, head, url) => head + toRelative(url, dirOf(file)));
  if (css !== source) changes.set(file, css);
}

// ---------- web app manifest ----------
for (const file of files.filter((f) => f.endsWith('.webmanifest'))) {
  const relativise = (value) => {
    if (typeof value === 'string') return isRootPath(value) ? toRelative(value, dirOf(file)) : value;
    if (Array.isArray(value)) return value.map(relativise);
    if (value && typeof value === 'object') return Object.fromEntries(Object.entries(value).map(([k, v]) => [k, relativise(v)]));
    return value;
  };
  changes.set(file, JSON.stringify(relativise(JSON.parse(read(file)))));
}

for (const [file, content] of changes) fs.writeFileSync(path.join(root, file), content);
console.log(`make-relocatable: updated ${changes.size} files in ${root}. It now works from any folder on a web server.`);
