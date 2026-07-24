const fs = require("fs");

let envConfig = {};
try {
  const envFile = fs.readFileSync(".env", "utf8");
  envFile.split("\n").forEach((line) => {
    const match = line.match(/^\s*([\w.-]+)\s*=\s*(.*)?\s*$/);
    if (match) {
      let key = match[1];
      let value = match[2] || "";
      value = value.replace(/(^['"]|['"]$)/g, "");
      envConfig[key] = value;
    }
  });
} catch (err) {
  // Ignore missing .env safely
}

module.exports = {
  apps: [
    {
      name: "mts-api-v3",
      script: "pnpm",
      args: "run dev",
      interpreter: "none",
      cwd: ".",
      env: {
        PORT: 5001,
        NODE_ENV: "development",
        ...envConfig,
      },
      watch: false,
    },
  ],
};
