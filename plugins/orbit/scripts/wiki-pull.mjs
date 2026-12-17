#!/usr/bin/env node
// Brings the project's wiki pages (context, code map, ideas, epics) to a local, read-only copy,
// with the design files and images those pages link (the wiki's attachments).
//
// Why a program and not the agent: an agent would have to read each page and type it out again,
// which is slow and can silently shorten a long page; and the wiki's page list carries nothing
// that tells whether a page changed. A wiki is a git repository underneath, so every page has a
// content id that changes exactly when its text does: one call says what is new, changed or gone,
// and only those pages are fetched, byte for byte.
//
// One direction only: wiki -> this machine. Nothing here writes to Azure DevOps.
//
// Usage: node wiki-pull.mjs [--status] [--repo <dir>] [--out <dir>]
//   --status   compare and report; write nothing
//   --repo     the repo with .claude/orbit.json (default: the current folder)
//   --out      where the copy goes (default: <repo>/.orbit/wiki)
// Prints a JSON report. Exit codes: 0 done, 2 bad configuration, 3 no Azure CLI session, 1 other.
import { readFileSync, writeFileSync, mkdirSync, rmSync, existsSync } from "node:fs";
import { spawnSync } from "node:child_process";
import { join, dirname, resolve, extname } from "node:path";
import { pathToFileURL } from "node:url";

const ADO_RESOURCE = "499b84ac-1321-427f-aa17-267ca6975798";
const API = "api-version=7.1";
// What is worth bringing from the wiki's attachments: screens, images and documents. No video or archives.
const ATTACHED = [".html", ".htm", ".png", ".jpg", ".jpeg", ".gif", ".pdf"];

// --- pure parts ---

export function flatten(node) {
  if (!node) return [];
  return [{ path: node.path, gitItemPath: node.gitItemPath }, ...(node.subPages || []).flatMap(flatten)];
}

// The wiki path as a relative file path. Each part is cleaned on its own, so a path can never
// leave the copy's folder.
export function localFile(wikiPath) {
  const parts = wikiPath
    .split("/")
    .filter(Boolean)
    .map((p) => (p === "." || p === ".." ? "-" : p.replace(/[<>:"|?*\\\u0000-\u001f]/g, "-")));
  return join(...parts) + ".md";
}

export function classify(before, now) {
  const old = new Map(before.map((p) => [p.path, p.objectId]));
  const seen = new Set(now.map((p) => p.path));
  const result = now.map((p) => ({
    ...p,
    state: !old.has(p.path) ? "new" : p.objectId && old.get(p.path) === p.objectId ? "same" : "changed",
  }));
  for (const p of before) if (!seen.has(p.path)) result.push({ ...p, state: "gone" });
  return result;
}

const plain = (s) => s.replace(/[*_`]/g, "").trim();

// The idea's state line ("Estado: borrador"), bold or not. "" when the page has none.
export function ideaState(content) {
  const m = content.match(/^\s*\**\s*(?:Estado|State|Status)\s*:?\**\s*:?\s*(.+)$/im);
  if (!m) return "";
  const value = plain(m[1]).replace(/\.$/, "");
  return /^(borrador|lista|draft|ready)$/i.test(value) ? value.toLowerCase() : value;
}

// First line of running text: no headings, no "Field: value" header lines, no comments, no tables.
export function summary(content) {
  for (const raw of content.replace(/<!--[\s\S]*?-->/g, "").split("\n")) {
    const line = raw.trim();
    if (!line || /^(#|\||-{3,}|>|\[\[)/.test(line)) continue;
    if (/^\**[^*:]{1,40}:\**\s/.test(line) || /^\**[^*:]{1,40}:\**$/.test(line)) continue;
    return plain(line.replace(/^[-*]\s+(\[.\]\s+)?/, "")).slice(0, 160);
  }
  return "";
}

// The commit the code map was made from, written on its first page as: **Commit:** `abc1234`
export function referenceCommit(content) {
  return content.match(/\bcommit\b[^`\n]*`([0-9a-f]{7,40})`/i)?.[1] ?? "";
}

// The commit up to which the tech lead reviewed the map, when automatic runs (`/orbit:map auto`)
// wrote after it. They leave this line on the map's first page:
// **Actualización automática:** de `abc1234` a `def5678` (2026-12-16), sin revisar.
// "" when the page has no such line: everything on the map was reviewed.
export function referenceReviewed(content) {
  return content.match(/^\**\s*Actualizaci[oó]n autom[aá]tica\s*:?\**\s*:?[^`\n]*`([0-9a-f]{7,40})`/im)?.[1] ?? "";
}

// The attached files a page links, as `](/.attachments/<name>)`. A name is a plain file name: one
// that would leave the folder, or that a file system can't hold, is left out.
export function attachmentNames(content) {
  const names = [];
  for (const m of content.matchAll(/\]\(\s*\/?\.attachments\/([^)\s]+)/g)) {
    let name;
    try {
      name = decodeURIComponent(m[1]);
    } catch {
      continue;
    }
    if (name.startsWith(".") || /[\\/<>:"|?*\u0000-\u001f]/.test(name)) continue;
    if (ATTACHED.includes(extname(name).toLowerCase()) && !names.includes(name)) names.push(name);
  }
  return names;
}

export function pageLink(config, wikiPath) {
  const e = encodeURIComponent;
  return `https://dev.azure.com/${e(config.organization)}/${e(config.project)}/_wiki/wikis/${e(config.wiki.name)}?pagePath=${e(wikiPath)}`;
}

const roots = (config) => ({
  context: config.wiki.contextPath || "/Contexto",
  reference: config.wiki.referencePath || "/Referencia",
  contract: config.wiki.contractPath || "/Contrato-de-historias",
  ideas: config.wiki.ideasPath || "/Ideas",
  epics: config.wiki.epicsPath || "/Epicas",
});
const under = (path, root) => path.startsWith(root + "/");
const name = (path) => path.split("/").pop();
const href = (file) => file.split(/[\\/]/).map(encodeURIComponent).join("/").replace(/%2D/g, "-");

export function renderIndex(config, pages, missing, today) {
  const r = roots(config);
  const link = (p) => `[${name(p.path)}](${href(p.file)}) ([wiki](${pageLink(config, p.path)}))`;
  const out = [`# Project context (local copy of the wiki, read only)`, ``, `Brought on ${today}. Change pages in the wiki, not here.`, ``, `## Context`, ``];
  const context = pages.filter((p) => p.path === r.context || under(p.path, r.context));
  if (context.length) for (const p of context) out.push(`- ${link(p)}`);
  else out.push(`- The context page \`${r.context}\` doesn't exist in the wiki yet. \`/orbit:context write\` helps to write it.`);
  out.push(``, `## Story contract`, ``);
  const contract = pages.find((p) => p.path === r.contract);
  if (contract) out.push(`- ${link(contract)} — what every story must have. This page is the contract in force.`);
  else out.push(`- The contract \`${r.contract}\` isn't in the wiki: the repo's copy or the plugin's default is used.`);
  out.push(``, `## Reference (map of the code)`, ``);
  const ref = pages.filter((p) => p.path === r.reference || under(p.path, r.reference));
  if (!ref.length) out.push(`- There is no map of the code in the wiki yet (\`${r.reference}\`). \`/orbit:map\` makes it.`);
  for (const p of ref) {
    const root = p.path === r.reference;
    const unreviewed = root && p.refReviewed ? `; updated by automatic runs since \`${p.refReviewed}\`, not reviewed by the tech lead yet` : "";
    out.push(`- ${link(p)}${root ? ` — made from commit \`${p.refCommit || "unknown"}\`${unreviewed}` : ""}`);
  }
  out.push(``, `## Ideas`, ``);
  const ideas = pages.filter((p) => under(p.path, r.ideas));
  if (!ideas.length) out.push(missing.includes(r.ideas) ? `- \`${r.ideas}\` doesn't exist in the wiki.` : `- None yet.`);
  for (const p of ideas) out.push(`- ${link(p)} — ${p.ideaState || "no state"}${p.summary ? `. ${p.summary}` : ""}`);
  out.push(``, `## Epics`, ``);
  const epics = pages.filter((p) => under(p.path, r.epics) && !p.path.slice(r.epics.length + 1).includes("/"));
  if (!epics.length) out.push(missing.includes(r.epics) ? `- \`${r.epics}\` doesn't exist in the wiki.` : `- None yet.`);
  for (const e of epics) {
    const docs = pages.filter((p) => under(p.path, e.path)).map((p) => `[${p.path.slice(e.path.length + 1)}](${href(p.file)})`);
    out.push(`- ${link(e)}${docs.length ? `: ${docs.join(", ")}` : ""}`);
  }
  const attached = pages.flatMap((p) => (p.attachments || []).map((file) => ({ file, page: p.path })));
  if (attached.length) {
    out.push(``, `## Design files`, ``, "Screens and images the pages link as `/.attachments/<name>`. They are in `.attachments/`, next to this file.", ``);
    for (const a of attached) out.push(`- [${a.file}](.attachments/${href(a.file)}) — linked from ${a.page}`);
  }
  return out.join("\n") + "\n";
}

// --- the pull ---

// `api(url)` returns the parsed JSON, or null for a page that doesn't exist. `download(url)` returns
// a file's bytes, or null when the wiki doesn't have it; without it no attached file is brought.
export async function pull({ config, out, api, download, today, statusOnly = false }) {
  const e = encodeURIComponent;
  const base = `https://dev.azure.com/${e(config.organization)}/${e(config.project)}/_apis`;
  const wikiUrl = `${base}/wiki/wikis/${e(config.wiki.name)}`;
  const r = roots(config);

  const wiki = await api(`${wikiUrl}?${API}`);
  if (!wiki) throw new Error(`the wiki "${config.wiki.name}" was not found in the project "${config.project}"`);

  const missing = [];
  let listed = [];
  for (const root of [r.context, r.reference, r.ideas, r.epics]) {
    const tree = await api(`${wikiUrl}/pages?path=${e(root)}&recursionLevel=full&includeContent=false&${API}`);
    if (tree) listed.push(...flatten(tree));
    else missing.push(root);
  }
  // The story contract is one optional page: without it the repo's copy or the plugin's default applies.
  const contractPage = await api(`${wikiUrl}/pages?path=${e(r.contract)}&recursionLevel=none&includeContent=false&${API}`);
  if (contractPage) listed.push({ path: contractPage.path, gitItemPath: contractPage.gitItemPath });

  // The content id of every page file, in one call.
  const mapped = (wiki.mappedPath || "/").replace(/\/$/, "");
  const items = await api(`${base}/git/repositories/${e(wiki.repositoryId)}/items?scopePath=${e(mapped || "/")}&recursionLevel=Full&${API}`);
  const ids = new Map((items?.value || []).map((i) => [i.path, i.objectId]));
  listed = listed.map((p) => ({ path: p.path, file: localFile(p.path), objectId: ids.get(mapped + p.gitItemPath) }));

  const indexFile = join(out, "index.json");
  let before = [];
  try {
    before = JSON.parse(readFileSync(indexFile, "utf8")).pages || [];
  } catch {}
  const known = new Map(before.map((p) => [p.path, p]));
  // A page the index knows but whose file is gone is brought again.
  const pages = classify(before, listed).map((p) =>
    p.state === "same" && !existsSync(join(out, p.file)) ? { ...p, state: "changed" } : p,
  );

  if (statusOnly) return { pulledAt: null, out, missing, pages: pages.map(({ path, state }) => ({ path, state })) };

  const kept = [];
  const failed = [];
  for (const p of pages) {
    const target = join(out, p.file);
    if (p.state === "gone") {
      rmSync(target, { force: true });
      continue;
    }
    if (p.state === "same") {
      kept.push({ ...known.get(p.path), ...p });
      continue;
    }
    try {
      const page = await api(`${wikiUrl}/pages?path=${e(p.path)}&includeContent=true&${API}`);
      const content = page?.content ?? "";
      mkdirSync(dirname(target), { recursive: true });
      writeFileSync(
        target,
        `<!-- Copy of the wiki page ${p.path}, brought on ${today}. Read only: change it in the wiki.\n     ${pageLink(config, p.path)} -->\n\n${content}`,
      );
      const attached = attachmentNames(content);
      kept.push({
        ...p,
        pulledAt: today,
        ...(attached.length ? { attachments: attached } : {}),
        ...(under(p.path, r.ideas) ? { ideaState: ideaState(content), summary: summary(content) } : {}),
        ...(p.path === r.reference ? { refCommit: referenceCommit(content), ...(referenceReviewed(content) ? { refReviewed: referenceReviewed(content) } : {}) } : {}),
      });
    } catch (error) {
      failed.push({ path: p.path, error: String(error.message || error) });
      // Keep the old copy and its old id, so the next run tries again.
      if (known.has(p.path)) kept.push({ ...known.get(p.path), state: "failed" });
    }
  }

  // An attached file never changes: a new version of a design goes up under a new name. So a file
  // already in the copy is kept, and one that failed is tried again on the next run.
  const attachments = [];
  for (const name of download ? [...new Set(kept.flatMap((p) => p.attachments || []))] : []) {
    const target = join(out, ".attachments", name);
    if (existsSync(target)) {
      attachments.push({ name, state: "same" });
      continue;
    }
    try {
      const bytes = await download(`${base}/git/repositories/${e(wiki.repositoryId)}/items?path=${e(`${mapped}/.attachments/${name}`)}&download=true&${API}`);
      if (!bytes) throw new Error("not found in the wiki");
      mkdirSync(dirname(target), { recursive: true });
      writeFileSync(target, bytes);
      attachments.push({ name, state: "new" });
    } catch (error) {
      attachments.push({ name, state: "failed", error: String(error.message || error) });
    }
  }

  mkdirSync(out, { recursive: true });
  const stored = kept.map(({ state, ...p }) => p);
  writeFileSync(indexFile, JSON.stringify({ pulledAt: today, wiki: config.wiki.name, missing, pages: stored }, null, 2) + "\n");
  writeFileSync(join(out, "INDEX.md"), renderIndex(config, stored, missing, today));

  const refRoot = stored.find((p) => p.path === r.reference);
  const contractStored = stored.find((p) => p.path === r.contract);
  return {
    pulledAt: today,
    out,
    missing,
    failed,
    attachments,
    contract: contractStored ? { path: r.contract, file: contractStored.file } : null,
    reference: refRoot ? { path: r.reference, commit: refRoot.refCommit || "", ...(refRoot.refReviewed ? { reviewed: refRoot.refReviewed } : {}) } : null,
    pages: pages.map(({ path, state }) => {
      const k = kept.find((x) => x.path === path);
      return { path, state: failed.some((f) => f.path === path) ? "failed" : state, ...(k?.ideaState !== undefined ? { ideaState: k.ideaState } : {}) };
    }),
  };
}

// The repo's configuration, or null. A repo set up when the plugin was called orbita (2.x) or
// ai-flow still has .claude/orbita.json or .claude/ai-flow.json: read when the new file isn't there.
export function readConfig(repo) {
  for (const name of ["orbit.json", "orbita.json", "ai-flow.json"]) {
    try {
      return JSON.parse(readFileSync(join(repo, ".claude", name), "utf8"));
    } catch {}
  }
  return null;
}

// --- command line ---

// The token stays in this process's memory: it is never printed or written to disk.
export function azToken() {
  const windows = process.platform === "win32";
  const args = ["account", "get-access-token", "--resource", ADO_RESOURCE, "--query", "accessToken", "--output", "tsv"];
  const tenant = (process.env.ORBIT_ADO_TENANT || process.env.ORBITA_ADO_TENANT || process.env.AI_FLOW_ADO_TENANT || "").trim();
  if (tenant && /^[A-Za-z0-9.-]+$/.test(tenant)) args.push("--tenant", tenant);
  try {
    const r = spawnSync(windows ? "az.cmd" : "az", args, { shell: windows, windowsHide: true, timeout: 20000, stdio: ["ignore", "pipe", "ignore"], encoding: "utf8" });
    return r.status === 0 ? r.stdout.trim() : "";
  } catch {
    return "";
  }
}

async function main() {
  const argv = process.argv.slice(2);
  const opt = (flag) => (argv.includes(flag) ? argv[argv.indexOf(flag) + 1] : undefined);
  const repo = resolve(opt("--repo") || process.cwd());
  const fail = (code, message) => {
    process.stderr.write(`orbit wiki-pull: ${message}\n`);
    process.exit(code);
  };

  const config = readConfig(repo);
  if (!config) fail(2, `no .claude/orbit.json in ${repo}. Run /orbit:setup first.`);
  if (!config.organization || !config.project || !config.wiki?.name) fail(2, "the configuration has no organization, project or wiki.name.");

  const token = azToken();
  if (!token) fail(3, "no Azure CLI session. Install the Azure CLI and run `az login --allow-no-subscriptions` once.");

  const api = async (url) => {
    const res = await fetch(url, { headers: { Authorization: `Bearer ${token}`, Accept: "application/json" } });
    if (res.status === 404) return null;
    // A sign-in page instead of JSON means the session can't reach this organization.
    if (!res.ok || !(res.headers.get("content-type") || "").includes("json")) throw new Error(`Azure DevOps answered ${res.status} for ${new URL(url).pathname}`);
    return res.json();
  };

  const download = async (url) => {
    const res = await fetch(url, { headers: { Authorization: `Bearer ${token}`, Accept: "application/octet-stream" } });
    if (res.status === 404) return null;
    // 203 is a sign-in page, not the file.
    if (!res.ok || res.status === 203) throw new Error(`Azure DevOps answered ${res.status} for ${new URL(url).pathname}`);
    return Buffer.from(await res.arrayBuffer());
  };

  const report = await pull({
    config,
    out: resolve(opt("--out") || join(repo, ".orbit", "wiki")),
    api,
    download,
    today: new Date().toISOString().slice(0, 10),
    statusOnly: argv.includes("--status"),
  });
  process.stdout.write(JSON.stringify(report, null, 2) + "\n");
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  main().catch((error) => {
    process.stderr.write(`orbit wiki-pull: ${error.message || error}\n`);
    process.exit(1);
  });
}
