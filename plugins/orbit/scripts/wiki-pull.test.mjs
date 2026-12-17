import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, readFileSync, writeFileSync, existsSync, mkdirSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { flatten, localFile, classify, ideaState, summary, pageLink, renderIndex, pull, readConfig, attachmentNames, referenceCommit, referenceReviewed } from "./wiki-pull.mjs";

const CONFIG = {
  organization: "codimersa",
  project: "Transformación 2.0",
  wiki: { name: "Transformación-2.0.wiki", ideasPath: "/Ideas", epicsPath: "/Epicas" },
};

test("flatten turns the nested page tree into a flat list, parents first", () => {
  const tree = {
    path: "/Epicas",
    gitItemPath: "/Epicas.md",
    isParentPage: true,
    subPages: [
      { path: "/Epicas/KYC", gitItemPath: "/Epicas/KYC.md", subPages: [{ path: "/Epicas/KYC/PRD", gitItemPath: "/Epicas/KYC/PRD.md", subPages: [] }] },
    ],
  };
  assert.deepEqual(
    flatten(tree).map((p) => p.path),
    ["/Epicas", "/Epicas/KYC", "/Epicas/KYC/PRD"],
  );
});

test("localFile keeps the wiki path, and replaces what a file name can't hold", () => {
  assert.equal(localFile("/Ideas/Validar-cedula-y-RUC"), join("Ideas", "Validar-cedula-y-RUC.md"));
  assert.equal(localFile("/Epicas/Validar cédula (PRUEBA)/PRD"), join("Epicas", "Validar cédula (PRUEBA)", "PRD.md"));
  assert.equal(localFile('/Ideas/a:b*c?"d"<e>|f'), join("Ideas", "a-b-c--d--e--f.md"));
  assert.equal(localFile("/Ideas/../../etc/passwd"), join("Ideas", "-", "-", "etc", "passwd.md"));
});

test("classify tells new, changed, same and gone by the content's id", () => {
  const before = [
    { path: "/Ideas/A", objectId: "1" },
    { path: "/Ideas/B", objectId: "2" },
    { path: "/Ideas/C", objectId: "3" },
  ];
  const now = [
    { path: "/Ideas/A", objectId: "1" },
    { path: "/Ideas/B", objectId: "9" },
    { path: "/Ideas/D", objectId: "4" },
  ];
  assert.deepEqual(classify(before, now), [
    { path: "/Ideas/A", objectId: "1", state: "same" },
    { path: "/Ideas/B", objectId: "9", state: "changed" },
    { path: "/Ideas/D", objectId: "4", state: "new" },
    { path: "/Ideas/C", objectId: "3", state: "gone" },
  ]);
});

test("a page whose content id is unknown counts as changed, never as same", () => {
  assert.equal(classify([{ path: "/A", objectId: "1" }], [{ path: "/A", objectId: undefined }])[0].state, "changed");
});

test("ideaState reads the state line, bold or not, and keeps other values as written", () => {
  assert.equal(ideaState("# X\n\n**Estado:** borrador\n"), "borrador");
  assert.equal(ideaState("Estado: Lista\n"), "lista");
  assert.equal(ideaState("**Estado:** idea, sin priorizar.\n"), "idea, sin priorizar");
  assert.equal(ideaState("# X\n\nNada aquí.\n"), "");
});

test("summary is the first line of text, without headings, state lines or markup", () => {
  const page = "# Título\n\n**Estado:** borrador\n**Quién lo pide:** Compras\n\n## Problema\nLos **proveedores** se duplican y los pagos se parten.\n";
  assert.equal(summary(page), "Los proveedores se duplican y los pagos se parten.");
  assert.equal(summary("# Solo título\n"), "");
  assert.equal(summary("x".repeat(300)).length, 160);
});

test("pageLink encodes the project, the wiki name and the path", () => {
  assert.equal(
    pageLink(CONFIG, "/Ideas/Validar cédula"),
    "https://dev.azure.com/codimersa/Transformaci%C3%B3n%202.0/_wiki/wikis/Transformaci%C3%B3n-2.0.wiki?pagePath=%2FIdeas%2FValidar%20c%C3%A9dula",
  );
});

test("renderIndex lists the context page, the ideas with their state, and each epic with its pages", () => {
  const pages = [
    { path: "/Contexto", file: "Contexto.md" },
    { path: "/Ideas", file: "Ideas.md" },
    { path: "/Ideas/Proveedores", file: "Ideas/Proveedores.md", ideaState: "borrador", summary: "Se duplican." },
    { path: "/Epicas", file: "Epicas.md" },
    { path: "/Epicas/KYC", file: "Epicas/KYC.md" },
    { path: "/Epicas/KYC/PRD", file: "Epicas/KYC/PRD.md" },
  ];
  const md = renderIndex(CONFIG, pages, [], "2026-12-04");
  assert.match(md, /\[Contexto\]\(Contexto\.md\)/);
  assert.match(md, /\[Proveedores\]\(Ideas\/Proveedores\.md\).*borrador.*Se duplican\./);
  assert.match(md, /\[KYC\]\(Epicas\/KYC\.md\).*\[PRD\]\(Epicas\/KYC\/PRD\.md\)/s);
  assert.doesNotMatch(md, /\[Ideas\]\(Ideas\.md\)/);
});

test("renderIndex says so when the context page doesn't exist", () => {
  assert.match(renderIndex(CONFIG, [], ["/Contexto"], "2026-12-04"), /\/Contexto.*no existe|doesn't exist/i);
});

// A stand-in for the wiki: `api(url)` answers like Azure DevOps does.
function fakeWiki(pages) {
  const calls = [];
  const tree = (root) => {
    const kids = (p) => Object.keys(pages).filter((k) => k.startsWith(p + "/") && !k.slice(p.length + 1).includes("/"));
    const node = (p) => ({ path: p, gitItemPath: p + ".md", subPages: kids(p).map(node) });
    return node(root);
  };
  const api = async (url) => {
    calls.push(url);
    const u = new URL(url);
    if (u.pathname.endsWith("/items")) {
      return { value: Object.entries(pages).map(([p, c]) => ({ path: p + ".md", objectId: "id-" + c.length + c.slice(0, 8) })) };
    }
    if (u.pathname.endsWith("/pages")) {
      const path = u.searchParams.get("path");
      if (!(path in pages)) return null;
      return u.searchParams.get("includeContent") === "true" ? { path, content: pages[path] } : tree(path);
    }
    return { repositoryId: "repo-1", mappedPath: "/" };
  };
  return { api, calls };
}

test("pull writes every page with its header, the index, and reports what it did", async () => {
  const out = mkdtempSync(join(tmpdir(), "wiki-pull-"));
  const { api } = fakeWiki({ "/Ideas": "carpeta", "/Ideas/A": "# A\n\n**Estado:** borrador\n\nTexto de A.\n", "/Epicas": "carpeta", "/Epicas/E": "# E\n", "/Epicas/E/PRD": "# PRD\n" });
  const r = await pull({ config: CONFIG, out, api, today: "2026-12-04" });
  assert.deepEqual(r.missing, ["/Contexto", "/Referencia"]);
  assert.deepEqual(r.pages.map((p) => [p.path, p.state]), [
    ["/Ideas", "new"],
    ["/Ideas/A", "new"],
    ["/Epicas", "new"],
    ["/Epicas/E", "new"],
    ["/Epicas/E/PRD", "new"],
  ]);
  const a = readFileSync(join(out, "Ideas", "A.md"), "utf8");
  assert.match(a, /^<!-- Copy of the wiki page \/Ideas\/A, brought on 2026-12-04\. Read only/);
  assert.ok(a.endsWith("# A\n\n**Estado:** borrador\n\nTexto de A.\n"));
  assert.match(readFileSync(join(out, "INDEX.md"), "utf8"), /\[A\]\(Ideas\/A\.md\).*borrador.*Texto de A\./);
  assert.equal(JSON.parse(readFileSync(join(out, "index.json"), "utf8")).pages.length, 5);
});

test("a second pull fetches only what changed, and removes what is gone from the wiki", async () => {
  const out = mkdtempSync(join(tmpdir(), "wiki-pull-"));
  await pull({ config: CONFIG, out, api: fakeWiki({ "/Ideas": "c", "/Ideas/A": "uno", "/Ideas/B": "dos" }).api, today: "2026-12-04" });
  const second = fakeWiki({ "/Ideas": "c", "/Ideas/A": "uno cambiado", "/Ideas/C": "tres" });
  const r = await pull({ config: CONFIG, out, api: second.api, today: "2026-12-05" });
  assert.deepEqual(r.pages.map((p) => [p.path, p.state]), [
    ["/Ideas", "same"],
    ["/Ideas/A", "changed"],
    ["/Ideas/C", "new"],
    ["/Ideas/B", "gone"],
  ]);
  const fetched = second.calls.filter((u) => u.includes("includeContent=true")).map((u) => new URL(u).searchParams.get("path"));
  assert.deepEqual(fetched.sort(), ["/Ideas/A", "/Ideas/C"]);
  assert.equal(existsSync(join(out, "Ideas", "B.md")), false);
  assert.match(readFileSync(join(out, "Ideas", "A.md"), "utf8"), /uno cambiado$/);
});

test("status reports the same comparison and writes nothing", async () => {
  const out = mkdtempSync(join(tmpdir(), "wiki-pull-"));
  const { api, calls } = fakeWiki({ "/Ideas": "c", "/Ideas/A": "uno" });
  const r = await pull({ config: CONFIG, out, api, today: "2026-12-04", statusOnly: true });
  assert.deepEqual(r.pages.map((p) => p.state), ["new", "new"]);
  assert.equal(existsSync(join(out, "index.json")), false);
  assert.equal(calls.some((u) => u.includes("includeContent=true")), false);
});

// The context skill tells the agent what a status report holds; this pins it.
test("a status report holds only what is missing and each page's path and state", async () => {
  const out = mkdtempSync(join(tmpdir(), "wiki-pull-"));
  const r = await pull({ config: CONFIG, out, api: fakeWiki({ "/Ideas": "c", "/Ideas/A": "uno" }).api, today: "2026-12-04", statusOnly: true });
  assert.deepEqual(Object.keys(r).sort(), ["missing", "out", "pages", "pulledAt"]);
  for (const page of r.pages) assert.deepEqual(Object.keys(page).sort(), ["path", "state"]);
});

test("a file someone left in the copy that the index doesn't know is never deleted", async () => {
  const out = mkdtempSync(join(tmpdir(), "wiki-pull-"));
  mkdirSync(join(out, "Ideas"), { recursive: true });
  writeFileSync(join(out, "Ideas", "mine.md"), "notas");
  await pull({ config: CONFIG, out, api: fakeWiki({ "/Ideas": "c" }).api, today: "2026-12-04" });
  assert.equal(readFileSync(join(out, "Ideas", "mine.md"), "utf8"), "notas");
});

// --- the code map (reference pages) ---

test("pull brings the reference pages too, and the index lists them with the commit they describe", async () => {
  const out = mkdtempSync(join(tmpdir(), "wiki-pull-"));
  const ref = "# Mapa\n\n**Commit:** `abc1234` (2026-12-01)\n\nQué hay en el código.\n";
  const { api } = fakeWiki({ "/Referencia": ref, "/Referencia/Capacidades": "# Capacidades\n", "/Ideas": "c" });
  const r = await pull({ config: CONFIG, out, api, today: "2026-12-04" });
  assert.deepEqual(r.missing, ["/Contexto", "/Epicas"]);
  assert.equal(r.reference.commit, "abc1234");
  const md = readFileSync(join(out, "INDEX.md"), "utf8");
  assert.match(md, /## Reference[\s\S]*\[Referencia\]\(Referencia\.md\)[\s\S]*abc1234[\s\S]*\[Capacidades\]\(Referencia\/Capacidades\.md\)/);
});

test("without reference pages the index says how to make the map, and it isn't an error", async () => {
  const out = mkdtempSync(join(tmpdir(), "wiki-pull-"));
  const r = await pull({ config: CONFIG, out, api: fakeWiki({ "/Ideas": "c" }).api, today: "2026-12-04" });
  assert.ok(r.missing.includes("/Referencia"));
  assert.equal(r.reference, null);
  assert.match(readFileSync(join(out, "INDEX.md"), "utf8"), /## Reference[\s\S]*\/orbit:map/);
});

test("the reference path can be changed in the configuration", async () => {
  const out = mkdtempSync(join(tmpdir(), "wiki-pull-"));
  const config = { ...CONFIG, wiki: { ...CONFIG.wiki, referencePath: "/Mapa" } };
  const r = await pull({ config, out, api: fakeWiki({ "/Mapa": "x", "/Ideas": "c" }).api, today: "2026-12-04" });
  assert.ok(r.pages.some((p) => p.path === "/Mapa"));
});

// The map's first page after `/orbit:map auto` wrote to it: the commit it describes now, and under
// it the line that says from which commit nobody has reviewed it.
const AUTO_INDEX =
  "# Referencia del sistema\n\n**Commit:** `def5678` (2026-12-16) · **Rama:** main · **Generado por:** /orbit:map · **Revisado por:** Ana\n\n" +
  "**Actualización automática:** de `abc1234` a `def5678` (2026-12-16), sin revisar. El tech lead la revisa con `/orbit:map`.\n";

test("referenceReviewed reads the commit the tech lead reviewed up to, from the line automatic runs leave", () => {
  assert.equal(referenceReviewed(AUTO_INDEX), "abc1234");
  assert.equal(referenceCommit(AUTO_INDEX), "def5678", "the map still describes the newest commit");
  assert.equal(referenceReviewed("Actualizacion automatica: de `abc1234` a `def5678`"), "abc1234", "without bold or accents");
  assert.equal(referenceReviewed("# Mapa\n\n**Commit:** `abc1234` (2026-12-01)\n"), "", "a map with no automatic updates");
  assert.equal(referenceReviewed("La actualización automática quedó en `abc1234`."), "", "only as a line of its own");
});

test("pull says from which commit the map has automatic updates nobody reviewed, and stops once the tech lead did", async () => {
  const out = mkdtempSync(join(tmpdir(), "wiki-pull-"));
  const index = () => readFileSync(join(out, "INDEX.md"), "utf8");
  const first = await pull({ config: CONFIG, out, api: fakeWiki({ "/Referencia": AUTO_INDEX, "/Ideas": "c" }).api, today: "2026-12-16" });
  assert.deepEqual(first.reference, { path: "/Referencia", commit: "def5678", reviewed: "abc1234" });
  assert.match(index(), /made from commit `def5678`; updated by automatic runs since `abc1234`, not reviewed by the tech lead yet/);

  // Nothing changed in the wiki: the page isn't fetched again, and the copy still knows.
  const again = await pull({ config: CONFIG, out, api: fakeWiki({ "/Referencia": AUTO_INDEX, "/Ideas": "c" }).api, today: "2026-12-17" });
  assert.equal(again.pages.find((p) => p.path === "/Referencia").state, "same");
  assert.equal(again.reference.reviewed, "abc1234");

  const reviewed = "# Referencia del sistema\n\n**Commit:** `fff9999` (2026-12-18) · **Revisado por:** Ana\n";
  const after = await pull({ config: CONFIG, out, api: fakeWiki({ "/Referencia": reviewed, "/Ideas": "c" }).api, today: "2026-12-18" });
  assert.deepEqual(after.reference, { path: "/Referencia", commit: "fff9999" });
  assert.doesNotMatch(index(), /automatic runs/);
});

// --- the story contract ---

test("pull brings the story contract when the wiki has it, and the index lists it", async () => {
  const out = mkdtempSync(join(tmpdir(), "wiki-pull-"));
  const { api } = fakeWiki({ "/Contrato-de-historias": "# Contrato\n\nCada historia tiene criterios.\n", "/Ideas": "c" });
  const r = await pull({ config: CONFIG, out, api, today: "2026-12-07" });
  assert.deepEqual(r.contract, { path: "/Contrato-de-historias", file: "Contrato-de-historias.md" });
  assert.ok(readFileSync(join(out, "Contrato-de-historias.md"), "utf8").endsWith("Cada historia tiene criterios.\n"));
  assert.match(readFileSync(join(out, "INDEX.md"), "utf8"), /## Story contract[\s\S]*\[Contrato-de-historias\]\(Contrato-de-historias\.md\)/);
});

test("a wiki without the contract page isn't missing anything: the repo's or the plugin's contract is used", async () => {
  const out = mkdtempSync(join(tmpdir(), "wiki-pull-"));
  const r = await pull({ config: CONFIG, out, api: fakeWiki({ "/Ideas": "c" }).api, today: "2026-12-07" });
  assert.equal(r.contract, null);
  assert.equal(r.missing.includes("/Contrato-de-historias"), false);
  assert.match(readFileSync(join(out, "INDEX.md"), "utf8"), /## Story contract[\s\S]*isn't in the wiki/);
});

test("the contract path can be changed in the configuration", async () => {
  const out = mkdtempSync(join(tmpdir(), "wiki-pull-"));
  const config = { ...CONFIG, wiki: { ...CONFIG.wiki, contractPath: "/Flujo/Contrato" } };
  const r = await pull({ config, out, api: fakeWiki({ "/Flujo/Contrato": "x", "/Ideas": "c" }).api, today: "2026-12-07" });
  assert.equal(r.contract.path, "/Flujo/Contrato");
});

// --- repos set up before the plugin was renamed from ai-flow to orbit ---

test("readConfig takes .claude/orbit.json, and the old .claude/ai-flow.json when that is all there is", () => {
  const repo = mkdtempSync(join(tmpdir(), "wiki-repo-"));
  mkdirSync(join(repo, ".claude"));
  assert.equal(readConfig(repo), null);
  writeFileSync(join(repo, ".claude", "ai-flow.json"), JSON.stringify({ project: "old" }));
  assert.equal(readConfig(repo).project, "old");
  writeFileSync(join(repo, ".claude", "orbit.json"), JSON.stringify({ project: "new" }));
  assert.equal(readConfig(repo).project, "new");
});

test("readConfig takes .claude/orbita.json (2.x) before .claude/ai-flow.json, and .claude/orbit.json before both", () => {
  const repo = mkdtempSync(join(tmpdir(), "wiki-repo-"));
  mkdirSync(join(repo, ".claude"));
  writeFileSync(join(repo, ".claude", "ai-flow.json"), JSON.stringify({ project: "oldest" }));
  writeFileSync(join(repo, ".claude", "orbita.json"), JSON.stringify({ project: "old" }));
  assert.equal(readConfig(repo).project, "old");
  writeFileSync(join(repo, ".claude", "orbit.json"), JSON.stringify({ project: "new" }));
  assert.equal(readConfig(repo).project, "new");
});

// --- attachments: the design files and images a page links ---

// `files` is what the wiki's attachments folder holds: name -> content, or an Error to fail with.
function wikiWithFiles(pages, files) {
  const wiki = fakeWiki(pages);
  const downloads = [];
  const download = async (url) => {
    const name = new URL(url).searchParams.get("path").replace("/.attachments/", "");
    downloads.push(name);
    if (files[name] instanceof Error) throw files[name];
    return name in files ? Buffer.from(files[name]) : null;
  };
  return { api: wiki.api, download, downloads };
}
const DESIGN = "# Diseño\n\n![correo](/.attachments/e-correo-1a2b3c4d.png)\n\n[correo.html](/.attachments/e-correo-1a2b3c4d.html)\n";
const EPIC_PAGES = { "/Epicas": "c", "/Epicas/E": "# E\n", "/Epicas/E/Diseno UX": DESIGN };
const EPIC_FILES = { "e-correo-1a2b3c4d.png": "PNG", "e-correo-1a2b3c4d.html": "<h1>Correo</h1>" };

test("attachmentNames reads the attached files a page links, decoded and without repeats", () => {
  const page = "![a](/.attachments/a%20b.png =500x)\n[x](/.attachments/x-1.html) y otra vez [x](/.attachments/x-1.html)\n[p](.attachments/p.pdf)";
  assert.deepEqual(attachmentNames(page), ["a b.png", "x-1.html", "p.pdf"]);
  assert.deepEqual(attachmentNames("# Sin adjuntos\n[otra](/Ideas/A)"), []);
});

test("attachmentNames ignores a link that would leave the folder, and files that aren't design material", () => {
  const page = "[a](/.attachments/../../secreto.html) [b](/.attachments/..%2F..%2Fsecreto.html) [c](/.attachments/video.mp4) [d](/.attachments/datos.zip) [e](/.attachments/.oculto.html) [f](/.attachments/mal%ZZ.png)";
  assert.deepEqual(attachmentNames(page), []);
});

test("pull brings the design files a page links, next to the pages, and the index lists them", async () => {
  const out = mkdtempSync(join(tmpdir(), "wiki-pull-"));
  const wiki = wikiWithFiles(EPIC_PAGES, EPIC_FILES);
  const r = await pull({ config: CONFIG, out, ...wiki, today: "2026-12-08" });
  assert.equal(readFileSync(join(out, ".attachments", "e-correo-1a2b3c4d.html"), "utf8"), "<h1>Correo</h1>");
  assert.equal(readFileSync(join(out, ".attachments", "e-correo-1a2b3c4d.png"), "utf8"), "PNG");
  assert.deepEqual(r.attachments, [
    { name: "e-correo-1a2b3c4d.png", state: "new" },
    { name: "e-correo-1a2b3c4d.html", state: "new" },
  ]);
  assert.match(readFileSync(join(out, "INDEX.md"), "utf8"), /## Design files[\s\S]*\[e-correo-1a2b3c4d\.html\]\(\.attachments\/e-correo-1a2b3c4d\.html\).*\/Epicas\/E\/Diseno UX/);
});

test("a second pull doesn't download a file it already has, and brings back one that was deleted", async () => {
  const out = mkdtempSync(join(tmpdir(), "wiki-pull-"));
  const wiki = wikiWithFiles(EPIC_PAGES, EPIC_FILES);
  await pull({ config: CONFIG, out, ...wiki, today: "2026-12-08" });
  const again = await pull({ config: CONFIG, out, ...wiki, today: "2026-12-09" });
  assert.equal(wiki.downloads.length, 2);
  assert.deepEqual(again.attachments.map((a) => a.state), ["same", "same"]);
  rmSync(join(out, ".attachments", "e-correo-1a2b3c4d.html"));
  const third = await pull({ config: CONFIG, out, ...wiki, today: "2026-12-10" });
  assert.deepEqual(wiki.downloads.slice(2), ["e-correo-1a2b3c4d.html"]);
  assert.deepEqual(third.attachments.map((a) => a.state), ["same", "new"]);
});

test("a design file that can't be downloaded is reported, the pages are still brought, and the next pull tries again", async () => {
  const out = mkdtempSync(join(tmpdir(), "wiki-pull-"));
  const files = { "e-correo-1a2b3c4d.png": new Error("Azure DevOps answered 500") };
  const wiki = wikiWithFiles(EPIC_PAGES, files);
  const r = await pull({ config: CONFIG, out, ...wiki, today: "2026-12-08" });
  assert.deepEqual(r.attachments, [
    { name: "e-correo-1a2b3c4d.png", state: "failed", error: "Azure DevOps answered 500" },
    { name: "e-correo-1a2b3c4d.html", state: "failed", error: "not found in the wiki" },
  ]);
  assert.ok(existsSync(join(out, "Epicas", "E", "Diseno UX.md")));
  Object.assign(files, EPIC_FILES);
  const again = await pull({ config: CONFIG, out, ...wiki, today: "2026-12-09" });
  assert.deepEqual(again.attachments.map((a) => a.state), ["new", "new"]);
});

test("status downloads no design file", async () => {
  const out = mkdtempSync(join(tmpdir(), "wiki-pull-"));
  const wiki = wikiWithFiles(EPIC_PAGES, EPIC_FILES);
  await pull({ config: CONFIG, out, ...wiki, today: "2026-12-08", statusOnly: true });
  assert.equal(wiki.downloads.length, 0);
  assert.equal(existsSync(join(out, ".attachments")), false);
});
