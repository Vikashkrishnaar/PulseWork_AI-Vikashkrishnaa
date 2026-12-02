const test = require("node:test");
const assert = require("node:assert/strict");
const { matchesImageSignature } = require("../middleware/uploadMiddleware");

test("accepts supported image signatures", () => {
  const jpeg = { mimetype: "image/jpeg", buffer: Buffer.from([0xff, 0xd8, 0xff, 0x00]) };
  const png = {
    mimetype: "image/png",
    buffer: Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
  };
  const webp = { mimetype: "image/webp", buffer: Buffer.from("RIFF1234WEBP") };

  assert.equal(matchesImageSignature(jpeg), true);
  assert.equal(matchesImageSignature(png), true);
  assert.equal(matchesImageSignature(webp), true);
});

test("rejects mismatched and unsupported image signatures", () => {
  const mislabeledPng = {
    mimetype: "image/jpeg",
    buffer: Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
  };
  const unsupported = { mimetype: "application/pdf", buffer: Buffer.from("%PDF") };

  assert.equal(matchesImageSignature(mislabeledPng), false);
  assert.equal(matchesImageSignature(unsupported), false);
});
