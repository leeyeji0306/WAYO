// 커리어넷의 직업·전공 전체를 받아 MySQL 에 저장한다.
//   npm run careernet               전체 저장(표가 없으면 만든다)
//   npm run careernet -- --limit=5  목록마다 5개만 받아 시험
import { connect, createTables, save } from "./db.mjs";
import { jobDetail, jobList, jobThemes, majorDetail, majorList, mapLimit } from "./api.mjs";
import { job, major, relate } from "./normalize.mjs";
import { hasGroup } from "./traits.mjs";

const limit = Number(process.argv.find(a => a.startsWith("--limit="))?.split("=")[1]) || Infinity;

// 받는 데 시간이 걸리므로 접속 정보부터 확인한다.
const db = await connect();
await createTables(db);

console.log("직업 목록을 받는 중…");
const jobRows = (await jobList()).slice(0, limit);
const themes = new Map();
for (const [code, name] of jobThemes)
  for (const row of await jobList({ searchThemeCode: code })) {
    const k = String(row.job_cd);
    themes.set(k, [...(themes.get(k) ?? []), name]);
  }
console.log(`직업 상세 ${jobRows.length}건을 받는 중…`);
const jobs = await mapLimit(jobRows, async row => {
  const t = themes.get(String(row.job_cd)) ?? [];
  return job({ row, view: await jobDetail(row.job_cd), theme: t[0], themes: t });
});

const majors = [];
for (const [gubun, school] of [["univ_list", "대학교"], ["high_list", "고등학교"]]) {
  const rows = (await majorList(gubun)).slice(0, limit);
  console.log(`${school} 학과 상세 ${rows.length}건을 받는 중…`);
  majors.push(...await mapLimit(rows, async row => {
    const view = await majorDetail(gubun, row.majorSeq);
    if (!view) throw new Error(`${school} 학과 ${row.majorSeq} 상세가 비어 있어요.`);
    return major({ school, row, view });
  }));
}
if (!jobs.length || !majors.length) throw new Error(`받은 자료가 없어요(직업 ${jobs.length}, 전공 ${majors.length}). 저장하지 않았어요.`);

const { pairs, missed } = relate(jobs, majors);
const rows = [...jobs, ...majors];
await save(db, { rows, pairs, today: new Date().toLocaleDateString("sv-SE") });
await db.end();

console.log(`직업 ${jobs.length}건, 전공 ${majors.length}건, 직업-전공 연결 ${pairs.length}건`);
console.log(`분야가 빈 직업 ${jobs.filter(r => !r.field).length}건, 특성이 빈 항목 ${rows.filter(r => !r.traits.length).length}건, 학과를 못 찾은 이름 ${missed.length}개`);
const unknown = [...new Set(jobs.map(j => j.detail.list.aptit_name).filter(n => n && !hasGroup(n)))];
if (unknown.length) console.log(`특성 표에 없는 직업군: ${unknown.join(", ")}`);
console.log("MySQL 에 저장했어요.");
