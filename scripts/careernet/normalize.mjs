// 커리어넷 응답을 careers·career_relations 모양으로 바꾼다. 네트워크와 DB 는 모른다.
import { list } from "./api.mjs";
import { jobTraits, majorTraits } from "./traits.mjs";

const clean = v => String(v ?? "").replace(/<[^>]*>/g, " ").replace(/&nbsp;/g, " ").replace(/&amp;/g, "&").replace(/\s+/g, " ").trim();
const key = v => clean(v).replace(/[\s·ㆍ・]/g, "").toLowerCase();
const names = v => clean(v).split(/,(?![^()]*\))/).map(key).filter(Boolean);
const push = (map, k, v) => k && (map.get(k) ?? map.set(k, new Set()).get(k)).add(v);

export function job({ row, view, theme, themes }) {
  const base = list(view?.baseInfo)[0] ?? view?.baseInfo ?? {};
  return {
    type: "job",
    code: String(row.job_cd),
    name: clean(row.job_nm || base.job_nm),
    field: theme ?? null,
    summary: clean(row.work) || list(view?.workList).map(x => clean(x.work)).join(" "),
    detail: { themes, list: row, view },
    traits: jobTraits(row.aptit_name || base.aptit_name),
  };
}

export function major({ school, row, view }) {
  return {
    type: "major",
    code: (school === "고등학교" ? "H" : "") + row.majorSeq,
    name: clean(view?.major || row.mClass),
    field: clean(row.lClass) || null,
    summary: clean(view?.summary),
    detail: { school, list: row, view },
    traits: [],
  };
}

/** 직업 상세의 관련학과와 학과 상세의 관련직업을 이름으로 맞춘다. */
export function relate(jobs, majors) {
  const jobByName = new Map(), majorByName = new Map(), majorByDept = new Map();
  for (const j of jobs) push(jobByName, key(j.name), j);
  for (const m of majors) {
    push(majorByName, key(m.name), m);
    push(majorByName, key(m.detail.list.mClass), m);
    for (const d of [...names(m.detail.view?.department), ...names(m.detail.list.facilName)]) push(majorByDept, d, m);
  }
  const pairs = new Map(), missed = new Set();
  const add = (j, m) => pairs.set(`${j.code}|${m.code}`, [j, m]);

  for (const j of jobs) {
    for (const d of list(j.detail.view?.departList)) {
      const k = key(d.depart_name);
      if (!k) continue;
      const found = majorByName.get(k) ?? majorByDept.get(k);
      if (found) found.forEach(m => add(j, m));
      else missed.add(clean(d.depart_name));
    }
  }
  for (const m of majors) {
    const v = m.detail.view ?? {};
    // 고등학교의 relatedjob 은 문장이 섞여 있어 직업명과 똑같은 것만 잇는다.
    for (const k of names(v.job ?? v.relatedjob)) jobByName.get(k)?.forEach(j => add(j, m));
  }

  const jobsOf = new Map();
  for (const [j, m] of pairs.values()) push(jobsOf, m.code, j);
  for (const m of majors) m.traits = majorTraits([...(jobsOf.get(m.code) ?? [])]);
  return { pairs: [...pairs.values()], missed: [...missed] };
}
