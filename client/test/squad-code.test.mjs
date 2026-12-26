import test from "node:test";
import assert from "node:assert/strict";
import {
  buildSquadInviteUrl,
  generateSquadCode,
  isValidSquadCode,
  normalizeSquadCode,
  parseSquadCodeFromLocation,
} from "../src/lib/squadCode.ts";

test("generateSquadCode creates valid 6-char alphanumeric SG codes", () => {
  const code = generateSquadCode(() => 0.25);
  assert.equal(code.length, 6);
  assert.ok(code.startsWith("SG"));
  assert.equal(isValidSquadCode(code), true);
});

test("normalizeSquadCode and isValidSquadCode enforce 6-char alphanumeric format", () => {
  assert.equal(normalizeSquadCode("sg-7k2p!"), "SG7K2P");
  assert.equal(isValidSquadCode("SG7K2P"), true);
  assert.equal(isValidSquadCode("SG7K2"), false);
  assert.equal(isValidSquadCode("SG-7K2"), false);
});

test("buildSquadInviteUrl and parseSquadCodeFromLocation round-trip ?squad= and #squad=", () => {
  const url = buildSquadInviteUrl("https://strikegrid-app.pages.dev/", "sg7k2p");
  assert.equal(url, "https://strikegrid-app.pages.dev/?squad=SG7K2P");

  assert.equal(parseSquadCodeFromLocation("?squad=sg7k2p"), "SG7K2P");
  assert.equal(parseSquadCodeFromLocation("?room=AB9C4D"), "AB9C4D");
  assert.equal(parseSquadCodeFromLocation("", "#squad=XY2345"), "XY2345");
  assert.equal(parseSquadCodeFromLocation("?squad=SHORT"), null);
});
