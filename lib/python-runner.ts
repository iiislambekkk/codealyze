import "server-only";
import { Sandbox } from "@vercel/sandbox";
import pino from "pino";
import { mkdirSync } from "node:fs";
import { join } from "node:path";

const logger = (() => {
  if (process.env.NODE_ENV === "production" || process.env.VERCEL) return pino({ level: "silent" });
  const logDir = join(process.cwd(), "logs");
  mkdirSync(logDir, { recursive: true });
  return pino({ name: "python-runner", level: process.env.LOG_LEVEL || "info" }, pino.destination({ dest: join(logDir, "sandbox.jsonl"), sync: true }));
})();

// Reuse one VM, but start a fresh Python process for each test.
export async function runPythonBatch(code: string, inputs: string[]) {
  const runId = crypto.randomUUID();
  const started = performance.now();
  let stage = performance.now();
  const logStage = (step: string, extra: Record<string, number> = {}) => {
    const now = performance.now();
    logger.info({ runId, step, durationMs: Math.round(now - stage), testCount: inputs.length, ...extra }, "sandbox stage completed");
    stage = now;
  };
  const credentials = process.env.VERCEL_TOKEN && process.env.VERCEL_PROJECT_ID && process.env.VERCEL_TEAM_ID ? { token: process.env.VERCEL_TOKEN, projectId: process.env.VERCEL_PROJECT_ID, teamId: process.env.VERCEL_TEAM_ID } : {};
  const sandbox = await Sandbox.create({ ...credentials, image: "vercel/sandbox/python:3.14", timeout: Math.min(120000, 15000 + inputs.length * 6000), persistent: false, networkPolicy: "deny-all" });
  logStage("create");
  try {
    await sandbox.writeFiles([{ path: "/vercel/sandbox/solution.py", content: Buffer.from(code) }, { path: "/vercel/sandbox/runner.py", content: Buffer.from(`import subprocess, resource, json
def limits():
 resource.setrlimit(resource.RLIMIT_AS, (268435456, 268435456))
 resource.setrlimit(resource.RLIMIT_CPU, (2, 2))
 resource.setrlimit(resource.RLIMIT_FSIZE, (65536, 65536))
 resource.setrlimit(resource.RLIMIT_NPROC, (16, 16))
with open('/vercel/sandbox/input.txt','rb') as i, open('/vercel/sandbox/out.txt','wb') as o, open('/vercel/sandbox/err.txt','wb') as e:
 try:
  p = subprocess.run(['python3','-I','/vercel/sandbox/solution.py'], stdin=i, stdout=o, stderr=e, timeout=3, preexec_fn=limits)
  status = p.returncode
 except subprocess.TimeoutExpired:
  status = 124
print(json.dumps({'exitCode':status,'stdout':open('/vercel/sandbox/out.txt',errors='replace').read(8192),'stderr':open('/vercel/sandbox/err.txt',errors='replace').read(8192),'outputLimitExceeded':__import__('os').stat('/vercel/sandbox/out.txt').st_size >= 65536 or __import__('os').stat('/vercel/sandbox/err.txt').st_size >= 65536}))
`) }]);
    logStage("write_runner");
    const { z } = await import("zod");
    const output = z.object({ exitCode: z.number(), stdout: z.string().max(8192), stderr: z.string().max(8192), outputLimitExceeded: z.boolean() });
    const results = [];
    for (const [index, input] of inputs.entries()) {
      await sandbox.writeFiles([{ path: "/vercel/sandbox/solution.py", content: Buffer.from(code) }, { path: "/vercel/sandbox/input.txt", content: Buffer.from(input) }]);
      logStage("write_input", { testIndex: index });
      const result = await sandbox.runCommand("python3", ["-I", "/vercel/sandbox/runner.py"], { timeoutMs: 6000 });
      if (result.exitCode !== 0) throw new Error("Sandbox runner failed");
      results.push(output.parse(JSON.parse(await result.stdout())));
      logStage("execute", { testIndex: index });
    }
    return results;
  } catch (error) {
    logger.error({ runId, step: "failed", durationMs: Math.round(performance.now() - started), error }, "sandbox run failed");
    throw error;
  } finally {
    await sandbox.stop();
    logStage("stop");
    logger.info({ runId, step: "total", durationMs: Math.round(performance.now() - started), testCount: inputs.length }, "sandbox run completed");
  }
}

export async function runPython(code: string, input: string) {
  return (await runPythonBatch(code, [input]))[0];
}

