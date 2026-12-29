import test from "node:test";
import assert from "node:assert/strict";
import { readdirSync, statSync } from "node:fs";
import { AMBIENCES, filterAmbiences } from "../lib/ambiences";

test("every bundled ambience is in the catalog with one stable id and a local audio file", () => {
  assert.equal(new Set(AMBIENCES.map(sound => sound.id)).size, AMBIENCES.length);
  const files = AMBIENCES.filter(sound => sound.url.startsWith("/ambience/")).map(sound => {
    assert.equal(sound.url, `/ambience/${sound.id}.mp3`);
    assert.ok(statSync(`public${sound.url}`).size > 0);
    return `${sound.id}.mp3`;
  });
  assert.deepEqual(files.sort(), readdirSync("public/ambience").filter(name => name.endsWith(".mp3")).sort());
});

test("sound search is case insensitive and keeps selected matches before the rest", () => {
  const mix = { "rain-tent": { enabled: true }, fire: { enabled: false }, "water-lake": { enabled: true } };
  const before = AMBIENCES.map(sound => sound.id);
  assert.deepEqual(filterAmbiences(mix, " ").slice(0, 2).map(sound => sound.id), ["rain-tent", "water-lake"]);
  assert.equal(filterAmbiences(mix, " RAIN ")[0].id, "rain-tent");
  assert.deepEqual(filterAmbiences(mix, " tent   RAIN ").map(sound => sound.id), ["rain-tent"]);
  assert.deepEqual(filterAmbiences(mix, "no match here"), []);
  assert.deepEqual(AMBIENCES.map(sound => sound.id), before);
});
