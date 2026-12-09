import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, mkdirSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { attachmentName, localRefs, findBrowser, attach } from "./wiki-attach.mjs";

const CONFIG = { organization: "codimersa", project: "Transformación 2.0", wiki: { name: "Transformación-2.0.wiki" } };
const EPIC = "Validar correo";
const NAME = /^validar-correo-correo-flujo-[0-9a-f]{8}\.html$/;

// A stand-in for the wiki: what it holds, and what was sent to it.
function fakeWiki({ rejects = () => false } = {}) {
  const stored = new Map();
  const sent = [];
  const api = async (url) => {
    const u = new URL(url);
    if (!u.pathname.endsWith("/items")) return { repositoryId: "repo-1", mappedPath: "/" };
    const path = u.searchParams.get("path");
    return stored.has(path) ? { path } : null;
  };
  const put = async (url, bytes) => {
    const name = new URL(url).searchParams.get("name");
    if (rejects(name)) throw new Error("Azure DevOps answered 413");
    sent.push(name);
    stored.set("/.attachments/" + name, Buffer.from(bytes));
    return { name, path: "/.attachments/" + name };
  };
  return { api, put, sent, stored };
}

const repoWith = (files) => {
  const repo = mkdtempSync(join(tmpdir(), "wiki-attach-"));
  for (const [path, content] of Object.entries(files)) {
    mkdirSync(join(repo, path, ".."), { recursive: true });
    writeFileSync(join(repo, path), content);
  }
  return repo;
};
const HTML = "<!doctype html><title>Correo</title><h1>Correo</h1>";
const FILE = "_bmad-output/ux/wireframes/correo-flujo.html";

test("attachmentName joins the epic, the file and the content's id, in letters, digits and hyphens", () => {
  const name = attachmentName("Validar correo (PRUEBA)", "wireframes/Correo flujo.html", Buffer.from("a"));
  assert.match(name, /^validar-correo-prueba-correo-flujo-[0-9a-f]{8}\.html$/);
  assert.equal(attachmentName("Validar correo (PRUEBA)", "otra/carpeta/Correo flujo.html", Buffer.from("a")), name);
  assert.notEqual(attachmentName("Validar correo (PRUEBA)", "wireframes/Correo flujo.html", Buffer.from("b")), name);
  assert.match(attachmentName("Épica única", "Diseño.HTM", Buffer.from("a")), /^epica-unica-diseno-[0-9a-f]{8}\.htm$/);
});

test("attach uploads a design file and gives the link to put in the wiki page", async () => {
  const repo = repoWith({ [FILE]: HTML });
  const wiki = fakeWiki();
  const r = await attach({ config: CONFIG, repo, epic: EPIC, files: [FILE], ...wiki });
  assert.equal(wiki.sent.length, 1);
  assert.match(wiki.sent[0], NAME);
  assert.deepEqual(wiki.stored.get("/.attachments/" + wiki.sent[0]), Buffer.from(HTML));
  assert.deepEqual(r.failed, []);
  assert.equal(r.files[0].file, FILE);
  assert.equal(r.files[0].state, "new");
  assert.equal(r.files[0].path, "/.attachments/" + wiki.sent[0]);
  assert.equal(r.files[0].markdown, `[correo-flujo.html](/.attachments/${wiki.sent[0]})`);
});

test("a file the wiki already has is not uploaded again", async () => {
  const repo = repoWith({ [FILE]: HTML });
  const wiki = fakeWiki();
  await attach({ config: CONFIG, repo, epic: EPIC, files: [FILE], ...wiki });
  const again = await attach({ config: CONFIG, repo, epic: EPIC, files: [FILE], ...wiki });
  assert.equal(wiki.sent.length, 1);
  assert.equal(again.files[0].state, "same");
  assert.equal(again.files[0].path, "/.attachments/" + wiki.sent[0]);
});

test("a file that changed goes up under a new name, so the earlier version stays where it was", async () => {
  const repo = repoWith({ [FILE]: HTML });
  const wiki = fakeWiki();
  await attach({ config: CONFIG, repo, epic: EPIC, files: [FILE], ...wiki });
  writeFileSync(join(repo, FILE), HTML + "<p>nuevo</p>");
  const r = await attach({ config: CONFIG, repo, epic: EPIC, files: [FILE], ...wiki });
  assert.equal(r.files[0].state, "new");
  assert.equal(wiki.sent.length, 2);
  assert.notEqual(wiki.sent[0], wiki.sent[1]);
});

test("an HTML gets a capture, uploaded under the same name as a PNG, and the markdown shows it first", async () => {
  const repo = repoWith({ [FILE]: HTML });
  const wiki = fakeWiki();
  const capture = () => {
    const png = join(repo, "captura.png");
    writeFileSync(png, "PNG-BYTES");
    return png;
  };
  const r = await attach({ config: CONFIG, repo, epic: EPIC, files: [FILE], capture, ...wiki });
  const html = r.files[0].path;
  const png = html.replace(/\.html$/, ".png");
  assert.deepEqual(r.files[0].capture, { path: png, state: "new" });
  assert.deepEqual(wiki.stored.get(png), Buffer.from("PNG-BYTES"));
  assert.equal(r.files[0].markdown, `![correo-flujo](${png})\n\n[correo-flujo.html](${html})`);
});

test("the capture of an HTML the wiki already has is not made again", async () => {
  const repo = repoWith({ [FILE]: HTML });
  const wiki = fakeWiki();
  let made = 0;
  const capture = () => {
    made++;
    const png = join(repo, "captura.png");
    writeFileSync(png, "PNG-BYTES");
    return png;
  };
  await attach({ config: CONFIG, repo, epic: EPIC, files: [FILE], capture, ...wiki });
  const again = await attach({ config: CONFIG, repo, epic: EPIC, files: [FILE], capture, ...wiki });
  assert.equal(made, 1);
  assert.equal(again.files[0].capture.state, "same");
  assert.match(again.files[0].markdown, /^!\[correo-flujo\]\(\/\.attachments\/.+\.png\)/);
});

test("without a browser the HTML still goes up, with no capture, and the report says why", async () => {
  const repo = repoWith({ [FILE]: HTML });
  const wiki = fakeWiki();
  const r = await attach({ config: CONFIG, repo, epic: EPIC, files: [FILE], capture: () => null, ...wiki });
  assert.equal(r.files[0].state, "new");
  assert.equal(r.files[0].capture, null);
  assert.equal(r.files[0].markdown, `[correo-flujo.html](${r.files[0].path})`);
  assert.match(r.notes.join("\n"), /correo-flujo\.html.*no capture/);
});

test("an image goes up as it is, and its markdown shows it", async () => {
  const repo = repoWith({ "_bmad-output/ux/pantalla.png": "PNG" });
  const wiki = fakeWiki();
  const r = await attach({ config: CONFIG, repo, epic: EPIC, files: ["_bmad-output/ux/pantalla.png"], capture: () => assert.fail("no capture of an image"), ...wiki });
  assert.match(r.files[0].path, /^\/\.attachments\/validar-correo-pantalla-[0-9a-f]{8}\.png$/);
  assert.equal(r.files[0].markdown, `![pantalla](${r.files[0].path})`);
});

test("a file outside the repo, missing, or of a type the wiki doesn't show is refused, and the rest go up", async () => {
  const repo = repoWith({ [FILE]: HTML, "_bmad-output/ux/notas.env": "SECRET=1" });
  const outside = join(mkdtempSync(join(tmpdir(), "wiki-attach-out-")), "x.html");
  writeFileSync(outside, HTML);
  const wiki = fakeWiki();
  const r = await attach({ config: CONFIG, repo, epic: EPIC, files: [outside, "../x.html", "_bmad-output/ux/notas.env", "no-existe.html", FILE], ...wiki });
  assert.deepEqual(r.files.map((f) => f.file), [FILE]);
  assert.equal(wiki.sent.length, 1);
  assert.equal(r.failed.length, 4);
  assert.match(r.failed[0].error, /outside the repo/);
  assert.match(r.failed[1].error, /outside the repo/);
  assert.match(r.failed[2].error, /type/);
  assert.match(r.failed[3].error, /not found/);
});

test("an upload the wiki rejects is reported for that file, and the rest go up", async () => {
  const repo = repoWith({ [FILE]: HTML, "_bmad-output/ux/wireframes/otro.html": "<p>otro</p>" });
  const wiki = fakeWiki({ rejects: (name) => name.includes("correo-flujo") });
  const r = await attach({ config: CONFIG, repo, epic: EPIC, files: [FILE, "_bmad-output/ux/wireframes/otro.html"], ...wiki });
  assert.deepEqual(r.failed, [{ file: FILE, error: "Azure DevOps answered 413" }]);
  assert.deepEqual(r.files.map((f) => f.file), ["_bmad-output/ux/wireframes/otro.html"]);
});

test("a file over the wiki's 19 MB limit is refused before anything is sent", async () => {
  const repo = repoWith({ "_bmad-output/ux/enorme.html": Buffer.alloc(19 * 1024 * 1024 + 1, "a") });
  const wiki = fakeWiki();
  const r = await attach({ config: CONFIG, repo, epic: EPIC, files: ["_bmad-output/ux/enorme.html"], ...wiki });
  assert.equal(wiki.sent.length, 0);
  assert.match(r.failed[0].error, /19 MB/);
});

test("localRefs lists the local files an HTML needs, and ignores links, anchors and embedded data", () => {
  const html = `
    <link rel="stylesheet" href="css/site.css">
    <img src="./img/logo.png"><img src='data:image/png;base64,AAAA'>
    <script src="https://cdn.example.com/x.js"></script><script src="app.js"></script>
    <a href="#seccion">x</a><a href="https://example.com">y</a><a href="mailto:a@b.c">z</a><a href="//cdn.example.com/y.css">w</a>
    <a href="otra-pantalla.html">otra</a>`;
  assert.deepEqual(localRefs(html), ["css/site.css", "./img/logo.png", "app.js", "otra-pantalla.html"]);
  assert.deepEqual(localRefs("<h1>sola</h1>"), []);
});

test("attach warns when an HTML needs local files, because they don't go up with it", async () => {
  const repo = repoWith({ [FILE]: '<img src="img/logo.png">' });
  const r = await attach({ config: CONFIG, repo, epic: EPIC, files: [FILE], ...fakeWiki() });
  assert.match(r.notes.join("\n"), /correo-flujo\.html.*img\/logo\.png/);
});

test("the wiki not being found is an error that names it", async () => {
  const repo = repoWith({ [FILE]: HTML });
  await assert.rejects(attach({ config: CONFIG, repo, epic: EPIC, files: [FILE], api: async () => null, put: async () => assert.fail("nothing goes up") }), /Transformación-2\.0\.wiki.*not found/);
});

test("findBrowser takes the first browser installed on the platform, or null", () => {
  const chrome = "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome";
  const edge = "/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge";
  assert.equal(findBrowser("darwin", {}, (p) => p === chrome || p === edge), chrome);
  assert.equal(findBrowser("darwin", {}, (p) => p === edge), edge);
  assert.equal(findBrowser("darwin", {}, () => false), null);
  const winEdge = "C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe";
  assert.equal(findBrowser("win32", { "ProgramFiles(x86)": "C:\\Program Files (x86)", ProgramFiles: "C:\\Program Files" }, (p) => p === winEdge), winEdge);
  assert.equal(findBrowser("linux", { PATH: "/usr/bin:/opt/bin" }, (p) => p === "/opt/bin/chromium"), "/opt/bin/chromium");
  assert.equal(findBrowser("linux", { PATH: "/usr/bin" }, () => false), null);
});
