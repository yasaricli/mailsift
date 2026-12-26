import assert from "node:assert/strict";
import { open, seal } from "./crypto.js";

const sealed = seal("abcd efgh ijkl mnop", "secret");
assert.notEqual(sealed, seal("abcd efgh ijkl mnop", "secret"), "a fresh iv every time");
assert.equal(open(sealed, "secret"), "abcd efgh ijkl mnop");
assert.throws(() => open(sealed, "other secret"), "a wrong key must not decrypt");

console.log("crypto ok");
