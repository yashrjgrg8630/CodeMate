import { cp, copyFile, mkdir, rm } from "node:fs/promises";
import { resolve } from "node:path";

const publicOutput = resolve(".output/public");
const staticOutput = resolve("dist");

await rm(staticOutput, { recursive: true, force: true });
await mkdir(staticOutput, { recursive: true });
await cp(publicOutput, staticOutput, { recursive: true });
await copyFile(resolve(publicOutput, "_shell.html"), resolve(staticOutput, "index.html"));
