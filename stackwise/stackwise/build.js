/* build.js: creates the production version of the site in ./dist
   Run:  npm install  then  npm run build

   1. Minifies critical.css and site.css (clean-css) and script.js (terser)
   2. Inlines the minified CSS into every page: no CSS request, no render-blocking file and no
      unstyled flash. (An earlier version deferred site.css; Lighthouse measured a layout shift of
      0.40 on the Courses page because content under the header was visible before its styles
      arrived, so everything is inlined. The CSS is about 15 KB minified, around 4 KB gzipped.)
   3. Minifies each HTML page (whitespace, comments, inline script)
   4. Copies the fonts and the favicon
   Source files stay readable; dist/ is what you deploy. */
const fs = require("fs");
const path = require("path");
const CleanCSS = require("clean-css");
const { minify: minifyJS } = require("terser");
const { minify: minifyHTML } = require("html-minifier-terser");

const root = __dirname;
const dist = path.join(root, "dist");
const read = (f) => fs.readFileSync(path.join(root, f), "utf8");
const bytes = (f) => fs.statSync(f).size;

function copyDir(from, to) {
  fs.mkdirSync(to, { recursive: true });
  for (const e of fs.readdirSync(from, { withFileTypes: true })) {
    const a = path.join(from, e.name), b = path.join(to, e.name);
    e.isDirectory() ? copyDir(a, b) : fs.copyFileSync(a, b);
  }
}

(async () => {
  fs.rmSync(dist, { recursive: true, force: true });
  fs.mkdirSync(dist);

  const css = new CleanCSS({ level: 2 });
  const critical = css.minify(read("critical.css")).styles;
  const rest = css.minify(read("site.css")).styles;
  fs.writeFileSync(path.join(dist, "script.min.js"), (await minifyJS(read("script.js"), { compress: true, mangle: true })).code);

  const pages = fs.readdirSync(root).filter((f) => f.endsWith(".html"));
  for (const page of pages) {
    let html = read(page);
    html = html.replace(
      /<!-- BUILD:CSS-START -->[\s\S]*?<!-- BUILD:CSS-END -->/,
      `<style>${critical}${rest}</style>`
    );
    html = html.replace('src="script.js"', 'src="script.min.js"');
    html = await minifyHTML(html, { collapseWhitespace: true, removeComments: true, minifyJS: true });
    fs.writeFileSync(path.join(dist, page), html);
  }

  copyDir(path.join(root, "fonts"), path.join(dist, "fonts"));
  fs.copyFileSync(path.join(root, "favicon.svg"), path.join(dist, "favicon.svg"));

  console.log("pages  ", pages.join(", "));
  console.log("CSS    ", bytes(path.join(root, "critical.css")) + bytes(path.join(root, "site.css")), "->", Buffer.byteLength(critical) + Buffer.byteLength(rest), "bytes");
  console.log("JS     ", bytes(path.join(root, "script.js")), "->", bytes(path.join(dist, "script.min.js")), "bytes");
})();
