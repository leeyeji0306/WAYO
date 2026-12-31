// 커리어넷 오픈API 호출. 같은 날 다시 실행하면 받아 둔 응답을 써서 이어서 받는다.
import { createHash } from "node:crypto";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";

const BASE = process.env.CAREERNET_BASE ?? "https://www.career.go.kr";
const KEY = process.env.CAREERNET_API_KEY;
const CACHE = join(tmpdir(), "wayo-careernet", new Date().toISOString().slice(0, 10));
const PARALLEL = 4;

export const list = v => (v == null || v === "" ? [] : Array.isArray(v) ? v : [v]);

async function get(path, params) {
  if (!KEY) throw new Error("CAREERNET_API_KEY 값이 없어요.");
  const query = new URLSearchParams(params);
  const file = join(CACHE, createHash("sha1").update(`${BASE}${path}?${query}`).digest("hex") + ".json");
  try { return JSON.parse(await readFile(file, "utf8")); } catch {}
  for (let attempt = 1; ; attempt++) {
    try {
      const res = await fetch(`${BASE}${path}?apiKey=${encodeURIComponent(KEY)}&${query}`, { signal: AbortSignal.timeout(30000) });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data = await res.json();
      const error = [data?.hashMap, ...list(data?.result?.content), data?.result].find(x => Number(x?.code) < 0);
      if (error) throw Object.assign(new Error(error.message), { fatal: true });
      await mkdir(CACHE, { recursive: true });
      await writeFile(file, JSON.stringify(data));
      return data;
    } catch (e) {
      if (e.fatal || attempt === 4) throw new Error(`${path}?${query}: ${e.message}`);
      await new Promise(r => setTimeout(r, attempt * 1500));
    }
  }
}

export async function mapLimit(items, fn) {
  const out = new Array(items.length);
  let next = 0;
  await Promise.all(Array.from({ length: PARALLEL }, async () => {
    while (next < items.length) { const i = next++; out[i] = await fn(items[i]); }
  }));
  return out;
}

// 전체 건수를 채우거나 새 항목이 없을 때까지 다음 쪽을 받는다.
async function pages(fetchPage, id) {
  const found = new Map();
  for (let page = 1; ; page++) {
    const { rows, total } = await fetchPage(page);
    const before = found.size;
    for (const row of rows) found.set(String(row[id]), row);
    if (found.size === before || found.size >= total) {
      if (found.size < total) throw new Error(`전체 ${total}건 중 ${found.size}건만 받았어요.`);
      return [...found.values()];
    }
  }
}

export const jobList = (params = {}) => pages(async page => {
  const data = await get("/cnet/front/openapi/jobs.json", { ...params, pageIndex: page });
  return { rows: list(data.jobs), total: Number(data.count) || 0 };
}, "job_cd");

export const jobThemes = [
  [102420, "AI/로봇"], [102421, "IT/SW"], [102422, "게임"], [102423, "공학"], [102424, "교육"], [102425, "금융"],
  [102426, "동물"], [102427, "디자인"], [102428, "미용/패션"], [102429, "방송"], [102430, "법/수사"], [102431, "사회복지"],
  [102432, "스포츠"], [102433, "여행"], [102434, "영화/드라마"], [102435, "우주/항공"], [102436, "음식"], [102437, "음악"],
  [102438, "의료/바이오"], [102439, "환경/생태"],
];

export const jobDetail = code => get("/cnet/front/openapi/job.json", { seq: code });

const major = params => get("/cnet/openapi/getOpenApi", { svcType: "api", contentType: "json", ...params });

export const majorList = gubun => pages(async page => {
  const data = await major({ svcCode: "MAJOR", gubun, thisPage: page, perPage: 100 });
  const rows = list(data?.dataSearch?.content);
  return { rows, total: Number(rows[0]?.totalCount) || 0 };
}, "majorSeq");

export const majorDetail = async (gubun, majorSeq) =>
  list((await major({ svcCode: "MAJOR_VIEW", gubun, majorSeq }))?.dataSearch?.content)[0];
