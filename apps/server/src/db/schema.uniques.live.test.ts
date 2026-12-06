import { describe, expect, it } from "vitest";
import { Pool } from "pg";
import { newId } from "./uuid.js";

const url = process.env.DATABASE_URL;

async function withPool<T>(fn: (pool: Pool) => Promise<T>): Promise<T> {
  const pool = new Pool({ connectionString: url });
  try {
    return await fn(pool);
  } finally {
    await pool.end();
  }
}

describe.runIf(Boolean(url))("live uniques and checks", () => {
  it("rejects duplicate users.telegram_id", async () => {
    await withPool(async (pool) => {
      const telegramId = 9_000_000 + Math.floor(Math.random() * 100_000);
      const id1 = newId();
      await pool.query(
        `insert into users (id, telegram_id, status) values ($1, $2, 'active')`,
        [id1, telegramId],
      );
      await expect(
        pool.query(
          `insert into users (id, telegram_id, status) values ($1, $2, 'active')`,
          [newId(), telegramId],
        ),
      ).rejects.toMatchObject({ code: "23505" });
      await pool.query(`delete from users where id = $1`, [id1]);
    });
  });

  it("rejects a second open application for the same user", async () => {
    await withPool(async (pool) => {
      const userId = newId();
      const inviteId = newId();
      await pool.query(
        `insert into users (id, telegram_id, status) values ($1, $2, 'active')`,
        [userId, 8_000_000 + Math.floor(Math.random() * 100_000)],
      );
      await pool.query(
        `insert into invites (id, code_hash, kind, expires_at, max_uses, used_count, status)
         values ($1, $2, 'named', now() + interval '1 day', 1, 0, 'active')`,
        [inviteId, `hash-${inviteId}`],
      );
      await pool.query(
        `insert into applications (id, user_id, invite_id, status)
         values ($1, $2, $3, 'draft')`,
        [newId(), userId, inviteId],
      );
      await expect(
        pool.query(
          `insert into applications (id, user_id, invite_id, status)
           values ($1, $2, $3, 'submitted')`,
          [newId(), userId, inviteId],
        ),
      ).rejects.toMatchObject({ code: "23505" });
      await pool.query(`delete from applications where user_id = $1`, [userId]);
      await pool.query(`delete from invites where id = $1`, [inviteId]);
      await pool.query(`delete from users where id = $1`, [userId]);
    });
  });

  it("rejects capacity when registered_count exceeds capacity", async () => {
    await withPool(async (pool) => {
      await expect(
        pool.query(
          `insert into events (
             id, type, title, start_at, cutoff_at, capacity, registered_count, status, free_play_after
           ) values (
             $1, 'club_night', 'Over', now(), now(), 1, 2, 'draft', false
           )`,
          [newId()],
        ),
      ).rejects.toMatchObject({ code: "23514" });
    });
  });

  it("rejects used_count above max_uses on invites", async () => {
    await withPool(async (pool) => {
      await expect(
        pool.query(
          `insert into invites (id, code_hash, kind, expires_at, max_uses, used_count, status)
           values ($1, $2, 'named', now() + interval '1 day', 1, 2, 'active')`,
          [newId(), `bad-${Date.now()}`],
        ),
      ).rejects.toMatchObject({ code: "23514" });
    });
  });

  it("allows only one global admin role per user", async () => {
    await withPool(async (pool) => {
      const userId = newId();
      await pool.query(
        `insert into users (id, telegram_id, status) values ($1, $2, 'active')`,
        [userId, 7_000_000 + Math.floor(Math.random() * 100_000)],
      );
      await pool.query(
        `insert into roles (id, user_id, role, scope_type, granted_at)
         values ($1, $2, 'admin', 'global', now())`,
        [newId(), userId],
      );
      await expect(
        pool.query(
          `insert into roles (id, user_id, role, scope_type, granted_at)
           values ($1, $2, 'admin', 'global', now())`,
          [newId(), userId],
        ),
      ).rejects.toMatchObject({ code: "23505" });
      await pool.query(`delete from roles where user_id = $1`, [userId]);
      await pool.query(`delete from users where id = $1`, [userId]);
    });
  });
});
