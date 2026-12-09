#!/usr/bin/env node
// Uploads an epic's approved design files (HTML screens, images) to the project wiki as
// attachments, so they stop living only on the machine of whoever ran /orbit:create-epic.
//
// Why a program and not the agent: the Azure DevOps MCP writes wiki text only, and an agent would
// have to type a whole file out again, which is slow and can silently corrupt it. This sends the
// file's bytes as they are.
//
// One direction only: this machine -> wiki. It adds attachments; it never changes or deletes a
// page or an attachment. An attachment's name carries its content's id, so the same file is never
// sent twice and a changed file doesn't replace the earlier version.
//
// Usage: node wiki-attach.mjs --epic "<epic title>" [--repo <dir>] [--no-capture] <file> [<file>...]
//   --epic        the epic's title: every attachment's name starts with it
//   --repo        the repo with .claude/orbit.json (default: the current folder). Files must be inside it.
//   --no-capture  don't make a PNG capture of each HTML
// Prints a JSON report. Exit codes: 0 done (the report's "failed" lists the files that didn't go
// up), 2 bad configuration or arguments, 3 no Azure CLI session, 1 other.
import { readFileSync, existsSync, statSync, realpathSync, mkdtempSync, rmSync } from "node:fs";
import { spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import { join, resolve, relative, isAbsolute, extname } from "node:path";
import { tmpdir } from "node:os";
import { pathToFileURL } from "node:url";
import { readConfig, azToken } from "./wiki-pull.mjs";

const API = "api-version=7.1";
const MAX_MB = 19; // the wiki's limit for one attachment
const IMAGES = [".png", ".jpg", ".jpeg", ".gif"];
const PAGES = [".html", ".htm"];
const TYPES = [...PAGES, ...IMAGES, ".pdf"];

// --- pure parts ---

const slug = (s) =>
  s
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
const contentId = (bytes) => createHash("sha256").update(bytes).digest("hex").slice(0, 8);
const fileName = (file) => file.split(/[\\/]/).pop();
const outside = (root, full) => {
  const rel = relative(root, full);
  return rel.startsWith("..") || isAbsolute(rel);
};

// <epic>-<file>-<content id>.<ext>: the same content always gets the same name.
export function attachmentName(epic, file, bytes) {
  const ext = extname(file).toLowerCase();
  const stem = fileName(file).slice(0, -ext.length || undefined);
  return [slug(epic), slug(stem), contentId(bytes)].filter(Boolean).join("-") + ext;
}

// The files next to an HTML that it needs to look right. They don't go up with it.
export function localRefs(html) {
  const refs = [];
  for (const m of html.matchAll(/\b(?:src|href)\s*=\s*(?:"([^"]*)"|'([^']*)')/gi)) {
    const ref = (m[1] ?? m[2]).trim();
    if (!ref || ref.startsWith("#") || ref.startsWith("//") || /^[a-z][a-z0-9+.-]*:/i.test(ref)) continue;
    if (!refs.includes(ref)) refs.push(ref);
  }
  return refs;
}

// A browser that can make a capture without opening a window, or null.
export function findBrowser(platform, env, exists) {
  let candidates;
  if (platform === "darwin") {
    candidates = ["Google Chrome", "Microsoft Edge", "Chromium"].map((n) => `/Applications/${n}.app/Contents/MacOS/${n}`);
  } else if (platform === "win32") {
    const roots = [env.ProgramFiles, env["ProgramFiles(x86)"], env.LOCALAPPDATA].filter(Boolean);
    candidates = [...roots.map((r) => `${r}\\Google\\Chrome\\Application\\chrome.exe`), ...roots.map((r) => `${r}\\Microsoft\\Edge\\Application\\msedge.exe`)];
  } else {
    const dirs = (env.PATH || "").split(":").filter(Boolean);
    candidates = ["google-chrome", "google-chrome-stable", "chromium", "chromium-browser", "microsoft-edge"].flatMap((n) => dirs.map((d) => `${d}/${n}`));
  }
  return candidates.find((c) => exists(c)) ?? null;
}

// --- the upload ---

// `api(url)` returns the parsed JSON, or null for what doesn't exist. `put(url, bytes)` sends an
// attachment and returns what the wiki answers. `capture(file)` returns the path of a PNG of that
// HTML, or null when it can't make one; leave it out for no captures.
export async function attach({ config, repo, epic, files, api, put, capture }) {
  const e = encodeURIComponent;
  const base = `https://dev.azure.com/${e(config.organization)}/${e(config.project)}/_apis`;
  const wikiUrl = `${base}/wiki/wikis/${e(config.wiki.name)}`;

  const wiki = await api(`${wikiUrl}?${API}`);
  if (!wiki) throw new Error(`the wiki "${config.wiki.name}" was not found in the project "${config.project}"`);
  const mapped = (wiki.mappedPath || "/").replace(/\/$/, "");

  const path = (name) => `/.attachments/${name}`;
  const has = async (name) => Boolean(await api(`${base}/git/repositories/${e(wiki.repositoryId)}/items?path=${e(mapped + path(name))}&${API}`));
  const send = async (name, bytes) => {
    const created = await put(`${wikiUrl}/attachments?name=${e(name)}&${API}`, bytes);
    return { path: created?.path || path(name), state: "new" };
  };
  const sendOnce = async (name, bytes) => ((await has(name)) ? { path: path(name), state: "same" } : send(name, bytes));

  const root = resolve(repo);
  const report = { wiki: config.wiki.name, epic, files: [], failed: [], notes: [] };
  for (const file of files) {
    try {
      const full = resolve(root, file);
      if (outside(root, full)) throw new Error("it is outside the repo");
      const ext = extname(full).toLowerCase();
      if (!TYPES.includes(ext)) throw new Error(`a file of type "${ext || "none"}" isn't a design file (${TYPES.join(", ")})`);
      if (!existsSync(full) || !statSync(full).isFile()) throw new Error("file not found");
      // A link inside the repo can still point outside it.
      if (outside(realpathSync(root), realpathSync(full))) throw new Error("it is outside the repo");
      if (statSync(full).size > MAX_MB * 1024 * 1024) throw new Error(`it is larger than ${MAX_MB} MB, the most the wiki takes in one attachment`);

      const bytes = readFileSync(full);
      const name = attachmentName(epic, full, bytes);
      const label = fileName(full);
      const stem = label.slice(0, -ext.length);
      const entry = { file, ...(await sendOnce(name, bytes)), capture: null };
      entry.markdown = IMAGES.includes(ext) ? `![${stem}](${entry.path})` : `[${label}](${entry.path})`;

      if (PAGES.includes(ext)) {
        const refs = localRefs(bytes.toString("utf8"));
        if (refs.length) report.notes.push(`${label} needs files that don't go up with it (${refs.join(", ")}): opened from the wiki, it will look broken.`);
        if (capture) {
          // The capture is named after the HTML's content, so it is made once per version.
          const png = name.slice(0, -ext.length) + ".png";
          try {
            if (await has(png)) entry.capture = { path: path(png), state: "same" };
            else {
              const shot = await capture(full);
              if (shot) entry.capture = await send(png, readFileSync(shot));
              else report.notes.push(`${label}: no capture was made (it needs Chrome, Edge or Chromium on this machine). The page will show only the link.`);
            }
          } catch (error) {
            report.notes.push(`${label}: its capture didn't go up (${error.message || error}). The page will show only the link.`);
          }
          if (entry.capture) entry.markdown = `![${stem}](${entry.capture.path})\n\n${entry.markdown}`;
        }
      }
      report.files.push(entry);
    } catch (error) {
      report.failed.push({ file, error: String(error.message || error) });
    }
  }
  return report;
}

// --- command line ---

// A PNG of the page's first screen, made by a browser that opens no window and uses a throwaway profile.
export function shoot(browser, html, work) {
  const png = join(work, `${contentId(html)}.png`);
  spawnSync(
    browser,
    ["--headless=new", "--disable-gpu", "--hide-scrollbars", "--no-first-run", "--no-default-browser-check", `--user-data-dir=${join(work, "profile")}`, "--window-size=1280,900", `--screenshot=${png}`, pathToFileURL(html).href],
    { timeout: 45000, stdio: "ignore", windowsHide: true },
  );
  return existsSync(png) ? png : null;
}

async function main() {
  const fail = (code, message) => {
    process.stderr.write(`orbit wiki-attach: ${message}\n`);
    process.exit(code);
  };
  const argv = process.argv.slice(2);
  const opts = {};
  const files = [];
  for (let i = 0; i < argv.length; i++) {
    if (argv[i] === "--epic" || argv[i] === "--repo") opts[argv[i]] = argv[++i];
    else if (argv[i] === "--no-capture") opts.noCapture = true;
    else if (argv[i].startsWith("--")) fail(2, `unknown option ${argv[i]}.`);
    else files.push(argv[i]);
  }
  if (!opts["--epic"]?.trim()) fail(2, 'missing --epic "<epic title>".');
  if (!files.length) fail(2, "no files to upload.");

  const repo = resolve(opts["--repo"] || process.cwd());
  const config = readConfig(repo);
  if (!config) fail(2, `no .claude/orbit.json in ${repo}. Run /orbit:setup first.`);
  if (!config.organization || !config.project || !config.wiki?.name) fail(2, "the configuration has no organization, project or wiki.name.");

  const token = azToken();
  if (!token) fail(3, "no Azure CLI session. Install the Azure CLI and run `az login --allow-no-subscriptions` once.");

  const headers = { Authorization: `Bearer ${token}`, Accept: "application/json" };
  const answer = async (res, url) => {
    // A sign-in page instead of JSON means the session can't reach this organization.
    if (res.ok && (res.headers.get("content-type") || "").includes("json")) return res.json();
    const why = await res.json().then((j) => j?.message, () => "");
    throw new Error(`Azure DevOps answered ${res.status} for ${new URL(url).pathname}${why ? `: ${why}` : ""}`);
  };
  const api = async (url) => {
    const res = await fetch(url, { headers });
    return res.status === 404 ? null : answer(res, url);
  };
  // The wiki's attachment call takes the file as base64 text in an octet-stream body.
  const put = async (url, bytes) =>
    answer(await fetch(url, { method: "PUT", headers: { ...headers, "Content-Type": "application/octet-stream" }, body: Buffer.from(bytes).toString("base64") }), url);

  const browser = opts.noCapture ? null : findBrowser(process.platform, process.env, existsSync);
  const work = mkdtempSync(join(tmpdir(), "orbit-capture-"));
  try {
    const capture = opts.noCapture ? undefined : (html) => (browser ? shoot(browser, html, work) : null);
    const report = await attach({ config, repo, epic: opts["--epic"].trim(), files, api, put, capture });
    process.stdout.write(JSON.stringify(report, null, 2) + "\n");
  } finally {
    rmSync(work, { recursive: true, force: true });
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  main().catch((error) => {
    process.stderr.write(`orbit wiki-attach: ${error.message || error}\n`);
    process.exit(1);
  });
}
