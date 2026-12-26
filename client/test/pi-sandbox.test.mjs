import test from "node:test";
import assert from "node:assert/strict";
import { isPiSandbox, piInitOptions } from "../src/lib/piSandbox.ts";

test("isPiSandbox detects exact sandbox.minepi.com hostname", () => {
  assert.equal(isPiSandbox({ hostname: "sandbox.minepi.com" }), true);
  assert.deepEqual(piInitOptions({ hostname: "sandbox.minepi.com" }), { version: "2.0", sandbox: true });
});

test("isPiSandbox detects sandbox.minepi.com in ancestorOrigins", () => {
  assert.equal(
    isPiSandbox({ hostname: "strikegrid-app.pages.dev", ancestorOrigins: ["https://sandbox.minepi.com"] }),
    true
  );
  assert.deepEqual(
    piInitOptions({ hostname: "strikegrid-app.pages.dev", ancestorOrigins: ["https://sandbox.minepi.com"] }),
    { version: "2.0", sandbox: true }
  );
});

test("isPiSandbox detects sandbox.minepi.com in document.referrer", () => {
  assert.equal(
    isPiSandbox({ hostname: "strikegrid-app.pages.dev", referrer: "https://sandbox.minepi.com/app/strikegrid" }),
    true
  );
});

test("isPiSandbox rejects spoofed hostnames and omits sandbox key in production", () => {
  assert.equal(
    isPiSandbox({
      hostname: "strikegrid-app.pages.dev",
      ancestorOrigins: ["https://evil-sandbox.minepi.com.attacker.test"],
      referrer: "https://example.com/?next=https://sandbox.minepi.com",
    }),
    false
  );
  const prodOpts = piInitOptions({ hostname: "strikegrid-app.pages.dev", ancestorOrigins: [], referrer: "" });
  assert.deepEqual(prodOpts, { version: "2.0" });
  assert.equal("sandbox" in prodOpts, false);
});
