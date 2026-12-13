// Builds ipad.html: a copy of index.html for old iPads on iOS 9.3.5
// (iPad 2, iPad 3). Transpiles every inline script to ES5 and adds
// polyfills for the browser APIs iOS 9 lacks. index.html is not changed.
const fs = require("fs");
const path = require("path");
const babel = require("@babel/core");
const presetEnv = require("@babel/preset-env");
const postcss = require("postcss");

const src = process.argv[2] || "index.html";
const out = process.argv[3] || "ipad.html";
let html = fs.readFileSync(src, "utf8");

function read(mod, file) {
  return fs.readFileSync(path.join(path.dirname(require.resolve(mod + "/package.json")), file), "utf8");
}

// Small DOM and formatting shims that core-js does not cover.
const domShims = `
(function(){
  var EP = window.Element && Element.prototype;
  if (EP && !EP.matches) EP.matches = EP.webkitMatchesSelector || EP.msMatchesSelector;
  if (EP && !EP.closest) EP.closest = function (s) { var el = this; while (el && el.nodeType === 1) { if (el.matches(s)) return el; el = el.parentElement || el.parentNode; } return null; };
  function toNode(x) { return (x && typeof x === "object" && "nodeType" in x) ? x : document.createTextNode(String(x)); }
  [window.Element, window.Document, window.DocumentFragment].forEach(function (C) {
    if (!C) return; var P = C.prototype;
    if (!P.append) P.append = function () { for (var i = 0; i < arguments.length; i++) this.appendChild(toNode(arguments[i])); };
    if (!P.prepend) P.prepend = function () { var f = document.createDocumentFragment(); for (var i = 0; i < arguments.length; i++) f.appendChild(toNode(arguments[i])); this.insertBefore(f, this.firstChild); };
  });
  [window.Element, window.CharacterData, window.DocumentType].forEach(function (C) {
    if (!C) return; var P = C.prototype;
    if (!P.remove) P.remove = function () { if (this.parentNode) this.parentNode.removeChild(this); };
  });
  if (EP && !EP.replaceChildren) EP.replaceChildren = function () { while (this.firstChild) this.removeChild(this.firstChild); this.append.apply(this, arguments); };
  if (EP && !EP.animate) EP.animate = function () { return { finished: Promise.resolve(), onfinish: null, cancel: function(){}, finish: function(){}, play: function(){}, pause: function(){} }; };
  if (!String.prototype.normalize) String.prototype.normalize = function () { return String(this); };
  if (typeof window.Intl === "undefined") {
    var nativeNum = Number.prototype.toLocaleString;
    Number.prototype.toLocaleString = function (loc, opt) {
      if (opt && (opt.minimumFractionDigits != null || opt.maximumFractionDigits != null)) {
        var d = opt.minimumFractionDigits != null ? opt.minimumFractionDigits : opt.maximumFractionDigits;
        var s = Number(this).toFixed(d).split(".");
        s[0] = s[0].replace(/\\B(?=(\\d{3})+(?!\\d))/g, loc && /^uk|^ru/.test(loc) ? "\\u00a0" : ",");
        return s.join(loc && /^uk|^ru/.test(loc) ? "," : ".");
      }
      return nativeNum.call(this);
    };
  }
  if (!window.requestAnimationFrame) window.requestAnimationFrame = function (f) { return setTimeout(function () { f(Date.now()); }, 16); };
  if (!window.cancelAnimationFrame) window.cancelAnimationFrame = function (id) { clearTimeout(id); };
})();`;

const polyfills = [
  read("core-js-bundle", "minified.js"),
  read("regenerator-runtime", "runtime.js"),
  read("whatwg-fetch", "dist/fetch.umd.js"),
  read("abortcontroller-polyfill", "dist/abortcontroller-polyfill-only.js"),
  domShims
].join("\n;\n");

let scriptCount = 0;
html = html.replace(/(<script\b[^>]*>)([\s\S]*?)(<\/script>)/gi, function (whole, open, source, close) {
  if (!source.trim() || /\bsrc\s*=/.test(open) || /type=["']application\/(ld\+)?json/i.test(open)) return whole;
  scriptCount++;
  const result = babel.transformSync(source, {
    filename: "ipad-inline-" + scriptCount + ".js",
    sourceType: "script",
    comments: false,
    compact: false,
    presets: [[presetEnv, {
      targets: { ios: "9", safari: "9", ie: "11" }, // ie 11 forces plain ES5 output
      modules: false,
      useBuiltIns: false
    }]]
  });
  return open + result.code + close;
});
if (!scriptCount) throw new Error("No inline JavaScript found; refusing to build.");

// Same CSS fallbacks as the Safari 12 build, plus iOS 9 friendly ones.
html = html.replace(/(<style\b[^>]*>)([\s\S]*?)(<\/style>)/gi, function (whole, open, css, close) {
  const root = postcss.parse(css);
  root.walkDecls(function (decl) {
    const value = decl.value;
    if (/clamp\(/i.test(value)) {
      // iOS 9 has no clamp/min/max: fall back to the middle (preferred) value
      decl.cloneBefore({ value: value.replace(/clamp\(\s*([^,]+),\s*([^,]+),\s*([^)]+)\)/ig, "$2") });
    }
    if (/\b\d+(\.\d+)?[ds]vh\b/i.test(value)) decl.cloneBefore({ value: value.replace(/([\d.]+)[ds]vh/ig, "$1vh") });
    if (decl.prop === "inset") {
      ["top", "right", "bottom", "left"].forEach(function (p) { decl.cloneBefore({ prop: p, value: decl.value }); });
    }
    if (decl.prop === "backdrop-filter") decl.cloneBefore({ prop: "-webkit-backdrop-filter", value: decl.value });
  });
  return open + root.toString() + close;
});

// Polyfills go first, before any other script.
const firstScript = html.search(/<script\b/i);
html = html.slice(0, firstScript) + "<script id=\"ipad-ios9-polyfills\">\n" + polyfills + "\n</script>\n" + html.slice(firstScript);
html = html.replace(/<title>([^<]*)<\/title>/i, "<title>$1 · iPad</title>");

fs.writeFileSync(out, html, "utf8");
console.log("iOS 9 iPad build complete:", out, scriptCount, "scripts,", Math.round(html.length / 1024), "KB");
