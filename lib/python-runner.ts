import "server-only";
import { Sandbox } from "@vercel/sandbox";

// Each test gets a fresh VM. Expected outputs and other test inputs never enter it.
export async function runPython(code: string, input: string) {
  const credentials = process.env.VERCEL_TOKEN && process.env.VERCEL_PROJECT_ID && process.env.VERCEL_TEAM_ID ? { token: process.env.VERCEL_TOKEN, projectId: process.env.VERCEL_PROJECT_ID, teamId: process.env.VERCEL_TEAM_ID } : {};
  const sandbox = await Sandbox.create({ ...credentials, image: "vercel/sandbox/python:3.14", timeout: 15000, persistent: false, networkPolicy: "deny-all" });
  try {
    await sandbox.writeFiles([{ path: "/vercel/sandbox/solution.py", content: Buffer.from(code) }, { path: "/vercel/sandbox/input.txt", content: Buffer.from(input) }, { path: "/vercel/sandbox/runner.py", content: Buffer.from(`import subprocess, resource, json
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
    const result = await sandbox.runCommand("python3", ["-I", "/vercel/sandbox/runner.py"], { timeoutMs: 6000 });
    if (result.exitCode !== 0) throw new Error("Sandbox runner failed");
    const { z } = await import("zod");
    return z.object({ exitCode: z.number(), stdout: z.string().max(8192), stderr: z.string().max(8192), outputLimitExceeded: z.boolean() }).parse(JSON.parse(await result.stdout()));
  } finally { await sandbox.stop(); }
}

