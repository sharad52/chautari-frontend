# Starting content for the backend

`content.json` is the site's starting content: what the frontend's mock
shows today, without any "sample data" markers. chautari-backend's
`chautari seed` loads it into its tables, and the owner then edits or
replaces it in the admin panel.

Regenerate it after changing the mock with `npm run seed:export` (in this
repo). `src/server/api/mock/seed-export.test.ts` fails when the file and the
mock drift apart.

## What is in it

| Key            | Records | Goes to                                                                                    |
| -------------- | ------- | ------------------------------------------------------------------------------------------ |
| `media`        | 3       | media table + storage: upload `file` (a path in this repo), read size/width/height from it |
| `routes`       | 6       | routes, with their day-by-day `days`                                                       |
| `destinations` | 6       | destinations (`regionId`, `referenceRouteId`, `coverImage.mediaId`)                        |
| `guides`       | 6       | guides (`destinationIds`)                                                                  |
| `packages`     | 12      | packages (`destinationId`, `routeId`, `guideIds`, `pricePerPerson` in minor units)         |
| `departures`   | 72      | departures: `startDate` = seed day in Nepal + `startOffsetDays`                            |
| `siteSettings` | 1       | site settings, including the 6 `regions`                                                   |
| `homepage`     | 9       | homepage sections (`type`, `data`, `position`, `visible`)                                  |

Field names and shapes are the admin records of `docs/api/openapi.yaml`
(`AdminDestination`, `AdminPackage`, … ) and the Zod schemas in
`src/lib/schemas/`.

## Rules for the loader

- Keep the ids: references between records use them. The ids are stable
  UUIDs (v4 format) made from a seed key, not UUIDv7; accept them as given.
- Every record is `published` with `version: 1`; `createdBy`/`updatedBy` are
  null (the seed has no actor). Write one audit entry for the seed run.
- Idempotent: running the seed twice changes nothing (upsert by id), and it
  refuses to run in production.
- No users: superadmins come only from `chautari admin:create`; visitors
  sign up. FAQs, testimonials and pages start empty.
- `siteSettings.contact` and `social` hold placeholders (example.com, a
  number that reaches no one) for the owner to replace in /admin/settings.
- `siteSettings.pageVideos` holds stand-in YouTube videos by other trekkers
  (only the video id is stored), also for the owner to replace there.
- The photos are the owner's own (all rights the owner's), so they carry no
  credit (`credit: null`). Destinations without a photo (Everest, Gokyo,
  Manaslu, Upper Mustang) have `coverImage: null`; the owner adds photos in
  /admin/media.
