import http from "node:http";
import https from "node:https";
import { generateLoadExcelReport } from "./excelReport.js";

function parseArgs() {
  const args = {
    baseUrl: process.env.LOAD_BASE_URL || "http://127.0.0.1:8000",
    virtualUsers: Number(process.env.LOAD_VIRTUAL_USERS || 100),
    durationSec: Number(process.env.LOAD_DURATION_SEC || 60),
  };
  for (const raw of process.argv.slice(2)) {
    if (raw.startsWith("--users=")) args.virtualUsers = Number(raw.split("=")[1]);
    if (raw.startsWith("--duration=")) args.durationSec = Number(raw.split("=")[1]);
    if (raw.startsWith("--url=")) args.baseUrl = raw.split("=")[1];
  }
  return args;
}

function percentile(sortedArr, pct) {
  if (!sortedArr.length) return 0;
  const idx = Math.min(sortedArr.length - 1, Math.max(0, Math.ceil((pct / 100) * sortedArr.length) - 1));
  return Number(sortedArr[idx].toFixed(2));
}

function httpRequest(targetUrl, { method = "GET", headers = {}, body = null, agent }) {
  return new Promise((resolve) => {
    const start = performance.now();
    const urlObj = new URL(targetUrl);
    const client = urlObj.protocol === "https:" ? https : http;
    const req = client.request(
      urlObj,
      { method, headers, agent, timeout: 15000 },
      (res) => {
        res.on("data", () => {});
        res.on("end", () => {
          resolve({
            statusCode: res.statusCode || 0,
            latencyMs: performance.now() - start,
            error: null,
          });
        });
      }
    );
    req.on("timeout", () => {
      req.destroy(new Error("Request timeout"));
    });
    req.on("error", (err) => {
      resolve({
        statusCode: 0,
        latencyMs: performance.now() - start,
        error: err.message,
      });
    });
    if (body) req.write(body);
    req.end();
  });
}

async function prepareLoadSession(baseUrl) {
  const unique = String(Date.now()).slice(-6);
  const email = `loadtest.${unique}@regeneratrack.ai`;
  const password = "LoadPass!2026";

  await fetch(`${baseUrl}/api/auth/register`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ email, password, full_name: "Load Test User", role: "doctor" }),
  });

  const loginResp = await fetch(`${baseUrl}/api/auth/login`, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({ username: email, password }).toString(),
  });
  if (!loginResp.ok) {
    throw new Error(`Setup login failed with HTTP ${loginResp.status}`);
  }
  const { access_token: token } = await loginResp.json();

  const ptsResp = await fetch(`${baseUrl}/api/patients/`, {
    headers: { Authorization: `Bearer ${token}` },
  });
  const pts = await ptsResp.json();
  let patientId = Array.isArray(pts) && pts.length ? pts[0].id : null;

  if (!patientId) {
    const createResp = await fetch(`${baseUrl}/api/patients/`, {
      method: "POST",
      headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        full_name: "Baseline Load Test Patient",
        age: 40,
        gender: "Male",
        date_of_birth: "1986-05-12",
      }),
    });
    const created = await createResp.json();
    patientId = created.id;
  }

  return { token, patientId };
}

function buildWorkload(patientId, token) {
  const authHeaders = { Authorization: `Bearer ${token}` };
  // Weighted baseline mix representing normal concurrent user traffic
  const weightedSpecs = [
    { weight: 25, method: "GET", path: "/api/health", headers: {} },
    { weight: 25, method: "GET", path: "/api/patients/", headers: authHeaders },
    { weight: 15, method: "GET", path: "/api/analytics/summary", headers: authHeaders },
    { weight: 15, method: "GET", path: `/api/predictions/${patientId}`, headers: authHeaders },
    { weight: 10, method: "GET", path: "/api/settings/", headers: authHeaders },
    { weight: 10, method: "GET", path: `/api/reports/payload/${patientId}`, headers: authHeaders },
  ];
  const pool = [];
  for (const spec of weightedSpecs) {
    for (let i = 0; i < spec.weight; i += 1) pool.push(spec);
  }
  return pool;
}

async function main() {
  const cfg = parseArgs();
  console.log(`Preparing Baseline Load Test (${cfg.virtualUsers} virtual users, ${cfg.durationSec}s) on ${cfg.baseUrl} ...`);

  const { token, patientId } = await prepareLoadSession(cfg.baseUrl);
  const workload = buildWorkload(patientId, token);

  const agent = cfg.baseUrl.startsWith("https")
    ? new https.Agent({ keepAlive: true, maxSockets: cfg.virtualUsers + 32 })
    : new http.Agent({ keepAlive: true, maxSockets: cfg.virtualUsers + 32 });

  const allLatencies = [];
  const statusCodes = {};
  const perEndpoint = new Map();
  const perSecond = new Map();

  let totalRequests = 0;
  let successCount = 0;
  let errorCount = 0;

  const startMs = performance.now();
  const endMs = startMs + cfg.durationSec * 1000;

  async function virtualUser(vuIndex) {
    let step = vuIndex;
    while (performance.now() < endMs) {
      const spec = workload[step % workload.length];
      step += 1;

      const res = await httpRequest(`${cfg.baseUrl}${spec.path}`, {
        method: spec.method,
        headers: spec.headers,
        agent,
      });

      const elapsedSecBucket = Math.min(
        cfg.durationSec,
        Math.max(1, Math.ceil((performance.now() - startMs) / 1000))
      );

      totalRequests += 1;
      allLatencies.push(res.latencyMs);

      const codeKey = String(res.statusCode || "ERR");
      statusCodes[codeKey] = (statusCodes[codeKey] || 0) + 1;
      const isOk = res.statusCode >= 200 && res.statusCode < 300;
      if (isOk) successCount += 1;
      else errorCount += 1;

      if (!perEndpoint.has(spec.path)) {
        perEndpoint.set(spec.path, {
          path: spec.path,
          method: spec.method,
          latencies: [],
          successCount: 0,
          errorCount: 0,
        });
      }
      const ep = perEndpoint.get(spec.path);
      ep.latencies.push(res.latencyMs);
      if (isOk) ep.successCount += 1;
      else ep.errorCount += 1;

      if (!perSecond.has(elapsedSecBucket)) {
        perSecond.set(elapsedSecBucket, { latencies: [], successCount: 0, errorCount: 0 });
      }
      const sec = perSecond.get(elapsedSecBucket);
      sec.latencies.push(res.latencyMs);
      if (isOk) sec.successCount += 1;
      else sec.errorCount += 1;
    }
  }

  console.log(`Running ${cfg.virtualUsers} concurrent virtual users continuously for ${cfg.durationSec}s...`);
  await Promise.all(Array.from({ length: cfg.virtualUsers }, (_, i) => virtualUser(i)));
  agent.destroy();

  const actualElapsedSec = Number(((performance.now() - startMs) / 1000).toFixed(2));
  allLatencies.sort((a, b) => a - b);

  const avgMs = totalRequests
    ? Number((allLatencies.reduce((a, b) => a + b, 0) / totalRequests).toFixed(2))
    : 0;
  const minMs = totalRequests ? Number(allLatencies[0].toFixed(2)) : 0;
  const maxMs = totalRequests ? Number(allLatencies[allLatencies.length - 1].toFixed(2)) : 0;
  const rps = actualElapsedSec ? Number((totalRequests / actualElapsedSec).toFixed(2)) : 0;
  const errorRatePct = totalRequests ? Number(((errorCount / totalRequests) * 100).toFixed(2)) : 0;
  const p50Ms = percentile(allLatencies, 50);
  const p95Ms = percentile(allLatencies, 95);
  const p99Ms = percentile(allLatencies, 99);

  let verdict = "PASS";
  if (errorRatePct >= 1.0) verdict = "FAIL";
  else if (avgMs > 500 || p95Ms > 1500) verdict = "WARN";

  const endpoints = Array.from(perEndpoint.values()).map((ep) => {
    ep.latencies.sort((a, b) => a - b);
    const count = ep.latencies.length;
    const epAvg = count ? Number((ep.latencies.reduce((a, b) => a + b, 0) / count).toFixed(2)) : 0;
    return {
      path: ep.path,
      method: ep.method,
      count,
      sharePct: totalRequests ? Number(((count / totalRequests) * 100).toFixed(2)) : 0,
      rps: actualElapsedSec ? Number((count / actualElapsedSec).toFixed(2)) : 0,
      successCount: ep.successCount,
      errorCount: ep.errorCount,
      avgMs: epAvg,
      minMs: count ? Number(ep.latencies[0].toFixed(2)) : 0,
      maxMs: count ? Number(ep.latencies[count - 1].toFixed(2)) : 0,
      p95Ms: percentile(ep.latencies, 95),
    };
  });

  const timeSeries = Array.from(perSecond.entries())
    .sort((a, b) => a[0] - b[0])
    .map(([second, b]) => {
      b.latencies.sort((x, y) => x - y);
      const count = b.latencies.length;
      return {
        second,
        count,
        successCount: b.successCount,
        errorCount: b.errorCount,
        avgMs: count ? Number((b.latencies.reduce((x, y) => x + y, 0) / count).toFixed(2)) : 0,
        minMs: count ? Number(b.latencies[0].toFixed(2)) : 0,
        maxMs: count ? Number(b.latencies[count - 1].toFixed(2)) : 0,
      };
    });

  const reportData = {
    generatedAt: new Date().toISOString(),
    config: cfg,
    summary: {
      verdict,
      elapsedSec: actualElapsedSec,
      totalRequests,
      successCount,
      errorCount,
      errorRatePct,
      rps,
      avgMs,
      minMs,
      maxMs,
      p50Ms,
      p95Ms,
      p99Ms,
    },
    statusCodes,
    endpoints,
    timeSeries,
  };

  const { xlsxPath, jsonPath } = await generateLoadExcelReport(reportData);

  console.log("\n=== Baseline / Load Test Results ===");
  console.log(`  Virtual Users:      ${cfg.virtualUsers}`);
  console.log(`  Duration:           ${actualElapsedSec}s`);
  console.log(`  Total Requests:     ${totalRequests} (Success: ${successCount}, Errors: ${errorCount}, Error Rate: ${errorRatePct}%)`);
  console.log(`  Requests/sec (RPS): ${rps} req/sec`);
  console.log(`  Response Time:      Avg=${avgMs}ms | Min=${minMs}ms | Max=${maxMs}ms | P50=${p50Ms}ms | P95=${p95Ms}ms | P99=${p99Ms}ms`);
  console.log(`  SLA Verdict:        ${verdict}`);
  console.log(`  Excel Report:       ${xlsxPath}`);
  console.log(`  JSON Summary:       ${jsonPath}`);

  process.exit(verdict === "FAIL" ? 1 : 0);
}

main().catch((err) => {
  console.error("Load test failed:", err);
  process.exit(1);
});
