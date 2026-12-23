import { spawn } from "node:child_process";
import fs from "node:fs";
import path from "node:path";

const PORT = process.env.E2E_PORT || "3100";
const BASE_URL = `http://127.0.0.1:${PORT}`;

function runCommand(cmd, args, env = process.env) {
    return new Promise((resolve, reject) => {
        const child = spawn(cmd, args, { stdio: "inherit", env });
        child.on("close", (code) => {
            if (code === 0) resolve();
            else reject(new Error(`${cmd} ${args.join(" ")} exited with code ${code}`));
        });
        child.on("error", reject);
    });
}

async function waitForServer(url, timeoutMs = 45000) {
    const start = Date.now();
    while (Date.now() - start < timeoutMs) {
        try {
            const res = await fetch(url);
            if (res.ok) return;
        } catch {
            // Ainda subindo
        }
        await new Promise((r) => setTimeout(r, 400));
    }
    throw new Error(`Servidor não respondeu em ${url} após ${timeoutMs} ms`);
}

async function main() {
    if (!fs.existsSync(path.join(process.cwd(), ".next", "BUILD_ID"))) {
        console.log("Build não encontrado, executando npm run build...");
        await runCommand("npm", ["run", "build"]);
    }

    const server = spawn("npx", ["next", "start", "-p", PORT, "-H", "127.0.0.1"], {
        stdio: "inherit",
        env: process.env,
    });

    const cleanup = () => {
        if (!server.killed) {
            server.kill("SIGTERM");
        }
    };
    process.on("SIGINT", cleanup);
    process.on("SIGTERM", cleanup);

    try {
        await waitForServer(BASE_URL);
        await runCommand("node", ["--test", "tests/e2e/accessibility.test.mts"], {
            ...process.env,
            BASE_URL,
        });
    } finally {
        cleanup();
    }
}

main().catch((err) => {
    console.error(err);
    process.exit(1);
});
