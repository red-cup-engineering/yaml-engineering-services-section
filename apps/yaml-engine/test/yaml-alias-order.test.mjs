import assert from "node:assert/strict";
import test from "node:test";
import { parse, parseDocument } from "@red-cup-engineering/yaml-engine/syntax";

test("each alias uses the most recent preceding declaration of its anchor", () => {
  const text = [
    "first: &paths [apps/*]",
    "packages: *paths",
    "second: &paths [services/*]",
    "later: *paths",
  ].join("\n");
  const document = parseDocument(text);
  assert.deepEqual(document.errors, []);

  const [first, packages, second, later] = document.contents.items;
  assert.equal(packages.value.resolve(document), first.value);
  assert.equal(later.value.resolve(document), second.value);

  const value = document.toJS();
  assert.equal(value.packages, value.first);
  assert.equal(value.later, value.second);
  assert.deepEqual(value.packages, ["apps/*"]);
  assert.deepEqual(value.later, ["services/*"]);
});

test("an anchored collection is already in scope when reading its own children", () => {
  const value = parse("recursive: &node [*node]\n");
  assert.equal(value.recursive[0], value.recursive);
});

test("an anchor declared inside another collection with the same name remains in scope", () => {
  const value = parse("outer: &node [&node item]\nlater: *node\n");
  assert.deepEqual(value.outer, ["item"]);
  assert.equal(value.later, "item");
});

test("a later declaration does not make a forward alias valid", () => {
  const text = "packages: *paths\nselected: &paths [apps/*]\n";
  const document = parseDocument(text);
  assert.equal(document.contents.items[0].value.resolve(document), undefined);
  assert.deepEqual(document.errors.map(error => error.code), ["BAD_ALIAS"]);
  assert.throws(() => parse(text), { code: "BAD_ALIAS" });
});

test("alias nodes cannot declare anchors", () => {
  assert.throws(() => parse("recursive: &node *node\n"), { code: "ALIAS_PROPS" });
});
