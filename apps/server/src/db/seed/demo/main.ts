import "reflect-metadata";
import { NestFactory } from "@nestjs/core";
import { randomUUID } from "node:crypto";
import sharp from "sharp";
import { AppApiModule } from "../../../app.api.module.js";
import {
  PrincipalLoader,
  RoleGrantService,
  type AuthUser,
} from "../../../modules/access/index.js";
import { DemoUsersService } from "../../../modules/auth/index.js";
import { EventsService } from "../../../modules/events/index.js";
import { FilesService } from "../../../modules/files/index.js";
import { MembershipService } from "../../../modules/membership/index.js";
import { ProfileSeedService } from "../../../modules/profiles/index.js";
import { RatingService } from "../../../modules/rating/index.js";
import { TournamentsService } from "../../../modules/tournaments/index.js";
import { VenuesService } from "../../../modules/venues/index.js";
import { and, eq, inArray } from "drizzle-orm";
import { DB, type AppDatabase } from "../../db.module.js";
import { events as eventsTable, registrations } from "../../schema/events.js";
import { DEMO_PEOPLE, DEMO_VENUES } from "./dataset.js";
import { assertDemoSeedAllowed } from "./guards.js";

const DEMO_COVER_PALETTES = [
  ["#142b25", "#3a5a4c"],
  ["#1a2e28", "#c6a66d"],
  ["#0f221c", "#5c7a6e"],
] as const;

function demoCoverSvg(label: string, c1: string, c2: string): string {
  const safe = label.replace(/[<>&]/g, "");
  return `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="750">
  <defs>
    <linearGradient id="g" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="${c1}"/>
      <stop offset="100%" stop-color="${c2}"/>
    </linearGradient>
  </defs>
  <rect width="1200" height="750" fill="url(#g)"/>
  <circle cx="980" cy="560" r="120" fill="none" stroke="#f4f0e8" stroke-width="10" opacity="0.18"/>
  <circle cx="1080" cy="560" r="120" fill="none" stroke="#c6a66d" stroke-width="10" opacity="0.35"/>
  <text x="72" y="140" fill="#f4f0e8" font-family="Georgia, serif" font-size="52">${safe}</text>
</svg>`;
}

async function main() {
  const guard = assertDemoSeedAllowed({
    appEnv: process.env.APP_ENV,
    databaseUrl: process.env.DATABASE_URL,
  });
  if (!guard.ok) {
    console.error(guard.reason);
    process.exit(1);
  }

  const app = await NestFactory.createApplicationContext(AppApiModule, {
    logger: ["error", "warn", "log"],
  });

  try {
    const demoUsers = app.get(DemoUsersService);
    const membership = app.get(MembershipService);
    const roles = app.get(RoleGrantService);
    const profiles = app.get(ProfileSeedService);
    const venues = app.get(VenuesService);
    const files = app.get(FilesService);
    const events = app.get(EventsService);
    const tournaments = app.get(TournamentsService);
    const rating = app.get(RatingService);
    const principals = app.get(PrincipalLoader);
    const db = app.get(DB) as AppDatabase;

    const userIds = new Map<number, string>();
    let actorId = "";

    for (const person of DEMO_PEOPLE) {
      const { userId } = await demoUsers.ensureByTelegramId({
        telegramId: person.telegramId,
        username: person.username,
      });
      userIds.set(person.telegramId, userId);
      if (person.role === "superadmin") actorId = userId;
    }
    if (!actorId) throw new Error("demo seed missing superadmin");

    for (const person of DEMO_PEOPLE) {
      const userId = userIds.get(person.telegramId)!;
      if (person.role === "superadmin") {
        await roles.insertGlobalAdmin({
          userId,
          role: "superadmin",
          grantedBy: actorId,
        });
      }
      if (person.role === "admin") {
        await roles.insertGlobalAdmin({
          userId,
          role: "admin",
          grantedBy: actorId,
        });
      }
      if (!person.membership) continue;

      const existing = await membership.findByUserIdAny(userId);
      let row = existing;
      if (!row) {
        row = await membership.ensureGrantedForDemo({ userId, actorId });
      }
      await db.transaction(async (tx) => {
        await profiles.ensureMemberProfile({
          userId,
          displayName: person.displayName,
          tx,
        });
      });
      await rating.ensureSeed(row.id);

      if (person.membership === "suspended" && row.status === "active") {
        await membership.changeStatus({
          membershipId: row.id,
          action: "suspend",
          reason: "Демо: приостановка для витрины",
          actorId,
        });
      }
      if (person.membership === "terminated" && row.status !== "terminated") {
        if (row.status === "active") {
          await membership.changeStatus({
            membershipId: row.id,
            action: "terminate",
            reason: "Демо: прекращение для витрины",
            actorId,
          });
        } else if (row.status === "suspended") {
          await membership.changeStatus({
            membershipId: row.id,
            action: "terminate",
            reason: "Демо: прекращение для витрины",
            actorId,
          });
        }
      }
    }

    const adminList = await venues.listAdmin(true);
    const byName = new Map(adminList.items.map((v) => [v.name, v]));
    const venueIds: string[] = [];
    for (const [index, v] of DEMO_VENUES.entries()) {
      const existing = byName.get(v.name);
      let venueId = existing?.id;
      if (!venueId) {
        const created = await venues.create(
          { name: v.name, address: v.address, coverFileId: null },
          actorId,
        );
        venueId = created.id;
      }
      venueIds.push(venueId);

      const needsCover = !existing?.coverFileId;
      if (needsCover) {
        const [c1, c2] = DEMO_COVER_PALETTES[index % DEMO_COVER_PALETTES.length]!;
        const png = await sharp(Buffer.from(demoCoverSvg(v.name, c1, c2)))
          .png()
          .toBuffer();
        const uploaded = await files.upload({
          actorId,
          kind: "venue",
          mime: "image/png",
          contentBase64: png.toString("base64"),
        });
        await venues.update(venueId, { coverFileId: uploaded.id }, actorId);
      }
    }

    const now = Date.now();
    const hour = 60 * 60 * 1000;
    const draftTitle = "Демо: черновик турнира";
    const upcomingTitle = "Демо: ближайшая встреча";
    const ratedTitle = "Демо: завершённый рейтинговый";

    const knownTitles = new Set<string>();
    const listed = await events.listAdmin();
    for (const item of listed.items) knownTitles.add(item.title);

    if (!knownTitles.has(draftTitle)) {
      await events.create(
        {
          type: "tournament",
          title: draftTitle,
          venueId: venueIds[0]!,
          startAt: new Date(now + 14 * 24 * hour).toISOString(),
          capacity: 16,
          tournament: {
            system: "swiss",
            timeControl: "5+3",
            rounds: 3,
            ratingPolicy: "rated",
          },
        },
        actorId,
      );
    }

    if (!knownTitles.has(upcomingTitle)) {
      const upcoming = await events.create(
        {
          type: "club_night",
          title: upcomingTitle,
          venueId: venueIds[1]!,
          startAt: new Date(now + 3 * 24 * hour).toISOString(),
          capacity: 12,
        },
        actorId,
      );
      await events.publish(upcoming.id, actorId);
    } else {
      // Re-run seed days later: published demo stayed in the past → empty upcoming tab.
      const existingUpcoming = listed.items.find((e) => e.title === upcomingTitle);
      if (
        existingUpcoming &&
        existingUpcoming.status === "published" &&
        new Date(existingUpcoming.startAt).getTime() <= now
      ) {
        await events.update(
          existingUpcoming.id,
          {
            startAt: new Date(now + 3 * 24 * hour).toISOString(),
            cutoffAt: new Date(now + 2 * 24 * hour).toISOString(),
          },
          actorId,
        );
      }
    }

    let ratedEventId: string | null = null;
    const existingRated = listed.items.find((e) => e.title === ratedTitle);
    const ratedDone = existingRated?.status === "completed";
    if (!ratedDone) {
      const organizerUserId = userIds.get(9000000003)!;
      const playerA = userIds.get(9000000004)!;
      const playerB = userIds.get(9000000005)!;

      let ratedId = existingRated?.id;
      if (!ratedId) {
        const rated = await events.create(
          {
            type: "tournament",
            title: ratedTitle,
            venueId: venueIds[2]!,
            startAt: new Date(now - 2 * 24 * hour).toISOString(),
            cutoffAt: new Date(now - 3 * 24 * hour).toISOString(),
            capacity: 8,
            tournament: {
              system: "swiss",
              timeControl: "5+3",
              rounds: 1,
              ratingPolicy: "rated",
            },
          },
          actorId,
        );
        ratedId = rated.id;
      }
      ratedEventId = ratedId;

      const detail = await events.getAdmin(ratedId);
      if (detail.status === "draft") {
        await events.publish(ratedId, actorId);
      }
      await roles.assignEventOrganizer({
        userId: organizerUserId,
        eventId: ratedId,
        grantedBy: actorId,
      });

      for (const uid of [playerA, playerB, organizerUserId]) {
        try {
          await events.register(ratedId, uid, randomUUID());
        } catch (err) {
          const code =
            err && typeof err === "object" && "getResponse" in err
              ? (
                  err as {
                    getResponse?: () => { code?: string };
                  }
                ).getResponse?.()?.code
              : err && typeof err === "object" && "response" in err
                ? (err as { response?: { code?: string } }).response?.code
                : undefined;
          if (
            code !== "already_registered" &&
            code !== "registration_duplicate" &&
            code !== "registration_exists"
          ) {
            throw err;
          }
        }
      }

      const adminPrincipal = await principals.loadByUserId(actorId);
      if (!adminPrincipal) throw new Error("demo seed: admin principal missing");
      const adminUser: AuthUser = {
        id: actorId,
        client: "admin",
        principal: adminPrincipal,
      };

      const memA = await membership.findActiveByUserId(playerA);
      const memB = await membership.findActiveByUserId(playerB);
      if (!memA || !memB) {
        throw new Error("demo seed: rated players missing active membership");
      }

      const bundle = await tournaments.getAdminDetail(adminUser, ratedId);
      const tStatus = bundle.tournament.status;
      if (tStatus === "published" || tStatus === "corrected") {
        await rating.onTournamentPublished(bundle.tournament.id);
      } else {
        if (tStatus === "draft") {
          await tournaments.putGames(adminUser, ratedId, [
            {
              roundNo: 1,
              boardNo: 1,
              whiteMemberId: memA.id,
              blackMemberId: memB.id,
              result: "white_win",
            },
          ]);
          await tournaments.submit(adminUser, ratedId);
        }
        const published = await tournaments.publish(adminUser, ratedId);
        await rating.onTournamentPublished(published.tournament.id);
      }

      // Check in players before complete so BR11 no-show pass does not wipe the field
      // (otherwise S09 completionSummary.attendedCount stays 0 while standings exist).
      for (const mem of [memA, memB]) {
        await events.checkIn(ratedId, adminUser, {
          membershipNumber: mem.number,
        });
      }

      const after = await events.getAdmin(ratedId);
      if (after.status !== "completed") {
        await events.complete(ratedId, actorId);
      }
    } else {
      ratedEventId = existingRated.id;
      // Older seeds left completed startAt in the future → S08 past was empty (DEF-002).
      // events.update refuses completed; patch via Drizzle.
      if (new Date(existingRated.startAt).getTime() > now) {
        await db
          .update(eventsTable)
          .set({
            startAt: new Date(now - 2 * 24 * hour),
            cutoffAt: new Date(now - 3 * 24 * hour),
          })
          .where(eq(eventsTable.id, existingRated.id));
      }
      // Older seeds completed without check-in → all no_show while standings exist.
      const playerA = userIds.get(9000000004)!;
      const playerB = userIds.get(9000000005)!;
      const memA = await membership.findActiveByUserId(playerA);
      const memB = await membership.findActiveByUserId(playerB);
      const memberIds = [memA?.id, memB?.id].filter(Boolean) as string[];
      if (memberIds.length > 0) {
        await db
          .update(registrations)
          .set({ status: "attended", checkedInAt: new Date(now - 2 * 24 * hour) })
          .where(
            and(
              eq(registrations.eventId, existingRated.id),
              inArray(registrations.memberId, memberIds),
              eq(registrations.status, "no_show"),
            ),
          );
      }
    }

    console.log(
      JSON.stringify({
        ok: true,
        appEnv: guard.appEnv,
        users: DEMO_PEOPLE.length,
        venues: venueIds.length,
        ratedEventId,
      }),
    );
  } finally {
    await app.close();
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
