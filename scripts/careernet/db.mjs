// MySQL 저장. 여러 번 실행해도 같은 직업·전공의 id 는 그대로 두고 내용만 갱신한다.
import { readFile } from "node:fs/promises";
import mysql from "mysql2/promise";

export async function connect() {
  const { MYSQL_HOST, MYSQL_PORT, MYSQL_USER, MYSQL_PASSWORD, MYSQL_DATABASE, MYSQL_SSL } = process.env;
  const missing = ["MYSQL_HOST", "MYSQL_USER", "MYSQL_DATABASE"].filter(n => !process.env[n]);
  if (missing.length) throw new Error(`.env 에 MySQL 접속 정보가 필요해요: ${missing.join(", ")}`);
  return mysql.createConnection({
    host: MYSQL_HOST, port: Number(MYSQL_PORT) || 3306, user: MYSQL_USER, password: MYSQL_PASSWORD ?? "",
    database: MYSQL_DATABASE, charset: "utf8mb4", multipleStatements: false,
    ...(MYSQL_SSL === "true" ? { ssl: {} } : {}),
    // MySQL 8 의 기본 로그인 방식. 내 컴퓨터 접속에서만 허용한다.
    allowPublicKeyRetrieval: ["localhost", "127.0.0.1"].includes(MYSQL_HOST),
  });
}

export async function createTables(db) {
  const schema = await readFile(new URL("./schema.mysql.sql", import.meta.url), "utf8");
  for (const statement of schema.replace(/--.*$/gm, "").split(";"))
    if (statement.trim()) await db.query(statement);
}

/** 전부 저장되거나 하나도 저장되지 않는다. */
export async function save(db, { rows, pairs, today }) {
  await db.beginTransaction();
  try {
    const fields = new Map();
    for (const name of new Set(rows.map(r => r.field).filter(Boolean))) {
      await db.execute("INSERT IGNORE INTO career_fields (name) VALUES (?)", [name]);
      const [[field]] = await db.execute("SELECT id FROM career_fields WHERE name = ?", [name]);
      fields.set(name, field.id);
    }

    const ids = new Map();
    for (const r of rows) {
      // LAST_INSERT_ID(id) 는 갱신된 행의 id 도 돌려받게 한다.
      const [result] = await db.execute(
        `INSERT INTO careers (type, source_code, field_id, name, summary, detail, checked_at) VALUES (?, ?, ?, ?, ?, ?, ?)
         ON DUPLICATE KEY UPDATE id = LAST_INSERT_ID(id), field_id = VALUES(field_id), name = VALUES(name),
           summary = VALUES(summary), detail = VALUES(detail), checked_at = VALUES(checked_at)`,
        [r.type, r.code, fields.get(r.field) ?? null, r.name, r.summary || null, JSON.stringify(r.detail), today],
      );
      ids.set(r, result.insertId);
    }

    for (const [r, id] of ids) {
      await db.execute("DELETE FROM career_traits WHERE career_id = ?", [id]);
      await db.execute(`DELETE FROM career_relations WHERE ${r.type === "job" ? "job_id" : "major_id"} = ?`, [id]);
      for (const t of r.traits)
        await db.execute("INSERT INTO career_traits (career_id, trait_type, trait, reason) VALUES (?, ?, ?, ?)", [id, t.type, t.trait, t.reason]);
    }
    for (const [job, major] of pairs)
      await db.execute("INSERT IGNORE INTO career_relations (job_id, major_id) VALUES (?, ?)", [ids.get(job), ids.get(major)]);

    await db.commit();
  } catch (e) {
    await db.rollback();
    throw e;
  }
}
