import assert from "node:assert/strict";
import { readFileSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";
import test from "node:test";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { flag } from "../app/utils/web-components.js";

test("React 18 writes a false boolean on a web component as the text 'false' (the bug)", () => {
  const html = renderToStaticMarkup(createElement("s-button", { disabled: false }, "Go"));
  assert.match(html, /disabled="false"/);
});

test("flag() leaves the attribute off when false and on when true", () => {
  const off = renderToStaticMarkup(createElement("s-button", { disabled: flag(false), loading: flag(0) }, "Go"));
  assert.doesNotMatch(off, /disabled|loading/);
  const on = renderToStaticMarkup(createElement("s-button", { disabled: flag(true), loading: flag(1) }, "Go"));
  assert.match(on, /disabled="true"/);
  assert.match(on, /loading="true"/);
  assert.equal(flag(false), undefined);
  assert.equal(flag(null), undefined);
  assert.equal(flag(true), true);
});

// Every boolean prop on a Polaris web component must go through flag().
function sourceFiles(directory) {
  return readdirSync(directory).flatMap((name) => {
    const path = join(directory, name);
    if (statSync(path).isDirectory()) return sourceFiles(path);
    return /\.jsx$/.test(name) ? [path] : [];
  });
}

test("no web component receives a raw boolean expression for disabled, loading or checked", () => {
  const root = new URL("../app", import.meta.url).pathname;
  const offenders = [];

  for (const file of sourceFiles(root)) {
    if (file.endsWith("MobipopPreview.jsx")) continue; // plain HTML, not web components
    const lines = readFileSync(file, "utf8").split("\n");
    lines.forEach((line, index) => {
      const match = line.match(/\b(disabled|loading|checked)=\{([^}]*)\}/);
      if (match && !/^flag\(/.test(match[2].trim())) {
        offenders.push(`${file.replace(root, "app")}:${index + 1}: ${line.trim()}`);
      }
    });
  }

  assert.deepEqual(offenders, []);
});
