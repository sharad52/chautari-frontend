# Chautari API contract

What `chautari-backend` must provide for `NEXT_PUBLIC_API_MODE=http`. The
frontend's HTTP client is `src/lib/api/http/`. It parses every response with the
Zod schemas in `src/lib/api/http/schemas.ts`, so those schemas are the precise
shape. The types are in `src/types/domain.ts` and `src/lib/api/types.ts`.

## Conventions

- JSON in and out. Base URL from `NEXT_PUBLIC_API_BASE_URL`.
- **Money** is `{ "amount": <integer minor units>, "currency": "NPR" | "USD" }`.
  Never floats, never converted between currencies.
- **Dates** for departures are `"YYYY-MM-DD"` in Nepal time. Timestamps are ISO 8601.
- **Errors** use this body: `{ "code": string, "message"?: string, "fields"?: { [path]: string } }`.

| Status        | When                                                                                | Frontend `ApiError` code                              |
| ------------- | ----------------------------------------------------------------------------------- | ----------------------------------------------------- |
| 404           | Unknown slug or booking                                                             | detail endpoints return `null`; otherwise `not_found` |
| 400 / 422     | Invalid input; put per-field messages in `fields` (`"contact.email"`)               | `validation`                                          |
| 409           | Booking conflict; `code` must be `sold_out`, `not_enough_seats` or `past_departure` | same as `code`                                        |
| 5xx           | Anything else                                                                       | `server`                                              |
| (no response) | Network failure                                                                     | `network`                                             |

## Endpoints

### `GET /regions`

`Region[]`

### `GET /destinations`

Query, all optional:

| Param                   | Meaning                                                                                   |
| ----------------------- | ----------------------------------------------------------------------------------------- |
| `region`                | region slug                                                                               |
| `difficulty`            | `easy` \| `moderate` \| `challenging` \| `strenuous`                                      |
| `minDays`, `maxDays`    | keep destinations whose typical length overlaps the range                                 |
| `budgetMax`, `currency` | integer minor units; match packages in **that currency only**                             |
| `q`                     | free text over name, region, summary, start/end points, route stops                       |
| `sort`                  | `popular` (default) \| `price-asc` \| `price-desc` \| `days-asc` \| `days-desc` \| `name` |

Response: `Destination[]`. `fromPrice` is the cheapest package price in the
currency most of the destination's packages use (NPR wins a tie), or `null`.
Price sorts group by currency (NPR first, then USD), then by amount.

### `GET /destinations/slugs`

`string[]`: every destination slug (for static generation and the sitemap).

### `GET /destinations/{slug}`

`DestinationDetail`: the destination plus `region`, `packages` (each a
`PackageSummary` with `agency`, `guide` and `nextDeparture`, the next departure
that can still be booked) and `guides`. 404 if unknown.

### `GET /packages`

`PackageSummary[]`: every package with `agency`, `guide` and `nextDeparture`,
soonest bookable departure first; packages without one go last.

### `GET /packages/slugs`

`string[]`

### `GET /packages/{slug}`

`PackageDetail`: the package plus `agency`, `guide`, `destination`, `region`
and every `departure` (past ones too), sorted by date. 404 if unknown.

### `GET /guides`

Query: `destination` (slug), `language` (ISO 639-1). Response: `Guide[]`.

### `GET /guides/slugs`

`string[]`

### `GET /guides/{slug}`

`GuideDetail`: the guide plus `agency` (or `null`), `destinations` and
`packages` (`PackageSummary[]`, the packages this guide leads). 404 if unknown.

### `POST /bookings`

Body: `{ packageSlug, departureId, people, contact: { name, email, phone, nationality, note? } }`.
No passport or payment data is ever sent.

The backend must apply the same rules as `src/lib/booking-rules.ts`:
departure not past (Nepal time), not cancelled or sold out, `people` ≤ seats
left and ≤ `groupSize.max`, and the departure reaching `groupSize.min` with this
booking. It works out `total = pricePerPerson × people` itself.

Response `201`: `Booking` with `status: "pending_confirmation"` and `isDemo: false`.
`packageSlug`, `packageTitle` and `departureDate` are a snapshot taken at
booking time, so the confirmation and lookup pages need no extra calls.
Errors: `400` (validation), `404` (package or departure), `409` (`sold_out`,
`not_enough_seats`, `past_departure`).

### `POST /bookings/lookup`

Body: `{ bookingNumber, email }`. This is a POST so the email never appears in a URL
or an access log. The booking number matches case-insensitively, and so does the email.

Response: `Booking`, or `404` when nothing matches. Do not reveal whether the
number exists with a different email.
