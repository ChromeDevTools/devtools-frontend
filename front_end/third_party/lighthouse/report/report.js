// ../../front_end/third_party/lighthouse/report/bundle.js
var Pe = 0.8999999999999999;
var Re = 0.5;
var Ie = 0.49999999999999994;
function Ne(r5) {
  let e = Math.sign(r5);
  r5 = Math.abs(r5);
  let t = 0.254829592, n = -0.284496736, o = 1.421413741, i = -1.453152027, a = 1.061405429, s = 1 / (1 + 0.3275911 * r5), c = s * (t + s * (n + s * (o + s * (i + s * a))));
  return e * (1 - c * Math.exp(-r5 * r5));
}
function fe({ median: r5, p10: e }, t) {
  if (r5 <= 0) throw new Error("median must be greater than zero");
  if (e <= 0) throw new Error("p10 must be greater than zero");
  if (e >= r5) throw new Error("p10 must be less than the median");
  if (t <= 0) return 1;
  let n = 0.9061938024368232, o = Math.max(Number.MIN_VALUE, t / r5), i = Math.log(o), a = Math.max(Number.MIN_VALUE, e / r5), l = -Math.log(a), s = i * n / l, c = (1 - Ne(s)) / 2, d;
  return t <= e ? d = Math.max(0.9, Math.min(1, c)) : t <= r5 ? d = Math.max(Re, Math.min(Pe, c)) : d = Math.max(0, Math.min(Ie, c)), d;
}
var O = "\u2026";
var Ue = "\xA0";
var be = 0.9;
var Oe = { PASS: { label: "pass", minScore: be }, AVERAGE: { label: "average", minScore: 0.5 }, FAIL: { label: "fail" }, ERROR: { label: "error" } };
var $e = ["com", "co", "gov", "edu", "ac", "org", "go", "gob", "or", "net", "in", "ne", "nic", "gouv", "web", "spb", "blog", "jus", "kiev", "mil", "wi", "qc", "ca", "bel", "on"];
var S = class r {
  static get RATINGS() {
    return Oe;
  }
  static get PASS_THRESHOLD() {
    return be;
  }
  static get MS_DISPLAY_VALUE() {
    return `%10d${Ue}ms`;
  }
  static isPluginCategory(e) {
    return /^(@[a-z0-9-~][a-z0-9-._~]*\/)?lighthouse-plugin-[a-z0-9-._~]*$/.test(e);
  }
  static getFinalDisplayedUrl(e) {
    if (e.finalDisplayedUrl) return e.finalDisplayedUrl;
    if (e.finalUrl) return e.finalUrl;
    throw new Error("Could not determine final displayed URL");
  }
  static getMainDocumentUrl(e) {
    return e.mainDocumentUrl || e.finalUrl;
  }
  static getFullPageScreenshot(e) {
    return e.fullPageScreenshot ? e.fullPageScreenshot : e.audits["full-page-screenshot"]?.details;
  }
  static getEntityFromUrl(e, t) {
    return t && t.find((o) => o.origins.find((i) => e.startsWith(i))) || r.getPseudoRootDomain(e);
  }
  static splitMarkdownCodeSpans(e) {
    let t = [], n = e.split(/`(.*?)`/g);
    for (let o = 0; o < n.length; o++) {
      let i = n[o];
      if (!i) continue;
      let a = o % 2 !== 0;
      t.push({ isCode: a, text: i });
    }
    return t;
  }
  static splitMarkdownLink(e) {
    let t = [], n = e.split(/\[([^\]]+?)\]\((https?:\/\/.*?)\)/g);
    for (; n.length; ) {
      let [o, i, a] = n.splice(0, 3);
      o && t.push({ isLink: false, text: o }), i && a && t.push({ isLink: true, text: i, linkHref: a });
    }
    return t;
  }
  static truncate(e, t, n = "\u2026") {
    if (e.length <= t) return e;
    let o;
    try {
      o = new Intl.Segmenter(void 0, { granularity: "grapheme" }).segment(e)[Symbol.iterator]();
    } catch {
      return e.slice(0, Math.max(0, t - n.length)) + n;
    }
    let i = 0;
    for (let a = 0; a <= t - n.length; a++) {
      let l = o.next();
      if (l.done) return e;
      i = l.value.index;
    }
    for (let a = 0; a < n.length; a++) if (o.next().done) return e;
    return e.slice(0, i) + n;
  }
  static getURLDisplayName(e, t) {
    t = t || { numPathParts: void 0, preserveQuery: void 0, preserveHost: void 0 };
    let n = t.numPathParts !== void 0 ? t.numPathParts : 2, o = t.preserveQuery !== void 0 ? t.preserveQuery : true, i = t.preserveHost || false, a;
    if (e.protocol === "about:" || e.protocol === "data:") a = e.href;
    else {
      a = e.pathname;
      let s = a.split("/").filter((c) => c.length);
      n && s.length > n && (a = O + s.slice(-1 * n).join("/")), i && (a = `${e.host}/${a.replace(/^\//, "")}`), o && (a = `${a}${e.search}`);
    }
    let l = 64;
    if (e.protocol !== "data:" && (a = a.slice(0, 200), a = a.replace(/([a-f0-9]{7})[a-f0-9]{13}[a-f0-9]*/g, `$1${O}`), a = a.replace(/([a-zA-Z0-9-_]{9})(?=.*[a-z])(?=.*[A-Z])(?=.*[0-9])[a-zA-Z0-9-_]{10,}/g, `$1${O}`), a = a.replace(/(\d{3})\d{6,}/g, `$1${O}`), a = a.replace(/\u2026+/g, O), a.length > l && a.includes("?") && (a = a.replace(/\?([^=]*)(=)?.*/, `?$1$2${O}`), a.length > l && (a = a.replace(/\?.*/, `?${O}`)))), a.length > l) {
      let s = a.lastIndexOf("."), c = s >= 0 ? a.slice(s) : "", d = l - 1 - c.length;
      d > 0 ? a = a.slice(0, d) + `${O}${c}` : a = a.slice(0, l - 1) + O;
    }
    return a;
  }
  static getChromeExtensionOrigin(e) {
    let t = new URL(e);
    return t.protocol + "//" + t.host;
  }
  static parseURL(e) {
    let t = new URL(e);
    return { file: r.getURLDisplayName(t), hostname: t.hostname, origin: t.protocol === "chrome-extension:" ? r.getChromeExtensionOrigin(e) : t.origin };
  }
  static createOrReturnURL(e) {
    return e instanceof URL ? e : new URL(e);
  }
  static getPseudoTld(e) {
    let t = e.split(".").slice(-2);
    return $e.includes(t[0]) ? `.${t.join(".")}` : `.${t[t.length - 1]}`;
  }
  static getPseudoRootDomain(e) {
    let t = r.createOrReturnURL(e).hostname, o = r.getPseudoTld(t).split(".");
    return t.split(".").slice(-o.length).join(".");
  }
  static filterRelevantLines(e, t, n) {
    if (t.length === 0) return e.slice(0, n * 2 + 1);
    let o = 3, i = /* @__PURE__ */ new Set();
    return t = t.sort((a, l) => (a.lineNumber || 0) - (l.lineNumber || 0)), t.forEach(({ lineNumber: a }) => {
      let l = a - n, s = a + n;
      for (; l < 1; ) l++, s++;
      i.has(l - o - 1) && (l -= o);
      for (let c = l; c <= s; c++) {
        let d = c;
        i.add(d);
      }
    }), e.filter((a) => i.has(a.lineNumber));
  }
  static computeLogNormalScore(e, t) {
    let n = fe(e, t);
    return n > 0.9 && (n += 0.05 * (n - 0.9)), Math.floor(n * 100) / 100;
  }
};
function Ve(r5) {
  let e = r5.createFragment(), t = r5.createElement("style");
  t.append(`
    .lh-3p-filter {
      color: var(--color-gray-600);
      float: right;
      padding: 6px var(--stackpack-padding-horizontal);
    }
    .lh-3p-filter-label, .lh-3p-filter-input {
      vertical-align: middle;
      user-select: none;
    }
    .lh-3p-filter-input:disabled + .lh-3p-ui-string {
      text-decoration: line-through;
    }
  `), e.append(t);
  let n = r5.createElement("div", "lh-3p-filter"), o = r5.createElement("label", "lh-3p-filter-label"), i = r5.createElement("input", "lh-3p-filter-input");
  i.setAttribute("type", "checkbox"), i.setAttribute("checked", "");
  let a = r5.createElement("span", "lh-3p-ui-string");
  a.append("Show 3rd party resources");
  let l = r5.createElement("span", "lh-3p-filter-count");
  return o.append(" ", i, " ", a, " (", l, ") "), n.append(" ", o, " "), e.append(n), e;
}
function Ge(r5) {
  let e = r5.createFragment(), t = r5.createElement("div", "lh-audit"), n = r5.createElement("details", "lh-expandable-details"), o = r5.createElement("summary"), i = r5.createElement("div", "lh-audit__header lh-expandable-details__summary"), a = r5.createElement("span", "lh-audit__score-icon"), l = r5.createElement("span", "lh-audit__title-and-text"), s = r5.createElement("span", "lh-audit__title"), c = r5.createElement("span", "lh-audit__display-text");
  l.append(" ", s, " ", c, " ");
  let d = r5.createElement("div", "lh-chevron-container");
  i.append(" ", a, " ", l, " ", d, " "), o.append(" ", i, " ");
  let p = r5.createElement("div", "lh-audit__description"), h = r5.createElement("div", "lh-audit__stackpacks");
  return n.append(" ", o, " ", p, " ", h, " "), t.append(" ", n, " "), e.append(t), e;
}
function Be(r5) {
  let e = r5.createFragment(), t = r5.createElement("div", "lh-category-header"), n = r5.createElement("div", "lh-score__gauge");
  n.setAttribute("role", "heading"), n.setAttribute("aria-level", "2");
  let o = r5.createElement("div", "lh-category-header__description");
  return t.append(" ", n, " ", o, " "), e.append(t), e;
}
function qe(r5) {
  let e = r5.createFragment(), t = r5.createElementNS("http://www.w3.org/2000/svg", "svg", "lh-chevron");
  t.setAttribute("viewBox", "0 0 100 100");
  let n = r5.createElementNS("http://www.w3.org/2000/svg", "g", "lh-chevron__lines"), o = r5.createElementNS("http://www.w3.org/2000/svg", "path", "lh-chevron__line lh-chevron__line-left");
  o.setAttribute("d", "M10 50h40");
  let i = r5.createElementNS("http://www.w3.org/2000/svg", "path", "lh-chevron__line lh-chevron__line-right");
  return i.setAttribute("d", "M90 50H50"), n.append(" ", o, " ", i, " "), t.append(" ", n, " "), e.append(t), e;
}
function je(r5) {
  let e = r5.createFragment(), t = r5.createElement("div", "lh-audit-group"), n = r5.createElement("details", "lh-clump"), o = r5.createElement("summary"), i = r5.createElement("div", "lh-audit-group__summary"), a = r5.createElement("div", "lh-audit-group__header"), l = r5.createElement("span", "lh-audit-group__title"), s = r5.createElement("span", "lh-audit-group__itemcount");
  a.append(" ", l, " ", s, " ", " ", " ");
  let c = r5.createElement("div", "lh-clump-toggle"), d = r5.createElement("span", "lh-clump-toggletext--show"), p = r5.createElement("span", "lh-clump-toggletext--hide");
  return c.append(" ", d, " ", p, " "), i.append(" ", a, " ", c, " "), o.append(" ", i, " "), n.append(" ", o, " "), t.append(" ", " ", n, " "), e.append(t), e;
}
function We(r5) {
  let e = r5.createFragment(), t = r5.createElement("div", "lh-crc-container"), n = r5.createElement("style");
  n.append(`
      .lh-crc .lh-tree-marker {
        width: 12px;
        height: 26px;
        display: block;
        float: left;
        background-position: top left;
      }
      .lh-crc .lh-horiz-down {
        background: url('data:image/svg+xml;utf8,<svg width="16" height="26" viewBox="0 0 16 26" xmlns="http://www.w3.org/2000/svg"><g fill="%23D8D8D8" fill-rule="evenodd"><path d="M16 12v2H-2v-2z"/><path d="M9 12v14H7V12z"/></g></svg>');
      }
      .lh-crc .lh-right {
        background: url('data:image/svg+xml;utf8,<svg width="16" height="26" viewBox="0 0 16 26" xmlns="http://www.w3.org/2000/svg"><path d="M16 12v2H0v-2z" fill="%23D8D8D8" fill-rule="evenodd"/></svg>');
      }
      .lh-crc .lh-up-right {
        background: url('data:image/svg+xml;utf8,<svg width="16" height="26" viewBox="0 0 16 26" xmlns="http://www.w3.org/2000/svg"><path d="M7 0h2v14H7zm2 12h7v2H9z" fill="%23D8D8D8" fill-rule="evenodd"/></svg>');
      }
      .lh-crc .lh-vert-right {
        background: url('data:image/svg+xml;utf8,<svg width="16" height="26" viewBox="0 0 16 26" xmlns="http://www.w3.org/2000/svg"><path d="M7 0h2v27H7zm2 12h7v2H9z" fill="%23D8D8D8" fill-rule="evenodd"/></svg>');
      }
      .lh-crc .lh-vert {
        background: url('data:image/svg+xml;utf8,<svg width="16" height="26" viewBox="0 0 16 26" xmlns="http://www.w3.org/2000/svg"><path d="M7 0h2v26H7z" fill="%23D8D8D8" fill-rule="evenodd"/></svg>');
      }
      .lh-crc .lh-crc-tree {
        font-size: 14px;
        width: 100%;
        overflow-x: auto;
      }
      .lh-crc .lh-crc-node {
        height: 26px;
        line-height: 26px;
        white-space: nowrap;
      }
      .lh-crc .lh-crc-node__longest {
        color: var(--color-average-secondary);
      }
      .lh-crc .lh-crc-node__tree-value {
        margin-left: 10px;
      }
      .lh-crc .lh-crc-node__tree-value div {
        display: inline;
      }
      .lh-crc .lh-crc-node__chain-duration {
        font-weight: 700;
      }
      .lh-crc .lh-crc-initial-nav {
        color: #595959;
        font-style: italic;
      }
      .lh-crc__summary-value {
        margin-bottom: 10px;
      }
    `);
  let o = r5.createElement("div"), i = r5.createElement("div", "lh-crc__summary-value"), a = r5.createElement("span", "lh-crc__longest_duration_label"), l = r5.createElement("b", "lh-crc__longest_duration");
  i.append(" ", a, " ", l, " "), o.append(" ", i, " ");
  let s = r5.createElement("div", "lh-crc"), c = r5.createElement("div", "lh-crc-initial-nav");
  return s.append(" ", c, " ", " "), t.append(" ", n, " ", o, " ", s, " "), e.append(t), e;
}
function Ke(r5) {
  let e = r5.createFragment(), t = r5.createElement("div", "lh-crc-node"), n = r5.createElement("span", "lh-crc-node__tree-marker"), o = r5.createElement("span", "lh-crc-node__tree-value");
  return t.append(" ", n, " ", o, " "), e.append(t), e;
}
function Ze(r5) {
  let e = r5.createFragment(), t = r5.createElement("div", "lh-element-screenshot"), n = r5.createElement("div", "lh-element-screenshot__content"), o = r5.createElement("div", "lh-element-screenshot__image"), i = r5.createElement("div", "lh-element-screenshot__mask"), a = r5.createElementNS("http://www.w3.org/2000/svg", "svg");
  a.setAttribute("height", "0"), a.setAttribute("width", "0");
  let l = r5.createElementNS("http://www.w3.org/2000/svg", "defs"), s = r5.createElementNS("http://www.w3.org/2000/svg", "clipPath");
  s.setAttribute("clipPathUnits", "objectBoundingBox"), l.append(" ", s, " ", " "), a.append(" ", l, " "), i.append(" ", a, " ");
  let c = r5.createElement("div", "lh-element-screenshot__element-marker");
  return o.append(" ", i, " ", c, " "), n.append(" ", o, " "), t.append(" ", n, " "), e.append(t), e;
}
function Je(r5) {
  let e = r5.createFragment(), t = r5.createElement("div", "lh-exp-gauge-component"), n = r5.createElement("div", "lh-exp-gauge__wrapper");
  n.setAttribute("target", "_blank");
  let o = r5.createElement("div", "lh-exp-gauge__svg-wrapper"), i = r5.createElementNS("http://www.w3.org/2000/svg", "svg", "lh-exp-gauge"), a = r5.createElementNS("http://www.w3.org/2000/svg", "g", "lh-exp-gauge__inner"), l = r5.createElementNS("http://www.w3.org/2000/svg", "circle", "lh-exp-gauge__bg"), s = r5.createElementNS("http://www.w3.org/2000/svg", "circle", "lh-exp-gauge__base lh-exp-gauge--faded"), c = r5.createElementNS("http://www.w3.org/2000/svg", "circle", "lh-exp-gauge__arc"), d = r5.createElementNS("http://www.w3.org/2000/svg", "text", "lh-exp-gauge__percentage");
  a.append(" ", l, " ", s, " ", c, " ", d, " ");
  let p = r5.createElementNS("http://www.w3.org/2000/svg", "g", "lh-exp-gauge__outer"), h = r5.createElementNS("http://www.w3.org/2000/svg", "circle", "lh-cover");
  p.append(" ", h, " ");
  let g = r5.createElementNS("http://www.w3.org/2000/svg", "text", "lh-exp-gauge__label");
  return g.setAttribute("text-anchor", "middle"), g.setAttribute("x", "0"), g.setAttribute("y", "60"), i.append(" ", a, " ", p, " ", g, " "), o.append(" ", i, " "), n.append(" ", o, " "), t.append(" ", n, " "), e.append(t), e;
}
function Qe(r5) {
  let e = r5.createFragment(), t = r5.createElement("style");
  t.append(`
    .lh-footer {
      padding: var(--footer-padding-vertical) calc(var(--default-padding) * 2);
      max-width: var(--report-content-max-width);
      margin: 0 auto;
    }
    .lh-footer .lh-generated {
      text-align: center;
    }
  `), e.append(t);
  let n = r5.createElement("footer", "lh-footer"), o = r5.createElement("ul", "lh-meta__items");
  o.append(" ");
  let i = r5.createElement("div", "lh-generated"), a = r5.createElement("b");
  a.append("Lighthouse");
  let l = r5.createElement("span", "lh-footer__version"), s = r5.createElement("a", "lh-footer__version_issue");
  return s.setAttribute("href", "https://github.com/GoogleChrome/Lighthouse/issues"), s.setAttribute("target", "_blank"), s.setAttribute("rel", "noopener"), s.append("File an issue"), i.append(" ", " Generated by ", a, " ", l, " | ", s, " "), n.append(" ", o, " ", i, " "), e.append(n), e;
}
function Xe(r5) {
  let e = r5.createFragment(), t = r5.createElement("a", "lh-fraction__wrapper"), n = r5.createElement("div", "lh-fraction__content-wrapper"), o = r5.createElement("div", "lh-fraction__content"), i = r5.createElement("div", "lh-fraction__background");
  o.append(" ", i, " "), n.append(" ", o, " ");
  let a = r5.createElement("div", "lh-fraction__label");
  return t.append(" ", n, " ", a, " "), e.append(t), e;
}
function Ye(r5) {
  let e = r5.createFragment(), t = r5.createElement("a", "lh-gauge__wrapper"), n = r5.createElement("div", "lh-gauge__svg-wrapper"), o = r5.createElementNS("http://www.w3.org/2000/svg", "svg", "lh-gauge");
  o.setAttribute("viewBox", "0 0 120 120");
  let i = r5.createElementNS("http://www.w3.org/2000/svg", "circle", "lh-gauge-base");
  i.setAttribute("r", "56"), i.setAttribute("cx", "60"), i.setAttribute("cy", "60"), i.setAttribute("stroke-width", "8");
  let a = r5.createElementNS("http://www.w3.org/2000/svg", "circle", "lh-gauge-arc");
  a.setAttribute("r", "56"), a.setAttribute("cx", "60"), a.setAttribute("cy", "60"), a.setAttribute("stroke-width", "8"), o.append(" ", i, " ", a, " "), n.append(" ", o, " ");
  let l = r5.createElement("div", "lh-gauge__percentage"), s = r5.createElement("div", "lh-gauge__label");
  return t.append(" ", " ", n, " ", l, " ", " ", s, " "), e.append(t), e;
}
function et(r5) {
  let e = r5.createFragment(), t = r5.createElement("style");
  t.append(`
    /* CSS Fireworks. Originally by Eddie Lin
       https://codepen.io/paulirish/pen/yEVMbP
    */
    .lh-pyro {
      display: none;
      z-index: 1;
      pointer-events: none;
    }
    .lh-score100 .lh-pyro {
      display: block;
    }
    .lh-score100 .lh-lighthouse stop:first-child {
      stop-color: hsla(200, 12%, 95%, 0);
    }
    .lh-score100 .lh-lighthouse stop:last-child {
      stop-color: hsla(65, 81%, 76%, 1);
    }

    .lh-pyro > .lh-pyro-before, .lh-pyro > .lh-pyro-after {
      position: absolute;
      width: 5px;
      height: 5px;
      border-radius: 2.5px;
      box-shadow: 0 0 #fff, 0 0 #fff, 0 0 #fff, 0 0 #fff, 0 0 #fff, 0 0 #fff, 0 0 #fff, 0 0 #fff, 0 0 #fff, 0 0 #fff, 0 0 #fff, 0 0 #fff, 0 0 #fff, 0 0 #fff, 0 0 #fff, 0 0 #fff, 0 0 #fff, 0 0 #fff, 0 0 #fff, 0 0 #fff, 0 0 #fff, 0 0 #fff, 0 0 #fff, 0 0 #fff, 0 0 #fff, 0 0 #fff, 0 0 #fff, 0 0 #fff, 0 0 #fff, 0 0 #fff, 0 0 #fff, 0 0 #fff, 0 0 #fff, 0 0 #fff, 0 0 #fff, 0 0 #fff, 0 0 #fff, 0 0 #fff, 0 0 #fff, 0 0 #fff, 0 0 #fff, 0 0 #fff, 0 0 #fff, 0 0 #fff, 0 0 #fff, 0 0 #fff, 0 0 #fff, 0 0 #fff, 0 0 #fff, 0 0 #fff, 0 0 #fff;
      animation: 1s bang ease-out infinite backwards,  1s gravity ease-in infinite backwards,  5s position linear infinite backwards;
      animation-delay: 1s, 1s, 1s;
    }

    .lh-pyro > .lh-pyro-after {
      animation-delay: 2.25s, 2.25s, 2.25s;
      animation-duration: 1.25s, 1.25s, 6.25s;
    }

    @keyframes bang {
      to {
        opacity: 1;
        box-shadow: -70px -115.67px #47ebbc, -28px -99.67px #eb47a4, 58px -31.67px #7eeb47, 13px -141.67px #eb47c5, -19px 6.33px #7347eb, -2px -74.67px #ebd247, 24px -151.67px #eb47e0, 57px -138.67px #b4eb47, -51px -104.67px #479eeb, 62px 8.33px #ebcf47, -93px 0.33px #d547eb, -16px -118.67px #47bfeb, 53px -84.67px #47eb83, 66px -57.67px #eb47bf, -93px -65.67px #91eb47, 30px -13.67px #86eb47, -2px -59.67px #83eb47, -44px 1.33px #eb47eb, 61px -58.67px #47eb73, 5px -22.67px #47e8eb, -66px -28.67px #ebe247, 42px -123.67px #eb5547, -75px 26.33px #7beb47, 15px -52.67px #a147eb, 36px -51.67px #eb8347, -38px -12.67px #eb5547, -46px -59.67px #47eb81, 78px -114.67px #eb47ba, 15px -156.67px #eb47bf, -36px 1.33px #eb4783, -72px -86.67px #eba147, 31px -46.67px #ebe247, -68px 29.33px #47e2eb, -55px 19.33px #ebe047, -56px 27.33px #4776eb, -13px -91.67px #eb5547, -47px -138.67px #47ebc7, -18px -96.67px #eb47ac, 11px -88.67px #4783eb, -67px -28.67px #47baeb, 53px 10.33px #ba47eb, 11px 19.33px #5247eb, -5px -11.67px #eb4791, -68px -4.67px #47eba7, 95px -37.67px #eb478b, -67px -162.67px #eb5d47, -54px -120.67px #eb6847, 49px -12.67px #ebe047, 88px 8.33px #47ebda, 97px 33.33px #eb8147, 6px -71.67px #ebbc47;
      }
    }
    @keyframes gravity {
      from {
        opacity: 1;
      }
      to {
        transform: translateY(80px);
        opacity: 0;
      }
    }
    @keyframes position {
      0%, 19.9% {
        margin-top: 4%;
        margin-left: 47%;
      }
      20%, 39.9% {
        margin-top: 7%;
        margin-left: 30%;
      }
      40%, 59.9% {
        margin-top: 6%;
        margin-left: 70%;
      }
      60%, 79.9% {
        margin-top: 3%;
        margin-left: 20%;
      }
      80%, 99.9% {
        margin-top: 3%;
        margin-left: 80%;
      }
    }
  `), e.append(t);
  let n = r5.createElement("div", "lh-header-container"), o = r5.createElement("div", "lh-scores-wrapper-placeholder");
  return n.append(" ", o, " "), e.append(n), e;
}
function tt(r5) {
  let e = r5.createFragment(), t = r5.createElement("div", "lh-metric"), n = r5.createElement("div", "lh-metric__innerwrap"), o = r5.createElement("div", "lh-metric__icon"), i = r5.createElement("span", "lh-metric__title"), a = r5.createElement("div", "lh-metric__value"), l = r5.createElement("div", "lh-metric__description");
  return n.append(" ", o, " ", i, " ", a, " ", l, " "), t.append(" ", n, " "), e.append(t), e;
}
function nt(r5) {
  let e = r5.createFragment(), t = r5.createElement("div", "lh-scorescale"), n = r5.createElement("span", "lh-scorescale-range lh-scorescale-range--fail");
  n.append("0\u201349");
  let o = r5.createElement("span", "lh-scorescale-range lh-scorescale-range--average");
  o.append("50\u201389");
  let i = r5.createElement("span", "lh-scorescale-range lh-scorescale-range--pass");
  return i.append("90\u2013100"), t.append(" ", n, " ", o, " ", i, " "), e.append(t), e;
}
function rt(r5) {
  let e = r5.createFragment(), t = r5.createElement("style");
  t.append(`
    .lh-scores-container {
      display: flex;
      flex-direction: column;
      padding: var(--default-padding) 0;
      position: relative;
      width: 100%;
    }

    .lh-sticky-header {
      --gauge-circle-size: var(--gauge-circle-size-sm);
      --plugin-badge-size: 16px;
      --plugin-icon-size: 75%;
      --gauge-wrapper-width: 60px;
      --gauge-percentage-font-size: 13px;
      position: fixed;
      left: 0;
      right: 0;
      top: var(--topbar-height);
      font-weight: 500;
      display: none;
      justify-content: center;
      background-color: var(--sticky-header-background-color);
      border-bottom: 1px solid var(--color-gray-200);
      padding-top: var(--score-container-padding);
      padding-bottom: 4px;
      z-index: 2;
      pointer-events: none;
    }

    .lh-devtools .lh-sticky-header {
      /* The report within DevTools is placed in a container with overflow, which changes the placement of this header unless we change \`position\` to \`sticky.\` */
      position: sticky;
    }

    .lh-sticky-header--visible {
      display: grid;
      grid-auto-flow: column;
      pointer-events: auto;
    }

    /* Disable the gauge arc animation for the sticky header, so toggling display: none
       does not play the animation. */
    .lh-sticky-header .lh-gauge-arc {
      animation: none;
    }

    .lh-sticky-header .lh-gauge__label,
    .lh-sticky-header .lh-fraction__label {
      display: none;
    }

    .lh-highlighter {
      width: var(--gauge-wrapper-width);
      height: 1px;
      background-color: var(--highlighter-background-color);
      /* Position at bottom of first gauge in sticky header. */
      position: absolute;
      grid-column: 1;
      bottom: -1px;
      left: 0px;
      right: 0px;
    }

    @media print {
      .lh-sticky-header {
        display: none;
      }
    }
  `), e.append(t);
  let n = r5.createElement("div", "lh-scores-wrapper"), o = r5.createElement("div", "lh-scores-container"), i = r5.createElement("div", "lh-pyro"), a = r5.createElement("div", "lh-pyro-before"), l = r5.createElement("div", "lh-pyro-after");
  return i.append(" ", a, " ", l, " "), o.append(" ", i, " "), n.append(" ", o, " "), e.append(n), e;
}
function ot(r5) {
  let e = r5.createFragment(), t = r5.createElement("div", "lh-snippet"), n = r5.createElement("style");
  return n.append(`
          :root {
            --snippet-highlight-light: #fbf1f2;
            --snippet-highlight-dark: #ffd6d8;
          }

         .lh-snippet__header {
          position: relative;
          overflow: hidden;
          padding: 10px;
          border-bottom: none;
          color: var(--snippet-color);
          background-color: var(--snippet-background-color);
          border: 1px solid var(--report-border-color-secondary);
        }
        .lh-snippet__title {
          font-weight: bold;
          float: left;
        }
        .lh-snippet__node {
          float: left;
          margin-left: 4px;
        }
        .lh-snippet__toggle-expand {
          padding: 1px 7px;
          margin-top: -1px;
          margin-right: -7px;
          float: right;
          background: transparent;
          border: none;
          cursor: pointer;
          font-size: 14px;
          color: #0c50c7;
        }

        .lh-snippet__snippet {
          overflow: auto;
          border: 1px solid var(--report-border-color-secondary);
        }
        /* Container needed so that all children grow to the width of the scroll container */
        .lh-snippet__snippet-inner {
          display: inline-block;
          min-width: 100%;
        }

        .lh-snippet:not(.lh-snippet--expanded) .lh-snippet__show-if-expanded {
          display: none;
        }
        .lh-snippet.lh-snippet--expanded .lh-snippet__show-if-collapsed {
          display: none;
        }

        .lh-snippet__line {
          background: white;
          white-space: pre;
          display: flex;
        }
        .lh-snippet__line:not(.lh-snippet__line--message):first-child {
          padding-top: 4px;
        }
        .lh-snippet__line:not(.lh-snippet__line--message):last-child {
          padding-bottom: 4px;
        }
        .lh-snippet__line--content-highlighted {
          background: var(--snippet-highlight-dark);
        }
        .lh-snippet__line--message {
          background: var(--snippet-highlight-light);
        }
        .lh-snippet__line--message .lh-snippet__line-number {
          padding-top: 10px;
          padding-bottom: 10px;
        }
        .lh-snippet__line--message code {
          padding: 10px;
          padding-left: 5px;
          color: var(--color-fail);
          font-family: var(--report-font-family);
        }
        .lh-snippet__line--message code {
          white-space: normal;
        }
        .lh-snippet__line-icon {
          padding-top: 10px;
          display: none;
        }
        .lh-snippet__line--message .lh-snippet__line-icon {
          display: block;
        }
        .lh-snippet__line-icon:before {
          content: "";
          display: inline-block;
          vertical-align: middle;
          margin-right: 4px;
          width: var(--score-icon-size);
          height: var(--score-icon-size);
          background-image: var(--fail-icon-url);
        }
        .lh-snippet__line-number {
          flex-shrink: 0;
          width: 40px;
          text-align: right;
          font-family: monospace;
          padding-right: 5px;
          margin-right: 5px;
          color: var(--color-gray-600);
          user-select: none;
        }
    `), t.append(" ", n, " "), e.append(t), e;
}
function it(r5) {
  let e = r5.createFragment(), t = r5.createElement("div", "lh-snippet__snippet"), n = r5.createElement("div", "lh-snippet__snippet-inner");
  return t.append(" ", n, " "), e.append(t), e;
}
function at(r5) {
  let e = r5.createFragment(), t = r5.createElement("div", "lh-snippet__header"), n = r5.createElement("div", "lh-snippet__title"), o = r5.createElement("div", "lh-snippet__node"), i = r5.createElement("button", "lh-snippet__toggle-expand"), a = r5.createElement("span", "lh-snippet__btn-label-collapse lh-snippet__show-if-expanded"), l = r5.createElement("span", "lh-snippet__btn-label-expand lh-snippet__show-if-collapsed");
  return i.append(" ", a, " ", l, " "), t.append(" ", n, " ", o, " ", i, " "), e.append(t), e;
}
function lt(r5) {
  let e = r5.createFragment(), t = r5.createElement("div", "lh-snippet__line"), n = r5.createElement("div", "lh-snippet__line-number"), o = r5.createElement("div", "lh-snippet__line-icon"), i = r5.createElement("code");
  return t.append(" ", n, " ", o, " ", i, " "), e.append(t), e;
}
function st(r5) {
  let e = r5.createFragment(), t = r5.createElement("style");
  return t.append(`/**
 * @license
 * Copyright 2017 Google LLC
 * SPDX-License-Identifier: Apache-2.0
 */

/*
  Naming convention:

  If a variable is used for a specific component: --{component}-{property name}-{modifier}

  Both {component} and {property name} should be kebab-case. If the target is the entire page,
  use 'report' for the component. The property name should not be abbreviated. Use the
  property name the variable is intended for - if it's used for multiple, a common descriptor
  is fine (ex: 'size' for a variable applied to 'width' and 'height'). If a variable is shared
  across multiple components, either create more variables or just drop the "{component}-"
  part of the name. Append any modifiers at the end (ex: 'big', 'dark').

  For colors: --color-{hue}-{intensity}

  {intensity} is the Material Design tag - 700, A700, etc.
*/
.lh-vars {
  /* Palette using Material Design Colors
   * https://www.materialui.co/colors */
  --color-amber-50: #FFF8E1;
  --color-blue-200: #90CAF9;
  --color-blue-900: #0D47A1;
  --color-blue-A700: #2962FF;
  --color-blue-primary: #06f;
  --color-cyan-500: #00BCD4;
  --color-gray-100: #F5F5F5;
  --color-gray-300: #CFCFCF;
  --color-gray-200: #E0E0E0;
  --color-gray-400: #BDBDBD;
  --color-gray-50: #FAFAFA;
  --color-gray-500: #9E9E9E;
  --color-gray-600: #757575;
  --color-gray-700: #616161;
  --color-gray-800: #424242;
  --color-gray-900: #212121;
  --color-gray: #000000;
  --color-green-700: #080;
  --color-green: #0c6;
  --color-lime-400: #D3E156;
  --color-orange-50: #FFF3E0;
  --color-orange-700: #C33300;
  --color-orange: #fa3;
  --color-red-700: #c00;
  --color-red: #f33;
  --color-teal-600: #00897B;
  --color-white: #FFFFFF;

  /* Context-specific colors */
  --color-average-secondary: var(--color-orange-700);
  --color-average: var(--color-orange);
  --color-fail-secondary: var(--color-red-700);
  --color-fail: var(--color-red);
  --color-hover: var(--color-gray-50);
  --color-informative: var(--color-blue-900);
  --color-pass-secondary: var(--color-green-700);
  --color-pass: var(--color-green);
  --color-not-applicable: var(--color-gray-600);

  /* Component variables */
  --audit-description-padding-left: calc(var(--score-icon-size) + var(--score-icon-margin-left) + var(--score-icon-margin-right));
  --audit-explanation-line-height: 16px;
  --audit-group-margin-bottom: calc(var(--default-padding) * 6);
  --audit-group-padding-vertical: 8px;
  --audit-margin-horizontal: 5px;
  --audit-padding-vertical: 8px;
  --category-padding: calc(var(--default-padding) * 6) var(--edge-gap-padding) calc(var(--default-padding) * 4);
  --chevron-line-stroke: var(--color-gray-600);
  --chevron-size: 12px;
  --default-padding: 8px;
  --edge-gap-padding: calc(var(--default-padding) * 4);
  --env-item-background-color: var(--color-gray-100);
  --env-item-font-size: 28px;
  --env-item-line-height: 36px;
  --env-item-padding: 10px 0px;
  --env-name-min-width: 220px;
  --footer-padding-vertical: 16px;
  --gauge-circle-size-big: 96px;
  --gauge-circle-size: 48px;
  --gauge-circle-size-sm: 32px;
  --gauge-label-font-size-big: 18px;
  --gauge-label-font-size: var(--report-font-size-secondary);
  --gauge-label-line-height-big: 24px;
  --gauge-label-line-height: var(--report-line-height-secondary);
  --gauge-percentage-font-size-big: 38px;
  --gauge-percentage-font-size: var(--report-font-size-secondary);
  --gauge-wrapper-width: 120px;
  --header-line-height: 24px;
  --highlighter-background-color: var(--report-text-color);
  --icon-square-size: calc(var(--score-icon-size) * 0.88);
  --image-preview-size: 48px;
  --link-color: var(--color-blue-primary);
  --locale-selector-background-color: var(--color-white);
  --metric-toggle-lines-fill: #7F7F7F;
  --metric-value-font-size: calc(var(--report-font-size) * 1.8);
  --metrics-toggle-background-color: var(--color-gray-200);
  --plugin-badge-background-color: var(--color-white);
  --plugin-badge-size-big: calc(var(--gauge-circle-size-big) / 2.7);
  --plugin-badge-size: calc(var(--gauge-circle-size) / 2.7);
  --plugin-icon-size: 65%;
  --report-background-color: #fff;
  --report-border-color-secondary: #ebebeb;
  --report-font-family-monospace: monospace, 'Roboto Mono', 'Menlo', 'dejavu sans mono', 'Consolas', 'Lucida Console';
  --report-font-family: system-ui, Roboto, Helvetica, Arial, sans-serif;
  --report-font-size: 14px;
  --report-font-size-secondary: 12px;
  --report-icon-size: var(--score-icon-background-size);
  --report-line-height: 24px;
  --report-line-height-secondary: 20px;
  --report-monospace-font-size: calc(var(--report-font-size) * 0.85);
  --report-text-color-secondary: var(--color-gray-800);
  --report-text-color: var(--color-gray-900);
  --report-content-max-width: calc(60 * var(--report-font-size)); /* defaults to 840px */
  --report-content-min-width: 360px;
  --report-content-max-width-minus-edge-gap: calc(var(--report-content-max-width) - var(--edge-gap-padding) * 2);
  --score-container-padding: 8px;
  --score-icon-background-size: 24px;
  --score-icon-margin-left: 6px;
  --score-icon-margin-right: 14px;
  --score-icon-margin: 0 var(--score-icon-margin-right) 0 var(--score-icon-margin-left);
  --score-icon-size: 12px;
  --score-icon-size-big: 16px;
  --screenshot-overlay-background: rgba(0, 0, 0, 0.3);
  --section-padding-vertical: calc(var(--default-padding) * 6);
  --snippet-background-color: var(--color-gray-50);
  --snippet-color: #0938C2;
  --stackpack-padding-horizontal: 10px;
  --sticky-header-background-color: var(--report-background-color);
  --sticky-header-buffer: var(--topbar-height);
  --sticky-header-height: calc(var(--gauge-circle-size-sm) + var(--score-container-padding) * 2 + 1em);
  --table-group-header-background-color: #EEF1F4;
  --table-group-header-text-color: var(--color-gray-700);
  --table-higlight-background-color: #F5F7FA;
  --tools-icon-color: var(--color-gray-600);
  --topbar-background-color: var(--color-white);
  --topbar-height: 32px;
  --topbar-logo-size: 24px;
  --topbar-padding: 0 8px;
  --toplevel-warning-background-color: hsla(30, 100%, 75%, 10%);
  --toplevel-warning-message-text-color: var(--color-average-secondary);
  --toplevel-warning-padding: 18px;
  --toplevel-warning-text-color: var(--report-text-color);

  /* SVGs */
  --plugin-icon-url-dark: url('data:image/svg+xml;utf8,<svg xmlns="http://www.w3.org/2000/svg" width="24px" height="24px" viewBox="0 0 24 24" fill="%23FFFFFF"><path d="M0 0h24v24H0z" fill="none"/><path d="M20.5 11H19V7c0-1.1-.9-2-2-2h-4V3.5C13 2.12 11.88 1 10.5 1S8 2.12 8 3.5V5H4c-1.1 0-1.99.9-1.99 2v3.8H3.5c1.49 0 2.7 1.21 2.7 2.7s-1.21 2.7-2.7 2.7H2V20c0 1.1.9 2 2 2h3.8v-1.5c0-1.49 1.21-2.7 2.7-2.7 1.49 0 2.7 1.21 2.7 2.7V22H17c1.1 0 2-.9 2-2v-4h1.5c1.38 0 2.5-1.12 2.5-2.5S21.88 11 20.5 11z"/></svg>');
  --plugin-icon-url: url('data:image/svg+xml;utf8,<svg xmlns="http://www.w3.org/2000/svg" width="24px" height="24px" viewBox="0 0 24 24" fill="%23757575"><path d="M0 0h24v24H0z" fill="none"/><path d="M20.5 11H19V7c0-1.1-.9-2-2-2h-4V3.5C13 2.12 11.88 1 10.5 1S8 2.12 8 3.5V5H4c-1.1 0-1.99.9-1.99 2v3.8H3.5c1.49 0 2.7 1.21 2.7 2.7s-1.21 2.7-2.7 2.7H2V20c0 1.1.9 2 2 2h3.8v-1.5c0-1.49 1.21-2.7 2.7-2.7 1.49 0 2.7 1.21 2.7 2.7V22H17c1.1 0 2-.9 2-2v-4h1.5c1.38 0 2.5-1.12 2.5-2.5S21.88 11 20.5 11z"/></svg>');

  --pass-icon-url: url('data:image/svg+xml;utf8,<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 48 48"><title>check</title><path fill="%23178239" d="M24 4C12.95 4 4 12.95 4 24c0 11.04 8.95 20 20 20 11.04 0 20-8.96 20-20 0-11.05-8.96-20-20-20zm-4 30L10 24l2.83-2.83L20 28.34l15.17-15.17L38 16 20 34z"/></svg>');
  --average-icon-url: url('data:image/svg+xml;utf8,<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 48 48"><title>info</title><path fill="%23E67700" d="M24 4C12.95 4 4 12.95 4 24s8.95 20 20 20 20-8.95 20-20S35.05 4 24 4zm2 30h-4V22h4v12zm0-16h-4v-4h4v4z"/></svg>');
  --fail-icon-url: url('data:image/svg+xml;utf8,<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 48 48"><title>warn</title><path fill="%23C7221F" d="M2 42h44L24 4 2 42zm24-6h-4v-4h4v4zm0-8h-4v-8h4v8z"/></svg>');
  --error-icon-url: url('data:image/svg+xml;utf8,<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 3 15"><title>error</title><path d="M0 15H 3V 12H 0V" fill="%23FF4E42"/><path d="M0 9H 3V 0H 0V" fill="%23FF4E42"/></svg>');

  --swap-locale-icon-url: url('data:image/svg+xml;utf8,<svg xmlns="http://www.w3.org/2000/svg" height="24px" viewBox="0 0 24 24" width="24px" fill="%23000000"><path d="M0 0h24v24H0V0z" fill="none"/><path d="M12.87 15.07l-2.54-2.51.03-.03c1.74-1.94 2.98-4.17 3.71-6.53H17V4h-7V2H8v2H1v1.99h11.17C11.5 7.92 10.44 9.75 9 11.35 8.07 10.32 7.3 9.19 6.69 8h-2c.73 1.63 1.73 3.17 2.98 4.56l-5.09 5.02L4 19l5-5 3.11 3.11.76-2.04zM18.5 10h-2L12 22h2l1.12-3h4.75L21 22h2l-4.5-12zm-2.62 7l1.62-4.33L19.12 17h-3.24z"/></svg>');
  
  --baseline-high-icon-url: url("data:image/svg+xml;utf8,<svg width='18' height='10' viewBox='0 0 540 300' fill='none' xmlns='http://www.w3.org/2000/svg'> <path d='M420 30L390 60L480 150L390 240L330 180L300 210L390 300L540 150L420 30Z' fill='%23C4EED0'/> <path d='M150 0L30 120L60 150L150 60L210 120L240 90L150 0Z' fill='%23C4EED0'/> <path d='M390 0L420 30L150 300L0 150L30 120L150 240L390 0Z' fill='%231EA446'/> </svg>");
  --baseline-low-icon-url: url("data:image/svg+xml;utf8,<svg width='18' height='10' viewBox='0 0 540 300' fill='none' xmlns='http://www.w3.org/2000/svg'> <path d='M150 0L180 30L150 60L120 30L150 0Z' fill='%23A8C7FA'/> <path d='M210 60L240 90L210 120L180 90L210 60Z' fill='%23A8C7FA'/> <path d='M450 60L480 90L450 120L420 90L450 60Z' fill='%23A8C7FA'/> <path d='M510 120L540 150L510 180L480 150L510 120Z' fill='%23A8C7FA'/> <path d='M450 180L480 210L450 240L420 210L450 180Z' fill='%23A8C7FA'/> <path d='M390 240L420 270L390 300L360 270L390 240Z' fill='%23A8C7FA'/> <path d='M330 180L360 210L330 240L300 210L330 180Z' fill='%23A8C7FA'/> <path d='M90 60L120 90L90 120L60 90L90 60Z' fill='%23A8C7FA'/> <path d='M390 0L420 30L150 300L0 150L30 120L150 240L390 0Z' fill='%231B6EF3'/> </svg>");
  --baseline-limited-icon-url: url("data:image/svg+xml;utf8,<svg width='18' height='10' viewBox='0 0 540 300' fill='none' xmlns='http://www.w3.org/2000/svg'> <path d='M150 0L240 90L210 120L120 30L150 0Z' fill='%23F09409'/> <path d='M420 30L540 150L420 270L390 240L480 150L390 60L420 30Z' fill='%23C6C6C6'/> <path d='M330 180L300 210L390 300L420 270L330 180Z' fill='%23F09409'/> <path d='M120 30L150 60L60 150L150 240L120 270L0 150L120 30Z' fill='%23C6C6C6'/> <path d='M390 0L420 30L150 300L120 270L390 0Z' fill='%23F09409'/> </svg>");
}

@media not print {
  .lh-dark {
    /* Pallete */
    --color-gray-200: var(--color-gray-800);
    --color-gray-300: #616161;
    --color-gray-400: var(--color-gray-600);
    --color-gray-700: var(--color-gray-400);
    --color-gray-50: #757575;
    --color-gray-600: var(--color-gray-500);
    --color-green-700: var(--color-green);
    --color-orange-700: var(--color-orange);
    --color-red-700: var(--color-red);
    --color-teal-600: var(--color-cyan-500);

    /* Context-specific colors */
    --color-hover: rgba(0, 0, 0, 0.2);
    --color-informative: var(--color-blue-200);

    /* Component variables */
    --env-item-background-color: #393535;
    --link-color: var(--color-blue-200);
    --locale-selector-background-color: var(--color-gray-200);
    --plugin-badge-background-color: var(--color-gray-800);
    --report-background-color: var(--color-gray-900);
    --report-border-color-secondary: var(--color-gray-200);
    --report-text-color-secondary: var(--color-gray-400);
    --report-text-color: var(--color-gray-100);
    --snippet-color: var(--color-cyan-500);
    --topbar-background-color: var(--color-gray);
    --toplevel-warning-background-color: hsl(33deg 14% 18%);
    --toplevel-warning-message-text-color: var(--color-orange-700);
    --toplevel-warning-text-color: var(--color-gray-100);
    --table-group-header-background-color: rgba(186, 196, 206, 0.15);
    --table-group-header-text-color: var(--color-gray-100);
    --table-higlight-background-color: rgba(186, 196, 206, 0.09);

    /* SVGs */
    --plugin-icon-url: var(--plugin-icon-url-dark);
  }
}

/**
* This media query is a temporary fallback for browsers that do not support \`@container query\`.
* TODO: remove this media query when \`@container query\` is fully supported by browsers
* See https://github.com/GoogleChrome/lighthouse/pull/16332
*/
@media only screen and (max-width: 480px) {
  .lh-vars {
    --audit-group-margin-bottom: 20px;
    --edge-gap-padding: var(--default-padding);
    --env-name-min-width: 120px;
    --gauge-circle-size-big: 96px;
    --gauge-circle-size: 72px;
    --gauge-label-font-size-big: 22px;
    --gauge-label-font-size: 14px;
    --gauge-label-line-height-big: 26px;
    --gauge-label-line-height: 20px;
    --gauge-percentage-font-size-big: 34px;
    --gauge-percentage-font-size: 26px;
    --gauge-wrapper-width: 112px;
    --header-padding: 16px 0 16px 0;
    --image-preview-size: 24px;
    --plugin-icon-size: 75%;
    --report-font-size: 14px;
    --report-line-height: 20px;
    --score-icon-margin-left: 2px;
    --score-icon-size: 10px;
    --topbar-height: 28px;
    --topbar-logo-size: 20px;
  }
}

@container lh-container (max-width: 480px) {
  .lh-vars {
    --audit-group-margin-bottom: 20px;
    --edge-gap-padding: var(--default-padding);
    --env-name-min-width: 120px;
    --gauge-circle-size-big: 96px;
    --gauge-circle-size: 72px;
    --gauge-label-font-size-big: 22px;
    --gauge-label-font-size: 14px;
    --gauge-label-line-height-big: 26px;
    --gauge-label-line-height: 20px;
    --gauge-percentage-font-size-big: 34px;
    --gauge-percentage-font-size: 26px;
    --gauge-wrapper-width: 112px;
    --header-padding: 16px 0 16px 0;
    --image-preview-size: 24px;
    --plugin-icon-size: 75%;
    --report-font-size: 14px;
    --report-line-height: 20px;
    --score-icon-margin-left: 2px;
    --score-icon-size: 10px;
    --topbar-height: 28px;
    --topbar-logo-size: 20px;
  }
}

.lh-vars.lh-devtools {
  --audit-explanation-line-height: 14px;
  --audit-group-margin-bottom: 20px;
  --audit-group-padding-vertical: 12px;
  --audit-padding-vertical: 4px;
  --category-padding: 12px;
  --default-padding: 12px;
  --env-name-min-width: 120px;
  --footer-padding-vertical: 8px;
  --gauge-circle-size-big: 72px;
  --gauge-circle-size: 64px;
  --gauge-label-font-size-big: 22px;
  --gauge-label-font-size: 14px;
  --gauge-label-line-height-big: 26px;
  --gauge-label-line-height: 20px;
  --gauge-percentage-font-size-big: 34px;
  --gauge-percentage-font-size: 26px;
  --gauge-wrapper-width: 97px;
  --header-line-height: 20px;
  --header-padding: 16px 0 16px 0;
  --screenshot-overlay-background: transparent;
  --plugin-icon-size: 75%;
  --report-font-size: 12px;
  --report-line-height: 20px;
  --score-icon-margin-left: 2px;
  --score-icon-size: 10px;
  --section-padding-vertical: 8px;
}

.lh-devtools :focus-visible {
  outline: -webkit-focus-ring-color auto 1px;
}

.lh-container:has(.lh-sticky-header) {
  --sticky-header-buffer: calc(var(--topbar-height) + var(--sticky-header-height));
}

.lh-container:not(.lh-topbar + .lh-container) {
  --topbar-height: 0;
  --sticky-header-height: 0;
  --sticky-header-buffer: 0;
}

.lh-max-viewport {
  display: flex;
  flex-direction: column;
  min-height: 100vh;
  width: 100%;
}

.lh-devtools.lh-root {
  height: 100%;
}
.lh-devtools.lh-root img {
  /* Override devtools default 'min-width: 0' so svg without size in a flexbox isn't collapsed. */
  min-width: auto;
}
.lh-devtools .lh-container {
  overflow-y: scroll;
  height: calc(100% - var(--topbar-height));
  /** The .lh-container is the scroll parent in DevTools so we exclude the topbar from the sticky header buffer. */
  --sticky-header-buffer: 0;
}
.lh-devtools .lh-container:has(.lh-sticky-header) {
  /** The .lh-container is the scroll parent in DevTools so we exclude the topbar from the sticky header buffer. */
  --sticky-header-buffer: var(--sticky-header-height);
}
@media print {
  .lh-devtools .lh-container {
    overflow: unset;
  }
}
.lh-devtools .lh-sticky-header {
  /* This is normally the height of the topbar, but we want it to stick to the top of our scroll container .lh-container\` */
  top: 0;
}
.lh-devtools .lh-element-screenshot__overlay {
  position: absolute;
}

@keyframes fadeIn {
  0% { opacity: 0;}
  100% { opacity: 0.6;}
}

.lh-root *, .lh-root *::before, .lh-root *::after {
  box-sizing: border-box;
}

.lh-root {
  font-family: var(--report-font-family);
  font-size: var(--report-font-size);
  margin: 0;
  line-height: var(--report-line-height);
  background: var(--report-background-color);
  color: var(--report-text-color);
}

.lh-root [hidden] {
  display: none !important;
}

.lh-root pre {
  margin: 0;
}

.lh-root pre,
.lh-root code {
  font-family: var(--report-font-family-monospace);
}

.lh-root details > summary {
  cursor: pointer;
}

.lh-hidden {
  display: none !important;
}

.lh-container {
  /*
  Text wrapping in the report is so much FUN!
  We have a \`word-break: break-word;\` globally here to prevent a few common scenarios, namely
  long non-breakable text (usually URLs) found in:
    1. The footer
    2. .lh-node (outerHTML)
    3. .lh-code

  With that sorted, the next challenge is appropriate column sizing and text wrapping inside our
  .lh-details tables. Even more fun.
    * We don't want table headers ("Est Savings (ms)") to wrap or their column values, but
      we'd be happy for the URL column to wrap if the URLs are particularly long.
    * We want the narrow columns to remain narrow, providing the most column width for URL
    * We don't want the table to extend past 100% width.
    * Long URLs in the URL column can wrap. Util.getURLDisplayName maxes them out at 64 characters,
      but they do not get any overflow:ellipsis treatment.
  */
  word-break: break-word;

  container-name: lh-container;
  container-type: inline-size;
}

.lh-audit-group a,
.lh-category-header__description a,
.lh-audit__description a,
.lh-warnings a,
.lh-footer a,
.lh-table-column--link a {
  color: var(--link-color);
}

.lh-audit__description, .lh-audit__stackpack, .lh-list-section__description {
  --inner-audit-padding-right: var(--stackpack-padding-horizontal);
  padding-left: var(--audit-description-padding-left);
  padding-right: var(--inner-audit-padding-right);
  padding-top: 8px;
  padding-bottom: 8px;
}

.lh-details {
  margin-top: var(--default-padding);
  margin-bottom: var(--default-padding);
  margin-left: var(--audit-description-padding-left);
}

.lh-audit__stackpack {
  display: flex;
  align-items: center;
}

.lh-audit__stackpack__img {
  max-width: 30px;
  margin-right: var(--default-padding)
}

/* Report header */

.lh-report-icon {
  display: flex;
  align-items: center;
  padding: 10px 12px;
  cursor: pointer;
}
.lh-report-icon[disabled] {
  opacity: 0.3;
  pointer-events: none;
}

.lh-report-icon::before {
  content: "";
  margin: 4px;
  background-repeat: no-repeat;
  width: var(--report-icon-size);
  height: var(--report-icon-size);
  opacity: 0.7;
  display: inline-block;
  vertical-align: middle;
}
.lh-report-icon:hover::before {
  opacity: 1;
}
.lh-dark .lh-report-icon::before {
  filter: invert(1);
}
.lh-report-icon--print::before {
  background-image: url('data:image/svg+xml;utf8,<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24"><path d="M19 8H5c-1.66 0-3 1.34-3 3v6h4v4h12v-4h4v-6c0-1.66-1.34-3-3-3zm-3 11H8v-5h8v5zm3-7c-.55 0-1-.45-1-1s.45-1 1-1 1 .45 1 1-.45 1-1 1zm-1-9H6v4h12V3z"/><path fill="none" d="M0 0h24v24H0z"/></svg>');
}
.lh-report-icon--copy::before {
  background-image: url('data:image/svg+xml;utf8,<svg height="24" viewBox="0 0 24 24" width="24" xmlns="http://www.w3.org/2000/svg"><path d="M0 0h24v24H0z" fill="none"/><path d="M16 1H4c-1.1 0-2 .9-2 2v14h2V3h12V1zm3 4H8c-1.1 0-2 .9-2 2v14c0 1.1.9 2 2 2h11c1.1 0 2-.9 2-2V7c0-1.1-.9-2-2-2zm0 16H8V7h11v14z"/></svg>');
}
.lh-report-icon--open::before {
  background-image: url('data:image/svg+xml;utf8,<svg height="24" viewBox="0 0 24 24" width="24" xmlns="http://www.w3.org/2000/svg"><path d="M0 0h24v24H0z" fill="none"/><path d="M19 4H5c-1.11 0-2 .9-2 2v12c0 1.1.89 2 2 2h4v-2H5V8h14v10h-4v2h4c1.1 0 2-.9 2-2V6c0-1.1-.89-2-2-2zm-7 6l-4 4h3v6h2v-6h3l-4-4z"/></svg>');
}
.lh-report-icon--download::before {
  background-image: url('data:image/svg+xml;utf8,<svg height="24" viewBox="0 0 24 24" width="24" xmlns="http://www.w3.org/2000/svg"><path d="M19 9h-4V3H9v6H5l7 7 7-7zM5 18v2h14v-2H5z"/><path d="M0 0h24v24H0z" fill="none"/></svg>');
}
.lh-report-icon--dark::before {
  background-image:url('data:image/svg+xml;utf8,<svg xmlns="http://www.w3.org/2000/svg" height="24" viewBox="0 0 100 125"><path d="M50 23.587c-16.27 0-22.799 12.574-22.799 21.417 0 12.917 10.117 22.451 12.436 32.471h20.726c2.32-10.02 12.436-19.554 12.436-32.471 0-8.843-6.528-21.417-22.799-21.417zM39.637 87.161c0 3.001 1.18 4.181 4.181 4.181h.426l.41 1.231C45.278 94.449 46.042 95 48.019 95h3.963c1.978 0 2.74-.551 3.365-2.427l.409-1.231h.427c3.002 0 4.18-1.18 4.18-4.181V80.91H39.637v6.251zM50 18.265c1.26 0 2.072-.814 2.072-2.073v-9.12C52.072 5.813 51.26 5 50 5c-1.259 0-2.072.813-2.072 2.073v9.12c0 1.259.813 2.072 2.072 2.072zM68.313 23.727c.994.774 2.135.634 2.91-.357l5.614-7.187c.776-.992.636-2.135-.356-2.909-.992-.776-2.135-.636-2.91.357l-5.613 7.186c-.778.993-.636 2.135.355 2.91zM91.157 36.373c-.306-1.222-1.291-1.815-2.513-1.51l-8.85 2.207c-1.222.305-1.814 1.29-1.51 2.512.305 1.223 1.291 1.814 2.513 1.51l8.849-2.206c1.223-.305 1.816-1.291 1.511-2.513zM86.757 60.48l-8.331-3.709c-1.15-.512-2.225-.099-2.736 1.052-.512 1.151-.1 2.224 1.051 2.737l8.33 3.707c1.15.514 2.225.101 2.736-1.05.513-1.149.1-2.223-1.05-2.737zM28.779 23.37c.775.992 1.917 1.131 2.909.357.992-.776 1.132-1.917.357-2.91l-5.615-7.186c-.775-.992-1.917-1.132-2.909-.357s-1.131 1.917-.356 2.909l5.614 7.187zM21.715 39.583c.305-1.223-.288-2.208-1.51-2.513l-8.849-2.207c-1.222-.303-2.208.289-2.513 1.511-.303 1.222.288 2.207 1.511 2.512l8.848 2.206c1.222.304 2.208-.287 2.513-1.509zM21.575 56.771l-8.331 3.711c-1.151.511-1.563 1.586-1.05 2.735.511 1.151 1.586 1.563 2.736 1.052l8.331-3.711c1.151-.511 1.563-1.586 1.05-2.735-.512-1.15-1.585-1.562-2.736-1.052z"/></svg>');
}
.lh-report-icon--treemap::before {
  background-image: url('data:image/svg+xml;utf8,<svg xmlns="http://www.w3.org/2000/svg" height="24px" viewBox="0 0 24 24" width="24px" fill="black"><path d="M3 5v14h19V5H3zm2 2h15v4H5V7zm0 10v-4h4v4H5zm6 0v-4h9v4h-9z"/></svg>');
}

.lh-report-icon--date::before {
  background-image: url('data:image/svg+xml;utf8,<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24"><path d="M7 11h2v2H7v-2zm14-5v14a2 2 0 01-2 2H5a2 2 0 01-2-2V6c0-1.1.9-2 2-2h1V2h2v2h8V2h2v2h1a2 2 0 012 2zM5 8h14V6H5v2zm14 12V10H5v10h14zm-4-7h2v-2h-2v2zm-4 0h2v-2h-2v2z"/></svg>');
}
.lh-report-icon--devices::before {
  background-image: url('data:image/svg+xml;utf8,<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24"><path d="M4 6h18V4H4a2 2 0 00-2 2v11H0v3h14v-3H4V6zm19 2h-6a1 1 0 00-1 1v10c0 .6.5 1 1 1h6c.6 0 1-.5 1-1V9c0-.6-.5-1-1-1zm-1 9h-4v-7h4v7z"/></svg>');
}
.lh-report-icon--world::before {
  background-image: url('data:image/svg+xml;utf8,<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24"><path d="M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20zm7 6h-3c-.3-1.3-.8-2.5-1.4-3.6A8 8 0 0 1 18.9 8zm-7-4a14 14 0 0 1 2 4h-4a14 14 0 0 1 2-4zM4.3 14a8.2 8.2 0 0 1 0-4h3.3a16.5 16.5 0 0 0 0 4H4.3zm.8 2h3a14 14 0 0 0 1.3 3.6A8 8 0 0 1 5.1 16zm3-8H5a8 8 0 0 1 4.3-3.6L8 8zM12 20a14 14 0 0 1-2-4h4a14 14 0 0 1-2 4zm2.3-6H9.7a14.7 14.7 0 0 1 0-4h4.6a14.6 14.6 0 0 1 0 4zm.3 5.6c.6-1.2 1-2.4 1.4-3.6h3a8 8 0 0 1-4.4 3.6zm1.8-5.6a16.5 16.5 0 0 0 0-4h3.3a8.2 8.2 0 0 1 0 4h-3.3z"/></svg>');
}
.lh-report-icon--stopwatch::before {
  background-image: url('data:image/svg+xml;utf8,<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24"><path d="M15 1H9v2h6V1zm-4 13h2V8h-2v6zm8.1-6.6L20.5 6l-1.4-1.4L17.7 6A9 9 0 0 0 3 13a9 9 0 1 0 16-5.6zm-7 12.6a7 7 0 1 1 0-14 7 7 0 0 1 0 14z"/></svg>');
}
.lh-report-icon--networkspeed::before {
  background-image: url('data:image/svg+xml;utf8,<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24"><path d="M15.9 5c-.2 0-.3 0-.4.2v.2L10.1 17a2 2 0 0 0-.2 1 2 2 0 0 0 4 .4l2.4-12.9c0-.3-.2-.5-.5-.5zM1 9l2 2c2.9-2.9 6.8-4 10.5-3.6l1.2-2.7C10 3.8 4.7 5.3 1 9zm20 2 2-2a15.4 15.4 0 0 0-5.6-3.6L17 8.2c1.5.7 2.9 1.6 4.1 2.8zm-4 4 2-2a9.9 9.9 0 0 0-2.7-1.9l-.5 3 1.2.9zM5 13l2 2a7.1 7.1 0 0 1 4-2l1.3-2.9C9.7 10.1 7 11 5 13z"/></svg>');
}
.lh-report-icon--samples-one::before {
  background-image: url('data:image/svg+xml;utf8,<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24"><circle cx="7" cy="14" r="3"/><path d="M7 18a4 4 0 1 1 0-8 4 4 0 0 1 0 8zm0-6c-1.1 0-2 .9-2 2s.9 2 2 2 2-.9 2-2-.9-2-2-2zm4-2a4 4 0 1 1 0-8 4 4 0 0 1 0 8zm0-6c-1.1 0-2 .9-2 2s.9 2 2 2 2-.9 2-2-.9-2-2-2zm5.6 17.6a4 4 0 1 1 0-8 4 4 0 0 1 0 8zm0-6c-1.1 0-2 .9-2 2s.9 2 2 2 2-.9 2-2-.9-2-2-2z"/></svg>');
}
.lh-report-icon--samples-many::before {
  background-image: url('data:image/svg+xml;utf8,<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24"><path d="M7 18a4 4 0 1 1 0-8 4 4 0 0 1 0 8zm0-6c-1.1 0-2 .9-2 2s.9 2 2 2 2-.9 2-2-.9-2-2-2zm4-2a4 4 0 1 1 0-8 4 4 0 0 1 0 8zm0-6c-1.1 0-2 .9-2 2s.9 2 2 2 2-.9 2-2-.9-2-2-2zm5.6 17.6a4 4 0 1 1 0-8 4 4 0 0 1 0 8zm0-6c-1.1 0-2 .9-2 2s.9 2 2 2 2-.9 2-2-.9-2-2-2z"/><circle cx="7" cy="14" r="3"/><circle cx="11" cy="6" r="3"/></svg>');
}
.lh-report-icon--chrome::before {
  background-image: url('data:image/svg+xml;utf8,<svg xmlns="http://www.w3.org/2000/svg" viewBox="-50 -50 562 562"><path d="M256 25.6v25.6a204 204 0 0 1 144.8 60 204 204 0 0 1 60 144.8 204 204 0 0 1-60 144.8 204 204 0 0 1-144.8 60 204 204 0 0 1-144.8-60 204 204 0 0 1-60-144.8 204 204 0 0 1 60-144.8 204 204 0 0 1 144.8-60V0a256 256 0 1 0 0 512 256 256 0 0 0 0-512v25.6z"/><path d="M256 179.2v25.6a51.3 51.3 0 0 1 0 102.4 51.3 51.3 0 0 1 0-102.4v-51.2a102.3 102.3 0 1 0-.1 204.7 102.3 102.3 0 0 0 .1-204.7v25.6z"/><path d="M256 204.8h217.6a25.6 25.6 0 0 0 0-51.2H256a25.6 25.6 0 0 0 0 51.2m44.3 76.8L191.5 470.1a25.6 25.6 0 1 0 44.4 25.6l108.8-188.5a25.6 25.6 0 1 0-44.4-25.6m-88.6 0L102.9 93.2a25.7 25.7 0 0 0-35-9.4 25.7 25.7 0 0 0-9.4 35l108.8 188.5a25.7 25.7 0 0 0 35 9.4 25.9 25.9 0 0 0 9.4-35.1"/></svg>');
}
.lh-report-icon--external::before {
  background-image: url('data:image/svg+xml;utf8,<svg xmlns="http://www.w3.org/2000/svg"><path d="M3.15 11.9a1.01 1.01 0 0 1-.743-.307 1.01 1.01 0 0 1-.306-.743v-7.7c0-.292.102-.54.306-.744a1.01 1.01 0 0 1 .744-.306H7v1.05H3.15v7.7h7.7V7h1.05v3.85c0 .291-.103.54-.307.743a1.01 1.01 0 0 1-.743.307h-7.7Zm2.494-2.8-.743-.744 5.206-5.206H8.401V2.1h3.5v3.5h-1.05V3.893L5.644 9.1Z"/></svg>');
}
.lh-report-icon--experiment::before {
  background-image: url('data:image/svg+xml;utf8,<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 20 20" fill="none"><path d="M4.50002 17C3.86136 17 3.40302 16.7187 3.12502 16.156C2.84702 15.5933 2.90936 15.069 3.31202 14.583L7.50002 9.5V4.5H6.75002C6.54202 4.5 6.36502 4.427 6.21902 4.281C6.07302 4.135 6.00002 3.958 6.00002 3.75C6.00002 3.542 6.07302 3.365 6.21902 3.219C6.36502 3.073 6.54202 3 6.75002 3H13.25C13.458 3 13.635 3.073 13.781 3.219C13.927 3.365 14 3.542 14 3.75C14 3.958 13.927 4.135 13.781 4.281C13.635 4.427 13.458 4.5 13.25 4.5H12.5V9.5L16.688 14.583C17.0767 15.069 17.132 15.5933 16.854 16.156C16.5767 16.7187 16.1254 17 15.5 17H4.50002ZM4.50002 15.5H15.5L11 10V4.5H9.00002V10L4.50002 15.5Z" fill="black"/></svg>');
}
.lh-report-icon--plugin::before {
  background-image: url('data:image/svg+xml;utf8,<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24"><path d="M0 0h24v24H0z" fill="none"/><path d="M20.5 11H19V7c0-1.1-.9-2-2-2h-4V3.5C13 2.12 11.88 1 10.5 1S8 2.12 8 3.5V5H4c-1.1 0-1.99.9-1.99 2v3.8H3.5c1.49 0 2.7 1.21 2.7 2.7s-1.21 2.7-2.7 2.7H2V20c0 1.1.9 2 2 2h3.8v-1.5c0-1.49 1.21-2.7 2.7-2.7 1.49 0 2.7 1.21 2.7 2.7V22H17c1.1 0 2-.9 2-2v-4h1.5c1.38 0 2.5-1.12 2.5-2.5S21.88 11 20.5 11z"/></svg>');
}

/** These are still icons, but w/o the auto-color invert / opacity / etc. that come with .lh-report-icon */

.lh-report-plain-icon {
  display: flex;
  align-items: center;
}
.lh-report-plain-icon::before {
  content: "";
  background-repeat: no-repeat;
  width: var(--report-icon-size);
  height: var(--report-icon-size);
  display: inline-block;
  margin-right: 5px;
}

.lh-report-plain-icon--checklist-pass::before {
  --icon-url: url('data:image/svg+xml;utf8,<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 20 20"><path d="M8.938 13L13.896 8.062L12.833 7L8.938 10.875L7.167 9.125L6.104 10.188L8.938 13ZM10 18C8.90267 18 7.868 17.7917 6.896 17.375C5.924 16.9583 5.07333 16.3853 4.344 15.656C3.61467 14.9267 3.04167 14.076 2.625 13.104C2.20833 12.132 2 11.0973 2 10C2 8.88867 2.20833 7.85033 2.625 6.885C3.04167 5.92033 3.61467 5.07333 4.344 4.344C5.07333 3.61467 5.924 3.04167 6.896 2.625C7.868 2.20833 8.90267 2 10 2C11.1113 2 12.1497 2.20833 13.115 2.625C14.0797 3.04167 14.9267 3.61467 15.656 4.344C16.3853 5.07333 16.9583 5.92033 17.375 6.885C17.7917 7.85033 18 8.88867 18 10C18 11.0973 17.7917 12.132 17.375 13.104C16.9583 14.076 16.3853 14.9267 15.656 15.656C14.9267 16.3853 14.0797 16.9583 13.115 17.375C12.1497 17.7917 11.1113 18 10 18ZM10 16.5C11.8053 16.5 13.34 15.868 14.604 14.604C15.868 13.34 16.5 11.8053 16.5 10C16.5 8.19467 15.868 6.66 14.604 5.396C13.34 4.132 11.8053 3.5 10 3.5C8.19467 3.5 6.66 4.132 5.396 5.396C4.132 6.66 3.5 8.19467 3.5 10C3.5 11.8053 4.132 13.34 5.396 14.604C6.66 15.868 8.19467 16.5 10 16.5Z" fill="black"/></svg>');
  background-color: var(--color-pass);
  mask: var(--icon-url) center / contain no-repeat;
}
.lh-report-plain-icon--checklist-fail::before {
  --icon-url: url('data:image/svg+xml;utf8,<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 20 20"><path fill-rule="evenodd" clip-rule="evenodd" d="M17.5 10C17.5 14.1421 14.1421 17.5 10 17.5C5.85786 17.5 2.5 14.1421 2.5 10C2.5 5.85786 5.85786 2.5 10 2.5C14.1421 2.5 17.5 5.85786 17.5 10ZM16 10C16 13.3137 13.3137 16 10 16C8.6135 16 7.33683 15.5297 6.32083 14.7399L14.7399 6.32083C15.5297 7.33683 16 8.6135 16 10ZM5.26016 13.6793L13.6793 5.26016C12.6633 4.47033 11.3866 4 10 4C6.68629 4 4 6.68629 4 10C4 11.3866 4.47033 12.6633 5.26016 13.6793Z" fill="black"/></svg>');
  background-color: var(--color-fail);
  mask: var(--icon-url) center / contain no-repeat;
}

.lh-buttons {
  display: flex;
  flex-wrap: wrap;
  margin: var(--default-padding) 0;
}
.lh-button {
  height: 32px;
  border: 1px solid var(--report-border-color-secondary);
  border-radius: 3px;
  color: var(--link-color);
  background-color: var(--report-background-color);
  margin: 5px;
}

.lh-button:first-of-type {
  margin-left: 0;
}

/* Node */
.lh-node {
  display: flow-root;
}

.lh-node__snippet {
  font-family: var(--report-font-family-monospace);
  color: var(--snippet-color);
  font-size: var(--report-monospace-font-size);
  line-height: 20px;
}

.lh-checklist {
  list-style: none;
  padding: 0;
}

.lh-checklist-item {
  margin: 10px 0 10px 0;
}

/* Baseline Status */
.lh-baseline-status {
  display: flex;
  align-items: center;
}
.lh-baseline-status::before {
  content: "";
  display: inline-block;
  width: 18px;
  height: 10px;
  margin-right: 6px;
  background-repeat: no-repeat;
  background-size: contain;
}
.lh-baseline-status--high::before {
  background-image: var(--baseline-high-icon-url);
}
.lh-baseline-status--low::before {
  background-image: var(--baseline-low-icon-url);
}
.lh-baseline-status--limited::before {
  background-image: var(--baseline-limited-icon-url);
}

/* Score */

.lh-audit__score-icon {
  width: var(--score-icon-size);
  height: var(--score-icon-size);
  margin: var(--score-icon-margin);
}

.lh-audit--pass .lh-audit__display-text {
  color: var(--color-pass-secondary);
}
.lh-audit--pass .lh-audit__score-icon,
.lh-scorescale-range--pass::before {
  border-radius: 100%;
  background: var(--color-pass);
}

.lh-audit--average .lh-audit__display-text {
  color: var(--color-average-secondary);
}
.lh-audit--average .lh-audit__score-icon,
.lh-scorescale-range--average::before {
  background: var(--color-average);
  width: var(--icon-square-size);
  height: var(--icon-square-size);
}

.lh-audit--fail .lh-audit__display-text {
  color: var(--color-fail-secondary);
}
.lh-audit--fail .lh-audit__score-icon,
.lh-audit--error .lh-audit__score-icon,
.lh-scorescale-range--fail::before {
  border-left: calc(var(--score-icon-size) / 2) solid transparent;
  border-right: calc(var(--score-icon-size) / 2) solid transparent;
  border-bottom: var(--score-icon-size) solid var(--color-fail);
}

.lh-audit--error .lh-audit__score-icon,
.lh-metric--error .lh-metric__icon {
  background-image: var(--error-icon-url);
  background-repeat: no-repeat;
  background-position: center;
  border: none;
}

.lh-gauge__wrapper--fail .lh-gauge--error {
  background-image: var(--error-icon-url);
  background-repeat: no-repeat;
  background-position: center;
  transform: scale(0.5);
  top: var(--score-container-padding);
}

.lh-audit--manual .lh-audit__display-text,
.lh-audit--notapplicable .lh-audit__display-text {
  color: var(--color-gray-600);
}
.lh-audit--manual .lh-audit__score-icon,
.lh-audit--notapplicable .lh-audit__score-icon {
  border: calc(0.2 * var(--score-icon-size)) solid var(--color-gray-400);
  border-radius: 100%;
  background: none;
}

.lh-audit--informative .lh-audit__display-text {
  color: var(--color-gray-600);
}

.lh-audit--informative .lh-audit__score-icon {
  border: calc(0.2 * var(--score-icon-size)) solid var(--color-gray-400);
  border-radius: 100%;
}

.lh-audit__description,
.lh-audit__stackpack {
  color: var(--report-text-color-secondary);
}
.lh-audit__adorn {
  border: 1px solid var(--color-gray-500);
  border-radius: 3px;
  margin: 0 3px;
  padding: 0 2px;
  line-height: 1.1;
  display: inline-block;
  font-size: 90%;
  color: var(--report-text-color-secondary);
}

.lh-category-header__description  {
  text-align: center;
  color: var(--color-gray-700);
  margin: 0px auto;
  max-width: 400px;
}


.lh-audit__display-text,
.lh-chevron-container {
  margin: 0 var(--audit-margin-horizontal);
}
.lh-chevron-container {
  margin-right: 0;
}

.lh-audit__title-and-text {
  flex: 1;
}

.lh-audit__title-and-text code {
  color: var(--snippet-color);
  font-size: var(--report-monospace-font-size);
}

/* Prepend display text with em dash separator. */
.lh-audit__display-text:not(:empty):before {
  content: '\u2014';
  margin-right: var(--audit-margin-horizontal);
}

/* Expandable Details (Audit Groups, Audits) */
.lh-audit__header {
  display: flex;
  align-items: center;
  padding: var(--default-padding);
}


.lh-metricfilter {
  display: flex;
  flex-wrap: wrap;
  justify-content: flex-end;
  align-items: center;
  gap: 4px;
  color: var(--color-gray-700);
}

.lh-metricfilter__radio {
  /*
   * Instead of hiding, position offscreen so it's still accessible to screen readers
   * https://bugs.chromium.org/p/chromium/issues/detail?id=1439785
   */
  position: fixed;
  left: -9999px;
}
.lh-metricfilter input[type='radio']:focus-visible + label {
  outline: -webkit-focus-ring-color auto 1px;
}

.lh-metricfilter__label {
  display: inline-flex;
  padding: 0 4px;
  height: 16px;
  text-decoration: underline;
  align-items: center;
  cursor: pointer;
  font-size: 90%;
}

.lh-metricfilter__label--active {
  background: var(--color-blue-primary);
  color: var(--color-white);
  border-radius: 3px;
  text-decoration: none;
}
/* Give the 'All' choice a more muted display */
.lh-metricfilter__label--active[for="metric-All"] {
  background-color: var(--color-blue-200) !important;
  color: black !important;
}

.lh-metricfilter__text {
  margin-right: 8px;
}

/* If audits are filtered, hide the itemcount for Passed Audits\u2026 */
.lh-category--filtered .lh-audit-group .lh-audit-group__itemcount {
  display: none;
}


.lh-audit__header:hover {
  background-color: var(--color-hover);
}

/* We want to hide the browser's default arrow marker on summary elements. Admittedly, it's complicated. */
.lh-root details > summary {
  /* Blink 89+ and Firefox will hide the arrow when display is changed from (new) default of \`list-item\` to block.  https://chromestatus.com/feature/6730096436051968*/
  display: block;
}
/* Safari and Blink <=88 require using the -webkit-details-marker selector */
.lh-root details > summary::-webkit-details-marker {
  display: none;
}

/* Perf Metric */

.lh-metrics-container {
  display: grid;
  grid-auto-rows: 1fr;
  grid-template-columns: 1fr 1fr;
  grid-column-gap: var(--report-line-height);
  margin-bottom: var(--default-padding);
}

.lh-metric {
  border-top: 1px solid var(--report-border-color-secondary);
}

.lh-category:not(.lh--hoisted-meta) .lh-metric:nth-last-child(-n+2) {
  border-bottom: 1px solid var(--report-border-color-secondary);
}

.lh-metric__innerwrap {
  display: grid;
  /**
   * Icon -- Metric Name
   *      -- Metric Value
   */
  grid-template-columns: calc(var(--score-icon-size) + var(--score-icon-margin-left) + var(--score-icon-margin-right)) 1fr;
  align-items: center;
  padding: var(--default-padding);
}

.lh-metric__details {
  order: -1;
}

.lh-metric__title {
  flex: 1;
}

.lh-calclink {
  padding-left: calc(1ex / 3);
}

.lh-metric__description {
  display: none;
  grid-column-start: 2;
  grid-column-end: 4;
  color: var(--report-text-color-secondary);
}

.lh-metric__value {
  font-size: var(--metric-value-font-size);
  margin: calc(var(--default-padding) / 2) 0;
  white-space: nowrap; /* No wrapping between metric value and the icon */
  grid-column-start: 2;
}

/**
* This media query is a temporary fallback for browsers that do not support \`@container query\`.
* TODO: remove this media query when \`@container query\` is fully supported by browsers
* See https://github.com/GoogleChrome/lighthouse/pull/16332
*/
@media screen and (max-width: 535px) {
  .lh-metrics-container {
    display: block;
  }

  .lh-metric {
    border-bottom: none !important;
  }
  .lh-category:not(.lh--hoisted-meta) .lh-metric:nth-last-child(1) {
    border-bottom: 1px solid var(--report-border-color-secondary) !important;
  }

  /* Change the grid to 3 columns for narrow viewport. */
  .lh-metric__innerwrap {
  /**
   * Icon -- Metric Name -- Metric Value
   */
    grid-template-columns: calc(var(--score-icon-size) + var(--score-icon-margin-left) + var(--score-icon-margin-right)) 2fr 1fr;
  }
  .lh-metric__value {
    justify-self: end;
    grid-column-start: unset;
  }
}

@container lh-container (max-width: 535px) {
  .lh-metrics-container {
    display: block;
  }

  .lh-metric {
    border-bottom: none !important;
  }
  .lh-category:not(.lh--hoisted-meta) .lh-metric:nth-last-child(1) {
    border-bottom: 1px solid var(--report-border-color-secondary) !important;
  }

  /* Change the grid to 3 columns for narrow viewport. */
  .lh-metric__innerwrap {
  /**
   * Icon -- Metric Name -- Metric Value
   */
    grid-template-columns: calc(var(--score-icon-size) + var(--score-icon-margin-left) + var(--score-icon-margin-right)) 2fr 1fr;
  }
  .lh-metric__value {
    justify-self: end;
    grid-column-start: unset;
  }
}

/* No-JS toggle switch */
/* Keep this selector sync'd w/ \`magicSelector\` in report-ui-features-test.js */
 .lh-metrics-toggle__input:checked ~ .lh-metrics-container .lh-metric__description {
  display: block;
}

/* TODO get rid of the SVGS and clean up these some more */
.lh-metrics-toggle__input {
  opacity: 0;
  position: absolute;
  right: 0;
  top: 0px;
}

.lh-metrics-toggle__input + div > label > .lh-metrics-toggle__labeltext--hide,
.lh-metrics-toggle__input:checked + div > label > .lh-metrics-toggle__labeltext--show {
  display: none;
}
.lh-metrics-toggle__input:checked + div > label > .lh-metrics-toggle__labeltext--hide {
  display: inline;
}
.lh-metrics-toggle__input:focus + div > label {
  outline: -webkit-focus-ring-color auto 3px;
}

.lh-metrics-toggle__label {
  cursor: pointer;
  font-size: var(--report-font-size-secondary);
  line-height: var(--report-line-height-secondary);
  color: var(--color-gray-700);
}

/* Pushes the metric description toggle button to the right. */
.lh-audit-group--metrics .lh-audit-group__header {
  display: flex;
  justify-content: space-between;
}

.lh-metric__icon,
.lh-scorescale-range::before {
  content: '';
  width: var(--score-icon-size);
  height: var(--score-icon-size);
  display: inline-block;
  margin: var(--score-icon-margin);
}

.lh-metric--pass .lh-metric__value {
  color: var(--color-pass-secondary);
}
.lh-metric--pass .lh-metric__icon {
  border-radius: 100%;
  background: var(--color-pass);
}

.lh-metric--average .lh-metric__value {
  color: var(--color-average-secondary);
}
.lh-metric--average .lh-metric__icon {
  background: var(--color-average);
  width: var(--icon-square-size);
  height: var(--icon-square-size);
}

.lh-metric--fail .lh-metric__value {
  color: var(--color-fail-secondary);
}
.lh-metric--fail .lh-metric__icon {
  border-left: calc(var(--score-icon-size) / 2) solid transparent;
  border-right: calc(var(--score-icon-size) / 2) solid transparent;
  border-bottom: var(--score-icon-size) solid var(--color-fail);
}

.lh-metric--error .lh-metric__value,
.lh-metric--error .lh-metric__description {
  color: var(--color-fail-secondary);
}

/* Filmstrip */

.lh-filmstrip-container {
  /* smaller gap between metrics and filmstrip */
  margin: -8px auto 0 auto;
}

.lh-filmstrip {
  display: flex;
  justify-content: space-between;
  justify-items: center;
  margin-bottom: var(--default-padding);
  width: 100%;
}

.lh-filmstrip__frame {
  overflow: hidden;
  line-height: 0;
}

.lh-filmstrip__thumbnail {
  border: 1px solid var(--report-border-color-secondary);
  max-height: 150px;
  max-width: 120px;
}

.lh-dark .lh-perf-toggle-text {
  color: rgba(30, 164, 70, 1);
}

.lh-perf-toggle-text a {
  color: var(--link-color);
}

/* Audit */

.lh-audit {
  border-bottom: 1px solid var(--report-border-color-secondary);
}

/* Apply border-top to just the first audit. */
.lh-audit {
  border-top: 1px solid var(--report-border-color-secondary);
}
.lh-audit ~ .lh-audit {
  border-top: none;
}


.lh-audit--error .lh-audit__display-text {
  color: var(--color-fail-secondary);
}

/* Audit Group */

.lh-audit-group {
  margin-bottom: var(--audit-group-margin-bottom);
  position: relative;
}
.lh-audit-group--metrics {
  margin-bottom: calc(var(--audit-group-margin-bottom) / 2);
}

.lh-audit-group--metrics .lh-audit-group__summary {
  margin-top: 0;
  margin-bottom: 0;
}

.lh-audit-group__summary {
  display: flex;
  justify-content: space-between;
  align-items: center;
}

.lh-audit-group__header .lh-chevron {
  margin-top: calc((var(--report-line-height) - 5px) / 2);
}

.lh-audit-group__header {
  letter-spacing: 0.8px;
  padding: var(--default-padding);
  padding-left: 0;
}

.lh-audit-group__header, .lh-audit-group__summary {
  font-size: var(--report-font-size-secondary);
  line-height: var(--report-line-height-secondary);
  color: var(--color-gray-700);
}

.lh-audit-group__title {
  text-transform: uppercase;
  font-weight: 500;
}

.lh-audit-group__itemcount {
  color: var(--color-gray-600);
}

.lh-audit-group__footer {
  color: var(--color-gray-600);
  display: block;
  margin-top: var(--default-padding);
}

.lh-details,
.lh-category-header__description,
.lh-audit-group__footer {
  font-size: var(--report-font-size-secondary);
  line-height: var(--report-line-height-secondary);
}

.lh-audit-explanation {
  margin: var(--audit-padding-vertical) 0 calc(var(--audit-padding-vertical) / 2) var(--audit-margin-horizontal);
  line-height: var(--audit-explanation-line-height);
  display: inline-block;
}

.lh-audit--fail .lh-audit-explanation {
  color: var(--color-fail-secondary);
}

/* Report */
.lh-list {
  margin-right: calc(var(--default-padding) * 2);
}
.lh-list > :not(:last-child) {
  margin-bottom: calc(var(--default-padding) * 2);
  border-bottom: 1px solid #A8C7FA;
}
.lh-list-section {
  padding: calc(var(--default-padding) * 2) 0;
}
.lh-list-section__title {
  text-decoration: underline;
}

.lh-header-container {
  display: block;
  margin: 0 auto;
  position: relative;
  word-wrap: break-word;
}

.lh-header-container .lh-scores-wrapper {
  border-bottom: 1px solid var(--color-gray-200);
}


.lh-report {
  min-width: var(--report-content-min-width);
}

.lh-exception {
  font-size: large;
}

.lh-code {
  white-space: normal;
  margin-top: 0;
  font-size: var(--report-monospace-font-size);
}

.lh-warnings {
  --item-margin: calc(var(--report-line-height) / 6);
  color: var(--color-average-secondary);
  margin: var(--audit-padding-vertical) 0;
  padding: var(--default-padding)
    var(--default-padding)
    var(--default-padding)
    calc(var(--audit-description-padding-left));
  background-color: var(--toplevel-warning-background-color);
}
.lh-warnings span {
  font-weight: bold;
}

.lh-warnings--toplevel {
  --item-margin: calc(var(--header-line-height) / 4);
  color: var(--toplevel-warning-text-color);
  margin-left: auto;
  margin-right: auto;
  max-width: var(--report-content-max-width-minus-edge-gap);
  padding: var(--toplevel-warning-padding);
  border-radius: 8px;
}

.lh-warnings__msg {
  color: var(--toplevel-warning-message-text-color);
  margin: 0;
}

.lh-warnings ul {
  margin: 0;
}
.lh-warnings li {
  margin: var(--item-margin) 0;
}
.lh-warnings li:last-of-type {
  margin-bottom: 0;
}

.lh-scores-header {
  display: flex;
  flex-wrap: wrap;
  justify-content: center;
}
.lh-scores-header__solo {
  padding: 0;
  border: 0;
}

/* Gauge */

.lh-gauge__wrapper--pass {
  color: var(--color-pass-secondary);
  fill: var(--color-pass);
  stroke: var(--color-pass);
}

.lh-gauge__wrapper--average {
  color: var(--color-average-secondary);
  fill: var(--color-average);
  stroke: var(--color-average);
}

.lh-gauge__wrapper--fail {
  color: var(--color-fail-secondary);
  fill: var(--color-fail);
  stroke: var(--color-fail);
}

.lh-gauge__wrapper--not-applicable {
  color: var(--color-not-applicable);
  fill: var(--color-not-applicable);
  stroke: var(--color-not-applicable);
}

.lh-fraction__wrapper .lh-fraction__content::before {
  content: '';
  height: var(--score-icon-size);
  width: var(--score-icon-size);
  margin: var(--score-icon-margin);
  display: inline-block;
}
.lh-fraction__wrapper--pass .lh-fraction__content {
  color: var(--color-pass-secondary);
}
.lh-fraction__wrapper--pass .lh-fraction__background {
  background-color: var(--color-pass);
}
.lh-fraction__wrapper--pass .lh-fraction__content::before {
  background-color: var(--color-pass);
  border-radius: 50%;
}
.lh-fraction__wrapper--average .lh-fraction__content {
  color: var(--color-average-secondary);
}
.lh-fraction__wrapper--average .lh-fraction__background,
.lh-fraction__wrapper--average .lh-fraction__content::before {
  background-color: var(--color-average);
}
.lh-fraction__wrapper--fail .lh-fraction__content {
  color: var(--color-fail);
}
.lh-fraction__wrapper--fail .lh-fraction__background {
  background-color: var(--color-fail);
}
.lh-fraction__wrapper--fail .lh-fraction__content::before {
  border-left: calc(var(--score-icon-size) / 2) solid transparent;
  border-right: calc(var(--score-icon-size) / 2) solid transparent;
  border-bottom: var(--score-icon-size) solid var(--color-fail);
}
.lh-fraction__wrapper--null .lh-fraction__content {
  color: var(--color-gray-700);
}
.lh-fraction__wrapper--null .lh-fraction__background {
  background-color: var(--color-gray-700);
}
.lh-fraction__wrapper--null .lh-fraction__content::before {
  border-radius: 50%;
  border: calc(0.2 * var(--score-icon-size)) solid var(--color-gray-700);
}

.lh-fraction__background {
  position: absolute;
  height: 100%;
  width: 100%;
  border-radius: calc(var(--gauge-circle-size) / 2);
  opacity: 0.1;
  z-index: -1;
}

.lh-fraction__content-wrapper {
  height: var(--gauge-circle-size);
  display: flex;
  align-items: center;
}

.lh-fraction__content {
  display: flex;
  position: relative;
  align-items: center;
  justify-content: center;
  font-size: calc(0.3 * var(--gauge-circle-size));
  line-height: calc(0.4 * var(--gauge-circle-size));
  width: max-content;
  min-width: calc(1.5 * var(--gauge-circle-size));
  padding: calc(0.1 * var(--gauge-circle-size)) calc(0.2 * var(--gauge-circle-size));
  --score-icon-size: calc(0.21 * var(--gauge-circle-size));
  --score-icon-margin: 0 calc(0.15 * var(--gauge-circle-size)) 0 0;
}

.lh-gauge {
  stroke-linecap: round;
  width: var(--gauge-circle-size);
  height: var(--gauge-circle-size);
}

.lh-category .lh-gauge {
  --gauge-circle-size: var(--gauge-circle-size-big);
}

.lh-gauge-base {
  opacity: 0.1;
}

.lh-gauge-arc {
  fill: none;
  transform-origin: 50% 50%;
  animation: load-gauge var(--transition-length) ease both;
  animation-delay: 250ms;
}

.lh-gauge__svg-wrapper {
  position: relative;
  height: var(--gauge-circle-size);
}
.lh-category .lh-gauge__svg-wrapper,
.lh-category .lh-fraction__wrapper {
  --gauge-circle-size: var(--gauge-circle-size-big);
}

/* The plugin badge overlay */
.lh-gauge__wrapper--plugin .lh-gauge__svg-wrapper::before {
  width: var(--plugin-badge-size);
  height: var(--plugin-badge-size);
  background-color: var(--plugin-badge-background-color);
  background-image: var(--plugin-icon-url);
  background-repeat: no-repeat;
  background-size: var(--plugin-icon-size);
  background-position: 58% 50%;
  content: "";
  position: absolute;
  right: -6px;
  bottom: 0px;
  display: block;
  z-index: 100;
  box-shadow: 0 0 4px rgba(0,0,0,.2);
  border-radius: 25%;
}
.lh-category .lh-gauge__wrapper--plugin .lh-gauge__svg-wrapper::before {
  width: var(--plugin-badge-size-big);
  height: var(--plugin-badge-size-big);
}

@keyframes load-gauge {
  from { stroke-dasharray: 0 352; }
}

.lh-gauge__percentage {
  width: 100%;
  height: var(--gauge-circle-size);
  line-height: var(--gauge-circle-size);
  position: absolute;
  font-family: var(--report-font-family-monospace);
  font-size: calc(var(--gauge-circle-size) * 0.34 + 1.3px);
  text-align: center;
  top: var(--score-container-padding);
}

.lh-category .lh-gauge__percentage {
  --gauge-circle-size: var(--gauge-circle-size-big);
  --gauge-percentage-font-size: var(--gauge-percentage-font-size-big);
}

.lh-gauge__wrapper,
.lh-fraction__wrapper {
  position: relative;
  display: flex;
  align-items: center;
  flex-direction: column;
  text-decoration: none;
  padding: var(--score-container-padding);

  --transition-length: 1s;

  /* Contain the layout style paint & layers during animation*/
  contain: content;
  will-change: opacity; /* Only using for layer promotion */
}

.lh-gauge__label,
.lh-fraction__label {
  font-size: var(--gauge-label-font-size);
  font-weight: 500;
  line-height: var(--gauge-label-line-height);
  margin-top: 10px;
  text-align: center;
  color: var(--report-text-color);
  word-break: keep-all;
}

/* TODO(#8185) use more BEM (.lh-gauge__label--big) instead of relying on descendant selector */
.lh-category .lh-gauge__label,
.lh-category .lh-fraction__label {
  --gauge-label-font-size: var(--gauge-label-font-size-big);
  --gauge-label-line-height: var(--gauge-label-line-height-big);
  margin-top: 14px;
}

.lh-scores-header .lh-gauge__wrapper,
.lh-scores-header .lh-fraction__wrapper,
.lh-sticky-header .lh-gauge__wrapper,
.lh-sticky-header .lh-fraction__wrapper {
  width: var(--gauge-wrapper-width);
}

.lh-scorescale {
  display: inline-flex;

  gap: calc(var(--default-padding) * 4);
  margin: 16px auto 0 auto;
  font-size: var(--report-font-size-secondary);
  color: var(--color-gray-700);

}

.lh-scorescale-range {
  display: flex;
  align-items: center;
  font-family: var(--report-font-family-monospace);
  white-space: nowrap;
}

.lh-category-header__finalscreenshot .lh-scorescale {
  border: 0;
  display: flex;
  justify-content: center;
}

.lh-category-header__finalscreenshot .lh-scorescale-range {
  font-family: unset;
  font-size: 12px;
}

.lh-scorescale-wrap {
  display: contents;
}

/* Hide category score gauages if it's a single category report */
.lh-header--solo-category .lh-scores-wrapper {
  display: none;
}


.lh-categories {
  width: 100%;
}

.lh-category {
  padding: var(--category-padding);
  max-width: var(--report-content-max-width);
  margin: 0 auto;

  scroll-margin-top: calc(var(--sticky-header-buffer) - 1em);
}

.lh-category-wrapper {
  border-bottom: 1px solid var(--color-gray-200);
}
.lh-category-wrapper:last-of-type {
  border-bottom: 0;
}

.lh-category-header {
  margin-bottom: var(--section-padding-vertical);
}

.lh-category-header .lh-score__gauge {
  max-width: 400px;
  width: auto;
  margin: 0px auto;
}

.lh-category-header__finalscreenshot {
  display: grid;
  grid-template: none / 1fr 1px 1fr;
  justify-items: center;
  align-items: center;
  gap: var(--report-line-height);
  min-height: 288px;
  margin-bottom: var(--default-padding);
}

.lh-final-ss-image {
  /* constrain the size of the image to not be too large */
  max-height: calc(var(--gauge-circle-size-big) * 2.8);
  max-width: calc(var(--gauge-circle-size-big) * 3.5);
  border: 1px solid var(--color-gray-200);
  padding: 4px;
  border-radius: 3px;
  display: block;
}

.lh-category-headercol--separator {
  background: var(--color-gray-200);
  width: 1px;
  height: var(--gauge-circle-size-big);
}

/**
* This media query is a temporary fallback for browsers that do not support \`@container query\`.
* TODO: remove this media query when \`@container query\` is fully supported by browsers
* See https://github.com/GoogleChrome/lighthouse/pull/16332
*/
@media screen and (max-width: 780px) {
  .lh-category-header__finalscreenshot {
    grid-template: 1fr 1fr / none
  }
  .lh-category-headercol--separator {
    display: none;
  }
}

@container lh-container (max-width: 780px) {
  .lh-category-header__finalscreenshot {
    grid-template: 1fr 1fr / none
  }
  .lh-category-headercol--separator {
    display: none;
  }
}

/**
* This media query is a temporary fallback for browsers that do not support \`@container query\`.
* TODO: remove this media query when \`@container query\` is fully supported by browsers
* See https://github.com/GoogleChrome/lighthouse/pull/16332
*/
@media screen and (max-width: 964px) {
  .lh-report {
    margin-left: 0;
    width: 100%;
  }
}

/* 964 fits the min-width of the filmstrip */
@container lh-container (max-width: 964px) {
  .lh-report {
    margin-left: 0;
    width: 100%;
  }
}

@media print {
  .lh-vars {
    --audit-group-margin-bottom: calc(var(--default-padding) * 3);
    --category-padding: calc(var(--default-padding) * 3) var(--edge-gap-padding) calc(var(--default-padding) * 2);
  }
  body {
    -webkit-print-color-adjust: exact; /* print background colors */
  }
  .lh-container {
    display: block;
    container-type: normal;
  }
  .lh-max-viewport {
    display: block;
    min-height: auto;
  }
  .lh-report {
    margin-left: 0;
    padding-top: 0;
  }
  .lh-categories {
    margin-top: 0;
  }
  .lh-buttons,
  .lh-highlighter,
  .lh-metricfilter,
  .lh-metrics-toggle__label,
  .lh-clump-toggle,
  .lh-chevron-container {
    /* hide interactive-only UI and stickyheader marker when printing. crbug.com/41486992 */
    display: none;
  }
  .lh-category-wrapper {
    border-bottom: 0;
  }
  .lh-category-wrapper + .lh-category-wrapper {
    break-before: page;
  }
  .lh-category-header,
  .lh-audit-group--metrics,
  .lh-metric,
  .lh-filmstrip,
  .lh-footer,
  .lh-table tr,
  .lh-audit:not(:has(details[open])) {
    break-inside: avoid;
  }
  .lh-audit-group__header,
  .lh-audit summary {
    break-after: avoid;
  }
  .lh-table thead th {
    position: static;
  }
}

.lh-table {
  position: relative;
  border-collapse: separate;
  border-spacing: 0;
  /* Can't assign padding to table, so shorten the width instead. */
  width: calc(100% - var(--audit-description-padding-left) - var(--stackpack-padding-horizontal));
  border: 1px solid var(--report-border-color-secondary);
}

.lh-table thead th {
  position: sticky;
  top: var(--sticky-header-buffer);
  z-index: 1;
  background-color: var(--report-background-color);
  border-bottom: 1px solid var(--report-border-color-secondary);
  font-weight: normal;
  color: var(--color-gray-600);
  /* See text-wrapping comment on .lh-container. */
  word-break: normal;
}

.lh-row--group {
  background-color: var(--table-group-header-background-color);
}

.lh-row--group td {
  font-weight: bold;
  font-size: 1.05em;
  color: var(--table-group-header-text-color);
}

.lh-row--group td:first-child {
  display: block;
  min-width: max-content;
  font-weight: normal;
}

.lh-row--group .lh-text {
  color: inherit;
  text-decoration: none;
  display: inline-block;
}

.lh-row--group a.lh-link:hover {
  text-decoration: underline;
}

.lh-row--group .lh-audit__adorn {
  text-transform: capitalize;
  font-weight: normal;
  padding: 2px 3px 1px 3px;
}

.lh-row--group .lh-audit__adorn1p {
  color: var(--link-color);
  border-color: var(--link-color);
}

.lh-row--group .lh-report-icon--external::before {
  content: "";
  background-repeat: no-repeat;
  width: 14px;
  height: 16px;
  opacity: 0.7;
  display: inline-block;
  vertical-align: middle;
}

.lh-row--group .lh-report-icon--external {
  visibility: hidden;
}

.lh-row--group:hover .lh-report-icon--external {
  visibility: visible;
}

.lh-dark .lh-report-icon--external::before {
  filter: invert(1);
}

/** Manages indentation of two-level and three-level nested adjacent rows */

.lh-row--group ~ [data-entity]:not(.lh-row--group) td:first-child {
  padding-left: 20px;
}

.lh-row--group ~ [data-entity]:not(.lh-row--group) ~ .lh-sub-item-row td:first-child {
  margin-left: 20px;
  padding-left: 10px;
  border-left: 1px solid #A8C7FA;
  display: block;
}

.lh-row--even {
  background-color: var(--table-group-header-background-color);
}
.lh-row--hidden {
  display: none;
}

.lh-table th,
.lh-table td {
  padding: var(--default-padding);
}

.lh-table tr {
  vertical-align: middle;
}

.lh-table tr:hover {
  background-color: var(--table-higlight-background-color);
}

/* Looks unnecessary, but mostly for keeping the <th>s left-aligned */
.lh-table-column--text,
.lh-table-column--source-location,
.lh-table-column--url,
/* .lh-table-column--thumbnail, */
/* .lh-table-column--empty,*/
.lh-table-column--code,
.lh-table-column--node {
  text-align: left;
}

.lh-table-column--code {
  min-width: 100px;
}

.lh-table-column--bytes,
.lh-table-column--timespanMs,
.lh-table-column--ms,
.lh-table-column--numeric {
  text-align: right;
  word-break: normal;
}



.lh-table .lh-table-column--thumbnail {
  width: var(--image-preview-size);
}

.lh-table-column--url {
  min-width: 250px;
}

.lh-table-column--text {
  min-width: 80px;
}

/* Keep columns narrow if they follow the URL column */
/* 12% was determined to be a decent narrow width, but wide enough for column headings */
.lh-table-column--url + th.lh-table-column--bytes,
.lh-table-column--url + .lh-table-column--bytes + th.lh-table-column--bytes,
.lh-table-column--url + .lh-table-column--ms,
.lh-table-column--url + .lh-table-column--ms + th.lh-table-column--bytes,
.lh-table-column--url + .lh-table-column--bytes + th.lh-table-column--timespanMs {
  width: 12%;
}

/** Tweak styling for tables in insight audits. */
.lh-audit[id$="-insight"] .lh-table {
  border: none;
}

.lh-audit[id$="-insight"] .lh-table thead th {
  font-weight: bold;
  color: unset;
}

.lh-audit[id$="-insight"] .lh-table th,
.lh-audit[id$="-insight"] .lh-table td {
  padding: calc(var(--default-padding) / 2);
}

.lh-audit[id$="-insight"] .lh-table .lh-row--even,
.lh-audit[id$="-insight"] .lh-table tr:not(.lh-row--group):hover {
  background-color: unset;
}

.lh-text__url-host {
  display: inline;
}

.lh-text__url-host {
  margin-left: calc(var(--report-font-size) / 2);
  opacity: 0.6;
  font-size: 90%
}

.lh-thumbnail {
  object-fit: cover;
  width: var(--image-preview-size);
  height: var(--image-preview-size);
  display: block;
}

.lh-unknown pre {
  overflow: scroll;
  border: solid 1px var(--color-gray-200);
}

.lh-text__url > a {
  color: inherit;
  text-decoration: none;
}

.lh-text__url > a:hover {
  text-decoration: underline dotted #999;
}

.lh-sub-item-row {
  margin-left: 20px;
  margin-bottom: 0;
  color: var(--color-gray-700);
}

.lh-sub-item-row td {
  padding-top: 4px;
  padding-bottom: 4px;
  padding-left: 20px;
}

.lh-sub-item-row .lh-element-screenshot {
  zoom: 0.6;
}

/* Chevron
   https://codepen.io/paulirish/pen/LmzEmK
 */
.lh-chevron {
  --chevron-angle: 42deg;
  /* Edge doesn't support transform: rotate(calc(...)), so we define it here */
  --chevron-angle-right: -42deg;
  width: var(--chevron-size);
  height: var(--chevron-size);
  margin-top: calc((var(--report-line-height) - 12px) / 2);
}

.lh-chevron__lines {
  transition: transform 0.4s;
  transform: translateY(var(--report-line-height));
}
.lh-chevron__line {
 stroke: var(--chevron-line-stroke);
 stroke-width: var(--chevron-size);
 stroke-linecap: square;
 transform-origin: 50%;
 transform: rotate(var(--chevron-angle));
 transition: transform 300ms, stroke 300ms;
}

.lh-expandable-details .lh-chevron__line-right,
.lh-expandable-details[open] .lh-chevron__line-left {
 transform: rotate(var(--chevron-angle-right));
}

.lh-expandable-details[open] .lh-chevron__line-right {
  transform: rotate(var(--chevron-angle));
}


.lh-expandable-details[open]  .lh-chevron__lines {
 transform: translateY(calc(var(--chevron-size) * -1));
}

.lh-expandable-details[open] {
  animation: 300ms openDetails forwards;
  padding-bottom: var(--default-padding);
}

@keyframes openDetails {
  from {
    outline: 1px solid var(--report-background-color);
  }
  to {
   outline: 1px solid;
   box-shadow: 0 2px 4px rgba(0, 0, 0, .24);
  }
}

/**
* This media query is a temporary fallback for browsers that do not support \`@container query\`.
* TODO: remove this media query when \`@container query\` is fully supported by browsers
* See https://github.com/GoogleChrome/lighthouse/pull/16332
*/
@media screen and (max-width: 780px) {
  /* no black outline if we're not confident the entire table can be displayed within bounds */
  .lh-expandable-details[open] {
    animation: none;
  }
}

@container lh-container (max-width: 780px) {
  /* no black outline if we're not confident the entire table can be displayed within bounds */
  .lh-expandable-details[open] {
    animation: none;
  }
}

.lh-expandable-details[open] summary, details.lh-clump > summary {
  border-bottom: 1px solid var(--report-border-color-secondary);
}
details.lh-clump[open] > summary {
  border-bottom-width: 0;
}



details .lh-clump-toggletext--hide,
details[open] .lh-clump-toggletext--show { display: none; }
details[open] .lh-clump-toggletext--hide { display: block;}


/* Tooltip */
.lh-tooltip-boundary {
  position: relative;
}

.lh-tooltip {
  position: absolute;
  display: none; /* Don't retain these layers when not needed */
  opacity: 0;
  background: #ffffff;
  white-space: pre-line; /* Render newlines in the text */
  min-width: 246px;
  max-width: 275px;
  padding: 15px;
  border-radius: 5px;
  text-align: initial;
  line-height: 1.4;
}

/**
* This media query is a temporary fallback for browsers that do not support \`@container query\`.
* TODO: remove this media query when \`@container query\` is fully supported by browsers
* See https://github.com/GoogleChrome/lighthouse/pull/16332
*/
@media screen and (max-width: 535px) {
  .lh-tooltip {
    min-width: 45cqi;
    padding: 3cqi;
  }
}

/* shrink tooltips to not be cutoff on left edge of narrow container
   45vw is chosen to be ~= width of the left column of metrics
*/
@container lh-container (max-width: 535px) {
  .lh-tooltip {
    min-width: 45cqi;
    padding: 3cqi;
  }
}

.lh-tooltip-boundary:hover .lh-tooltip {
  display: block;
  animation: fadeInTooltip 250ms;
  animation-fill-mode: forwards;
  animation-delay: 850ms;
  bottom: 100%;
  z-index: 1;
  will-change: opacity;
  right: 0;
  pointer-events: none;
}

.lh-tooltip::before {
  content: "";
  border: solid transparent;
  border-bottom-color: #fff;
  border-width: 10px;
  position: absolute;
  bottom: -20px;
  right: 6px;
  transform: rotate(180deg);
  pointer-events: none;
}

@keyframes fadeInTooltip {
  0% { opacity: 0; }
  75% { opacity: 1; }
  100% { opacity: 1;  filter: drop-shadow(1px 0px 1px #aaa) drop-shadow(0px 2px 4px hsla(206, 6%, 25%, 0.15)); pointer-events: auto; }
}

/* Element screenshot */
.lh-element-screenshot {
  float: left;
  margin-right: 20px;
}
.lh-element-screenshot__content {
  overflow: hidden;
  min-width: 110px;
  display: flex;
  justify-content: center;
  background-color: var(--report-background-color);
}
.lh-element-screenshot__image {
  position: relative;
  /* Set by ElementScreenshotRenderer.installFullPageScreenshotCssVariable */
  background-image: var(--element-screenshot-url);
  outline: 2px solid #777;
  background-color: white;
  background-repeat: no-repeat;
}
.lh-element-screenshot__mask {
  position: absolute;
  background: #555;
  opacity: 0.8;
}
.lh-element-screenshot__element-marker {
  position: absolute;
  outline: 2px solid var(--color-lime-400);
}
.lh-element-screenshot__overlay {
  position: fixed;
  top: 0;
  left: 0;
  right: 0;
  bottom: 0;
  z-index: 2000; /* .lh-topbar is 1000 */
  background: var(--screenshot-overlay-background);
  display: flex;
  align-items: center;
  justify-content: center;
  cursor: zoom-out;
}

.lh-element-screenshot__overlay .lh-element-screenshot {
  margin-right: 0; /* clearing margin used in thumbnail case */
  outline: 1px solid var(--color-gray-700);
}

.lh-screenshot-overlay--enabled .lh-element-screenshot {
  cursor: zoom-out;
}
.lh-screenshot-overlay--enabled .lh-node .lh-element-screenshot {
  cursor: zoom-in;
}


.lh-meta__items {
  --meta-icon-size: calc(var(--report-icon-size) * 0.667);
  padding: var(--default-padding);
  display: grid;
  grid-template-columns: 1fr 1fr 1fr;
  background-color: var(--env-item-background-color);
  border-radius: 3px;
  margin: 0 0 var(--default-padding) 0;
  font-size: 12px;
  column-gap: var(--default-padding);
  color: var(--color-gray-700);
}

.lh-meta__item {
  display: block;
  list-style-type: none;
  position: relative;
  padding: 0 0 0 calc(var(--meta-icon-size) + var(--default-padding) * 2);
  cursor: unset; /* disable pointer cursor from report-icon */
}

.lh-meta__item a {
  color: inherit;
}

.lh-meta__item.lh-tooltip-boundary {
  text-decoration: dotted underline var(--color-gray-500);
  cursor: help;
}

.lh-meta__item.lh-report-icon::before {
  position: absolute;
  left: var(--default-padding);
  width: var(--meta-icon-size);
  height: var(--meta-icon-size);
}

.lh-meta__item.lh-report-icon:hover::before {
  opacity: 0.7;
}

.lh-meta__item .lh-tooltip {
  color: var(--color-gray-800);
}

.lh-meta__item .lh-tooltip::before {
  right: auto; /* Set the tooltip arrow to the leftside */
  left: 6px;
}

.lh-meta__item:hover .lh-tooltip {
  right: auto;
  left: 6px;
}
/**
* This media query is a temporary fallback for browsers that do not support \`@container query\`.
* TODO: remove this media query when \`@container query\` is fully supported by browsers
* See https://github.com/GoogleChrome/lighthouse/pull/16332
*/
@media screen and (max-width: 640px) {
  .lh-meta__items {
    grid-template-columns: 1fr 1fr;
  }
}

/* Change the grid for narrow container */
@container lh-container (max-width: 640px) {
  .lh-meta__items {
    grid-template-columns: 1fr 1fr;
  }
}

/**
* This media query is a temporary fallback for browsers that do not support \`@container query\`.
* TODO: remove this media query when \`@container query\` is fully supported by browsers
* See https://github.com/GoogleChrome/lighthouse/pull/16332
*/
@media screen and (max-width: 535px) {
  .lh-meta__items {
    display: block;
  }
}

@container lh-container (max-width: 535px) {
  .lh-meta__items {
    display: block;
  }
}

/* Explodey gauge */

.lh-exp-gauge-component {
  margin-bottom: 10px;
}

.lh-exp-gauge-component circle {
  stroke: currentcolor;
  r: var(--radius);
}

.lh-exp-gauge-component text {
  font-size: calc(var(--radius) * 0.2);
}

.lh-exp-gauge-component .lh-exp-gauge {
  margin: 0 auto;
  width: 225px;
  stroke-width: var(--stroke-width);
  stroke-linecap: round;

  /* for better rendering perf */
  contain: strict;
  height: 225px;
  will-change: transform;
}
.lh-exp-gauge-component .lh-exp-gauge--faded {
  opacity: 0.1;
}
.lh-exp-gauge-component .lh-exp-gauge__wrapper {
  font-family: var(--report-font-family-monospace);
  text-align: center;
  text-decoration: none;
  transition: .3s;
}
.lh-exp-gauge-component .lh-exp-gauge__wrapper--pass {
  color: var(--color-pass);
}
.lh-exp-gauge-component .lh-exp-gauge__wrapper--average {
  color: var(--color-average);
}
.lh-exp-gauge-component .lh-exp-gauge__wrapper--fail {
  color: var(--color-fail);
}
.lh-exp-gauge-component .state--expanded {
  transition: color .3s;
}
.lh-exp-gauge-component .state--highlight {
  color: var(--color-highlight);
}
.lh-exp-gauge-component .lh-exp-gauge__svg-wrapper {
  display: flex;
  flex-direction: column-reverse;
}

.lh-exp-gauge-component .lh-exp-gauge__label {
  fill: var(--report-text-color);
  font-family: var(--report-font-family);
  font-size: 12px;
}

.lh-exp-gauge-component .lh-exp-gauge__cutout {
  opacity: .999;
  transition: opacity .3s;
}
.lh-exp-gauge-component .state--highlight .lh-exp-gauge__cutout {
  opacity: 0;
}

.lh-exp-gauge-component .lh-exp-gauge__inner {
  color: inherit;
}
.lh-exp-gauge-component .lh-exp-gauge__base {
  fill: currentcolor;
}


.lh-exp-gauge-component .lh-exp-gauge__arc {
  fill: none;
  transition: opacity .3s;
}
.lh-exp-gauge-component .lh-exp-gauge__arc--metric {
  color: var(--metric-color);
  stroke-dashoffset: var(--metric-offset);
  opacity: 0.3;
}
.lh-exp-gauge-component .lh-exp-gauge-hovertarget {
  color: currentcolor;
  opacity: 0.001;
  stroke-linecap: butt;
  stroke-width: 24;
  /* hack. move the hover target out of the center. ideally i tweak the r instead but that rquires considerably more math. */
  transform: scale(1.15);
}
.lh-exp-gauge-component .lh-exp-gauge__arc--metric.lh-exp-gauge--miniarc {
  opacity: 0;
  stroke-dasharray: 0 calc(var(--circle-meas) * var(--radius));
  transition: 0s .005s;
}
.lh-exp-gauge-component .state--expanded .lh-exp-gauge__arc--metric.lh-exp-gauge--miniarc {
  opacity: .999;
  stroke-dasharray: var(--metric-array);
  transition: 0.3s; /*  calc(.005s + var(--i)*.05s); entrace animation */
}
.lh-exp-gauge-component .state--expanded .lh-exp-gauge__inner .lh-exp-gauge__arc {
  opacity: 0;
}


.lh-exp-gauge-component .lh-exp-gauge__percentage {
  text-anchor: middle;
  dominant-baseline: middle;
  opacity: .999;
  font-size: calc(var(--radius) * 0.625);
  transition: opacity .3s ease-in;
}
.lh-exp-gauge-component .state--highlight .lh-exp-gauge__percentage {
  opacity: 0;
}

.lh-exp-gauge-component .lh-exp-gauge__wrapper--fail .lh-exp-gauge__percentage {
  fill: var(--color-fail);
}
.lh-exp-gauge-component .lh-exp-gauge__wrapper--average .lh-exp-gauge__percentage {
  fill: var(--color-average);
}
.lh-exp-gauge-component .lh-exp-gauge__wrapper--pass .lh-exp-gauge__percentage {
  fill: var(--color-pass);
}

.lh-exp-gauge-component .lh-cover {
  fill: none;
  opacity: .001;
  pointer-events: none;
}
.lh-exp-gauge-component .state--expanded .lh-cover {
  pointer-events: auto;
}

.lh-exp-gauge-component .metric {
  transform: scale(var(--scale-initial));
  opacity: 0;
  transition: transform .1s .2s ease-out,  opacity .3s ease-out;
  pointer-events: none;
}
.lh-exp-gauge-component .metric text {
  pointer-events: none;
}
.lh-exp-gauge-component .metric__value {
  fill: currentcolor;
  opacity: 0;
  transition: opacity 0.2s;
}
.lh-exp-gauge-component .state--expanded .metric {
  transform: scale(1);
  opacity: .999;
  transition: transform .3s ease-out,  opacity .3s ease-in,  stroke-width .1s ease-out;
  transition-delay: calc(var(--i)*.05s);
  pointer-events: auto;
}
.lh-exp-gauge-component .state--highlight .metric {
  opacity: .3;
}
.lh-exp-gauge-component .state--highlight .metric--highlight {
  opacity: .999;
  stroke-width: calc(1.5*var(--stroke-width));
}
.lh-exp-gauge-component .state--highlight .metric--highlight .metric__value {
  opacity: 0.999;
}


/*
 the initial first load peek
*/
.lh-exp-gauge-component .lh-exp-gauge__bg {  /* needed for the use zindex stacking w/ transparency */
  fill: var(--report-background-color);
  stroke: var(--report-background-color);
}
.lh-exp-gauge-component .state--peek .metric {
  transition-delay: 0ms;
  animation: peek var(--peek-dur) cubic-bezier(0.46, 0.03, 0.52, 0.96);
  animation-fill-mode: forwards;
}
.lh-exp-gauge-component .state--peek .lh-exp-gauge__inner .lh-exp-gauge__arc {
  opacity: 0.1;
}
/* do i need to set expanded and override this? */
.lh-exp-gauge-component .state--peek .lh-exp-gauge__arc--metric.lh-exp-gauge--miniarc {
  transition: opacity 0.3s;
}
.lh-exp-gauge-component .state--peek {
  color: unset;
}
.lh-exp-gauge-component .state--peek .metric__label {
  display: none;
}

.lh-exp-gauge-component .metric__label {
  fill: var(--report-text-color);
}

@keyframes peek {
  /* biggest it should go is 0.92. smallest is 0.8 */
  0% {
    transform: scale(0.8);
    opacity: 0.8;
  }

  50% {
    transform: scale(0.92);
    opacity: 1;
  }

  100% {
    transform: scale(0.8);
    opacity: 0.8;
  }
}

.lh-exp-gauge-component .wrapper {
  width: 620px;
}

/*# sourceURL=report-styles.css */
`), e.append(t), e;
}
function ct(r5) {
  let e = r5.createFragment(), t = r5.createElement("style");
  t.append(`
    .lh-topbar {
      position: sticky;
      top: 0;
      left: 0;
      right: 0;
      z-index: 1000;
      display: flex;
      align-items: center;
      height: var(--topbar-height);
      padding: var(--topbar-padding);
      font-size: var(--report-font-size-secondary);
      background-color: var(--topbar-background-color);
      border-bottom: 1px solid var(--color-gray-200);
    }

    .lh-topbar__logo {
      width: var(--topbar-logo-size);
      height: var(--topbar-logo-size);
      user-select: none;
      flex: none;
    }

    .lh-topbar__logo-frost {
      display: none;
    }

    .lh-topbar__logo--frozen {
      filter: drop-shadow(0 0 1.5px rgba(56, 152, 236, 0.55));
    }
    .lh-topbar__logo--frozen .lh-topbar__logo-body {
      fill: #2B8CE5;
    }
    .lh-topbar__logo--frozen .lh-topbar__logo-stripes {
      fill: #AEE2FF;
    }
    .lh-topbar__logo--frozen .lh-topbar__logo-lamp {
      fill: #FFF4A3;
    }
    .lh-topbar__logo--frozen .lh-topbar__logo-frost {
      display: block;
    }
    .lh-topbar__logo-snow {
      fill: #F2FAFF;
      stroke: #60B4F0;
      stroke-width: 1;
      stroke-linejoin: round;
    }
    .lh-topbar__logo-icicles {
      fill: #D6F1FF;
      stroke: #60B4F0;
      stroke-width: 0.7;
      stroke-linejoin: round;
    }
    .lh-topbar__logo-flake {
      fill: #60B4F0;
      opacity: 0.85;
    }
    @media not print {
      .lh-dark .lh-topbar__logo--frozen {
        filter: drop-shadow(0 0 2.5px rgba(147, 213, 255, 0.85));
      }
      .lh-dark .lh-topbar__logo-snow {
        fill: #FFFFFF;
        stroke: #93D5FF;
      }
      .lh-dark .lh-topbar__logo-icicles {
        fill: #E0F5FF;
        stroke: #93D5FF;
      }
      .lh-dark .lh-topbar__logo-flake {
        fill: #FFFFFF;
      }
    }
    @media not print and (prefers-reduced-motion: no-preference) {
      .lh-topbar__logo-flake {
        animation: lh-logo-snowfall 3.2s linear infinite;
      }
      .lh-topbar__logo-flake:nth-of-type(2) {
        animation-duration: 3.8s;
        animation-delay: -1.1s;
      }
      .lh-topbar__logo-flake:nth-of-type(3) {
        animation-duration: 2.9s;
        animation-delay: -2.0s;
      }
      .lh-topbar__logo-flake:nth-of-type(4) {
        animation-duration: 3.5s;
        animation-delay: -0.6s;
      }
      .lh-topbar__logo-flake:nth-of-type(5) {
        animation-duration: 4.1s;
        animation-delay: -2.7s;
      }
    }
    @keyframes lh-logo-snowfall {
      0% {
        transform: translate(0px, -6px);
        opacity: 0;
      }
      15% {
        opacity: 0.95;
      }
      50% {
        transform: translate(2.5px, 20px);
        opacity: 0.9;
      }
      85% {
        opacity: 0.8;
      }
      100% {
        transform: translate(-1.5px, 46px);
        opacity: 0;
      }
    }

    .lh-topbar__url {
      margin: var(--topbar-padding);
      text-decoration: none;
      color: var(--report-text-color);
      text-overflow: ellipsis;
      overflow: hidden;
      white-space: nowrap;
    }

    .lh-tools {
      display: flex;
      align-items: center;
      margin-left: auto;
      will-change: transform;
      min-width: var(--report-icon-size);
    }
    .lh-tools__button {
      width: var(--report-icon-size);
      min-width: 24px;
      height: var(--report-icon-size);
      cursor: pointer;
      margin-right: 5px;
      /* This is actually a button element, but we want to style it like a transparent div. */
      display: flex;
      background: none;
      color: inherit;
      border: none;
      padding: 0;
      font: inherit;
    }
    .lh-tools__button svg {
      fill: var(--tools-icon-color);
    }
    .lh-dark .lh-tools__button svg {
      filter: invert(1);
    }
    .lh-tools__button.lh-active + .lh-tools__dropdown {
      opacity: 1;
      clip: rect(-1px, 194px, 270px, -3px);
      visibility: visible;
    }
    .lh-tools__dropdown {
      position: absolute;
      background-color: var(--report-background-color);
      border: 1px solid var(--report-border-color);
      border-radius: 3px;
      padding: calc(var(--default-padding) / 2) 0;
      cursor: pointer;
      top: 36px;
      right: 0;
      box-shadow: 1px 1px 3px #ccc;
      min-width: 125px;
      clip: rect(0, 164px, 0, 0);
      visibility: hidden;
      opacity: 0;
      transition: all 200ms cubic-bezier(0,0,0.2,1);
    }
    .lh-tools__dropdown a {
      color: currentColor;
      text-decoration: none;
      white-space: nowrap;
      padding: 0 6px;
      line-height: 2;
    }
    .lh-tools__dropdown a:hover,
    .lh-tools__dropdown a:focus {
      background-color: var(--color-gray-200);
      outline: none;
    }
    /* save-gist option hidden in report. */
    .lh-tools__dropdown a[data-action='save-gist'] {
      display: none;
    }

    .lh-locale-selector {
      width: 100%;
      color: var(--report-text-color);
      background-color: var(--locale-selector-background-color);
      padding: 2px;
    }
    .lh-tools-locale {
      display: flex;
      align-items: center;
      flex-direction: row-reverse;
    }
    .lh-tools-locale__selector-wrapper {
      transition: opacity 0.15s;
      opacity: 0;
      max-width: 200px;
    }
    .lh-button.lh-tool-locale__button {
      height: var(--topbar-height);
      color: var(--tools-icon-color);
      padding: calc(var(--default-padding) / 2);
    }
    .lh-tool-locale__button.lh-active + .lh-tools-locale__selector-wrapper {
      opacity: 1;
      clip: rect(-1px, 255px, 242px, -3px);
      visibility: visible;
      margin: 0 4px;
    }

    /**
    * This media query is a temporary fallback for browsers that do not support \`@container query\`.
    * TODO: remove this media query when \`@container query\` is fully supported by browsers
    * See https://github.com/GoogleChrome/lighthouse/pull/16332
    */
    @media screen and (max-width: 964px) {
      .lh-tools__dropdown {
        right: 0;
        left: initial;
      }
    }

    @container lh-container (max-width: 964px) {
      .lh-tools__dropdown {
        right: 0;
        left: initial;
      }
    }

    @media print {
      .lh-topbar {
        position: static;
        margin-left: 0;
      }

      .lh-tools,
      .lh-tools__dropdown {
        display: none;
      }
    }
  `), e.append(t);
  let n = r5.createElement("div", "lh-topbar"), o = r5.createElementNS("http://www.w3.org/2000/svg", "svg", "lh-topbar__logo");
  o.setAttribute("role", "img"), o.setAttribute("title", "Lighthouse logo"), o.setAttribute("fill", "none"), o.setAttribute("xmlns", "http://www.w3.org/2000/svg"), o.setAttribute("viewBox", "0 0 48 48");
  let i = r5.createElementNS("http://www.w3.org/2000/svg", "path", "lh-topbar__logo-body");
  i.setAttribute("d", "m14 7 10-7 10 7v10h5v7h-5l5 24H9l5-24H9v-7h5V7Z"), i.setAttribute("fill", "#F63");
  let a = r5.createElementNS("http://www.w3.org/2000/svg", "path", "lh-topbar__logo-stripes");
  a.setAttribute("d", "M31.561 24H14l-1.689 8.105L31.561 24ZM18.983 48H9l1.022-4.907L35.723 32.27l1.663 7.98L18.983 48Z"), a.setAttribute("fill", "#FFA385");
  let l = r5.createElementNS("http://www.w3.org/2000/svg", "path", "lh-topbar__logo-lamp");
  l.setAttribute("fill", "#FF3"), l.setAttribute("d", "M20.5 10h7v7h-7z");
  let s = r5.createElementNS("http://www.w3.org/2000/svg", "g", "lh-topbar__logo-frost");
  s.setAttribute("aria-hidden", "true");
  let c = r5.createElementNS("http://www.w3.org/2000/svg", "path", "lh-topbar__logo-icicles");
  c.setAttribute("d", "M9.5 24 L11.5 31.5 L13.5 24 Z M14.5 24 L16 28.5 L17.5 24 Z M30.5 24 L32 28.5 L33.5 24 Z M34.5 24 L36.5 32 L38.5 24 Z");
  let d = r5.createElementNS("http://www.w3.org/2000/svg", "path", "lh-topbar__logo-snow");
  d.setAttribute("d", "M12.5 8.5 C12.5 6.8 14 5.5 16 4.2 L24 0.5 L32 4.2 C34 5.5 35.5 6.8 35.5 8.5 C34 9.4 32 8.2 30.5 8.8 C28.5 9.5 26.5 7.8 24 8.2 C21.5 8.6 19.5 9.5 17.5 8.8 C16 8.2 14 9.4 12.5 8.5 Z M8.5 18.2 C8.5 16.4 10 15.6 12 15.8 C13.2 15.9 14.5 16.6 14.5 18.2 Z M33.5 18.2 C33.5 16.6 34.8 15.9 36 15.8 C38 15.6 39.5 16.4 39.5 18.2 Z M6 47.5 C9 44 13 44 16 47.5 Z M32 47.5 C35 44 39 44 42 47.5 Z");
  let p = r5.createElementNS("http://www.w3.org/2000/svg", "circle", "lh-topbar__logo-flake");
  p.setAttribute("cx", "7"), p.setAttribute("cy", "4"), p.setAttribute("r", "1.8");
  let h = r5.createElementNS("http://www.w3.org/2000/svg", "circle", "lh-topbar__logo-flake");
  h.setAttribute("cx", "18"), h.setAttribute("cy", "2"), h.setAttribute("r", "1.5");
  let g = r5.createElementNS("http://www.w3.org/2000/svg", "circle", "lh-topbar__logo-flake");
  g.setAttribute("cx", "30"), g.setAttribute("cy", "3"), g.setAttribute("r", "1.8");
  let _ = r5.createElementNS("http://www.w3.org/2000/svg", "circle", "lh-topbar__logo-flake");
  _.setAttribute("cx", "41"), _.setAttribute("cy", "5"), _.setAttribute("r", "1.6");
  let w = r5.createElementNS("http://www.w3.org/2000/svg", "circle", "lh-topbar__logo-flake");
  w.setAttribute("cx", "24"), w.setAttribute("cy", "1"), w.setAttribute("r", "1.4"), s.append(" ", c, " ", d, " ", p, " ", h, " ", g, " ", _, " ", w, " "), o.append(" ", i, " ", a, " ", l, " ", s, " ");
  let f = r5.createElement("a", "lh-topbar__url");
  f.setAttribute("href", ""), f.setAttribute("target", "_blank"), f.setAttribute("rel", "noopener");
  let u = r5.createElement("div", "lh-tools"), v = r5.createElement("div", "lh-tools-locale lh-hidden"), b = r5.createElement("button", "lh-button lh-tool-locale__button");
  b.setAttribute("id", "lh-button__swap-locales"), b.setAttribute("title", "Show Language Picker"), b.setAttribute("aria-label", "Toggle language picker"), b.setAttribute("aria-haspopup", "menu"), b.setAttribute("aria-expanded", "false"), b.setAttribute("aria-controls", "lh-tools-locale__selector-wrapper");
  let x = r5.createElementNS("http://www.w3.org/2000/svg", "svg");
  x.setAttribute("width", "20px"), x.setAttribute("height", "20px"), x.setAttribute("viewBox", "0 0 24 24"), x.setAttribute("fill", "currentColor");
  let M = r5.createElementNS("http://www.w3.org/2000/svg", "path");
  M.setAttribute("d", "M0 0h24v24H0V0z"), M.setAttribute("fill", "none");
  let I = r5.createElementNS("http://www.w3.org/2000/svg", "path");
  I.setAttribute("d", "M12.87 15.07l-2.54-2.51.03-.03c1.74-1.94 2.98-4.17 3.71-6.53H17V4h-7V2H8v2H1v1.99h11.17C11.5 7.92 10.44 9.75 9 11.35 8.07 10.32 7.3 9.19 6.69 8h-2c.73 1.63 1.73 3.17 2.98 4.56l-5.09 5.02L4 19l5-5 3.11 3.11.76-2.04zM18.5 10h-2L12 22h2l1.12-3h4.75L21 22h2l-4.5-12zm-2.62 7l1.62-4.33L19.12 17h-3.24z"), x.append(M, I), b.append(" ", x, " ");
  let T = r5.createElement("div", "lh-tools-locale__selector-wrapper");
  T.setAttribute("id", "lh-tools-locale__selector-wrapper"), T.setAttribute("role", "menu"), T.setAttribute("aria-labelledby", "lh-button__swap-locales"), T.setAttribute("aria-hidden", "true"), T.append(" ", " "), v.append(" ", b, " ", T, " ");
  let z = r5.createElement("button", "lh-tools__button");
  z.setAttribute("id", "lh-tools-button"), z.setAttribute("title", "Tools menu"), z.setAttribute("aria-label", "Toggle report tools menu"), z.setAttribute("aria-haspopup", "menu"), z.setAttribute("aria-expanded", "false"), z.setAttribute("aria-controls", "lh-tools-dropdown");
  let B = r5.createElementNS("http://www.w3.org/2000/svg", "svg");
  B.setAttribute("width", "100%"), B.setAttribute("height", "100%"), B.setAttribute("viewBox", "0 0 24 24");
  let j = r5.createElementNS("http://www.w3.org/2000/svg", "path");
  j.setAttribute("d", "M0 0h24v24H0z"), j.setAttribute("fill", "none");
  let Z = r5.createElementNS("http://www.w3.org/2000/svg", "path");
  Z.setAttribute("d", "M12 8c1.1 0 2-.9 2-2s-.9-2-2-2-2 .9-2 2 .9 2 2 2zm0 2c-1.1 0-2 .9-2 2s.9 2 2 2 2-.9 2-2-.9-2-2-2zm0 6c-1.1 0-2 .9-2 2s.9 2 2 2 2-.9 2-2-.9-2-2-2z"), B.append(" ", j, " ", Z, " "), z.append(" ", B, " ");
  let N = r5.createElement("div", "lh-tools__dropdown");
  N.setAttribute("id", "lh-tools-dropdown"), N.setAttribute("role", "menu"), N.setAttribute("aria-labelledby", "lh-tools-button");
  let H = r5.createElement("a", "lh-report-icon lh-report-icon--print");
  H.setAttribute("role", "menuitem"), H.setAttribute("tabindex", "-1"), H.setAttribute("href", "#"), H.setAttribute("data-i18n", "dropdownPrintSummary"), H.setAttribute("data-action", "print-summary");
  let V = r5.createElement("a", "lh-report-icon lh-report-icon--print");
  V.setAttribute("role", "menuitem"), V.setAttribute("tabindex", "-1"), V.setAttribute("href", "#"), V.setAttribute("data-i18n", "dropdownPrintExpanded"), V.setAttribute("data-action", "print-expanded");
  let y = r5.createElement("a", "lh-report-icon lh-report-icon--copy");
  y.setAttribute("role", "menuitem"), y.setAttribute("tabindex", "-1"), y.setAttribute("href", "#"), y.setAttribute("data-i18n", "dropdownCopyJSON"), y.setAttribute("data-action", "copy");
  let k = r5.createElement("a", "lh-report-icon lh-report-icon--download lh-hidden");
  k.setAttribute("role", "menuitem"), k.setAttribute("tabindex", "-1"), k.setAttribute("href", "#"), k.setAttribute("data-i18n", "dropdownSaveHTML"), k.setAttribute("data-action", "save-html");
  let L = r5.createElement("a", "lh-report-icon lh-report-icon--download");
  L.setAttribute("role", "menuitem"), L.setAttribute("tabindex", "-1"), L.setAttribute("href", "#"), L.setAttribute("data-i18n", "dropdownSaveJSON"), L.setAttribute("data-action", "save-json");
  let A = r5.createElement("a", "lh-report-icon lh-report-icon--open");
  A.setAttribute("role", "menuitem"), A.setAttribute("tabindex", "-1"), A.setAttribute("href", "#"), A.setAttribute("data-i18n", "dropdownViewer"), A.setAttribute("data-action", "open-viewer");
  let C = r5.createElement("a", "lh-report-icon lh-report-icon--open");
  C.setAttribute("role", "menuitem"), C.setAttribute("tabindex", "-1"), C.setAttribute("href", "#"), C.setAttribute("data-i18n", "dropdownSaveGist"), C.setAttribute("data-action", "save-gist");
  let P = r5.createElement("a", "lh-report-icon lh-report-icon--open lh-hidden");
  P.setAttribute("role", "menuitem"), P.setAttribute("tabindex", "-1"), P.setAttribute("href", "#"), P.setAttribute("data-i18n", "dropdownViewUnthrottledTrace"), P.setAttribute("data-action", "view-unthrottled-trace");
  let F = r5.createElement("a", "lh-report-icon lh-report-icon--dark");
  return F.setAttribute("role", "menuitem"), F.setAttribute("tabindex", "-1"), F.setAttribute("href", "#"), F.setAttribute("data-i18n", "dropdownDarkTheme"), F.setAttribute("data-action", "toggle-dark"), N.append(" ", H, " ", V, " ", y, " ", " ", k, " ", L, " ", A, " ", C, " ", " ", P, " ", F, " "), u.append(" ", v, " ", z, " ", N, " "), n.append(" ", " ", o, " ", f, " ", u, " "), e.append(n), e;
}
function dt(r5) {
  let e = r5.createFragment(), t = r5.createElement("div", "lh-warnings lh-warnings--toplevel"), n = r5.createElement("p", "lh-warnings__msg"), o = r5.createElement("ul");
  return t.append(" ", n, " ", o, " "), e.append(t), e;
}
function ve(r5, e) {
  switch (e) {
    case "3pFilter":
      return Ve(r5);
    case "audit":
      return Ge(r5);
    case "categoryHeader":
      return Be(r5);
    case "chevron":
      return qe(r5);
    case "clump":
      return je(r5);
    case "crc":
      return We(r5);
    case "crcChain":
      return Ke(r5);
    case "elementScreenshot":
      return Ze(r5);
    case "explodeyGauge":
      return Je(r5);
    case "footer":
      return Qe(r5);
    case "fraction":
      return Xe(r5);
    case "gauge":
      return Ye(r5);
    case "heading":
      return et(r5);
    case "metric":
      return tt(r5);
    case "scorescale":
      return nt(r5);
    case "scoresWrapper":
      return rt(r5);
    case "snippet":
      return ot(r5);
    case "snippetContent":
      return it(r5);
    case "snippetHeader":
      return at(r5);
    case "snippetLine":
      return lt(r5);
    case "styles":
      return st(r5);
    case "topbar":
      return ct(r5);
    case "warningsToplevel":
      return dt(r5);
  }
  throw new Error("unexpected component: " + e);
}
var X = class {
  constructor(e, t) {
    this._document = e, this._lighthouseChannel = "unknown", this._componentCache = /* @__PURE__ */ new Map(), this.rootEl = t;
  }
  createElement(e, t) {
    let n = this._document.createElement(e);
    if (t) for (let o of t.split(/\s+/)) o && n.classList.add(o);
    return n;
  }
  createElementNS(e, t, n) {
    let o = this._document.createElementNS(e, t);
    if (n) for (let i of n.split(/\s+/)) i && o.classList.add(i);
    return o;
  }
  createSVGElement(e, t) {
    return this._document.createElementNS("http://www.w3.org/2000/svg", e, t);
  }
  createFragment() {
    return this._document.createDocumentFragment();
  }
  createTextNode(e) {
    return this._document.createTextNode(e);
  }
  createChildOf(e, t, n) {
    let o = this.createElement(t, n);
    return e.append(o), o;
  }
  createComponent(e) {
    let t = this._componentCache.get(e);
    if (t) {
      let o = t.cloneNode(true);
      return this.findAll("style", o).forEach((i) => i.remove()), o;
    }
    return t = ve(this, e), this._componentCache.set(e, t), t.cloneNode(true);
  }
  clearComponentCache() {
    this._componentCache.clear();
  }
  convertMarkdownLinkSnippets(e, t = {}) {
    let n = this.createElement("span");
    for (let o of S.splitMarkdownLink(e)) {
      let i = o.text.includes("`") ? this.convertMarkdownCodeSnippets(o.text) : o.text;
      if (!o.isLink) {
        n.append(i);
        continue;
      }
      let a = new URL(o.linkHref);
      (["https://developers.google.com", "https://web.dev", "https://developer.chrome.com"].includes(a.origin) || t.alwaysAppendUtmSource) && (a.searchParams.set("utm_source", "lighthouse"), a.searchParams.set("utm_medium", this._lighthouseChannel));
      let s = this.createElement("a");
      s.rel = "noopener", s.target = "_blank", s.append(i), this.safelySetHref(s, a.href), n.append(s);
    }
    return n;
  }
  safelySetHref(e, t) {
    if (t = t || "", t.startsWith("#")) {
      e.href = t;
      return;
    }
    let n = ["https:", "http:"], o;
    try {
      o = new URL(t);
    } catch {
    }
    o && n.includes(o.protocol) ? e.href = o.href : e.removeAttribute("href");
  }
  safelySetBlobHref(e, t) {
    if (t.type !== "text/html" && t.type !== "application/json") throw new Error("Unsupported blob type");
    let n = URL.createObjectURL(t);
    e.href = n;
  }
  safelySetImageSrc(e, t) {
    if (t = t || "", t.startsWith("data:image/")) {
      e.src = t;
      return;
    }
    let n = ["https:", "http:"], o;
    try {
      o = new URL(t);
    } catch {
    }
    o && n.includes(o.protocol) ? e.src = o.href : e.removeAttribute("src");
  }
  convertMarkdownCodeSnippets(e) {
    let t = this.createElement("span");
    for (let n of S.splitMarkdownCodeSpans(e)) if (n.isCode) {
      let o = this.createElement("code");
      o.textContent = n.text, t.append(o);
    } else t.append(this._document.createTextNode(n.text));
    return t;
  }
  setLighthouseChannel(e) {
    this._lighthouseChannel = e;
  }
  document() {
    return this._document;
  }
  isDevTools() {
    return !!this._document.querySelector(".lh-devtools");
  }
  find(e, t = this.rootEl ?? this._document) {
    let n = this.maybeFind(e, t);
    if (n === null) throw new Error(`query ${e} not found`);
    return n;
  }
  maybeFind(e, t = this.rootEl ?? this._document) {
    return t.querySelector(e);
  }
  findAll(e, t) {
    return Array.from(t.querySelectorAll(e));
  }
  fireEventOn(e, t = this._document, n) {
    let o = new CustomEvent(e, n ? { detail: n } : void 0);
    t.dispatchEvent(o);
  }
  saveFile(e, t) {
    let n = this.createElement("a");
    n.download = t, this.safelySetBlobHref(n, e), this._document.body.append(n), n.click(), this._document.body.removeChild(n), setTimeout(() => URL.revokeObjectURL(n.href), 500);
  }
};
var _e = 0;
var m = class r2 {
  static i18n = null;
  static strings = {};
  static reportJson = null;
  static apply(e) {
    r2.strings = { ...we, ...e.providedStrings }, r2.i18n = e.i18n, r2.reportJson = e.reportJson;
  }
  static getUniqueSuffix() {
    return _e++;
  }
  static resetUniqueSuffix() {
    _e = 0;
  }
};
var ye = "data:image/jpeg;base64,";
function xe(r5) {
  r5.configSettings.locale || (r5.configSettings.locale = "en"), r5.configSettings.formFactor || (r5.configSettings.formFactor = r5.configSettings.emulatedFormFactor), r5.finalDisplayedUrl = S.getFinalDisplayedUrl(r5), r5.mainDocumentUrl = S.getMainDocumentUrl(r5);
  for (let n of Object.values(r5.audits)) if ((n.scoreDisplayMode === "not_applicable" || n.scoreDisplayMode === "not-applicable") && (n.scoreDisplayMode = "notApplicable"), n.scoreDisplayMode === "informative" && (n.score = 1), n.details) {
    if ((n.details.type === void 0 || n.details.type === "diagnostic") && (n.details.type = "debugdata"), n.details.type === "filmstrip") for (let o of n.details.items) o.data.startsWith(ye) || (o.data = ye + o.data);
    if (n.details.type === "table") for (let o of n.details.headings) {
      let { itemType: i, text: a } = o;
      i !== void 0 && (o.valueType = i, delete o.itemType), a !== void 0 && (o.label = a, delete o.text);
      let l = o.subItemsHeading?.itemType;
      o.subItemsHeading && l !== void 0 && (o.subItemsHeading.valueType = l, delete o.subItemsHeading.itemType);
    }
    if (n.id === "third-party-summary" && (n.details.type === "opportunity" || n.details.type === "table")) {
      let { headings: o, items: i } = n.details;
      if (o[0].valueType === "link") {
        o[0].valueType = "text";
        for (let a of i) typeof a.entity == "object" && a.entity.type === "link" && (a.entity = a.entity.text);
        n.details.isEntityGrouped = true;
      }
    }
  }
  let [e] = r5.lighthouseVersion.split(".").map(Number), t = r5.categories.performance;
  if (t) {
    if (e < 9) {
      r5.categoryGroups || (r5.categoryGroups = {}), r5.categoryGroups.hidden = { title: "" };
      for (let n of t.auditRefs) n.group ? n.group === "load-opportunities" && (n.group = "diagnostics") : n.group = "hidden";
    } else if (e < 12) for (let n of t.auditRefs) n.group || (n.group = "diagnostics");
  }
  if (e < 12 && t) {
    let n = /* @__PURE__ */ new Map();
    for (let o of t.auditRefs) {
      let i = o.relevantAudits;
      if (!(!i || !o.acronym)) for (let a of i) {
        let l = n.get(a) || [];
        l.push(o.acronym), n.set(a, l);
      }
    }
    for (let [o, i] of n) {
      if (!i.length) continue;
      let a = r5.audits[o];
      if (a && !a.metricSavings) {
        a.metricSavings = {};
        for (let l of i) a.metricSavings[l] = 0;
      }
    }
  }
  if (r5.environment || (r5.environment = { benchmarkIndex: 0, networkUserAgent: r5.userAgent, hostUserAgent: r5.userAgent }), r5.configSettings.screenEmulation || (r5.configSettings.screenEmulation = { width: -1, height: -1, deviceScaleFactor: -1, mobile: /mobile/i.test(r5.environment.hostUserAgent), disabled: false }), r5.i18n || (r5.i18n = {}), r5.audits["full-page-screenshot"]) {
    let n = r5.audits["full-page-screenshot"].details;
    n ? r5.fullPageScreenshot = { screenshot: n.screenshot, nodes: n.nodes } : r5.fullPageScreenshot = null, delete r5.audits["full-page-screenshot"];
  }
}
var $ = S.RATINGS;
var E = class r3 {
  static prepareReportResult(e) {
    let t = JSON.parse(JSON.stringify(e));
    xe(t);
    for (let o of Object.values(t.audits)) o.details && (o.details.type === "opportunity" || o.details.type === "table") && !o.details.isEntityGrouped && t.entities && r3.classifyEntities(t.entities, o.details);
    if (typeof t.categories != "object") throw new Error("No categories provided.");
    let n = /* @__PURE__ */ new Map();
    for (let o of Object.values(t.categories)) o.auditRefs.forEach((i) => {
      i.acronym && n.set(i.acronym, i);
    }), o.auditRefs.forEach((i) => {
      let a = t.audits[i.id];
      i.result = a;
      let l = Object.keys(i.result.metricSavings || {});
      if (l.length) {
        i.relevantMetrics = [];
        for (let s of l) {
          let c = n.get(s);
          c && i.relevantMetrics.push(c);
        }
      }
      if (t.stackPacks) {
        let s = [i.id, ...i.result.replacesAudits ?? []];
        t.stackPacks.forEach((c) => {
          let d = s.find((p) => c.descriptions[p]);
          d && c.descriptions[d] && (i.stackPacks = i.stackPacks || [], i.stackPacks.push({ title: c.title, iconDataURL: c.iconDataURL, description: c.descriptions[d] }));
        });
      }
    });
    return t;
  }
  static getUrlLocatorFn(e) {
    let t = e.find((o) => o.valueType === "url")?.key;
    if (t && typeof t == "string") return (o) => {
      let i = o[t];
      if (typeof i == "string") return i;
    };
    let n = e.find((o) => o.valueType === "source-location")?.key;
    if (n) return (o) => {
      let i = o[n];
      if (typeof i == "object" && i.type === "source-location") return i.url;
    };
  }
  static classifyEntities(e, t) {
    let { items: n, headings: o } = t;
    if (!n.length || n.some((a) => a.entity)) return;
    let i = r3.getUrlLocatorFn(o);
    if (i) for (let a of n) {
      let l = i(a);
      if (!l) continue;
      let s = "";
      try {
        s = S.parseURL(l).origin;
      } catch {
      }
      if (!s) continue;
      let c = e.find((d) => d.origins.includes(s));
      c && (a.entity = c.name);
    }
  }
  static getTableItemSortComparator(e) {
    return (t, n) => {
      for (let o of e) {
        let i = t[o], a = n[o];
        if ((typeof i != typeof a || !["number", "string"].includes(typeof i)) && console.warn(`Warning: Attempting to sort unsupported value type: ${o}.`), typeof i == "number" && typeof a == "number" && i !== a) return a - i;
        if (typeof i == "string" && typeof a == "string" && i !== a) return i.localeCompare(a);
      }
      return 0;
    };
  }
  static getEmulationDescriptions(e) {
    let t, n, o, i = e.throttling, a = m.i18n, l = m.strings;
    switch (e.throttlingMethod) {
      case "provided":
        o = n = t = l.throttlingProvided;
        break;
      case "devtools": {
        let { cpuSlowdownMultiplier: h, requestLatencyMs: g } = i;
        t = `${a.formatNumber(h)}x slowdown (DevTools)`, n = `${a.formatMilliseconds(g)} HTTP RTT, ${a.formatKbps(i.downloadThroughputKbps)} down, ${a.formatKbps(i.uploadThroughputKbps)} up (DevTools)`, o = g === 150 * 3.75 && i.downloadThroughputKbps === 1.6 * 1024 * 0.9 && i.uploadThroughputKbps === 750 * 0.9 ? l.runtimeSlow4g : l.runtimeCustom;
        break;
      }
      case "simulate": {
        let { cpuSlowdownMultiplier: h, rttMs: g, throughputKbps: _ } = i;
        t = `${a.formatNumber(h)}x slowdown (Simulated)`, n = `${a.formatMilliseconds(g)} TCP RTT, ${a.formatKbps(_)} throughput (Simulated)`, o = g === 150 && _ === 1.6 * 1024 ? l.runtimeSlow4g : l.runtimeCustom;
        break;
      }
      default:
        o = t = n = l.runtimeUnknown;
    }
    let s = e.channel === "devtools" ? false : e.screenEmulation.disabled, c = e.channel === "devtools" ? e.formFactor === "mobile" : e.screenEmulation.mobile, d = l.runtimeMobileEmulation;
    s ? d = l.runtimeNoEmulation : c || (d = l.runtimeDesktopEmulation);
    let p = s ? void 0 : `${e.screenEmulation.width}x${e.screenEmulation.height}, DPR ${e.screenEmulation.deviceScaleFactor}`;
    return { deviceEmulation: d, screenEmulation: p, cpuThrottling: t, networkThrottling: n, summary: o };
  }
  static showAsPassed(e) {
    switch (e.scoreDisplayMode) {
      case "manual":
      case "notApplicable":
        return true;
      case "error":
      case "informative":
        return false;
      default:
        return Number(e.score) >= $.PASS.minScore;
    }
  }
  static calculateRating(e, t) {
    if (t === "manual" || t === "notApplicable") return $.PASS.label;
    if (t === "error") return $.ERROR.label;
    if (e === null) return $.FAIL.label;
    let n = $.FAIL.label;
    return e >= $.PASS.minScore ? n = $.PASS.label : e >= $.AVERAGE.minScore && (n = $.AVERAGE.label), n;
  }
  static calculateCategoryFraction(e) {
    let t = 0, n = 0, o = 0, i = 0;
    for (let a of e.auditRefs) {
      let l = r3.showAsPassed(a.result);
      if (!(a.group === "hidden" || a.result.scoreDisplayMode === "manual" || a.result.scoreDisplayMode === "notApplicable")) {
        if (a.result.scoreDisplayMode === "informative") {
          l || ++o;
          continue;
        }
        ++t, i += a.weight, l && n++;
      }
    }
    return { numPassed: n, numPassableAudits: t, numInformative: o, totalWeight: i };
  }
  static isPluginCategory(e) {
    return S.isPluginCategory(e);
  }
  static shouldDisplayAsFraction(e, t) {
    return e === "timespan" || e === "snapshot" || t?.categoryScoreDisplayMode === "fraction";
  }
};
var we = { varianceDisclaimer: "Values are estimated and may vary. The [performance score is calculated](https://developer.chrome.com/docs/lighthouse/performance/performance-scoring/) directly from these metrics.", calculatorLink: "See calculator.", showRelevantAudits: "Show audits relevant to:", opportunityResourceColumnLabel: "Opportunity", opportunitySavingsColumnLabel: "Estimated Savings", errorMissingAuditInfo: "Report error: no audit information", errorLabel: "Error!", warningHeader: "Warnings: ", warningAuditsGroupTitle: "Passed audits but with warnings", passedAuditsGroupTitle: "Passed audits", notApplicableAuditsGroupTitle: "Not applicable", manualAuditsGroupTitle: "Additional items to manually check", toplevelWarningsMessage: "There were issues affecting this run of Lighthouse:", crcInitialNavigation: "Initial Navigation", crcLongestDurationLabel: "Maximum critical path latency:", snippetExpandButtonLabel: "Expand snippet", snippetCollapseButtonLabel: "Collapse snippet", lsPerformanceCategoryDescription: "[Lighthouse](https://developers.google.com/web/tools/lighthouse/) analysis of the current page on an emulated mobile network. Values are estimated and may vary.", labDataTitle: "Lab Data", thirdPartyResourcesLabel: "Show 3rd-party resources", viewTreemapLabel: "View Treemap", viewTraceLabel: "View Trace", dropdownPrintSummary: "Print Summary", dropdownPrintExpanded: "Print Expanded", dropdownCopyJSON: "Copy JSON", dropdownSaveHTML: "Save as HTML", dropdownSaveJSON: "Save as JSON", dropdownViewer: "Open in Viewer", dropdownSaveGist: "Save as Gist", dropdownDarkTheme: "Toggle Dark Theme", dropdownViewUnthrottledTrace: "View Unthrottled Trace", runtimeSettingsDevice: "Device", runtimeSettingsNetworkThrottling: "Network throttling", runtimeSettingsCPUThrottling: "CPU throttling", runtimeSettingsUANetwork: "User agent (network)", runtimeSettingsBenchmark: "Unthrottled CPU/Memory Power", runtimeSettingsAxeVersion: "Axe version", runtimeSettingsArdVersion: "ARD version", runtimeSettingsScreenEmulation: "Screen emulation", footerIssue: "File an issue", runtimeNoEmulation: "No emulation", runtimeMobileEmulation: "Emulated Moto G Power", runtimeDesktopEmulation: "Emulated Desktop", runtimeUnknown: "Unknown", runtimeSingleLoad: "Single page session", runtimeAnalysisWindow: "Initial page load", runtimeAnalysisWindowTimespan: "User interactions timespan", runtimeAnalysisWindowSnapshot: "Point-in-time snapshot", runtimeSingleLoadTooltip: "This data is taken from a single page session, as opposed to field data summarizing many sessions.", throttlingProvided: "Provided by environment", show: "Show", hide: "Hide", expandView: "Expand view", collapseView: "Collapse view", runtimeSlow4g: "Slow 4G throttling", runtimeCustom: "Custom throttling", firstPartyChipLabel: "1st party", openInANewTabTooltip: "Open in a new tab", unattributable: "Unattributable", unscoredLabel: "Unscored", unscoredTitle: "This audit does not contribute to the overall category score." };
var q = class {
  constructor(e, t) {
    this.dom = e, this.detailsRenderer = t;
  }
  get _clumpTitles() {
    return { warning: m.strings.warningAuditsGroupTitle, manual: m.strings.manualAuditsGroupTitle, passed: m.strings.passedAuditsGroupTitle, notApplicable: m.strings.notApplicableAuditsGroupTitle };
  }
  renderAudit(e) {
    let t = m.strings, n = this.dom.createComponent("audit"), o = this.dom.find("div.lh-audit", n);
    o.id = e.result.id;
    let i = e.result.scoreDisplayMode;
    e.result.displayValue && (this.dom.find(".lh-audit__display-text", o).textContent = e.result.displayValue);
    let a = this.dom.find(".lh-audit__title", o);
    a.append(this.dom.convertMarkdownCodeSnippets(e.result.title));
    let l = this.dom.find(".lh-audit__description", o);
    l.append(this.dom.convertMarkdownLinkSnippets(e.result.description));
    for (let h of e.relevantMetrics || []) {
      let g = this.dom.createChildOf(l, "span", "lh-audit__adorn");
      g.title = `Relevant to ${h.result.title}`, g.textContent = h.acronym || h.id;
    }
    if (e.weight === 0) {
      let h = this.dom.createChildOf(l, "span", "lh-audit__adorn");
      h.title = m.strings.unscoredTitle, h.textContent = m.strings.unscoredLabel;
    }
    e.stackPacks && e.stackPacks.forEach((h) => {
      let g = this.dom.createElement("img", "lh-audit__stackpack__img");
      this.dom.safelySetImageSrc(g, h.iconDataURL), g.alt = h.title;
      let _ = this.dom.convertMarkdownLinkSnippets(h.description, { alwaysAppendUtmSource: true }), w = this.dom.createElement("div", "lh-audit__stackpack");
      w.append(g, _), this.dom.find(".lh-audit__stackpacks", o).append(w);
    });
    let s = this.dom.find("details", o);
    if (e.result.details) {
      let h = this.detailsRenderer.render(e.result.details);
      h && (h.classList.add("lh-details"), s.append(h));
    }
    if (this.dom.find(".lh-chevron-container", o).append(this._createChevron()), this._setRatingClass(o, e.result.score, i), e.result.scoreDisplayMode === "error") {
      o.classList.add("lh-audit--error");
      let h = this.dom.find(".lh-audit__display-text", o);
      h.textContent = t.errorLabel, h.classList.add("lh-tooltip-boundary");
      let g = this.dom.createChildOf(h, "div", "lh-tooltip lh-tooltip--error");
      g.textContent = e.result.errorMessage || t.errorMissingAuditInfo;
    } else if (e.result.explanation) {
      let h = this.dom.createChildOf(a, "div", "lh-audit-explanation");
      h.textContent = e.result.explanation;
    }
    let c = e.result.warnings;
    if (!c || c.length === 0) return o;
    let d = this.dom.find("summary", s), p = this.dom.createChildOf(d, "div", "lh-warnings");
    if (this.dom.createChildOf(p, "span").textContent = t.warningHeader, c.length === 1) p.append(this.dom.createTextNode(c.join("")));
    else {
      let h = this.dom.createChildOf(p, "ul");
      for (let g of c) {
        let _ = this.dom.createChildOf(h, "li");
        _.textContent = g;
      }
    }
    return o;
  }
  injectFinalScreenshot(e, t, n) {
    let o = t["final-screenshot"];
    if (!o || o.scoreDisplayMode === "error" || !o.details || o.details.type !== "screenshot") return null;
    let i = this.dom.createElement("img", "lh-final-ss-image"), a = o.details.data;
    this.dom.safelySetImageSrc(i, a), i.alt = o.title;
    let l = this.dom.find(".lh-category .lh-category-header", e), s = this.dom.createElement("div", "lh-category-headercol"), c = this.dom.createElement("div", "lh-category-headercol lh-category-headercol--separator"), d = this.dom.createElement("div", "lh-category-headercol");
    s.append(...l.childNodes), s.append(n), d.append(i), l.append(s, c, d), l.classList.add("lh-category-header__finalscreenshot");
  }
  _createChevron() {
    let e = this.dom.createComponent("chevron");
    return this.dom.find("svg.lh-chevron", e);
  }
  _setRatingClass(e, t, n) {
    let o = E.calculateRating(t, n);
    return e.classList.add(`lh-audit--${n.toLowerCase()}`), n !== "informative" && e.classList.add(`lh-audit--${o}`), e;
  }
  renderCategoryHeader(e, t, n) {
    let o = this.dom.createComponent("categoryHeader"), i = this.dom.find(".lh-score__gauge", o), a = this.renderCategoryScore(e, t, n);
    if (i.append(a), e.description) {
      let l = this.dom.convertMarkdownLinkSnippets(e.description);
      this.dom.find(".lh-category-header__description", o).append(l);
    }
    return o;
  }
  renderAuditGroup(e) {
    let t = this.dom.createElement("div", "lh-audit-group"), n = this.dom.createElement("div", "lh-audit-group__header");
    this.dom.createChildOf(n, "span", "lh-audit-group__title").textContent = e.title, t.append(n);
    let o = null;
    return e.description && (o = this.dom.convertMarkdownLinkSnippets(e.description), o.classList.add("lh-audit-group__description", "lh-audit-group__footer"), t.append(o)), [t, o];
  }
  _renderGroupedAudits(e, t) {
    let n = /* @__PURE__ */ new Map(), o = "NotAGroup";
    n.set(o, []);
    for (let c of e) {
      let d = c.group || o, p = n.get(d) || [];
      p.push(c), n.set(d, p);
    }
    let i = Object.keys(t), a = (c) => c === o ? -1 : i.indexOf(c), l = [...n].sort(([c], [d]) => a(c) - a(d)), s = [];
    for (let [c, d] of l) {
      if (c === o) {
        for (let _ of d) s.push(this.renderAudit(_));
        continue;
      }
      let p = t[c], [h, g] = this.renderAuditGroup(p);
      for (let _ of d) h.insertBefore(this.renderAudit(_), g);
      h.classList.add(`lh-audit-group--${c}`), s.push(h);
    }
    return s;
  }
  renderUnexpandableClump(e, t) {
    let n = this.dom.createElement("div");
    return this._renderGroupedAudits(e, t).forEach((i) => n.append(i)), n;
  }
  renderClump(e, { auditRefsOrEls: t, description: n, openByDefault: o }) {
    let i = this.dom.createComponent("clump"), a = this.dom.find(".lh-clump", i);
    o && a.setAttribute("open", "");
    let l = this.dom.find(".lh-audit-group__header", a), s = this._clumpTitles[e];
    this.dom.find(".lh-audit-group__title", l).textContent = s;
    let c = this.dom.find(".lh-audit-group__itemcount", a);
    c.textContent = `(${t.length})`;
    let d = t.map((h) => h instanceof HTMLElement ? h : this.renderAudit(h));
    a.append(...d);
    let p = this.dom.find(".lh-audit-group", i);
    if (n) {
      let h = this.dom.convertMarkdownLinkSnippets(n);
      h.classList.add("lh-audit-group__description", "lh-audit-group__footer"), p.append(h);
    }
    return this.dom.find(".lh-clump-toggletext--show", p).textContent = m.strings.show, this.dom.find(".lh-clump-toggletext--hide", p).textContent = m.strings.hide, a.classList.add(`lh-clump--${e.toLowerCase()}`), p;
  }
  renderCategoryScore(e, t, n) {
    let o;
    if (n && E.shouldDisplayAsFraction(n.gatherMode, e) ? o = this.renderCategoryFraction(e) : o = this.renderScoreGauge(e, t), n?.omitLabel && this.dom.find(".lh-gauge__label,.lh-fraction__label", o).remove(), n?.onPageAnchorRendered) {
      let i = this.dom.find("a", o);
      n.onPageAnchorRendered(i);
    }
    return o;
  }
  renderScoreGauge(e, t) {
    let n = this.dom.createComponent("gauge"), o = this.dom.find("a.lh-gauge__wrapper", n);
    E.isPluginCategory(e.id) && o.classList.add("lh-gauge__wrapper--plugin");
    let i = Number(e.score), a = this.dom.find(".lh-gauge", n), l = this.dom.find("circle.lh-gauge-arc", a);
    l && this._setGaugeArc(l, i);
    let s = Math.round(i * 100), c = this.dom.find("div.lh-gauge__percentage", n);
    return c.textContent = s.toString(), e.score === null && (c.classList.add("lh-gauge--error"), c.textContent = "", c.title = m.strings.errorLabel), e.auditRefs.length === 0 || this.hasApplicableAudits(e) ? o.classList.add(`lh-gauge__wrapper--${E.calculateRating(e.score)}`) : (o.classList.add("lh-gauge__wrapper--not-applicable"), c.textContent = "-", c.title = m.strings.notApplicableAuditsGroupTitle), this.dom.find(".lh-gauge__label", n).textContent = e.title, n;
  }
  renderCategoryFraction(e) {
    let t = this.dom.createComponent("fraction"), n = this.dom.find("a.lh-fraction__wrapper", t), { numPassed: o, numPassableAudits: i, totalWeight: a } = E.calculateCategoryFraction(e), l = o / i, s = this.dom.find(".lh-fraction__content", t), c = this.dom.createElement("span");
    c.textContent = `${o}/${i}`, s.append(c);
    let d = E.calculateRating(l);
    return a === 0 && (d = "null"), n.classList.add(`lh-fraction__wrapper--${d}`), this.dom.find(".lh-fraction__label", t).textContent = e.title, t;
  }
  hasApplicableAudits(e) {
    return e.auditRefs.some((t) => t.result.scoreDisplayMode !== "notApplicable");
  }
  _setGaugeArc(e, t) {
    let n = 2 * Math.PI * Number(e.getAttribute("r")), o = Number(e.getAttribute("stroke-width")), i = 0.25 * o / n;
    e.style.transform = `rotate(${-90 + i * 360}deg)`;
    let a = t * n - o / 2;
    t === 0 && (e.style.opacity = "0"), t === 1 && (a = n), e.style.strokeDasharray = `${Math.max(a, 0)} ${n}`;
  }
  _auditHasWarning(e) {
    return !!e.result.warnings?.length;
  }
  _getClumpIdForAuditRef(e) {
    let t = e.result.scoreDisplayMode;
    return t === "manual" || t === "notApplicable" ? t : E.showAsPassed(e.result) ? this._auditHasWarning(e) ? "warning" : "passed" : "failed";
  }
  render(e, t = {}, n) {
    let o = this.dom.createElement("div", "lh-category");
    o.id = e.id, o.append(this.renderCategoryHeader(e, t, n));
    let i = /* @__PURE__ */ new Map();
    i.set("failed", []), i.set("warning", []), i.set("manual", []), i.set("passed", []), i.set("notApplicable", []);
    for (let l of e.auditRefs) {
      if (l.group === "hidden") continue;
      let s = this._getClumpIdForAuditRef(l), c = i.get(s);
      c.push(l), i.set(s, c);
    }
    for (let l of i.values()) l.sort((s, c) => c.weight - s.weight);
    let a = i.get("failed")?.length;
    for (let [l, s] of i) {
      if (s.length === 0) continue;
      if (l === "failed") {
        let h = this.renderUnexpandableClump(s, t);
        h.classList.add("lh-clump--failed"), o.append(h);
        continue;
      }
      let c = l === "manual" ? e.manualDescription : void 0, d = l === "warning" || l === "manual" && a === 0, p = this.renderClump(l, { auditRefsOrEls: s, description: c, openByDefault: d });
      o.append(p);
    }
    return o;
  }
  renderAuditFilter(e, t, n) {
    let o = [{ id: "All", label: "All" }, ...e], i = this.dom.createElement("div", "lh-metricfilter"), a = this.dom.createChildOf(i, "span", "lh-metricfilter__text");
    a.textContent = m.strings.showRelevantAudits;
    let l = m.getUniqueSuffix();
    for (let s of o) {
      let c = `auditfilter-${s.id}-${l}`, d = this.dom.createChildOf(i, "input", "lh-metricfilter__radio");
      d.type = "radio", d.name = `auditfilter-${l}`, d.id = c;
      let p = this.dom.createChildOf(i, "label", "lh-metricfilter__label");
      p.htmlFor = c, p.title = s.title || "", p.textContent = s.label, s.id === "All" && (d.checked = true, p.classList.add("lh-metricfilter__label--active")), d.addEventListener("input", (h) => {
        for (let _ of i.querySelectorAll("label.lh-metricfilter__label")) _.classList.toggle("lh-metricfilter__label--active", _.htmlFor === c);
        t.classList.toggle("lh-category--filtered", s.id !== "All"), n(s.id);
        let g = t.querySelectorAll("div.lh-audit-group, details.lh-audit-group");
        for (let _ of g) {
          _.hidden = false;
          let w = Array.from(_.querySelectorAll("div.lh-audit")), f = !!w.length && w.every((u) => u.hidden);
          _.hidden = f;
        }
      });
    }
    t.append(i);
  }
};
var ee = class {
  static createSegment(e, t, n, o) {
    let i = e[t], a = Object.keys(e), l = a.indexOf(t) === a.length - 1, s = !!i.children && Object.keys(i.children).length > 0, c = Array.isArray(n) ? n.slice(0) : [];
    return typeof o < "u" && c.push(!o), { node: i, isLastChild: l, hasChildren: s, treeMarkers: c };
  }
  static createChainNode(e, t, n) {
    let o = e.createComponent("crcChain"), i, a, l, s, c;
    "request" in t.node ? (a = t.node.request.transferSize, l = t.node.request.url, i = (t.node.request.endTime - t.node.request.startTime) * 1e3, s = false) : (a = t.node.transferSize, l = t.node.url, i = t.node.navStartToEndTime, s = true, c = t.node.isLongest);
    let d = e.find(".lh-crc-node", o);
    d.setAttribute("title", l), c && d.classList.add("lh-crc-node__longest");
    let p = e.find(".lh-crc-node__tree-marker", o);
    t.treeMarkers.forEach((f) => {
      let u = f ? "lh-tree-marker lh-vert" : "lh-tree-marker";
      p.append(e.createElement("span", u), e.createElement("span", "lh-tree-marker"));
    });
    let h = t.isLastChild ? "lh-tree-marker lh-up-right" : "lh-tree-marker lh-vert-right", g = t.hasChildren ? "lh-tree-marker lh-horiz-down" : "lh-tree-marker lh-right";
    p.append(e.createElement("span", h), e.createElement("span", "lh-tree-marker lh-right"), e.createElement("span", g));
    let _ = n.renderTextURL(l), w = e.find(".lh-crc-node__tree-value", o);
    if (w.append(_), !t.hasChildren || s) {
      let f = e.createElement("span", "lh-crc-node__chain-duration");
      f.textContent = " - " + m.i18n.formatMilliseconds(i) + ", ";
      let u = e.createElement("span", "lh-crc-node__chain-size");
      u.textContent = m.i18n.formatBytesToKiB(a, 0.01), w.append(f, u);
    }
    return o;
  }
  static buildTree(e, t, n, o) {
    if (n.append(Y.createChainNode(e, t, o)), t.node.children) for (let i of Object.keys(t.node.children)) {
      let a = Y.createSegment(t.node.children, i, t.treeMarkers, t.isLastChild);
      Y.buildTree(e, a, n, o);
    }
  }
  static render(e, t, n) {
    let o = e.createComponent("crc"), i = e.find(".lh-crc", o);
    e.find(".lh-crc-initial-nav", o).textContent = m.strings.crcInitialNavigation, e.find(".lh-crc__longest_duration_label", o).textContent = m.strings.crcLongestDurationLabel, e.find(".lh-crc__longest_duration", o).textContent = m.i18n.formatMilliseconds(t.longestChain.duration);
    let a = t.chains;
    for (let l of Object.keys(a)) {
      let s = Y.createSegment(a, l);
      Y.buildTree(e, s, i, n);
    }
    return e.find(".lh-crc-container", o);
  }
};
var Y = ee;
function ht(r5, e) {
  return e.left <= r5.width && 0 <= e.right && e.top <= r5.height && 0 <= e.bottom;
}
function ke(r5, e, t) {
  return r5 < e ? e : r5 > t ? t : r5;
}
function pt(r5) {
  return { x: r5.left + r5.width / 2, y: r5.top + r5.height / 2 };
}
var G = class r4 {
  static getScreenshotPositions(e, t, n) {
    let o = pt(e), i = ke(o.x - t.width / 2, 0, n.width - t.width), a = ke(o.y - t.height / 2, 0, n.height - t.height);
    return { screenshot: { left: i, top: a }, clip: { left: e.left - i, top: e.top - a } };
  }
  static renderClipPathInScreenshot(e, t, n, o, i) {
    let a = e.find("clipPath", t), l = `clip-${m.getUniqueSuffix()}`;
    a.id = l, t.style.clipPath = `url(#${l})`;
    let s = n.top / i.height, c = s + o.height / i.height, d = n.left / i.width, p = d + o.width / i.width, h = [`0,0             1,0            1,${s}          0,${s}`, `0,${c}     1,${c}    1,1               0,1`, `0,${s}        ${d},${s} ${d},${c} 0,${c}`, `${p},${s} 1,${s}       1,${c}       ${p},${c}`];
    for (let g of h) {
      let _ = e.createElementNS("http://www.w3.org/2000/svg", "polygon");
      _.setAttribute("points", g), a.append(_);
    }
  }
  static installFullPageScreenshot(e, t) {
    !t.data.startsWith("data:image/") || /['"()\\\r\n]/.test(t.data) || e.style.setProperty("--element-screenshot-url", `url('${t.data}')`);
  }
  static installOverlayFeature(e) {
    let { dom: t, rootEl: n, overlayContainerEl: o, fullPageScreenshot: i } = e, a = "lh-screenshot-overlay--enabled";
    n.classList.contains(a) || (n.classList.add(a), n.addEventListener("click", (l) => {
      let s = l.target;
      if (!s) return;
      let c = s.closest(".lh-node > .lh-element-screenshot");
      if (!c) return;
      let d = t.createElement("div", "lh-element-screenshot__overlay");
      o.append(d);
      let p = { width: d.clientWidth * 0.95, height: d.clientHeight * 0.8 }, h = { width: Number(c.dataset.rectWidth), height: Number(c.dataset.rectHeight), left: Number(c.dataset.rectLeft), right: Number(c.dataset.rectLeft) + Number(c.dataset.rectWidth), top: Number(c.dataset.rectTop), bottom: Number(c.dataset.rectTop) + Number(c.dataset.rectHeight) }, g = r4.render(t, i.screenshot, h, p);
      if (!g) {
        d.remove();
        return;
      }
      d.append(g), d.addEventListener("click", () => d.remove());
    }));
  }
  static _computeZoomFactor(e, t) {
    let o = { x: t.width / e.width, y: t.height / e.height }, i = 0.75 * Math.min(o.x, o.y);
    return Math.min(1, i);
  }
  static render(e, t, n, o) {
    if (!ht(t, n)) return null;
    let i = e.createComponent("elementScreenshot"), a = e.find("div.lh-element-screenshot", i);
    a.dataset.rectWidth = n.width.toString(), a.dataset.rectHeight = n.height.toString(), a.dataset.rectLeft = n.left.toString(), a.dataset.rectTop = n.top.toString();
    let l = this._computeZoomFactor(n, o), s = { width: o.width / l, height: o.height / l };
    s.width = Math.min(t.width, s.width), s.height = Math.min(t.height, s.height);
    let c = { width: s.width * l, height: s.height * l }, d = r4.getScreenshotPositions(n, s, { width: t.width, height: t.height }), p = e.find("div.lh-element-screenshot__image", a);
    p.style.width = c.width + "px", p.style.height = c.height + "px", p.style.backgroundPositionY = -(d.screenshot.top * l) + "px", p.style.backgroundPositionX = -(d.screenshot.left * l) + "px", p.style.backgroundSize = `${t.width * l}px ${t.height * l}px`;
    let h = e.find("div.lh-element-screenshot__element-marker", a);
    h.style.width = n.width * l + "px", h.style.height = n.height * l + "px", h.style.left = d.clip.left * l + "px", h.style.top = d.clip.top * l + "px";
    let g = e.find("div.lh-element-screenshot__mask", a);
    return g.style.width = c.width + "px", g.style.height = c.height + "px", r4.renderClipPathInScreenshot(e, g, d.clip, n, s), a;
  }
};
var ut = ["http://", "https://", "data:"];
var gt = ["bytes", "numeric", "ms", "timespanMs"];
var te = class {
  constructor(e, t = {}) {
    this._dom = e, this._fullPageScreenshot = t.fullPageScreenshot, this._entities = t.entities;
  }
  render(e) {
    switch (e.type) {
      case "filmstrip":
        return this._renderFilmstrip(e);
      case "list":
        return this._renderList(e);
      case "checklist":
        return this._renderChecklist(e);
      case "table":
      case "opportunity":
        return this._renderTable(e);
      case "network-tree":
      case "criticalrequestchain":
        return ee.render(this._dom, e, this);
      case "screenshot":
      case "debugdata":
      case "treemap-data":
        return null;
      default:
        return this._renderUnknown(e.type, e);
    }
  }
  _renderBytes(e) {
    let t = m.i18n.formatBytesToKiB(e.value, e.granularity || 0.1), n = this._renderText(t);
    return n.title = m.i18n.formatBytes(e.value), n;
  }
  _renderMilliseconds(e) {
    let t;
    return e.displayUnit === "duration" ? t = m.i18n.formatDuration(e.value) : t = m.i18n.formatMilliseconds(e.value, e.granularity || 10), this._renderText(t);
  }
  renderTextURL(e) {
    let t = e, n, o, i;
    try {
      let l = S.parseURL(t);
      n = l.file === "/" ? l.origin : l.file, o = l.file === "/" || l.hostname === "" ? "" : `(${l.hostname})`, i = t;
    } catch {
      n = t;
    }
    let a = this._dom.createElement("div", "lh-text__url");
    if (a.append(this._createLink({ text: n, url: t })), o) {
      let l = this._renderText(o);
      l.classList.add("lh-text__url-host"), a.append(l);
    }
    return i && (a.title = t, a.dataset.url = t), a;
  }
  _renderLink(e) {
    return this._createLink(e);
  }
  _createLink(e) {
    let t = this._dom.createElement("a");
    if (this._dom.safelySetHref(t, e.url), !t.href) {
      let n = this._renderText(e.text);
      return n.classList.add("lh-link"), n;
    }
    return t.rel = "noopener", t.target = "_blank", t.textContent = e.text, t.classList.add("lh-link"), t;
  }
  _renderText(e) {
    let t = this._dom.createElement("div", "lh-text");
    return t.textContent = e, t;
  }
  _renderBaselineStatus(e) {
    let t = this._dom.createElement("div", "lh-baseline-status"), n = e.status;
    return t.classList.add(`lh-baseline-status--${n}`), t.textContent = String(e.displayString), t;
  }
  _renderNumeric(e) {
    let t = m.i18n.formatNumber(e.value, e.granularity || 0.1), n = this._dom.createElement("div", "lh-numeric");
    return n.textContent = t, n;
  }
  _renderThumbnail(e) {
    let t = this._dom.createElement("img", "lh-thumbnail"), n = e;
    return this._dom.safelySetImageSrc(t, n), t.title = n, t.alt = "", t;
  }
  _renderUnknown(e, t) {
    console.error(`Unknown details type: ${e}`, t);
    let n = this._dom.createElement("details", "lh-unknown");
    return this._dom.createChildOf(n, "summary").textContent = `We don't know how to render audit details of type \`${e}\`. The Lighthouse version that collected this data is likely newer than the Lighthouse version of the report renderer. Expand for the raw JSON.`, this._dom.createChildOf(n, "pre").textContent = JSON.stringify(t, null, 2), n;
  }
  _renderTableValue(e, t) {
    if (e == null) return null;
    if (typeof e == "object") switch (e.type) {
      case "code":
        return this._renderCode(e.value);
      case "link":
        return this._renderLink(e);
      case "node":
        return this.renderNode(e);
      case "numeric":
        return this._renderNumeric(e);
      case "text":
        return this._renderText(e.value);
      case "source-location":
        return this.renderSourceLocation(e);
      case "url":
        return this.renderTextURL(e.value);
      case "baseline-status":
        return this._renderBaselineStatus(e);
      default:
        return this._renderUnknown(e.type, e);
    }
    switch (t.valueType) {
      case "bytes": {
        let n = Number(e);
        return this._renderBytes({ value: n, granularity: t.granularity });
      }
      case "code": {
        let n = String(e);
        return this._renderCode(n);
      }
      case "ms": {
        let n = { value: Number(e), granularity: t.granularity, displayUnit: t.displayUnit };
        return this._renderMilliseconds(n);
      }
      case "numeric": {
        let n = Number(e);
        return this._renderNumeric({ value: n, granularity: t.granularity });
      }
      case "text": {
        let n = String(e);
        return this._renderText(n);
      }
      case "thumbnail": {
        let n = String(e);
        return this._renderThumbnail(n);
      }
      case "timespanMs": {
        let n = Number(e);
        return this._renderMilliseconds({ value: n });
      }
      case "url": {
        let n = String(e);
        return ut.some((o) => n.startsWith(o)) ? this.renderTextURL(n) : this._renderCode(n);
      }
      default:
        return this._renderUnknown(t.valueType, e);
    }
  }
  _getDerivedSubItemsHeading(e) {
    return e.subItemsHeading ? { key: e.subItemsHeading.key || "", valueType: e.subItemsHeading.valueType || e.valueType, granularity: e.subItemsHeading.granularity || e.granularity, displayUnit: e.subItemsHeading.displayUnit || e.displayUnit, label: "" } : null;
  }
  _renderTableRow(e, t) {
    let n = this._dom.createElement("tr");
    for (let o of t) {
      if (!o || !o.key) {
        this._dom.createChildOf(n, "td", "lh-table-column--empty");
        continue;
      }
      let i = e[o.key], a;
      if (i != null && (a = this._renderTableValue(i, o)), a) {
        let l = `lh-table-column--${o.valueType}`;
        this._dom.createChildOf(n, "td", l).append(a);
      } else this._dom.createChildOf(n, "td", "lh-table-column--empty");
    }
    return n;
  }
  _renderTableRowsFromItem(e, t) {
    let n = this._dom.createFragment();
    if (n.append(this._renderTableRow(e, t)), !e.subItems) return n;
    let o = t.map(this._getDerivedSubItemsHeading);
    if (!o.some(Boolean)) return n;
    for (let i of e.subItems.items) {
      let a = this._renderTableRow(i, o);
      a.classList.add("lh-sub-item-row"), n.append(a);
    }
    return n;
  }
  _adornEntityGroupRow(e) {
    let t = e.dataset.entity;
    if (!t) return;
    let n = this._entities?.find((i) => i.name === t);
    if (!n) return;
    let o = this._dom.find("td", e);
    if (n.category) {
      let i = this._dom.createElement("span");
      i.classList.add("lh-audit__adorn"), i.textContent = n.category, o.append(" ", i);
    }
    if (n.isFirstParty) {
      let i = this._dom.createElement("span");
      i.classList.add("lh-audit__adorn", "lh-audit__adorn1p"), i.textContent = m.strings.firstPartyChipLabel, o.append(" ", i);
    }
    if (n.homepage) {
      let i = this._dom.createElement("a");
      this._dom.safelySetHref(i, n.homepage), i.href && (i.target = "_blank", i.rel = "noopener", i.title = m.strings.openInANewTabTooltip, i.classList.add("lh-report-icon--external"), o.append(" ", i));
    }
  }
  _renderEntityGroupRow(e, t) {
    let n = { ...t[0] };
    n.valueType = "text";
    let o = [n, ...t.slice(1)], i = this._dom.createFragment();
    return i.append(this._renderTableRow(e, o)), this._dom.find("tr", i).classList.add("lh-row--group"), i;
  }
  _getEntityGroupItems(e) {
    let { items: t, headings: n, sortedBy: o } = e;
    if (!t.length || e.isEntityGrouped || !t.some((d) => d.entity)) return [];
    let i = new Set(e.skipSumming || []), a = [];
    for (let d of n) !d.key || i.has(d.key) || gt.includes(d.valueType) && a.push(d.key);
    let l = n[0].key;
    if (!l) return [];
    let s = /* @__PURE__ */ new Map();
    for (let d of t) {
      let p = typeof d.entity == "string" ? d.entity : void 0, h = s.get(p) || { [l]: p || m.strings.unattributable, entity: p };
      for (let g of a) h[g] = Number(h[g] || 0) + Number(d[g] || 0);
      s.set(p, h);
    }
    let c = [...s.values()];
    return o && c.sort(E.getTableItemSortComparator(o)), c;
  }
  _renderTable(e) {
    if (!e.items.length) return this._dom.createElement("span");
    let t = this._dom.createElement("table", "lh-table"), n = this._dom.createChildOf(t, "thead"), o = this._dom.createChildOf(n, "tr");
    for (let l of e.headings) {
      let c = `lh-table-column--${l.valueType || "text"}`, d = this._dom.createElement("div", "lh-text");
      d.textContent = l.label, this._dom.createChildOf(o, "th", c).append(d);
    }
    let i = this._getEntityGroupItems(e), a = this._dom.createChildOf(t, "tbody");
    if (i.length) for (let l of i) {
      let s = typeof l.entity == "string" ? l.entity : void 0, c = this._renderEntityGroupRow(l, e.headings);
      for (let p of e.items.filter((h) => h.entity === s)) c.append(this._renderTableRowsFromItem(p, e.headings));
      let d = this._dom.findAll("tr", c);
      s && d.length && (d.forEach((p) => p.dataset.entity = s), this._adornEntityGroupRow(d[0])), a.append(c);
    }
    else {
      let l = true;
      for (let s of e.items) {
        let c = this._renderTableRowsFromItem(s, e.headings), d = this._dom.findAll("tr", c), p = d[0];
        if (typeof s.entity == "string" && (p.dataset.entity = s.entity), e.isEntityGrouped && s.entity) p.classList.add("lh-row--group"), this._adornEntityGroupRow(p);
        else for (let h of d) h.classList.add(l ? "lh-row--even" : "lh-row--odd");
        l = !l, a.append(c);
      }
    }
    return t;
  }
  _renderListValue(e) {
    return e.type === "node" ? this.renderNode(e) : e.type === "text" ? this._renderText(e.value) : this.render(e);
  }
  _renderList(e) {
    let t = this._dom.createElement("div", "lh-list");
    return e.items.forEach((n) => {
      if (n.type === "list-section") {
        let i = this._dom.createElement("div", "lh-list-section");
        n.title && this._dom.createChildOf(i, "div", "lh-list-section__title").append(this._dom.convertMarkdownLinkSnippets(n.title)), n.description && this._dom.createChildOf(i, "div", "lh-list-section__description").append(this._dom.convertMarkdownLinkSnippets(n.description));
        let a = this._renderListValue(n.value);
        a && i.append(a), t.append(i);
        return;
      }
      let o = this._renderListValue(n);
      o && t.append(o);
    }), t;
  }
  _renderChecklist(e) {
    let t = this._dom.createElement("ul", "lh-checklist");
    return Object.values(e.items).forEach((n) => {
      let o = this._dom.createChildOf(t, "li", "lh-checklist-item"), i = n.value ? "lh-report-plain-icon--checklist-pass" : "lh-report-plain-icon--checklist-fail";
      this._dom.createChildOf(o, "span", `lh-report-plain-icon ${i}`).textContent = n.label;
    }), t;
  }
  renderNode(e) {
    let t = this._dom.createElement("span", "lh-node");
    if (e.nodeLabel) {
      let a = this._dom.createElement("div");
      a.textContent = e.nodeLabel, t.append(a);
    }
    if (e.snippet) {
      let a = this._dom.createElement("div");
      a.classList.add("lh-node__snippet"), a.textContent = e.snippet, t.append(a);
    }
    if (e.selector && (t.title = e.selector), e.path && t.setAttribute("data-path", e.path), e.selector && t.setAttribute("data-selector", e.selector), e.snippet && t.setAttribute("data-snippet", e.snippet), !this._fullPageScreenshot) return t;
    let n = e.lhId && this._fullPageScreenshot.nodes[e.lhId];
    if (!n || n.width === 0 || n.height === 0) return t;
    let o = { width: 147, height: 100 }, i = G.render(this._dom, this._fullPageScreenshot.screenshot, n, o);
    return i && t.prepend(i), t;
  }
  renderSourceLocation(e) {
    if (!e.url) return null;
    let t = `${e.url}:${e.line + 1}:${e.column}`, n;
    e.original && (n = `${e.original.file || "<unmapped>"}:${e.original.line + 1}:${e.original.column}`);
    let o;
    if (e.urlProvider === "network" && n) o = this._createLink({ url: e.url, text: n }), o.title = `maps to generated location ${t}`;
    else if (e.urlProvider === "network" && !n) o = this.renderTextURL(e.url), this._dom.find(".lh-link", o).textContent += `:${e.line + 1}:${e.column}`;
    else if (e.urlProvider === "comment" && n) o = this._renderText(`${n} (from source map)`), o.title = `${t} (from sourceURL)`;
    else if (e.urlProvider === "comment" && !n) o = this._renderText(`${t} (from sourceURL)`);
    else return null;
    return o.classList.add("lh-source-location"), o.setAttribute("data-source-url", e.url), o.setAttribute("data-source-line", String(e.line)), o.setAttribute("data-source-column", String(e.column)), o;
  }
  _renderFilmstrip(e) {
    let t = this._dom.createElement("div", "lh-filmstrip");
    for (let n of e.items) {
      let o = this._dom.createChildOf(t, "div", "lh-filmstrip__frame"), i = this._dom.createChildOf(o, "img", "lh-filmstrip__thumbnail");
      this._dom.safelySetImageSrc(i, n.data), i.alt = "Screenshot";
    }
    return t;
  }
  _renderCode(e) {
    let t = this._dom.createElement("pre", "lh-code");
    return t.textContent = e, t;
  }
};
var oe = class {
  constructor(e) {
    e === "en-XA" && (e = "de"), this._locale = e, this._cachedNumberFormatters = /* @__PURE__ */ new Map();
  }
  _formatNumberWithGranularity(e, t, n = {}) {
    if (t !== void 0) {
      let a = -Math.log10(t);
      Number.isInteger(a) || (console.warn(`granularity of ${t} is invalid. Using 1 instead`), t = 1), t < 1 && (n = { ...n }, n.minimumFractionDigits = n.maximumFractionDigits = Math.ceil(a)), e = Math.round(e / t) * t, Object.is(e, -0) && (e = 0);
    } else Math.abs(e) < 5e-4 && (e = 0);
    let o, i = [n.minimumFractionDigits, n.maximumFractionDigits, n.style, n.unit, n.unitDisplay, this._locale].join("");
    return o = this._cachedNumberFormatters.get(i), o || (o = new Intl.NumberFormat(this._locale, n), this._cachedNumberFormatters.set(i, o)), o.format(e).replace(" ", "\xA0");
  }
  formatNumber(e, t) {
    return this._formatNumberWithGranularity(e, t);
  }
  formatInteger(e) {
    return this._formatNumberWithGranularity(e, 1);
  }
  formatPercent(e) {
    return new Intl.NumberFormat(this._locale, { style: "percent" }).format(e);
  }
  formatBytesToKiB(e, t = void 0) {
    return this._formatNumberWithGranularity(e / 1024, t) + "\xA0KiB";
  }
  formatBytesToMiB(e, t = void 0) {
    return this._formatNumberWithGranularity(e / 1048576, t) + "\xA0MiB";
  }
  formatBytes(e, t = 1) {
    return this._formatNumberWithGranularity(e, t, { style: "unit", unit: "byte", unitDisplay: "long" });
  }
  formatBytesWithBestUnit(e, t = 0.1) {
    return e >= 1048576 ? this.formatBytesToMiB(e, t) : e >= 1024 ? this.formatBytesToKiB(e, t) : this._formatNumberWithGranularity(e, t, { style: "unit", unit: "byte", unitDisplay: "narrow" });
  }
  formatKbps(e, t = void 0) {
    return this._formatNumberWithGranularity(e, t, { style: "unit", unit: "kilobit-per-second", unitDisplay: "short" });
  }
  formatMilliseconds(e, t = void 0) {
    return this._formatNumberWithGranularity(e, t, { style: "unit", unit: "millisecond", unitDisplay: "short" });
  }
  formatSeconds(e, t = void 0) {
    return this._formatNumberWithGranularity(e / 1e3, t, { style: "unit", unit: "second", unitDisplay: "narrow" });
  }
  formatDateTime(e) {
    let t = { month: "short", day: "numeric", year: "numeric", hour: "numeric", minute: "numeric", timeZoneName: "short" }, n;
    try {
      n = new Intl.DateTimeFormat(this._locale, t);
    } catch {
      t.timeZone = "UTC", n = new Intl.DateTimeFormat(this._locale, t);
    }
    return n.format(new Date(e));
  }
  formatDuration(e) {
    let t = e / 1e3;
    if (Math.round(t) === 0) return "None";
    let n = [], o = { day: 3600 * 24, hour: 3600, minute: 60, second: 1 };
    return Object.keys(o).forEach((i) => {
      let a = o[i], l = Math.floor(t / a);
      if (l > 0) {
        t -= l * a;
        let s = this._formatNumberWithGranularity(l, 1, { style: "unit", unit: i, unitDisplay: "narrow" });
        n.push(s);
      }
    }), n.join(" ");
  }
};
function Ee(r5) {
  let e = r5.createComponent("explodeyGauge");
  return r5.find(".lh-exp-gauge-component", e);
}
function Se(r5, e, t) {
  let n = r5.find("div.lh-exp-gauge__wrapper", e);
  n.className = "", n.classList.add("lh-exp-gauge__wrapper", `lh-exp-gauge__wrapper--${E.calculateRating(t.score)}`), ft(r5, n, t);
}
function mt(r5, e, t) {
  t = t || r5 / 32;
  let n = r5 / t, o = 0.5 * t, i = n + o + t, a = 2 * Math.PI * n, l = Math.acos(1 - 0.5 * Math.pow(0.5 * t / n, 2)) * n, s = 2 * Math.PI * i, c = Math.acos(1 - 0.5 * Math.pow(0.5 * t / i, 2)) * i;
  return { radiusInner: n, radiusOuter: i, circumferenceInner: a, circumferenceOuter: s, getArcLength: () => Math.max(0, Number(e * a)), getMetricArcLength: (d, p = false) => {
    let h = p ? 0 : 2 * c;
    return Math.max(0, Number(d * s - o - h));
  }, endDiffInner: l, endDiffOuter: c, strokeWidth: t, strokeGap: o };
}
function ft(r5, e, t) {
  let i = Number(t.score), { radiusInner: a, radiusOuter: l, circumferenceInner: s, circumferenceOuter: c, getArcLength: d, getMetricArcLength: p, endDiffInner: h, endDiffOuter: g, strokeWidth: _, strokeGap: w } = mt(128, i), f = r5.find("svg.lh-exp-gauge", e);
  r5.find(".lh-exp-gauge__label", f).textContent = t.title, f.setAttribute("viewBox", [-64, -64 / 2, 128, 128 / 2].join(" ")), f.style.setProperty("--stroke-width", `${_}px`), f.style.setProperty("--circle-meas", (2 * Math.PI).toFixed(4));
  let u = r5.find("g.lh-exp-gauge__outer", e), v = r5.find("g.lh-exp-gauge__inner", e), b = r5.find("circle.lh-cover", u), x = r5.find("circle.lh-exp-gauge__arc", v), M = r5.find("text.lh-exp-gauge__percentage", v);
  u.style.setProperty("--scale-initial", String(a / l)), u.style.setProperty("--radius", `${l}px`), b.style.setProperty("--radius", `${0.5 * (a + l)}px`), b.setAttribute("stroke-width", String(w)), f.style.setProperty("--radius", `${a}px`), x.setAttribute("stroke-dasharray", `${d()} ${(s - d()).toFixed(4)}`), x.setAttribute("stroke-dashoffset", String(0.25 * s - h)), M.textContent = Math.round(i * 100).toString();
  let I = l + _, T = l - _, z = t.auditRefs.filter((y) => y.group === "metrics" && y.weight), B = z.reduce((y, k) => y += k.weight, 0), j = 0.25 * c - g - 0.5 * w, Z = -0.5 * Math.PI;
  u.querySelectorAll(".metric").forEach((y) => {
    z.map((A) => `metric--${A.id}`).find((A) => y.classList.contains(A)) || y.remove();
  }), z.forEach((y, k) => {
    let L = y.acronym ?? y.id, A = !u.querySelector(`.metric--${L}`), C = r5.maybeFind(`g.metric--${L}`, u) || r5.createSVGElement("g"), P = r5.maybeFind(`.metric--${L} circle.lh-exp-gauge--faded`, u) || r5.createSVGElement("circle"), F = r5.maybeFind(`.metric--${L} circle.lh-exp-gauge--miniarc`, u) || r5.createSVGElement("circle"), U = r5.maybeFind(`.metric--${L} circle.lh-exp-gauge-hovertarget`, u) || r5.createSVGElement("circle"), R = r5.maybeFind(`.metric--${L} text.metric__label`, u) || r5.createSVGElement("text"), D = r5.maybeFind(`.metric--${L} text.metric__value`, u) || r5.createSVGElement("text");
    C.classList.add("metric", `metric--${L}`), P.classList.add("lh-exp-gauge__arc", "lh-exp-gauge__arc--metric", "lh-exp-gauge--faded"), F.classList.add("lh-exp-gauge__arc", "lh-exp-gauge__arc--metric", "lh-exp-gauge--miniarc"), U.classList.add("lh-exp-gauge__arc", "lh-exp-gauge__arc--metric", "lh-exp-gauge-hovertarget");
    let W = y.weight / B, de = p(W), he = y.result.score ? y.result.score * W : 0, pe = p(he), De = W * c, ue = p(W, true), ge = E.calculateRating(y.result.score, y.result.scoreDisplayMode);
    C.style.setProperty("--metric-rating", ge), C.style.setProperty("--metric-color", `var(--color-${ge})`), C.style.setProperty("--metric-offset", `${j}`), C.style.setProperty("--i", k.toString()), P.setAttribute("stroke-dasharray", `${de} ${c - de}`), F.style.setProperty("--metric-array", `${pe} ${c - pe}`), U.setAttribute("stroke-dasharray", `${ue} ${c - ue - g}`), R.classList.add("metric__label"), D.classList.add("metric__value"), R.textContent = L, D.textContent = `+${Math.round(he * 100)}`;
    let me = Z + W * Math.PI, J = Math.cos(me), Q = Math.sin(me);
    switch (true) {
      case J > 0:
        D.setAttribute("text-anchor", "end");
        break;
      case J < 0:
        R.setAttribute("text-anchor", "end");
        break;
      case J === 0:
        R.setAttribute("text-anchor", "middle"), D.setAttribute("text-anchor", "middle");
        break;
    }
    switch (true) {
      case Q > 0:
        R.setAttribute("dominant-baseline", "hanging");
        break;
      case Q < 0:
        D.setAttribute("dominant-baseline", "hanging");
        break;
      case Q === 0:
        R.setAttribute("dominant-baseline", "middle"), D.setAttribute("dominant-baseline", "middle");
        break;
    }
    R.setAttribute("x", (I * J).toFixed(2)), R.setAttribute("y", (I * Q).toFixed(2)), D.setAttribute("x", (T * J).toFixed(2)), D.setAttribute("y", (T * Q).toFixed(2)), A && (C.appendChild(P), C.appendChild(F), C.appendChild(U), C.appendChild(R), C.appendChild(D), u.appendChild(C)), j -= De, Z += W * 2 * Math.PI;
  });
  let N = u.querySelector(".lh-exp-gauge-underhovertarget") || r5.createSVGElement("circle");
  N.classList.add("lh-exp-gauge__arc", "lh-exp-gauge__arc--metric", "lh-exp-gauge-hovertarget", "lh-exp-gauge-underhovertarget");
  let H = p(1, true);
  if (N.setAttribute("stroke-dasharray", `${H} ${c - H - g}`), N.isConnected || u.prepend(N), f.dataset.listenersSetup) return;
  f.dataset.listenersSetup = true, V(f), f.addEventListener("pointerover", (y) => {
    if (y.target === f && f.classList.contains("state--expanded")) {
      f.classList.remove("state--expanded"), f.classList.contains("state--highlight") && (f.classList.remove("state--highlight"), r5.find(".metric--highlight", f).classList.remove("metric--highlight"));
      return;
    }
    if (!(y.target instanceof Element)) return;
    let k = y.target.parentNode;
    if (k instanceof SVGElement) {
      if (k && k === v) {
        f.classList.contains("state--expanded") ? f.classList.contains("state--highlight") && (f.classList.remove("state--highlight"), r5.find(".metric--highlight", f).classList.remove("metric--highlight")) : f.classList.add("state--expanded");
        return;
      }
      if (k && k.classList && k.classList.contains("metric")) {
        let L = k.style.getPropertyValue("--metric-rating");
        if (e.style.setProperty("--color-highlight", `var(--color-${L}-secondary)`), !f.classList.contains("state--highlight")) f.classList.add("state--highlight"), k.classList.add("metric--highlight");
        else {
          let A = r5.find(".metric--highlight", f);
          k !== A && (A.classList.remove("metric--highlight"), k.classList.add("metric--highlight"));
        }
      }
    }
  }), f.addEventListener("mouseleave", () => {
    f.classList.remove("state--highlight"), f.querySelector(".metric--highlight")?.classList.remove("metric--highlight");
  });
  async function V(y) {
    if (await new Promise((U) => setTimeout(U, 1e3)), y.classList.contains("state--expanded")) return;
    let k = r5.find(".lh-exp-gauge__inner", y), L = Array.from(k.querySelectorAll("circle")).map((U) => {
      let R = `uniq-${Math.random()}`;
      U.setAttribute("id", R);
      let D = r5.createSVGElement("use");
      return D.setAttribute("href", `#${R}`), y.appendChild(D), D;
    }), A = 2.5;
    y.style.setProperty("--peek-dur", `${A}s`), y.classList.add("state--peek", "state--expanded");
    let C = () => {
      y.classList.remove("state--peek", "state--expanded"), L.forEach((U) => U.remove());
    }, P = setTimeout(() => {
      y.removeEventListener("mouseenter", F), C();
    }, A * 1e3 * 1.5);
    function F() {
      clearTimeout(P), C();
    }
    y.addEventListener("mouseenter", F, { once: true });
  }
}
var ie = class extends q {
  _renderMetric(e) {
    let t = this.dom.createComponent("metric"), n = this.dom.find(".lh-metric", t);
    n.id = e.result.id;
    let o = E.calculateRating(e.result.score, e.result.scoreDisplayMode);
    n.classList.add(`lh-metric--${o}`);
    let i = this.dom.find(".lh-metric__title", t);
    i.textContent = e.result.title;
    let a = this.dom.find(".lh-metric__value", t);
    a.textContent = e.result.displayValue || "";
    let l = this.dom.find(".lh-metric__description", t);
    if (l.append(this.dom.convertMarkdownLinkSnippets(e.result.description)), e.result.scoreDisplayMode === "error") {
      l.textContent = "", a.textContent = "Error!";
      let s = this.dom.createChildOf(l, "span");
      s.textContent = e.result.errorMessage || "Report error: no metric information";
    } else e.result.scoreDisplayMode === "notApplicable" && (a.textContent = "--");
    return n;
  }
  _getScoringCalculatorHref(e) {
    let t = e.filter((p) => p.group === "metrics"), n = e.find((p) => p.id === "interactive"), o = e.find((p) => p.id === "first-cpu-idle"), i = e.find((p) => p.id === "first-meaningful-paint");
    n && t.push(n), o && t.push(o), i && typeof i.result.score == "number" && t.push(i);
    let a = (p) => Math.round(p * 100) / 100, s = [...t.map((p) => {
      let h;
      return typeof p.result.numericValue == "number" ? (h = p.id === "cumulative-layout-shift" ? a(p.result.numericValue) : Math.round(p.result.numericValue), h = h.toString()) : h = "null", [p.acronym || p.id, h];
    })];
    m.reportJson && (s.push(["device", m.reportJson.configSettings.formFactor]), s.push(["version", m.reportJson.lighthouseVersion]));
    let c = new URLSearchParams(s), d = new URL("https://googlechrome.github.io/lighthouse/scorecalc/");
    return d.hash = c.toString(), d.href;
  }
  overallImpact(e, t) {
    if (!e.result.metricSavings) return { overallImpact: 0, overallLinearImpact: 0 };
    let n = 0, o = 0;
    for (let [i, a] of Object.entries(e.result.metricSavings)) {
      if (a === void 0) continue;
      let l = t.find((g) => g.acronym === i);
      if (!l || l.result.score === null) continue;
      let s = l.result.numericValue;
      if (!s) continue;
      let c = a / s * l.weight;
      o += c;
      let d = l.result.scoringOptions;
      if (!d) continue;
      let h = (S.computeLogNormalScore(d, s - a) - l.result.score) * l.weight;
      n += h;
    }
    return { overallImpact: n, overallLinearImpact: o };
  }
  render(e, t, n) {
    let o = m.strings, i = this.dom.createElement("div", "lh-category");
    i.id = e.id, i.append(this.renderCategoryHeader(e, t, n));
    let a = e.auditRefs.filter((h) => h.group === "metrics");
    if (a.length) {
      let [h, g] = this.renderAuditGroup(t.metrics), _ = this.dom.createElement("input", "lh-metrics-toggle__input"), w = `lh-metrics-toggle${m.getUniqueSuffix()}`;
      _.setAttribute("aria-label", "Toggle the display of metric descriptions"), _.type = "checkbox", _.id = w, h.prepend(_);
      let f = this.dom.find(".lh-audit-group__header", h), u = this.dom.createChildOf(f, "label", "lh-metrics-toggle__label");
      u.htmlFor = w;
      let v = this.dom.createChildOf(u, "span", "lh-metrics-toggle__labeltext--show"), b = this.dom.createChildOf(u, "span", "lh-metrics-toggle__labeltext--hide");
      v.textContent = m.strings.expandView, b.textContent = m.strings.collapseView;
      let x = this.dom.createElement("div", "lh-metrics-container");
      if (h.insertBefore(x, g), a.forEach((M) => {
        x.append(this._renderMetric(M));
      }), i.querySelector(".lh-gauge__wrapper")) {
        let M = this.dom.find(".lh-category-header__description", i), I = this.dom.createChildOf(M, "div", "lh-metrics__disclaimer"), T = this.dom.convertMarkdownLinkSnippets(o.varianceDisclaimer);
        I.append(T);
        let z = this.dom.createChildOf(I, "a", "lh-calclink");
        z.target = "_blank", z.rel = "noopener", z.textContent = o.calculatorLink, this.dom.safelySetHref(z, this._getScoringCalculatorHref(e.auditRefs));
      }
      h.classList.add("lh-audit-group--metrics"), i.append(h);
    }
    let l = this.dom.createChildOf(i, "div", "lh-filmstrip-container"), c = e.auditRefs.find((h) => h.id === "screenshot-thumbnails")?.result;
    if (c?.details) {
      l.id = c.id;
      let h = this.detailsRenderer.render(c.details);
      h && l.append(h);
    }
    let d = this.renderFilterableSection(e, t, ["insights", "diagnostics"], a);
    if (d && (d.classList.add("lh-perf-audits"), i.append(d)), (!n || n?.gatherMode === "navigation") && e.score !== null) {
      let h = Ee(this.dom);
      Se(this.dom, h, e), this.dom.find(".lh-score__gauge", i).replaceWith(h);
    }
    return i;
  }
  renderFilterableSection(e, t, n, o) {
    if (n = n.filter((u) => !!t[u]), !n.length) return null;
    let i = this.dom.createElement("div"), a = (u) => u.group ?? "", s = e.auditRefs.filter((u) => n.includes(a(u))).map((u) => {
      let { overallImpact: v, overallLinearImpact: b } = this.overallImpact(u, o), x = u.result.guidanceLevel || 1, M = this.renderAudit(u);
      return { auditRef: u, auditEl: M, overallImpact: v, overallLinearImpact: b, guidanceLevel: x };
    }), c = s.filter((u) => !E.showAsPassed(u.auditRef.result)), d = s.filter((u) => E.showAsPassed(u.auditRef.result)), p = {};
    for (let u of n) {
      let v = this.renderAuditGroup(t[u]);
      v[0].classList.add(`lh-audit-group--${u}`), p[u] = v;
    }
    function h(u) {
      for (let v of s) if (u === "All") v.auditEl.hidden = false;
      else {
        let b = v.auditRef.result.metricSavings?.[u] === void 0;
        v.auditEl.hidden = b;
      }
      c.sort((v, b) => {
        let x = v.auditRef.result.score || 0, M = b.auditRef.result.score || 0;
        if (x !== M) return x - M;
        if (u !== "All") {
          let I = v.auditRef.result.metricSavings?.[u] ?? -1, T = b.auditRef.result.metricSavings?.[u] ?? -1;
          if (I !== T) return T - I;
        }
        return v.overallImpact !== b.overallImpact ? b.overallImpact * b.guidanceLevel - v.overallImpact * v.guidanceLevel : v.overallImpact === 0 && b.overallImpact === 0 && v.overallLinearImpact !== b.overallLinearImpact ? b.overallLinearImpact * b.guidanceLevel - v.overallLinearImpact * v.guidanceLevel : b.guidanceLevel - v.guidanceLevel;
      });
      for (let v of c) {
        if (!v.auditRef.group) continue;
        let b = p[a(v.auditRef)];
        if (!b) continue;
        let [x, M] = b;
        x.insertBefore(v.auditEl, M);
      }
    }
    let g = /* @__PURE__ */ new Set();
    for (let u of c) {
      let v = u.auditRef.result.metricSavings || {};
      for (let [b, x] of Object.entries(v)) typeof x == "number" && g.add(b);
    }
    let _ = o.filter((u) => u.acronym && g.has(u.acronym));
    if (_.length) {
      let u = _.map((v) => {
        let b = v.acronym || v.id;
        return { id: b, label: b, title: v.result.title };
      });
      this.renderAuditFilter(u, i, h);
    }
    h("All");
    for (let u of n) if (c.some((v) => a(v.auditRef) === u)) {
      let v = p[u];
      if (!v) continue;
      i.append(v[0]);
    }
    if (!d.length) return i;
    let w = { auditRefsOrEls: d.map((u) => u.auditEl), groupDefinitions: t }, f = this.renderClump("passed", w);
    return i.append(f), i;
  }
};
var ne = class {
  constructor(e) {
    this._dom = e, this._opts = {};
  }
  renderReport(e, t, n) {
    if (!this._dom.rootEl && t) {
      console.warn("Please adopt the new report API in renderer/api.js.");
      let i = t.closest(".lh-root");
      i ? this._dom.rootEl = i : (t.classList.add("lh-root", "lh-vars"), this._dom.rootEl = t);
    } else this._dom.rootEl && t && (this._dom.rootEl = t);
    n && (this._opts = n), this._dom.setLighthouseChannel(e.configSettings.channel || "unknown");
    let o = E.prepareReportResult(e);
    return this._dom.rootEl.textContent = "", this._dom.rootEl.append(this._renderReport(o)), this._opts.occupyEntireViewport && this._dom.rootEl.classList.add("lh-max-viewport"), this._dom.rootEl;
  }
  _renderReportTopbar(e) {
    let t = this._dom.createComponent("topbar"), n = this._dom.find("a.lh-topbar__url", t);
    return n.textContent = e.finalDisplayedUrl, n.title = e.finalDisplayedUrl, this._dom.safelySetHref(n, e.finalDisplayedUrl), t;
  }
  _renderReportHeader() {
    let e = this._dom.createComponent("heading"), t = this._dom.createComponent("scoresWrapper");
    return this._dom.find(".lh-scores-wrapper-placeholder", e).replaceWith(t), e;
  }
  _renderReportFooter(e) {
    let t = this._dom.createComponent("footer");
    return this._renderMetaBlock(e, t), this._dom.find(".lh-footer__version_issue", t).textContent = m.strings.footerIssue, this._dom.find(".lh-footer__version", t).textContent = e.lighthouseVersion, t;
  }
  _renderMetaBlock(e, t) {
    let n = E.getEmulationDescriptions(e.configSettings || {}), o = e.userAgent.match(/(\w*Chrome\/[\d.]+)/), i = Array.isArray(o) ? o[1].replace("/", " ").replace("Chrome", "Chromium") : "Chromium", a = e.configSettings.channel, l = e.environment.benchmarkIndex.toFixed(0), s = e.environment.credits?.["axe-core"], c = e.environment.credits?.ard, d = [`${m.strings.runtimeSettingsBenchmark}: ${l}`, `${m.strings.runtimeSettingsCPUThrottling}: ${n.cpuThrottling}`];
    n.screenEmulation && d.push(`${m.strings.runtimeSettingsScreenEmulation}: ${n.screenEmulation}`), s && d.push(`${m.strings.runtimeSettingsAxeVersion}: ${s}`), c && d.push(`${m.strings.runtimeSettingsArdVersion}: ${c}`);
    let p = m.strings.runtimeAnalysisWindow;
    e.gatherMode === "timespan" ? p = m.strings.runtimeAnalysisWindowTimespan : e.gatherMode === "snapshot" && (p = m.strings.runtimeAnalysisWindowSnapshot);
    let h = [["date", `Captured at ${m.i18n.formatDateTime(e.fetchTime)}`], ["devices", `${n.deviceEmulation} with Lighthouse ${e.lighthouseVersion}`, d.join(`
`)], ["samples-one", m.strings.runtimeSingleLoad, m.strings.runtimeSingleLoadTooltip], ["stopwatch", p], ["networkspeed", `${n.summary}`, `${m.strings.runtimeSettingsNetworkThrottling}: ${n.networkThrottling}`], ["chrome", `Using ${i}` + (a ? ` with ${a}` : ""), `${m.strings.runtimeSettingsUANetwork}: "${e.environment.networkUserAgent}"`]], g = Object.keys(e.categories).filter((w) => E.isPluginCategory(w));
    for (let w of g) {
      let f = e.environment.credits?.[w];
      h.push(["plugin", f ? `${w} ${f}` : w, void 0, `https://www.npmjs.com/package/${w}`]);
    }
    let _ = this._dom.find(".lh-meta__items", t);
    for (let [w, f, u, v] of h) {
      let b = this._dom.createChildOf(_, "li", "lh-meta__item");
      if (v) {
        let x = this._dom.createChildOf(b, "a");
        x.rel = "noopener", x.target = "_blank", x.textContent = f, this._dom.safelySetHref(x, v);
      } else b.textContent = f;
      if (u) {
        b.classList.add("lh-tooltip-boundary");
        let x = this._dom.createChildOf(b, "div", "lh-tooltip");
        x.textContent = u;
      }
      b.classList.add("lh-report-icon", `lh-report-icon--${w}`);
    }
  }
  _renderReportWarnings(e) {
    if (!e.runWarnings || e.runWarnings.length === 0) return this._dom.createElement("div");
    let t = this._dom.createComponent("warningsToplevel"), n = this._dom.find(".lh-warnings__msg", t);
    n.textContent = m.strings.toplevelWarningsMessage;
    let o = [];
    for (let i of e.runWarnings) {
      let a = this._dom.createElement("li");
      a.append(this._dom.convertMarkdownLinkSnippets(i)), o.push(a);
    }
    return this._dom.find("ul", t).append(...o), t;
  }
  _renderScoreGauges(e, t, n) {
    let o = [], i = [];
    for (let a of Object.values(e.categories)) {
      let s = (n[a.id] || t).renderCategoryScore(a, e.categoryGroups || {}, { gatherMode: e.gatherMode }), c = this._dom.find("a.lh-gauge__wrapper, a.lh-fraction__wrapper", s);
      c && (this._dom.safelySetHref(c, `#${a.id}`), c.addEventListener("click", (d) => {
        if (!c.matches('[href^="#"]')) return;
        let p = c.getAttribute("href"), h = this._dom.rootEl;
        if (!p || !h) return;
        let g = this._dom.find(p, h);
        d.preventDefault(), g.scrollIntoView();
      }), this._opts.onPageAnchorRendered?.(c)), E.isPluginCategory(a.id) ? i.push(s) : o.push(s);
    }
    return [...o, ...i];
  }
  _renderReport(e) {
    m.apply({ providedStrings: e.i18n.rendererFormattedStrings, i18n: new oe(e.configSettings.locale), reportJson: e });
    let t = new te(this._dom, { fullPageScreenshot: e.fullPageScreenshot ?? void 0, entities: e.entities }), n = new q(this._dom, t), o = { performance: new ie(this._dom, t) }, i = this._dom.createElement("div");
    i.append(this._renderReportHeader());
    let a = this._dom.createElement("div", "lh-container"), l = this._dom.createElement("div", "lh-report");
    l.append(this._renderReportWarnings(e));
    let s;
    Object.keys(e.categories).length === 1 ? i.classList.add("lh-header--solo-category") : s = this._dom.createElement("div", "lh-scores-header");
    let d = this._dom.createElement("div");
    if (d.classList.add("lh-scorescale-wrap"), d.append(this._dom.createComponent("scorescale")), s) {
      let _ = this._dom.find(".lh-scores-container", i);
      s.append(...this._renderScoreGauges(e, n, o)), _.append(s, d);
      let w = this._dom.createElement("div", "lh-sticky-header");
      w.append(...this._renderScoreGauges(e, n, o)), a.append(w);
    }
    let p = this._dom.createElement("div", "lh-categories");
    l.append(p);
    let h = { gatherMode: e.gatherMode };
    for (let _ of Object.values(e.categories)) {
      let w = o[_.id] || n;
      w.dom.createChildOf(p, "div", "lh-category-wrapper").append(w.render(_, e.categoryGroups, h));
    }
    n.injectFinalScreenshot(p, e.audits, d);
    let g = this._dom.createFragment();
    return this._opts.omitGlobalStyles || g.append(this._dom.createComponent("styles")), this._opts.omitTopbar || g.append(this._renderReportTopbar(e)), g.append(a), l.append(this._renderReportFooter(e)), a.append(i, l), e.fullPageScreenshot && G.installFullPageScreenshot(this._dom.rootEl, e.fullPageScreenshot.screenshot), g;
  }
};
function K(r5, e) {
  let t = r5.rootEl;
  typeof e > "u" ? t.classList.toggle("lh-dark") : t.classList.toggle("lh-dark", e);
}
async function Le(r5, e) {
  let t = new Blob([e]).stream().pipeThrough(r5);
  return new Uint8Array(await new Response(t).arrayBuffer());
}
async function bt(r5, e) {
  let t = new TextEncoder().encode(r5);
  e.gzip && (t = await Le(new CompressionStream("gzip"), t));
  let n = "", o = 5e3;
  for (let i = 0; i < t.length; i += o) n += String.fromCharCode(...t.subarray(i, i + o));
  return btoa(n);
}
async function vt(r5, e) {
  let t = atob(r5), n = Uint8Array.from(t, (o) => o.charCodeAt(0));
  return e.gzip && (n = await Le(new DecompressionStream("gzip"), n)), new TextDecoder().decode(n);
}
var Ce = { toBase64: bt, fromBase64: vt };
function se() {
  let r5 = window.location.host.endsWith(".vercel.app"), e = new URLSearchParams(window.location.search).has("dev");
  return r5 ? `https://${window.location.host}/gh-pages` : e ? "http://localhost:7333" : "https://googlechrome.github.io/lighthouse";
}
function ce(r5) {
  let e = r5.generatedTime, t = r5.fetchTime || e;
  return `${r5.lighthouseVersion}-${r5.finalDisplayedUrl}-${t}`;
}
function _t(r5, e, t) {
  let n = new URL(e).origin;
  window.addEventListener("message", function i(a) {
    a.origin === n && o && a.data.opened && (o.postMessage(r5, n), window.removeEventListener("message", i));
  });
  let o = window.open(e, t);
}
async function Ae(r5, e, t) {
  let n = new URL(e), o = !!window.CompressionStream;
  n.hash = await Ce.toBase64(JSON.stringify(r5), { gzip: o }), o && n.searchParams.set("gzip", "1"), window.open(n.toString(), t);
}
async function ze(r5) {
  let e = "viewer-" + ce(r5), t = se() + "/viewer/";
  await Ae({ lhr: r5 }, t, e);
}
async function Me(r5) {
  let e = "viewer-" + ce(r5), t = se() + "/viewer/";
  _t({ lhr: r5 }, t, e);
}
function Te(r5) {
  if (!r5.audits["script-treemap-data"].details) throw new Error("no script treemap data found");
  let t = { lhr: { mainDocumentUrl: r5.mainDocumentUrl, finalUrl: r5.finalUrl, finalDisplayedUrl: r5.finalDisplayedUrl, audits: { "script-treemap-data": r5.audits["script-treemap-data"] }, configSettings: { locale: r5.configSettings.locale } } }, n = se() + "/treemap/", o = "treemap-" + ce(r5);
  Ae(t, n, o);
}
var ae = class {
  constructor(e) {
    this._dom = e, this._toggleEl, this._menuEl, this.onDocumentKeyDown = this.onDocumentKeyDown.bind(this), this.onToggleClick = this.onToggleClick.bind(this), this.onToggleKeydown = this.onToggleKeydown.bind(this), this.onMenuFocusOut = this.onMenuFocusOut.bind(this), this.onMenuKeydown = this.onMenuKeydown.bind(this), this._getNextMenuItem = this._getNextMenuItem.bind(this), this._getNextSelectableNode = this._getNextSelectableNode.bind(this), this._getPreviousMenuItem = this._getPreviousMenuItem.bind(this);
  }
  setup(e) {
    this._toggleEl = this._dom.find(".lh-topbar button.lh-tools__button", this._dom.rootEl), this._toggleEl.addEventListener("click", this.onToggleClick), this._toggleEl.addEventListener("keydown", this.onToggleKeydown), this._menuEl = this._dom.find(".lh-topbar div.lh-tools__dropdown", this._dom.rootEl), this._menuEl.addEventListener("keydown", this.onMenuKeydown), this._menuEl.addEventListener("click", e);
  }
  close() {
    this._toggleEl.classList.remove("lh-active"), this._toggleEl.setAttribute("aria-expanded", "false"), this._menuEl.contains(this._dom.document().activeElement) && this._toggleEl.focus(), this._menuEl.removeEventListener("focusout", this.onMenuFocusOut), this._dom.document().removeEventListener("keydown", this.onDocumentKeyDown);
  }
  open(e) {
    this._toggleEl.classList.contains("lh-active") ? e.focus() : this._menuEl.addEventListener("transitionend", () => {
      e.focus();
    }, { once: true }), this._toggleEl.classList.add("lh-active"), this._toggleEl.setAttribute("aria-expanded", "true"), this._menuEl.addEventListener("focusout", this.onMenuFocusOut), this._dom.document().addEventListener("keydown", this.onDocumentKeyDown);
  }
  onToggleClick(e) {
    e.preventDefault(), e.stopImmediatePropagation(), this._toggleEl.classList.contains("lh-active") ? this.close() : this.open(this._getNextMenuItem());
  }
  onToggleKeydown(e) {
    switch (e.code) {
      case "ArrowUp":
        e.preventDefault(), this.open(this._getPreviousMenuItem());
        break;
      case "ArrowDown":
      case "Enter":
      case " ":
        e.preventDefault(), this.open(this._getNextMenuItem());
        break;
      default:
    }
  }
  onMenuKeydown(e) {
    let t = e.target;
    switch (e.code) {
      case "ArrowUp":
        e.preventDefault(), this._getPreviousMenuItem(t).focus();
        break;
      case "ArrowDown":
        e.preventDefault(), this._getNextMenuItem(t).focus();
        break;
      case "Home":
        e.preventDefault(), this._getNextMenuItem().focus();
        break;
      case "End":
        e.preventDefault(), this._getPreviousMenuItem().focus();
        break;
      default:
    }
  }
  onDocumentKeyDown(e) {
    e.keyCode === 27 && this.close();
  }
  onMenuFocusOut(e) {
    let t = e.relatedTarget;
    this._menuEl.contains(t) || this.close();
  }
  _getNextSelectableNode(e, t) {
    let n = e.filter((i) => i instanceof HTMLElement).filter((i) => !(i.hasAttribute("disabled") || window.getComputedStyle(i).display === "none")), o = t ? n.indexOf(t) + 1 : 0;
    return o >= n.length && (o = 0), n[o];
  }
  _getNextMenuItem(e) {
    let t = Array.from(this._menuEl.childNodes);
    return this._getNextSelectableNode(t, e);
  }
  _getPreviousMenuItem(e) {
    let t = Array.from(this._menuEl.childNodes).reverse();
    return this._getNextSelectableNode(t, e);
  }
};
function wt(r5 = /* @__PURE__ */ new Date()) {
  return r5.getMonth() === 11 && r5.getDate() >= 18 && r5.getDate() <= 28;
}
var le = class {
  constructor(e, t) {
    this.lhr, this._reportUIFeatures = e, this._dom = t, this._dropDownMenu = new ae(this._dom), this._copyAttempt = false, this.topbarEl, this.categoriesEl, this.stickyHeaderEl, this.highlightEl, this.onDropDownMenuClick = this.onDropDownMenuClick.bind(this), this.onKeyUp = this.onKeyUp.bind(this), this.onCopy = this.onCopy.bind(this), this.collapseAllDetails = this.collapseAllDetails.bind(this);
  }
  enable(e) {
    this.lhr = e, this._dom.rootEl.addEventListener("keyup", this.onKeyUp), this._dom.document().addEventListener("copy", this.onCopy), this._dropDownMenu.setup(this.onDropDownMenuClick), this._setUpCollapseDetailsAfterPrinting();
    let t = this._dom.find(".lh-topbar__logo", this._dom.rootEl);
    t.addEventListener("click", () => K(this._dom)), t.classList.toggle("lh-topbar__logo--frozen", wt()), this._setupStickyHeader();
  }
  onDropDownMenuClick(e) {
    e.preventDefault();
    let t = e.target;
    if (!(!t || !t.hasAttribute("data-action"))) {
      switch (t.getAttribute("data-action")) {
        case "copy":
          this.onCopyButtonClick();
          break;
        case "print-summary":
          this.collapseAllDetails(), this._print();
          break;
        case "print-expanded":
          this.expandAllDetails(), this._print();
          break;
        case "save-json": {
          let n = JSON.stringify(this.lhr, null, 2);
          this._reportUIFeatures._saveFile(new Blob([n], { type: "application/json" }));
          break;
        }
        case "save-html": {
          let n = this._reportUIFeatures.getReportHtml();
          try {
            this._reportUIFeatures._saveFile(new Blob([n], { type: "text/html" }));
          } catch (o) {
            this._dom.fireEventOn("lh-log", this._dom.document(), { cmd: "error", msg: "Could not export as HTML. " + o.message });
          }
          break;
        }
        case "open-viewer": {
          this._dom.isDevTools() ? ze(this.lhr) : Me(this.lhr);
          break;
        }
        case "save-gist": {
          this._reportUIFeatures.saveAsGist();
          break;
        }
        case "toggle-dark": {
          K(this._dom);
          break;
        }
        case "view-unthrottled-trace":
          this._reportUIFeatures._opts.onViewTrace?.();
      }
      this._dropDownMenu.close();
    }
  }
  onCopy(e) {
    this._copyAttempt && e.clipboardData && (e.preventDefault(), e.clipboardData.setData("text/plain", JSON.stringify(this.lhr, null, 2)), this._dom.fireEventOn("lh-log", this._dom.document(), { cmd: "log", msg: "Report JSON copied to clipboard" })), this._copyAttempt = false;
  }
  onCopyButtonClick() {
    this._dom.fireEventOn("lh-analytics", this._dom.document(), { name: "copy" });
    try {
      this._dom.document().queryCommandSupported("copy") && (this._copyAttempt = true, this._dom.document().execCommand("copy") || (this._copyAttempt = false, this._dom.fireEventOn("lh-log", this._dom.document(), { cmd: "warn", msg: "Your browser does not support copy to clipboard." })));
    } catch (e) {
      this._copyAttempt = false, this._dom.fireEventOn("lh-log", this._dom.document(), { cmd: "log", msg: e.message });
    }
  }
  onKeyUp(e) {
    (e.ctrlKey || e.metaKey) && e.keyCode === 80 && this._dropDownMenu.close();
  }
  expandAllDetails() {
    this._dom.findAll(".lh-categories details", this._dom.rootEl).map((t) => t.open = true);
  }
  collapseAllDetails() {
    this._dom.findAll(".lh-categories details", this._dom.rootEl).map((t) => t.open = false);
  }
  _print() {
    this._reportUIFeatures._opts.onPrintOverride ? this._reportUIFeatures._opts.onPrintOverride(this._dom.rootEl) : self.print();
  }
  resetUIState() {
    this._dropDownMenu.close();
  }
  _getScrollParent(e) {
    let { overflowY: t } = window.getComputedStyle(e);
    return t !== "visible" && t !== "hidden" ? e : e.parentElement ? this._getScrollParent(e.parentElement) : document;
  }
  _setUpCollapseDetailsAfterPrinting() {
    "onbeforeprint" in self ? self.addEventListener("afterprint", this.collapseAllDetails) : self.matchMedia("print").addListener((t) => {
      t.matches ? this.expandAllDetails() : this.collapseAllDetails();
    });
  }
  _setupStickyHeader() {
    this.topbarEl = this._dom.find("div.lh-topbar", this._dom.rootEl), this.categoriesEl = this._dom.find("div.lh-categories", this._dom.rootEl), requestAnimationFrame(() => requestAnimationFrame(() => {
      try {
        this.stickyHeaderEl = this._dom.find("div.lh-sticky-header", this._dom.rootEl);
      } catch {
        return;
      }
      this.highlightEl = this._dom.createChildOf(this.stickyHeaderEl, "div", "lh-highlighter");
      let e = this._getScrollParent(this._dom.find(".lh-container", this._dom.rootEl));
      e.addEventListener("scroll", () => this._updateStickyHeader());
      let t = e instanceof window.Document ? document.documentElement : e;
      new window.ResizeObserver(() => this._updateStickyHeader()).observe(t);
    }));
  }
  _updateStickyHeader() {
    if (!this.stickyHeaderEl) return;
    let e = this.topbarEl.getBoundingClientRect().bottom, t = this.categoriesEl.getBoundingClientRect().top, n = e >= t, i = Array.from(this._dom.rootEl.querySelectorAll(".lh-category")).filter((p) => p.getBoundingClientRect().top - window.innerHeight / 2 < 0), a = i.length > 0 ? i.length - 1 : 0, l = this.stickyHeaderEl.querySelectorAll(".lh-gauge__wrapper, .lh-fraction__wrapper"), s = l[a], c = l[0].getBoundingClientRect().left, d = s.getBoundingClientRect().left - c;
    this.highlightEl.style.transform = `translate(${d}px)`, this.stickyHeaderEl.classList.toggle("lh-sticky-header--visible", n);
  }
};
function yt(r5, e) {
  let t = e ? new Date(e) : /* @__PURE__ */ new Date(), n = t.toLocaleTimeString("en-US", { hour12: false }), o = t.toLocaleDateString("en-US", { year: "numeric", month: "2-digit", day: "2-digit" }).split("/");
  o.unshift(o.pop());
  let i = o.join("-");
  return `${r5.slice(0, 200)}_${i}_${n}`.replace(/[/?<>\\:*|"]/g, "-");
}
function Fe(r5) {
  let { hostname: e, pathname: t } = new URL(r5.finalDisplayedUrl), n = e + t.replace(/\/$/, "");
  return yt(n, r5.fetchTime);
}
function xt(r5) {
  return Array.from(r5.tBodies[0].rows);
}
var re = class {
  constructor(e, t = {}) {
    this.json, this._dom = e, this._opts = t, this._topbar = t.omitTopbar ? null : new le(this, e), this.onMediaQueryChange = this.onMediaQueryChange.bind(this);
  }
  initFeatures(e) {
    this.json = e, this._fullPageScreenshot = S.getFullPageScreenshot(e), this._topbar && (this._topbar.enable(e), this._topbar.resetUIState()), this._setupMediaQueryListeners(), this._setupThirdPartyFilter(), this._setupElementScreenshotOverlay(this._dom.rootEl);
    let t = this._dom.isDevTools() || this._opts.disableDarkMode || this._opts.disableAutoDarkModeAndFireworks;
    !t && window.matchMedia("(prefers-color-scheme: dark)").matches && K(this._dom, true);
    let o = ["performance", "accessibility", "best-practices", "seo"].every((s) => {
      let c = e.categories[s];
      return c && c.score === 1;
    }), i = this._opts.disableFireworks || this._opts.disableAutoDarkModeAndFireworks;
    if (o && !i && (this._enableFireworks(), t || K(this._dom, true)), e.categories.performance && e.categories.performance.auditRefs.some((s) => !!(s.group === "metrics" && e.audits[s.id].errorMessage))) {
      let s = this._dom.find("input.lh-metrics-toggle__input", this._dom.rootEl);
      s.checked = true;
    }
    this.json.audits["script-treemap-data"] && this.json.audits["script-treemap-data"].details && this.addButton({ text: m.strings.viewTreemapLabel, icon: "treemap", onClick: () => Te(this.json) }), this._opts.onViewTrace && (e.configSettings.throttlingMethod === "simulate" ? this._dom.find('a[data-action="view-unthrottled-trace"]', this._dom.rootEl).classList.remove("lh-hidden") : this.addButton({ text: m.strings.viewTraceLabel, onClick: () => this._opts.onViewTrace?.() })), this._opts.getStandaloneReportHTML && this._dom.find('a[data-action="save-html"]', this._dom.rootEl).classList.remove("lh-hidden"), this._topbar && !this._opts.onSaveGist && this._dom.find('.lh-tools__dropdown a[data-action="save-gist"]', this._dom.rootEl).setAttribute("disabled", "true");
    for (let s of this._dom.findAll("[data-i18n]", this._dom.rootEl)) {
      let d = s.getAttribute("data-i18n");
      s.textContent = m.strings[d];
    }
  }
  addButton(e) {
    let t = this._dom.rootEl.querySelector(".lh-audit-group--metrics");
    if (!t) return;
    let n = t.querySelector(".lh-buttons");
    n || (n = this._dom.createChildOf(t, "div", "lh-buttons"));
    let o = ["lh-button"];
    e.icon && (o.push("lh-report-icon"), o.push(`lh-report-icon--${e.icon}`));
    let i = this._dom.createChildOf(n, "button", o.join(" "));
    return i.textContent = e.text, i.addEventListener("click", e.onClick), i;
  }
  resetUIState() {
    this._topbar && this._topbar.resetUIState();
  }
  getReportHtml() {
    if (!this._opts.getStandaloneReportHTML) throw new Error("`getStandaloneReportHTML` is not set");
    return this.resetUIState(), this._opts.getStandaloneReportHTML();
  }
  async saveAsGist() {
    if (!this._opts.onSaveGist) throw new Error("Cannot save this report as a gist");
    await this._opts.onSaveGist(this.json) && this._dom.find('.lh-tools__dropdown a[data-action="save-gist"]', this._dom.rootEl).setAttribute("disabled", "true");
  }
  _enableFireworks() {
    this._dom.find(".lh-scores-container", this._dom.rootEl).classList.add("lh-score100");
  }
  _setupMediaQueryListeners() {
    let e = self.matchMedia("(max-width: 500px)");
    e.addListener(this.onMediaQueryChange), this.onMediaQueryChange(e);
  }
  _resetUIState() {
    this._topbar && this._topbar.resetUIState();
  }
  onMediaQueryChange(e) {
    this._dom.rootEl.classList.toggle("lh-narrow", e.matches);
  }
  _setupThirdPartyFilter() {
    let e = ["uses-rel-preconnect", "third-party-facades", "network-dependency-tree-insight"], t = ["legacy-javascript", "legacy-javascript-insight"];
    Array.from(this._dom.rootEl.querySelectorAll("table.lh-table")).filter((i) => i.querySelector("td.lh-table-column--url, td.lh-table-column--source-location")).filter((i) => {
      let a = i.closest(".lh-audit");
      if (!a) throw new Error(".lh-table not within audit");
      return !e.includes(a.id);
    }).forEach((i) => {
      let a = xt(i), l = a.filter((f) => !f.classList.contains("lh-sub-item-row")), s = this._getThirdPartyRows(l, S.getFinalDisplayedUrl(this.json)), c = a.some((f) => f.classList.contains("lh-row--even")), d = this._dom.createComponent("3pFilter"), p = this._dom.find("input", d);
      p.addEventListener("change", (f) => {
        let u = f.target instanceof HTMLInputElement && !f.target.checked, v = true, b = l[0];
        for (; b; ) {
          let x = u && s.includes(b);
          do
            b.classList.toggle("lh-row--hidden", x), c && (b.classList.toggle("lh-row--even", !x && v), b.classList.toggle("lh-row--odd", !x && !v)), b = b.nextElementSibling;
          while (b && b.classList.contains("lh-sub-item-row"));
          x || (v = !v);
        }
      });
      let h = s.filter((f) => !f.classList.contains("lh-row--group")).length;
      this._dom.find(".lh-3p-filter-count", d).textContent = `${h}`, this._dom.find(".lh-3p-ui-string", d).textContent = m.strings.thirdPartyResourcesLabel;
      let g = s.length === l.length, _ = !s.length;
      if ((g || _) && (this._dom.find("div.lh-3p-filter", d).hidden = true), !i.parentNode) return;
      i.parentNode.insertBefore(d, i);
      let w = i.closest(".lh-audit");
      if (!w) throw new Error(".lh-table not within audit");
      t.includes(w.id) && !g && p.click();
    });
  }
  _setupElementScreenshotOverlay(e) {
    this._fullPageScreenshot && G.installOverlayFeature({ dom: this._dom, rootEl: e, overlayContainerEl: e, fullPageScreenshot: this._fullPageScreenshot });
  }
  _getThirdPartyRows(e, t) {
    let n = S.getEntityFromUrl(t, this.json.entities), o = this.json.entities?.find((a) => a.isFirstParty === true)?.name, i = [];
    for (let a of e) {
      if (o) {
        if (!a.dataset.entity || a.dataset.entity === o) continue;
      } else {
        let l = a.querySelector("div.lh-text__url");
        if (!l) continue;
        let s = l.dataset.url;
        if (!s || !(S.getEntityFromUrl(s, this.json.entities) !== n)) continue;
      }
      i.push(a);
    }
    return i;
  }
  _saveFile(e) {
    let t = e.type.match("json") ? ".json" : ".html", n = Fe({ finalDisplayedUrl: S.getFinalDisplayedUrl(this.json), fetchTime: this.json.fetchTime }) + t;
    this._opts.onSaveFileOverride ? this._opts.onSaveFileOverride(e, n) : this._dom.saveFile(e, n);
  }
};
function kt(r5, e = {}) {
  let t = document.createElement("article");
  t.classList.add("lh-root", "lh-vars");
  let n = new X(t.ownerDocument, t);
  return new ne(n).renderReport(r5, t, e), new re(n, e).initFeatures(r5), t;
}
function Et(r5, e) {
  return { lhr: r5, missingIcuMessageIds: [] };
}
function St(r5, e) {
}
function Lt(r5) {
  return false;
}
var Ct = { registerLocaleData: St, hasLocale: Lt };
export {
  X as DOM,
  ne as ReportRenderer,
  re as ReportUIFeatures,
  Ct as format,
  kt as renderReport,
  Et as swapLocale
};
/**
 * @license
 * Copyright 2017 Google LLC
 * SPDX-License-Identifier: Apache-2.0
 */
/**
 * @license
 * Copyright 2023 Google LLC
 * SPDX-License-Identifier: Apache-2.0
 */
/**
 * @license
 * Copyright 2020 Google LLC
 * SPDX-License-Identifier: Apache-2.0
 */
/**
 * @license Copyright 2023 The Lighthouse Authors. All Rights Reserved.
 * Licensed under the Apache License, Version 2.0 (the "License"); you may not use this file except in compliance with the License. You may obtain a copy of the License at http://www.apache.org/licenses/LICENSE-2.0
 * Unless required by applicable law or agreed to in writing, software distributed under the License is distributed on an "AS IS" BASIS, WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied. See the License for the specific language governing permissions and limitations under the License.
*/
/**
 * @license
 * Copyright 2018 Google LLC
 * SPDX-License-Identifier: Apache-2.0
 */
/**
 * @license
 * Copyright 2017 Google LLC
 * SPDX-License-Identifier: Apache-2.0
 *
 * Dummy text for ensuring report robustness: <\/script> pre$`post %%LIGHTHOUSE_JSON%%
 * (this is handled by terser)
 */
/**
 * @license
 * Copyright 2021 Google LLC
 * SPDX-License-Identifier: Apache-2.0
 */
//# sourceMappingURL=report.js.map
