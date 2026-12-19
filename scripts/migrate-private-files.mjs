// Move old donation receipts + project documents from the PUBLIC "media"
// bucket into the PRIVATE "private-uploads" bucket, and update the links.
//
// Run from the project folder (reads your .env.local — nothing to paste):
//
//   node --env-file=.env.local scripts/migrate-private-files.mjs
//       → DRY RUN: shows what would happen. Changes nothing.
//
//   node --env-file=.env.local scripts/migrate-private-files.mjs --apply
//       → copies each file to the private bucket and updates the database.
//         The public originals are KEPT, so nothing can be lost.
//
//   node --env-file=.env.local scripts/migrate-private-files.mjs --delete-originals
//       → after you've checked the receipts open in admin: deletes the public
//         copies that were migrated (only ones recorded in the log file).
//         Add --delete-orphans to also delete receipt/document files in the
//         public folders that no database row points to.

import { createClient } from "@supabase/supabase-js";
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";

const PUBLIC_BUCKET = "media";
const PRIVATE_BUCKET = "private-uploads";
const SCHEME = "private://";
const LOG_FILE = path.join(process.cwd(), "scripts", "private-migration-log.json");

const SOURCES = [
    { table: "donations", column: "receipt_url", folder: "donations/receipts", dest: "donations/receipts" },
    { table: "project_requests", column: "document_url", folder: "project-requests", dest: "project-requests" },
];

const args = new Set(process.argv.slice(2));
const APPLY = args.has("--apply");
const DELETE_ORIGINALS = args.has("--delete-originals");
const DELETE_ORPHANS = args.has("--delete-orphans");

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
if (!url || !key) {
    console.error("Missing NEXT_PUBLIC_SUPABASE_URL / SUPABASE_SERVICE_ROLE_KEY. Run with: node --env-file=.env.local scripts/migrate-private-files.mjs");
    process.exit(1);
}
const db = createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });

/** "https://x.supabase.co/storage/v1/object/public/media/donations/receipts/a.png" → "donations/receipts/a.png" */
function mediaPathFromUrl(value) {
    const m = /\/storage\/v1\/object\/public\/media\/(.+)$/.exec(String(value ?? ""));
    return m ? decodeURIComponent(m[1].split("?")[0]) : null;
}

async function listFolder(folder) {
    const files = [];
    for (let offset = 0; ; offset += 1000) {
        const { data, error } = await db.storage.from(PUBLIC_BUCKET).list(folder, { limit: 1000, offset });
        if (error) throw new Error(`list ${folder}: ${error.message}`);
        for (const item of data ?? []) if (item.id) files.push(`${folder}/${item.name}`); // id null = sub-folder
        if (!data || data.length < 1000) break;
    }
    return files;
}

function readLog() {
    return existsSync(LOG_FILE) ? JSON.parse(readFileSync(LOG_FILE, "utf8")) : [];
}

async function plan() {
    const moves = [];
    const skipped = [];
    const referenced = new Set();
    for (const src of SOURCES) {
        const { data, error } = await db.from(src.table).select(`id, ${src.column}`);
        if (error) throw new Error(`${src.table}: ${error.message}`);
        for (const row of data ?? []) {
            const value = row[src.column];
            if (!value || String(value).startsWith(SCHEME)) continue; // empty or already private
            const oldPath = mediaPathFromUrl(value);
            if (!oldPath) { skipped.push({ table: src.table, id: row.id, value }); continue; }
            referenced.add(oldPath);
            const newPath = `${src.dest}/legacy-${path.posix.basename(oldPath)}`;
            moves.push({ table: src.table, column: src.column, id: row.id, oldUrl: value, oldPath, newPath });
        }
    }
    // already-migrated originals still in the public bucket count as referenced (they're deleted via the log)
    for (const entry of readLog()) referenced.add(entry.oldPath);
    const orphans = [];
    for (const src of SOURCES) {
        for (const file of await listFolder(src.folder)) if (!referenced.has(file)) orphans.push(file);
    }
    return { moves, skipped, orphans };
}

async function apply(moves) {
    const log = readLog();
    let done = 0;
    for (const m of moves) {
        const { data: blob, error: dlErr } = await db.storage.from(PUBLIC_BUCKET).download(m.oldPath);
        if (dlErr || !blob) { console.error(`  ✗ ${m.table} ${m.id}: download failed (${dlErr?.message})`); continue; }

        const { error: upErr } = await db.storage.from(PRIVATE_BUCKET).upload(m.newPath, blob, {
            contentType: blob.type || "application/octet-stream",
            upsert: true,
        });
        if (upErr) { console.error(`  ✗ ${m.table} ${m.id}: upload failed (${upErr.message})`); continue; }

        // Only update if the row still points at the old file (never overwrite newer data)
        const { data: updated, error: dbErr } = await db
            .from(m.table)
            .update({ [m.column]: SCHEME + m.newPath })
            .eq("id", m.id)
            .eq(m.column, m.oldUrl)
            .select("id");
        if (dbErr || !updated?.length) { console.error(`  ✗ ${m.table} ${m.id}: database update failed (${dbErr?.message ?? "row changed"})`); continue; }

        log.push({ table: m.table, id: m.id, oldPath: m.oldPath, newPath: m.newPath, migratedAt: new Date().toISOString() });
        writeFileSync(LOG_FILE, JSON.stringify(log, null, 2));
        done++;
        console.log(`  ✓ ${m.table} ${m.id} → ${m.newPath}`);
    }
    return done;
}

async function deleteOriginals(orphans) {
    const log = readLog().filter((e) => !e.originalDeletedAt);
    let deleted = 0;
    for (const e of log) {
        // Safety: the row must point at the private copy, and the private copy must exist.
        const col = SOURCES.find((s) => s.table === e.table).column;
        const { data: row } = await db.from(e.table).select(col).eq("id", e.id).maybeSingle();
        if (row?.[col] !== SCHEME + e.newPath) { console.error(`  ! ${e.table} ${e.id}: row no longer points at the private copy — skipped`); continue; }
        const { error: checkErr } = await db.storage.from(PRIVATE_BUCKET).download(e.newPath);
        if (checkErr) { console.error(`  ! ${e.table} ${e.id}: private copy missing — skipped`); continue; }
        const { error } = await db.storage.from(PUBLIC_BUCKET).remove([e.oldPath]);
        if (error) { console.error(`  ✗ ${e.oldPath}: ${error.message}`); continue; }
        e.originalDeletedAt = new Date().toISOString();
        deleted++;
        console.log(`  ✓ deleted public copy ${e.oldPath}`);
    }
    const all = readLog().map((x) => log.find((y) => y.oldPath === x.oldPath) ?? x);
    writeFileSync(LOG_FILE, JSON.stringify(all, null, 2));

    let orphansDeleted = 0;
    if (DELETE_ORPHANS && orphans.length) {
        for (let i = 0; i < orphans.length; i += 100) {
            const batch = orphans.slice(i, i + 100);
            const { error } = await db.storage.from(PUBLIC_BUCKET).remove(batch);
            if (error) console.error(`  ✗ orphans batch: ${error.message}`);
            else { orphansDeleted += batch.length; batch.forEach((f) => console.log(`  ✓ deleted orphan ${f}`)); }
        }
    }
    return { deleted, orphansDeleted };
}

const { moves, skipped, orphans } = await plan();
console.log(`\nPublic files still linked from the database: ${moves.length}`);
for (const src of SOURCES) console.log(`  ${src.table}: ${moves.filter((m) => m.table === src.table).length}`);
console.log(`Orphaned files in the public folders (no row points to them): ${orphans.length}`);
if (skipped.length) console.log(`Links that aren't in the media bucket (left alone): ${skipped.length}`);

if (DELETE_ORIGINALS) {
    console.log("\nDeleting public copies of migrated files…");
    const { deleted, orphansDeleted } = await deleteOriginals(orphans);
    console.log(`\nDone: ${deleted} public copies deleted${DELETE_ORPHANS ? `, ${orphansDeleted} orphans deleted` : ""}.`);
    if (!DELETE_ORPHANS && orphans.length) console.log(`(${orphans.length} orphans kept — add --delete-orphans to remove them.)`);
} else if (APPLY) {
    console.log("\nCopying to the private bucket and updating links (originals are kept)…");
    const done = await apply(moves);
    console.log(`\nDone: ${done}/${moves.length} migrated. Log: scripts/private-migration-log.json`);
    console.log("Next: open a few receipts in admin / the committee emails, then run with --delete-originals.");
} else {
    console.log("\nDRY RUN — nothing changed. Planned moves:");
    for (const m of moves) console.log(`  ${m.table} ${m.id}: ${m.oldPath} → ${PRIVATE_BUCKET}/${m.newPath}`);
    if (orphans.length) { console.log("Orphans:"); orphans.forEach((o) => console.log(`  ${o}`)); }
    console.log("\nIf this looks right, run again with --apply");
}
