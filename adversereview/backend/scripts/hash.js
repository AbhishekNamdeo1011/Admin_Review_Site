import { createInterface } from "node:readline";
import { Writable } from "node:stream";
import bcrypt from "bcryptjs";
if (!process.stdin.isTTY) throw new Error("Run in an interactive terminal.");
const hidden = new Writable({
  write(chunk, encoding, done) {
    done();
  },
});
const terminal = createInterface({
  input: process.stdin,
  output: hidden,
  terminal: true,
});
process.stdout.write("New password (hidden, at least 12 characters): ");
terminal.question("", async (password) => {
  terminal.close();
  console.log();
  if (password.length < 12 || Buffer.byteLength(password) > 72) {
    console.error("Use at least 12 characters and at most 72 UTF-8 bytes.");
    process.exitCode = 1;
    return;
  }
  console.log(await bcrypt.hash(password, 12));
});
