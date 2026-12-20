const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const root = path.join(__dirname, "..");

test("current game media references resolve", () => {
  const files = ["index.html", "style.css", "script.js"];
  for (const file of files) {
    const source = fs.readFileSync(path.join(root, file), "utf8");
    for (const match of source.matchAll(/assets\/[\w-]+\.(?:webp|mp3|png|jpg|m4a)/g)) {
      assert.ok(fs.statSync(path.join(root, match[0])).size > 0, match[0]);
    }
  }
  for (const file of ["vault.webp", "crew-win.webp", "police-win.webp", "heist-theme.mp3", "ui-click.mp3"]) {
    assert.ok(fs.statSync(path.join(root, "assets", file)).size > 0, file);
  }
});

test("retired external media is absent from the current tree", () => {
  for (const file of ["bellachao.m4a", "click.mp3", "assets/page1.png", "assets/page2.jpg", "assets/professor-poster.jpg", "assets/crewvictory.png", "assets/policevictory.png"]) {
    assert.equal(fs.existsSync(path.join(root, file)), false, file);
  }
});
