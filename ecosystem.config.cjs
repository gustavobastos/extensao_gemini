const fs = require("fs");
const path = require("path");

const rootDir = __dirname;
const pythonCandidates = [
  path.join(rootDir, "venv", "bin", "python"),
  path.join(rootDir, ".venv", "bin", "python"),
  path.join(rootDir, "backend", ".venv", "bin", "python"),
];
const interpreter = pythonCandidates.find((p) => fs.existsSync(p)) || "python3";

module.exports = {
  apps: [
    {
      name: "extensao-gemini-backend",
      script: path.join(rootDir, "backend", "run.py"),
      cwd: rootDir,
      interpreter,
      interpreter_args: "-u",
      exec_mode: "fork",
      instances: 1,
      autorestart: true,
      watch: false,
      max_restarts: 10,
      restart_delay: 2000,
      kill_timeout: 5000,
      env: {
        RELOAD: "false",
        PYTHONUNBUFFERED: "1",
      },
    },
  ],
};
