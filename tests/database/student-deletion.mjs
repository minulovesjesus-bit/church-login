// Run from the repository root after:
// npm install --prefix .vercel/db-validation --no-save --package-lock=false @electric-sql/pglite@0.5.16
// node tests/database/student-deletion.mjs
// Real PostgreSQL engine; the minimal auth tables model Supabase FK cascades.
// This test never connects to an external database.
import assert from "node:assert/strict";
import { readFile, readdir } from "node:fs/promises";
import { randomUUID } from "node:crypto";
import { PGlite } from "../../.vercel/db-validation/node_modules/@electric-sql/pglite/dist/index.js";

const db = new PGlite();
try {
  await db.exec(`
    create role anon; create role authenticated;
    create schema auth;
    create table auth.users(id uuid primary key);
    create table auth.identities(id uuid primary key, user_id uuid references auth.users on delete cascade);
    create table auth.sessions(id uuid primary key, user_id uuid references auth.users on delete cascade);
    create function auth.uid() returns uuid language sql stable as
      'select nullif(current_setting(''request.jwt.claim.sub'', true), '''')::uuid';
  `);
  for (const file of (await readdir("supabase/migrations")).filter((f) => f.endsWith(".sql")).sort()) {
    await db.exec(await readFile(`supabase/migrations/${file}`, "utf8"));
  }
  const admin = randomUUID();
  const student = randomUUID();
  const other = randomUUID();
  const teacher = randomUUID();
  for (const id of [admin, student, other, teacher]) {
    await db.query("insert into auth.users values ($1)", [id]);
    await db.query("insert into app.user_profiles(user_id,email,name,phone) values ($1,$2,'테스트','01012345678')", [id, `${id}@example.test`]);
    await db.query("insert into app.student_profiles(user_id,birth_date,guardian_phone) values ($1,'2012-01-01','01098765432')", [id]);
  }
  await db.query("insert into app.staff_memberships(user_id,role) values ($1,'admin'),($2,'teacher')", [admin, teacher]);
  await db.query("insert into auth.identities values ($1,$2)", [randomUUID(), student]);
  await db.query("insert into auth.sessions values ($1,$2)", [randomUUID(), student]);
  await db.query("insert into app.teacher_applications(user_id) values ($1)", [student]);
  for (const id of [student, other]) {
    await db.query(`insert into app.attendance_scans(student_id,attendance_date,direction,scanned_at,request_id,source,recorded_by)
      values ($1,current_date,'IN',now(),$2,'MANUAL',$3)`, [id, randomUUID(), admin]);
  }
  async function remove(actor, target) {
    await db.exec("begin; set local role app_backend");
    try {
      await db.query("select set_config('request.jwt.claim.sub',$1,true)", [actor ?? ""]);
      const { rows } = await db.query("select app.delete_student_account($1) as result", [target]);
      await db.exec("commit");
      return rows[0].result;
    } catch (error) { await db.exec("rollback"); throw error; }
  }
  for (const actor of [null, student, teacher]) {
    assert.equal(await remove(actor, student), "forbidden");
  }
  assert.equal(await remove(admin, admin), "protected");
  assert.equal(await remove(admin, teacher), "protected");
  assert.equal(await remove(admin, randomUUID()), "not_found");
  const grants = await db.query(`select
    has_function_privilege('anon','app.delete_student_account(uuid)','EXECUTE') as anon,
    has_function_privilege('authenticated','app.delete_student_account(uuid)','EXECUTE') as authenticated,
    has_function_privilege('app_backend','app.delete_student_account(uuid)','EXECUTE') as backend`);
  assert.deepEqual(grants.rows[0], { anon: false, authenticated: false, backend: true });

  // Simulate a future linked table: any FK failure must undo every earlier delete.
  await db.exec("create table app.deletion_test_reference(user_id uuid references app.user_profiles)");
  await db.query("insert into app.deletion_test_reference values ($1)", [student]);
  assert.equal(await remove(admin, student), "protected");
  for (const [table, column] of [["auth.users", "id"], ["app.student_profiles", "user_id"], ["app.attendance_scans", "student_id"], ["auth.sessions", "user_id"]]) {
    const { rows } = await db.query(`select count(*)::int as count from ${table} where ${column}=$1`, [student]);
    assert.equal(rows[0].count, 1, `rollback preserves ${table}`);
  }
  await db.exec("drop table app.deletion_test_reference");
  assert.equal(await remove(admin, student), "deleted");
  for (const [table, column] of [["auth.users", "id"], ["app.user_profiles", "user_id"], ["app.student_profiles", "user_id"], ["app.attendance_scans", "student_id"], ["app.teacher_applications", "user_id"], ["auth.identities", "user_id"], ["auth.sessions", "user_id"]]) {
    const { rows } = await db.query(`select count(*)::int as count from ${table} where ${column}=$1`, [student]);
    assert.equal(rows[0].count, 0, `deletes ${table}`);
  }
  assert.equal((await db.query("select count(*)::int as count from app.attendance_scans where student_id=$1", [other])).rows[0].count, 1);
  const audit = (await db.query("select actor_id,details from app.audit_logs where action='student.account_deleted' and target_id=$1", [student])).rows;
  assert.deepEqual(audit, [{ actor_id: admin, details: { attendance_records_deleted: 1 } }]);
  assert.equal(await remove(admin, student), "not_found");
  console.log("PASS: admin-only access, protected accounts, FK rollback, full deletion, session cascades, unrelated records and audit history");
} finally { await db.close(); }
