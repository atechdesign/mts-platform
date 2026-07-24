// Dev launcher: หา port ว่างเริ่มจาก 3000 แล้วค่อยสตาร์ต `next dev`
// เผื่อมีอะไรจอง 3000 อยู่ (เช่น instance อื่น) จะเลื่อนไป 3001, 3002, ...
// override จุดเริ่มได้ด้วย env PORT (เช่น PORT=3005 npm run dev)
import { spawn } from "node:child_process";
import net from "node:net";

const START_PORT = Number(process.env.PORT) || 3000;
const MAX_TRIES = 20;

function isFree(port) {
  return new Promise((resolve) => {
    const srv = net.createServer();
    srv.once("error", () => resolve(false));
    srv.once("listening", () => srv.close(() => resolve(true)));
    srv.listen(port, "0.0.0.0");
  });
}

async function findPort() {
  for (let p = START_PORT; p < START_PORT + MAX_TRIES; p++) {
    if (await isFree(p)) return p;
  }
  throw new Error(`No free port in range ${START_PORT}-${START_PORT + MAX_TRIES - 1}`);
}

const port = await findPort();
if (port !== START_PORT) {
  console.log(`⚠️  Port ${START_PORT} ไม่ว่าง — ใช้ ${port} แทน`);
}

const env = {
  ...process.env,
  PORT: String(port),
  NEXT_DIST_DIR: process.env.NEXT_DIST_DIR || `.next-dev-${port}`,
};

// ส่ง PORT ออกไปด้วยกัน next ใช้, และ -p ให้ชัด
// แยก distDir ของ dev ออกจาก .next และแยกตาม port เพื่อไม่ให้ชนกับ
// `next build` หรือ dev server อีกตัวที่ยังเปิดอยู่.
const child = spawn("next", ["dev", "-p", String(port)], {
  stdio: "inherit",
  env,
  shell: true,
});
child.on("exit", (code) => process.exit(code ?? 0));
