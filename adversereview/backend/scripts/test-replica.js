import { spawn } from "node:child_process";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { once } from "node:events";
import { createServer } from "node:net";
import { MongoClient } from "mongodb";

// Use a separate mongod, including when the developer's default DB is standalone.
export async function startTestReplica() {
  const socket = createServer();
  socket.listen(0, "127.0.0.1");
  await once(socket, "listening");
  const port = socket.address().port;
  await new Promise(resolve => socket.close(resolve));
  const dir = await mkdtemp(join(tmpdir(), "adverse-card-test-"));
  const host = "127.0.0.1:" + port;
  const child = spawn(process.env.MONGOD_BINARY || "mongod", [
    "--dbpath", dir, "--replSet", "test", "--bind_ip", "127.0.0.1",
    "--port", String(port), "--logpath", join(dir, "mongo.log"),
  ], { windowsHide: true, stdio: "ignore" });
  const exited = new Promise(resolve => {
    child.once("exit", resolve);
    child.once("error", resolve);
  });
  const client = new MongoClient("mongodb://" + host + "/?directConnection=true", {
    serverSelectionTimeoutMS: 15000,
  });
  async function stop() {
    await client.close();
    child.kill();
    await exited;
    await rm(dir, { recursive: true, force: true, maxRetries: 5 });
  }
  try {
    await once(child, "spawn");
    await client.db("admin").command({ replSetInitiate: {
      _id: "test", members: [{ _id: 0, host }],
    } });
    const replica = new MongoClient("mongodb://" + host + "/?replicaSet=test");
    try {
      await replica.db().command({ ping: 1 });
    } finally {
      await replica.close();
    }
    return { host, stop };
  } catch (error) {
    await stop();
    throw error;
  }
}
