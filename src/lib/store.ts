import * as fs from "fs";
import * as path from "path";
import type { PipelineJob } from "./types";

function resolveStoreDir(): string {
  const dir = path.join(process.cwd(), ".pipeline-store");
  try {
    if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
    const probe = path.join(dir, ".probe");
    fs.writeFileSync(probe, "");
    fs.unlinkSync(probe);
    return dir;
  } catch {
    const tmp = "/tmp/.pranko-pipeline";
    fs.mkdirSync(tmp, { recursive: true });
    return tmp;
  }
}

const STORE_DIR = resolveStoreDir();
const cache = new Map<string, PipelineJob>();

function getPath(id: string) {
  return path.join(STORE_DIR, `${id}.json`);
}

function hydrate() {
  if (cache.size > 0) return;
  fs.mkdirSync(STORE_DIR, { recursive: true });
  for (const f of fs.readdirSync(STORE_DIR).filter((f) => f.endsWith(".json"))) {
    try {
      const p = JSON.parse(fs.readFileSync(path.join(STORE_DIR, f), "utf-8")) as PipelineJob;
      if (p?.id) cache.set(p.id, p);
    } catch {}
  }
}

export function createJob(): PipelineJob {
  hydrate();
  const job: PipelineJob = {
    id: crypto.randomUUID(),
    status: "processing",
    stage: "init",
    createdAt: Date.now(),
    updatedAt: Date.now(),
  };
  cache.set(job.id, job);
  fs.writeFileSync(getPath(job.id), JSON.stringify(job, null, 2));
  return job;
}

export function getJob(id: string): PipelineJob | undefined {
  hydrate();
  if (cache.has(id)) return cache.get(id);
  const fp = getPath(id);
  if (!fs.existsSync(fp)) return undefined;
  const p = JSON.parse(fs.readFileSync(fp, "utf-8")) as PipelineJob;
  cache.set(p.id, p);
  return p;
}

export function updateJob(id: string, updates: Partial<PipelineJob>) {
  const job = getJob(id);
  if (!job) return;
  Object.assign(job, updates, { updatedAt: Date.now() });
  cache.set(id, job);
  fs.writeFileSync(getPath(id), JSON.stringify(job, null, 2));
}