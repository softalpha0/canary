/**
 * Adds a text-to-speech narration to the recorded demo (dev tool, Windows):
 *   pnpm --filter scripts dev:narrate detect   → caption change times  → scratch/video/captions.json
 *   pnpm --filter scripts dev:narrate speak    → one WAV per line via Windows' built-in System.Speech voice
 *   pnpm --filter scripts dev:narrate mux      → canary-demo-voiced.webm (video re-encoded in Chrome + narration)
 * No new installs: Playwright drives the installed Chrome; speech comes from PowerShell's System.Speech.
 */
import { execFileSync } from "node:child_process";
import { createReadStream, existsSync, readFileSync, statSync, writeFileSync } from "node:fs";
import { createServer } from "node:http";
import { resolve } from "node:path";
import { chromium } from "playwright-core";
import { REPO_ROOT } from "../lib/env.js";

const DIR = resolve(REPO_ROOT, "scratch", "video");
/** Serve DIR on 127.0.0.1 (with Range support, so <video> can seek): a file:// video taints the canvas. */
async function serve(): Promise<{ url: string; close: () => void }> {
  const srv = createServer((req, res) => {
    const u = decodeURIComponent((req.url ?? "/").split("?")[0]!);
    if (u === "/") {
      res.setHeader("content-type", "text/html");
      return void res.end('<!doctype html><body style="margin:0;background:#000"><video src="/canary-demo.webm" muted playsinline></video></body>');
    }
    const f = resolve(DIR, "." + u);
    if (!f.startsWith(DIR) || !existsSync(f)) return void ((res.statusCode = 404), res.end());
    const size = statSync(f).size;
    res.setHeader("accept-ranges", "bytes");
    res.setHeader("content-type", "video/webm");
    const m = /bytes=(\d*)-(\d*)/.exec(req.headers.range ?? "");
    if (m) {
      const start = m[1] ? Number(m[1]) : 0;
      const end = m[2] ? Number(m[2]) : size - 1;
      res.statusCode = 206;
      res.setHeader("content-range", `bytes ${start}-${end}/${size}`);
      res.setHeader("content-length", end - start + 1);
      return void createReadStream(f, { start, end }).pipe(res);
    }
    res.setHeader("content-length", size);
    createReadStream(f).pipe(res);
  });
  await new Promise<void>((r) => srv.listen(0, "127.0.0.1", () => r()));
  const port = (srv.address() as { port: number }).port;
  return { url: `http://127.0.0.1:${port}/`, close: () => srv.close() };
}

/** Spoken lines, one per on-screen caption, in order (shorter than the captions so they fit the shot). */
const LINES = [
  "Q-Day breaks Bitcoin and Ethereum keys. Canary is the tripwire, and the cover.",
  "Two canaries: the real one, and a test one whose key we hold for this demo.",
  "The real key was hashed from a public phrase. Nobody ever knew its private key.",
  "Re-derived in the browser, it matches the chain. Only a quantum computer could sign for it.",
  "Liquidity providers deposit QOR and earn premiums. This test pool also accepts QoreX wallet signatures.",
  "A private note, sealed in the browser with QoreSeal. Only its hash goes on-chain.",
  "That was a real transaction on QoreChain testnet.",
  "Every transaction runs inside a scoped EVM window, limited to Canary's three contracts.",
  "This is the test canary. We hold its key, so we can kill it on camera. Watch the app.",
  "The break is proven on-chain, and the app turns red by itself. Claims are open.",
  "My sealed note matches the on-chain hash. Only my key can open it.",
  "ECDSA is now broken, so the claim needs my post-quantum signature.",
  "The Canary CLI signs with ML-DSA eighty-seven, in QoreX's message format.",
  "The app checks the signature with pqc-verify first, and the contract checks it again on-chain.",
  "Paid, authorised by a post-quantum signature.",
  "And the real canary can't be faked: a forged break proof is refused.",
  "Scoped windows, pqc-verify, a two-stage audit, and Foundry tests. This is Canary.",
];

async function detect() {
  const b = await chromium.launch({ channel: "chrome", headless: true });
  const p = await b.newPage();
  const http = await serve();
  await p.goto(http.url);
  const changes = (await p.evaluate(`(async () => {
    const v = document.querySelector("video"); v.pause();
    await new Promise(r => v.readyState >= 1 ? r() : (v.onloadedmetadata = r));
    const c = document.createElement("canvas"); c.width = 1440; c.height = 900; const g = c.getContext("2d", { willReadFrequently: true });
    const seek = (t) => new Promise(r => { v.onseeked = r; v.currentTime = t; });
    // Coarse grid of the caption text inside the box (x 300-1140, y 788-868): a cell is "on" if it holds bright pixels.
    const sig = () => { g.drawImage(v, 0, 0, 1440, 900); const W = 840, H = 80, d = g.getImageData(300, 788, W, H).data; const cells = [];
      for (let cy = 0; cy < H; cy += 10) for (let cx = 0; cx < W; cx += 10) { let n = 0;
        for (let y = cy; y < cy + 10; y++) for (let x = cx; x < cx + 10; x++) { const i = (y * W + x) * 4; if (d[i] > 200 && d[i+1] > 200 && d[i+2] > 200) n++; }
        cells.push(n > 8 ? 1 : 0); }
      return cells; };
    const dist = (a, b) => a.reduce((k, x, i) => k + (x !== b[i] ? 1 : 0), 0);
    const out = []; let cur = null;
    for (let t = 0; t < v.duration; t += 0.25) { await seek(t); const s = sig(); const on = s.reduce((a, b) => a + b, 0);
      if (on < 40 || on > 500) continue; // no caption, or a white page bleeding through
      if (!cur || dist(s, cur) > 60) { out.push({ t: Math.round(t * 100) / 100, n: on }); cur = s; } }
    return { duration: v.duration, out };
  })()`)) as { duration: number; out: { t: number; n: number }[] };
  await b.close();
  http.close();
  writeFileSync(resolve(DIR, "captions.json"), JSON.stringify(changes, null, 2));
  console.log(`duration ${changes.duration.toFixed(2)} s, ${changes.out.length} caption changes:`);
  for (const c of changes.out) console.log(`  ${c.t.toFixed(2)} s  (${c.n} px)`);
}

function speak() {
  LINES.forEach((line, i) => {
    const wav = resolve(DIR, `line-${String(i).padStart(2, "0")}.wav`);
    const ps = `Add-Type -AssemblyName System.Speech; $s = New-Object System.Speech.Synthesis.SpeechSynthesizer; ` +
      `$v = $s.GetInstalledVoices() | ForEach-Object { $_.VoiceInfo.Name }; if ($v -contains 'Microsoft Zira Desktop') { $s.SelectVoice('Microsoft Zira Desktop') }; ` +
      `$s.Rate = 1; $s.SetOutputToWaveFile('${wav}'); $s.Speak(${JSON.stringify(line).replace(/'/g, "''").replace(/^"|"$/g, "'")}); $s.Dispose()`;
    execFileSync("powershell.exe", ["-NoProfile", "-Command", ps], { stdio: "inherit" });
  });
  console.log(`${LINES.length} WAV files in ${DIR}`);
}

async function mux() {
  const caps = JSON.parse(readFileSync(resolve(DIR, "captions.json"), "utf8")) as { duration: number; out: { t: number }[] };
  if (caps.out.length !== LINES.length) throw new Error(`captions.json has ${caps.out.length} changes, expected ${LINES.length}. Edit it first.`);
  const wavs = LINES.map((_, i) => resolve(DIR, `line-${String(i).padStart(2, "0")}.wav`));
  if (!wavs.every(existsSync)) throw new Error("Run speak first.");
  const b = await chromium.launch({ channel: "chrome", headless: true, args: ["--autoplay-policy=no-user-gesture-required"] });
  const p = await b.newPage();
  const http = await serve();
  await p.goto(http.url);
  const audio = wavs.map((w) => readFileSync(w).toString("base64"));
  const result = (await p.evaluate(
    `(async ({ starts, audio }) => {
      const v = document.querySelector("video"); v.pause(); v.muted = true;
      await new Promise(r => v.readyState >= 2 ? r() : (v.oncanplay = r));
      const ac = new AudioContext(); const dest = ac.createMediaStreamDestination();
      const bufs = await Promise.all(audio.map(b64 => ac.decodeAudioData(Uint8Array.from(atob(b64), c => c.charCodeAt(0)).buffer)));
      // Each line starts at its caption, or right after the previous line ends, whichever is later.
      let prevEnd = 0; const plan = bufs.map((buf, i) => { const at = Math.max(starts[i] + 0.3, prevEnd + 0.25); prevEnd = at + buf.duration; return { at, dur: buf.duration }; });
      const c = document.createElement("canvas"); c.width = 1440; c.height = 900; const g = c.getContext("2d");
      const stream = new MediaStream([...c.captureStream(30).getVideoTracks(), ...dest.stream.getAudioTracks()]);
      const rec = new MediaRecorder(stream, { mimeType: "video/webm;codecs=vp9,opus", videoBitsPerSecond: 8_000_000 });
      const chunks = []; rec.ondataavailable = e => e.data.size && chunks.push(e.data);
      const total = Math.max(v.duration, prevEnd + 0.5);
      const draw = () => { g.drawImage(v, 0, 0, 1440, 900); if (!rec.stopped) requestAnimationFrame(draw); };
      rec.start(1000); const t0 = ac.currentTime + 0.1;
      bufs.forEach((buf, i) => { const s = ac.createBufferSource(); s.buffer = buf; s.connect(dest); s.start(t0 + plan[i].at); });
      setTimeout(() => v.play(), 100); draw();
      await new Promise(r => setTimeout(r, total * 1000 + 600));
      rec.stopped = true; rec.stop(); await new Promise(r => rec.onstop = r);
      const blob = new Blob(chunks, { type: "video/webm" }); const ab = new Uint8Array(await blob.arrayBuffer());
      let s = ""; for (let i = 0; i < ab.length; i += 0x8000) s += String.fromCharCode(...ab.subarray(i, i + 0x8000));
      return { b64: btoa(s), plan, total };
    })(${JSON.stringify({ starts: caps.out.map((c) => c.t), audio })})`,
  )) as { b64: string; plan: { at: number; dur: number }[]; total: number };
  await b.close();
  http.close();
  const out = resolve(DIR, "canary-demo-voiced.webm");
  writeFileSync(out, Buffer.from(result.b64, "base64"));
  result.plan.forEach((x, i) => console.log(`  line ${i}: caption ${caps.out[i]!.t.toFixed(1)} s → speech ${x.at.toFixed(1)}–${(x.at + x.dur).toFixed(1)} s`));
  console.log(`total ${result.total.toFixed(1)} s → ${out}`);
}

const cmd = process.argv[2];
if (cmd === "detect") await detect();
else if (cmd === "speak") speak();
else if (cmd === "mux") await mux();
else console.log("usage: dev:narrate <detect|speak|mux>");
