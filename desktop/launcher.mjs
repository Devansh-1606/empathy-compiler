import path from "node:path";
import { spawn, execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { startGeminiServer } from "./gemini-worker.mjs";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const overlayScript = path.join(__dirname, "empathy-overlay.ps1");

// Ctrl+N is a single global hotkey, so a stale or second overlay would block the
// new one from registering it. Close any previous instance before starting.
function stopExistingInstances() {
  if (process.platform !== "win32") return 0;
  const script = [
    `$self = ${process.pid};`,
    "$procs = Get-CimInstance Win32_Process -Filter \"Name='node.exe' OR Name='powershell.exe'\";",
    "$targets = $procs | Where-Object {",
    "  $_.ProcessId -ne $self -and $_.ProcessId -ne $PID -and (",
    "    ($_.Name -eq 'node.exe' -and $_.CommandLine -match 'desktop[\\\\/]launcher\\.mjs') -or",
    "    ($_.Name -eq 'powershell.exe' -and $_.CommandLine -match '-File\\s+.*empathy-overlay\\.ps1')",
    "  )",
    "};",
    "foreach ($t in $targets) {",
    "  & taskkill.exe /PID $t.ProcessId /T /F 2>$null | Out-Null",
    "  Write-Output $t.ProcessId",
    "}",
  ].join("\n");
  try {
    const output = execFileSync(
      "powershell.exe",
      ["-NoProfile", "-NonInteractive", "-Command", script],
      { encoding: "utf8", windowsHide: true, timeout: 5000 },
    );
    return output.split(/\s+/).filter(Boolean).length;
  } catch {
    return 0;
  }
}

async function main() {
  const replaced = stopExistingInstances();
  if (replaced > 0) {
    console.log("[Empathy Compiler] Restarting overlay (closed previous instance).");
  }

  const { server, port } = await startGeminiServer();
  const apiUrl = `http://127.0.0.1:${port}/transform`;

  console.log(`[Empathy Compiler] Gemini worker listening on http://127.0.0.1:${port}`);
  console.log("[Empathy Compiler] Select text in any app and press Ctrl+N (tray icon active).");

  const ps = spawn(
    "powershell.exe",
    [
      "-NoProfile",
      "-ExecutionPolicy",
      "Bypass",
      "-STA",
      "-WindowStyle",
      "Hidden",
      "-File",
      overlayScript,
      "-ApiUrl",
      apiUrl,
    ],
    {
      stdio: "inherit",
    },
  );

  ps.on("exit", (code) => {
    server.close();
    process.exit(code ?? 0);
  });

  process.on("SIGINT", () => {
    ps.kill();
    server.close();
    process.exit(0);
  });
}

main().catch((err) => {
  console.error("[Empathy Compiler] Startup error:", err);
  process.exit(1);
});
