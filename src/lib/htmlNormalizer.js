/**
 * Pure HTML / Text / Math Normalizer for CBT Bank Soal (Client & Server safe)
 *
 * Solves discrepancies between manual Rich Text (ReactQuill) input and Excel import/export:
 * 1. Strips legacy CandyCBT `FILE#####TEXT` prefixes on export and preserves them on import.
 * 2. Decodes HTML entities (&nbsp;, &lt;, &gt;, &times;, &#...;) and converts Unicode NBSP/control chars
 *    so math symbols (<, >, ×, ÷, ≤, ≥, √, ²) never turn into broken tags or garbage codes (#$*, &nbsp;).
 * 3. Safely distinguishes real HTML tags from math inequalities (e.g., "2 < x < 10" or "a<b").
 * 4. Wraps imported plain text into clean <p>...</p> HTML matching manual ReactQuill output.
 */

const NAMED_ENTITIES = {
  nbsp: " ",
  ensp: " ",
  emsp: " ",
  thinsp: " ",
  lt: "<",
  gt: ">",
  amp: "&",
  quot: '"',
  apos: "'",
  times: "×",
  divide: "÷",
  plusmn: "±",
  minus: "−",
  le: "≤",
  ge: "≥",
  ne: "≠",
  asymp: "≈",
  equiv: "≡",
  deg: "°",
  sup1: "¹",
  sup2: "²",
  sup3: "³",
  frac12: "½",
  frac14: "¼",
  frac34: "¾",
  radic: "√",
  infin: "∞",
  pi: "π",
  Pi: "Π",
  alpha: "α",
  beta: "β",
  gamma: "γ",
  Gamma: "Γ",
  delta: "δ",
  Delta: "Δ",
  theta: "θ",
  Theta: "Θ",
  lambda: "λ",
  mu: "μ",
  sigma: "σ",
  Sigma: "Σ",
  omega: "ω",
  Omega: "Ω",
  sum: "∑",
  int: "∫",
  prod: "∏",
  part: "∂",
  nabla: "∇",
  forall: "∀",
  exist: "∃",
  isin: "∈",
  notin: "∉",
  cap: "∩",
  cup: "∪",
  sub: "⊂",
  sup: "⊃",
  sube: "⊆",
  supe: "⊇",
  oplus: "⊕",
  otimes: "⊗",
  perp: "⊥",
  ang: "∠",
  and: "∧",
  or: "∨",
  rarr: "→",
  larr: "←",
  harr: "↔",
  rArr: "⇒",
  lArr: "⇐",
  hArr: "⇔",
  middot: "·",
  bull: "•",
  ndash: "–",
  mdash: "—",
  lsquo: "‘",
  rsquo: "’",
  ldquo: "“",
  rdquo: "”",
  hellip: "…",
  copy: "©",
  reg: "®",
  trade: "™",
};

const SUPERSCRIPT_MAP = {
  "0": "⁰",
  "1": "¹",
  "2": "²",
  "3": "³",
  "4": "⁴",
  "5": "⁵",
  "6": "⁶",
  "7": "⁷",
  "8": "⁸",
  "9": "⁹",
  "+": "⁺",
  "-": "⁻",
  "−": "⁻",
  "=": "⁼",
  "(": "⁽",
  ")": "⁾",
  n: "ⁿ",
  i: "ⁱ",
};

const SUBSCRIPT_MAP = {
  "0": "₀",
  "1": "₁",
  "2": "₂",
  "3": "₃",
  "4": "₄",
  "5": "₅",
  "6": "₆",
  "7": "₇",
  "8": "₈",
  "9": "₉",
  "+": "₊",
  "-": "₋",
  "−": "₋",
  "=": "₌",
  "(": "₍",
  ")": "₎",
};

const KNOWN_HTML_TAG_REGEX =
  /<\/?(?:p|div|br|b|strong|i|em|u|s|strike|sub|sup|ul|ol|li|table|thead|tbody|tfoot|tr|td|th|img|span|a|h[1-6]|blockquote|pre|code|hr)(?:\s+[a-zA-Z_:][-a-zA-Z0-9_:.]*(?:\s*=\s*(?:"[^"]*"|'[^']*'|[^\s"'=<>`]+))?)*\s*\/?>/i;

/**
 * Remove invisible control/garbage characters and normalize Unicode spaces.
 */
export function sanitizeControlChars(input) {
  if (input === null || input === undefined) return "";
  return String(input)
    .replace(/\r\n?/g, "\n")
    // Convert Unicode NBSP & exotic spaces into normal ASCII space
    .replace(/[\u00A0\u1680\u2000-\u200A\u202F\u205F\u3000]/g, " ")
    // Remove zero-width chars, BOM, soft hyphens, replacement char & ASCII control chars (keep \n and \t)
    .replace(/[\u200B-\u200D\uFEFF\u00AD\uFFFD\x00-\x08\x0B\x0C\x0E-\x1F\x7F]/g, "")
    .replace(/\t/g, " ");
}

/**
 * Decode named and numeric HTML entities cleanly.
 */
export function decodeHtmlEntities(input) {
  if (input === null || input === undefined) return "";
  return String(input)
    .replace(/&([a-zA-Z0-9]+);/g, (match, name) =>
      Object.prototype.hasOwnProperty.call(NAMED_ENTITIES, name)
        ? NAMED_ENTITIES[name]
        : match,
    )
    .replace(/&#(\d+);/g, (match, dec) => {
      const code = parseInt(dec, 10);
      if (isNaN(code) || code <= 0 || code > 0x10ffff) return "";
      if (code === 160) return " ";
      try {
        return String.fromCodePoint(code);
      } catch {
        return match;
      }
    })
    .replace(/&#x([0-9a-fA-F]+);/g, (match, hex) => {
      const code = parseInt(hex, 16);
      if (isNaN(code) || code <= 0 || code > 0x10ffff) return "";
      if (code === 160) return " ";
      try {
        return String.fromCodePoint(code);
      } catch {
        return match;
      }
    });
}

/**
 * Escape raw plain text so math operators (<, >, &) never break HTML rendering.
 */
export function escapeHtml(input) {
  if (input === null || input === undefined) return "";
  return String(input)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
}

/**
 * Parse legacy CandyCBT option string (`FILE#####TEXT`).
 */
export function stripLegacyOptionPrefix(raw) {
  if (!raw) return { file: "", text: "" };
  const str = String(raw);
  const idx = str.indexOf("#####");
  if (idx === -1) {
    return { file: "", text: str };
  }

  let filePart = str.slice(0, idx).trim();
  let textPart = str.slice(idx + 5);

  // Guard against corrupted media where HTML ended up before #####
  if (filePart.includes("<") || filePart.includes(">")) {
    textPart = `${filePart}<br/>${textPart}`;
    filePart = "";
  }

  return { file: filePart, text: textPart };
}

function toMappedScript(content, map, fallbackPrefix) {
  const plain = sanitizeControlChars(
    decodeHtmlEntities(content.replace(/<[^>]+>/g, "")),
  ).trim();
  if (!plain) return "";
  const chars = [...plain];
  if (chars.every((c) => Object.prototype.hasOwnProperty.call(map, c))) {
    return chars.map((c) => map[c]).join("");
  }
  return `${fallbackPrefix}(${plain})`;
}

/**
 * Convert stored HTML soal / option into clean, human-readable text for Excel export or table preview.
 */
export function htmlToExcelText(rawHtml, { isOption = false } = {}) {
  if (rawHtml === null || rawHtml === undefined) return "";
  let text = String(rawHtml);

  if (isOption) {
    const parsed = stripLegacyOptionPrefix(text);
    text = parsed.file ? `[FILE:${parsed.file}] ${parsed.text}` : parsed.text;
  }

  // Remove HTML comments / Word MSO tags / script / style blocks
  text = text
    .replace(/<!--[\s\S]*?-->/g, "")
    .replace(/<script[\s\S]*?<\/script>/gi, "")
    .replace(/<style[\s\S]*?<\/style>/gi, "");

  // Replace <img> tags (especially huge base64) with clean marker
  text = text.replace(/<img\b[^>]*>/gi, " [GAMBAR] ");

  // Convert superscripts & subscripts cleanly before stripping tags
  text = text
    .replace(/<sup\b[^>]*>([\s\S]*?)<\/sup>/gi, (_, inner) =>
      toMappedScript(inner, SUPERSCRIPT_MAP, "^"),
    )
    .replace(/<sub\b[^>]*>([\s\S]*?)<\/sub>/gi, (_, inner) =>
      toMappedScript(inner, SUBSCRIPT_MAP, "_"),
    );

  // Convert structural breaks to newlines
  text = text
    .replace(/<br\s*\/?>/gi, "\n")
    .replace(/<\/(?:p|div|h[1-6]|blockquote|tr)>/gi, "\n")
    .replace(/<li\b[^>]*>/gi, "• ")
    .replace(/<\/li>/gi, "\n")
    .replace(/<\/(?:td|th)>/gi, " | ");

  // Strip remaining HTML tags
  text = text.replace(/<[^>]+>/g, "");

  // Decode entities & sanitize spaces/control characters
  text = sanitizeControlChars(decodeHtmlEntities(text));

  // Tidy whitespace per line without destroying intentional paragraphs
  text = text
    .split("\n")
    .map((line) => line.replace(/ {2,}/g, " ").trim())
    .join("\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();

  return text;
}

/**
 * Convert Excel cell value (plain text or valid HTML) into normalized HTML
 * matching manual ReactQuill input in SoalForm.js.
 */
export function excelTextToCleanHtml(
  rawInput,
  { isOption = false, file = "" } = {},
) {
  if (rawInput === null || rawInput === undefined) {
    return isOption && file ? `${file}#####` : "";
  }

  let text = sanitizeControlChars(String(rawInput));

  // If user pasted an option that already had a legacy ##### prefix, strip it first
  let resolvedFile = file || "";
  if (isOption && text.includes("#####")) {
    const parsed = stripLegacyOptionPrefix(text);
    if (!resolvedFile && parsed.file) resolvedFile = parsed.file;
    text = parsed.text;
  }

  text = text.trim();
  if (!text || text === "<p><br></p>" || text === "<p></p>") {
    return isOption && resolvedFile ? `${resolvedFile}#####` : "";
  }

  let htmlResult = "";

  if (KNOWN_HTML_TAG_REGEX.test(text)) {
    // Already contains valid HTML tags: sanitize & clean NBSP / MSO artifacts
    htmlResult = text
      .replace(/<!--[\s\S]*?-->/g, "")
      .replace(/<script[\s\S]*?<\/script>/gi, "")
      .replace(/<style[\s\S]*?<\/style>/gi, "")
      .replace(/<\/?o:p[^>]*>/gi, "")
      .replace(/&nbsp;/gi, " ")
      .replace(/&#160;/gi, " ")
      .replace(/ {2,}/g, " ")
      .trim();

    if (!/^<(?:p|div|ul|ol|table|blockquote|h[1-6])\b/i.test(htmlResult)) {
      htmlResult = `<p>${htmlResult}</p>`;
    }
  } else {
    // Plain text from Excel (including math formulas like "2 < x < 10" or "a < b & c > d"):
    // 1. Decode any pre-existing entities (like &nbsp; or &times;) so they don't get double-escaped
    const decoded = sanitizeControlChars(decodeHtmlEntities(text));

    // 2. Escape <, >, & safely and wrap lines in <p>...</p> matching ReactQuill
    const lines = decoded
      .split("\n")
      .map((line) => line.replace(/ {2,}/g, " ").trim())
      .filter((line, idx, arr) => line !== "" || (idx > 0 && arr[idx - 1] !== ""));

    if (lines.length === 0) {
      htmlResult = "";
    } else {
      htmlResult = lines
        .map((line) => (line === "" ? "<p><br></p>" : `<p>${escapeHtml(line)}</p>`))
        .join("");
    }
  }

  return isOption ? `${resolvedFile}#####${htmlResult}` : htmlResult;
}

/**
 * Clean plain string fields (NIS, NIP, Nama, Kelas, Jurusan) from Excel imports.
 */
export function cleanPlainField(input) {
  if (input === null || input === undefined) return "";
  return sanitizeControlChars(decodeHtmlEntities(String(input)))
    .replace(/\s+/g, " ")
    .trim();
}
