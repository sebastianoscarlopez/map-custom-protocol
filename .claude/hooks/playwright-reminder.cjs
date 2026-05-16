// PostToolUse hook for Edit/Write/MultiEdit on source files.
// Reads the tool payload on stdin, decides whether the change warrants a
// browser-side verification, and emits an additionalContext reminder telling
// Claude to drive the Playwright MCP against the local dev server.
//
// Stays silent (and exits 0) for non-matching files so unrelated edits don't
// inflate context.

let data = "";
process.stdin.on("data", (c) => (data += c));
process.stdin.on("end", () => {
  try {
    const payload = JSON.parse(data || "{}");
    const raw = payload?.tool_input?.file_path || "";
    const path = String(raw).replace(/\\/g, "/");
    if (!/\.(ts|tsx|js|jsx|mjs|css)$/.test(path)) return;
    if (/node_modules|\.next|\.claude\//.test(path)) return;
    if (/next-env\.d\.ts$/.test(path)) return;

    const reminder = [
      "You just edited a source file (" + path + ").",
      "Before ending this turn, verify the change end-to-end using the Playwright MCP:",
      "  1. browser_navigate to http://localhost:3000",
      "  2. browser_snapshot to confirm the UI rendered as expected",
      "  3. browser_console_messages to check for runtime errors",
      "If the dev server is not running, ask the user to start it (npm run dev) instead of skipping the check.",
      "If multiple edits are happening this turn, run the verification once after the last edit, not after every file.",
    ].join("\n");

    process.stdout.write(
      JSON.stringify({
        hookSpecificOutput: {
          hookEventName: "PostToolUse",
          additionalContext: reminder,
        },
      })
    );
  } catch {
    // swallow — never block the tool flow
  }
});
