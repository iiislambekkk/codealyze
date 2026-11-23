import "server-only";
import { Sandbox } from "@vercel/sandbox";

// Each test gets a fresh VM. Expected outputs and other test inputs never enter it.
export async function runPython(code: string, input: string) {
  const credentials = process.env.VERCEL_TOKEN && process.env.VERCEL_PROJECT_ID && process.env.VERCEL_TEAM_ID ? { token: process.env.VERCEL_TOKEN, projectId: process.env.VERCEL_PROJECT_ID, teamId: process.env.VERCEL_TEAM_ID } : {};
  const sandbox = await Sandbox.create({ ...credentials, timeout: 15000, persistent: false, networkPolicy: "deny-all" });
  try {
    await sandbox.writeFiles([{ path: "solution.py", content: Buffer.from(code) }, { path: "input.txt", content: Buffer.from(input) }, { path: "runner.py", content: Buffer.from(`import subprocess, resource, json
def limits():
 resource.setrlimit(resource.RLIMIT_AS, (268435456, 268435456))
 resource.setrlimit(resource.RLIMIT_CPU, (2, 2))
 resource.setrlimit(resource.RLIMIT_FSIZE, (65536, 65536))
 resource.setrlimit(resource.RLIMIT_NPROC, (16, 16))
with open('input.txt','rb') as i, open('out.txt','wb') as o, open('err.txt','wb') as e:
 try:
  p = subprocess.run(['python3','-I','solution.py'], stdin=i, stdout=o, stderr=e, timeout=3, preexec_fn=limits)
  status = p.returncode
 except subprocess.TimeoutExpired:
  status = 124
print(json.dumps({'exitCode':status,'stdout':open('out.txt',errors='replace').read(8192),'stderr':open('err.txt',errors='replace').read(8192)}))
`) }]);
    const result = await sandbox.runCommand("python3", ["-I", "runner.py"], { timeoutMs: 6000 });
    if (result.exitCode !== 0) throw new Error("Sandbox runner failed");
    const { z } = await import("zod");
    return z.object({ exitCode: z.number(), stdout: z.string().max(8192), stderr: z.string().max(8192) }).parse(JSON.parse(await result.stdout()));
  } finally { await sandbox.stop(); }
}
