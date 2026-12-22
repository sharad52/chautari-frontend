# Admin module pattern

Destinations is the first admin module built end to end. Routes, guides,
packages, pages, FAQs and testimonials follow the same shape. This file says
which pieces to copy, which to reuse, and the rules each one keeps.

Read with: `auth-and-admin.md` §9 (screen-to-endpoint table) and
`docs/api/backend-security-requirements.md` §7, §10 and §10a (what the
backend must enforce).

## 1. Files for one module

Replace `route` with the module name. Routes (`/admin/routes`) are the
smallest complete example; destinations add a preview page.

| File                                                    | What it is                                                                                                                     | Runs on     |
| ------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------ | ----------- |
| `src/lib/admin/route-form.ts`                           | Form values type, `emptyRouteForm`, `toRouteFormValues(record)`, `parseRouteForm(formData, carry)`, `changedRouteFields(a, b)` | both (pure) |
| `src/server/admin/routes.ts`                            | List spec and loader, `loadRoute` (meta + values), and `routeModule`: the one `ContentModule` config the shared actions run    | server only |
| `src/app/admin/(panel)/routes/actions.ts`               | Three thin Server Actions that call `runSave`, `runStatusChange` and `runDelete` with the module                               | server      |
| `src/app/admin/(panel)/routes/page.tsx` + `loading.tsx` | List                                                                                                                           | server      |
| `src/app/admin/(panel)/routes/new/page.tsx`             | Create                                                                                                                         | server      |
| `src/app/admin/(panel)/routes/[id]/page.tsx`            | Edit, publish panel                                                                                                            | server      |
| `src/components/admin/routes/RouteForm.tsx`             | The sections, inside `ContentForm`                                                                                             | client      |
| `e2e/admin-routes.spec.ts`                              | The full flow                                                                                                                  | Playwright  |
| `src/i18n/en.ts` → `admin.routes`                       | Text, with `...contentCopy('route', overrides)` for status, actions, errors and the conflict banner                            | both        |

Tests sit next to each file (`route-form.test.ts`). The order of checks in the
actions is tested once, in `src/server/admin/content-actions.test.ts`.

## 2. Shared parts to reuse, not copy

| Part                                                                                                                 | Use it for                                                                                                                                                                                                                                                              |
| -------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `ContentModule` + `runSave` / `runStatusChange` / `runDelete` (`src/server/admin/content-actions.ts`)                | Every save, status change and delete: Origin → ids → `requireSuperadmin` → fields → backend → revalidate → flash → redirect. `carryOf` copies fields the form does not edit from a fresh GET. `publicPaths(saved, previous, token)` names every public page to refresh. |
| `ContentForm` (`src/components/admin/content/`)                                                                      | Error summary, publish panel, conflict banner, hidden id and version, the submit button and the save bar. The module passes only its sections.                                                                                                                          |
| `PublishPanel`, `ConflictBanner`                                                                                     | Status and its actions; a save that lost to someone else's.                                                                                                                                                                                                             |
| `TextField`, `SelectField`, `CheckboxGroup`, `NameSlugFields`, `SeoFields`, `useMediaOptions` (`content/fields.tsx`) | The common fields, with their labels, hints and errors linked.                                                                                                                                                                                                          |
| `formReader`, `whole`, `optionalDecimal` (`src/lib/admin/form-read.ts`)                                              | Reading form data before Zod: numbers as typed, so "abc" is an error and not 0.                                                                                                                                                                                         |
| `loadMediaOptions`, `loadDestinationOptions`, `loadRouteOptions` (`src/server/admin/editor-data.ts`)                 | Choices for pickers and selects.                                                                                                                                                                                                                                        |
| `RowControl` + `focusRowControl`                                                                                     | Move up, Move down, Remove in an ordered list, with focus kept on the moved row.                                                                                                                                                                                        |
| `AdminList` + `ListToolbar` + `DataTable` + `Pagination`                                                             | The list: search, filters, sort, pages, all in the URL (`src/lib/list-params.ts`). A plain GET form, so it works before hydration.                                                                                                                                      |
| `FormSection`                                                                                                        | One section of a form (Basics, Details, Photos, Search engines).                                                                                                                                                                                                        |
| `AdminField` + `fieldA11y`                                                                                           | A label, hint, error and the `aria-*` that link them.                                                                                                                                                                                                                   |
| `CountedInput`, `SlugField`, `ListField`, `RichTextField`                                                            | Limited text, web address, list of short texts, formatted text.                                                                                                                                                                                                         |
| `ImagePicker`, `GalleryField`, `MediaLibraryDialog`, `createUploader`                                                | One photo, ordered photos, choose or upload.                                                                                                                                                                                                                            |
| `ConfirmDialog`, `ReauthDialog`                                                                                      | Asking first; asking for the password again.                                                                                                                                                                                                                            |
| `StatusBadge`                                                                                                        | Draft, Published, Archived, with text.                                                                                                                                                                                                                                  |
| `setFlash(code)` + `FlashToast`                                                                                      | One short message after a redirect.                                                                                                                                                                                                                                     |
| `fieldId(path)` + `inScreenOrder(errors, order)`                                                                     | Element ids for field paths; errors listed in the order fields appear.                                                                                                                                                                                                  |
| `useHydrated()`                                                                                                      | Keeps a form disabled until React runs.                                                                                                                                                                                                                                 |

## 3. The rules

### Every Server Action

```ts
export async function saveThing(prev: State, form: FormData): Promise<State> {
  await assertSameOrigin(); // 1. Origin check
  const id = idSchema.safeParse(form.get('id')); // 2. Zod on ids and versions
  const { accessToken } = await requireSuperadmin(path); // 3. Session and role, every time
  const { values, result } = parseThingForm(form, carry); // 4. Zod on every field
  if (!result.ok) return { status: 'invalid', values, fieldErrors: result.fieldErrors };
  try {
    await api.update(accessToken, id, { ...result.input, version });
  } catch (e) {
    // 5. Endpoint from §9
    if (!isBackendError(e)) throw e;
    return saveErrorState(e, values);
  }
  for (const p of publicPathsFor(slugs)) revalidatePath(p); // 6. Public pages that changed
  await setFlash('saved');
  redirect(editPath(id)); // 7. Fresh page, form keyed by version
}
```

- The layout's check is not enough: each action calls `requireSuperadmin()`.
- Fields the form does not edit come from a fresh `GET` (`carryOf`), never
  from hidden inputs.
- Every failure returns the owner's `values`, so nothing typed is lost.
- Revalidate the list, the item's old **and** new address, `/` and
  `/sitemap.xml`. Use literal paths: route groups are not part of a URL.

### Backend errors → what the owner sees

| Backend answer                   | Form state                                   | Shown as                                                                                                          |
| -------------------------------- | -------------------------------------------- | ----------------------------------------------------------------------------------------------------------------- |
| `422 validation` with `fields[]` | `invalid`                                    | Error summary plus a message under each field (paths match the form's `name`s)                                    |
| `409 slug_taken`                 | `invalid`                                    | On the web address field                                                                                          |
| `409 version_conflict`           | `conflict`, with their version fetched fresh | Banner: who changed what; "Keep my changes" (sends again with their version) or "Load their version" (asks first) |
| `422 unpublished_dependency`     | publish error                                | "Publish the route first"                                                                                         |
| `409 in_use`                     | archive or delete error                      | "Packages use it; archive instead"                                                                                |
| `403 reauth_required`            | `reauth`                                     | The re-auth dialog, then one more try                                                                             |
| `401`/`403`, `404`, `429`, `5xx` | `error`                                      | A plain sentence; no backend detail                                                                               |

### Publish, unpublish, archive, delete

- Publish is one click. Unpublish and archive ask first. Delete asks first,
  then asks for the password or a code again.
- Each sends the version on screen. While the form has unsaved changes they
  are disabled, with "Save your changes first".
- Delete shows only when the backend says `isDeletable` (never published,
  no packages, no bookings). Otherwise the panel explains why and points to
  Archive. Hiding the button is not the check: the backend refuses too.

### The form

- Sections in a fixed order; names of inputs are the API paths
  (`typicalDays.min`, `gallery.2.alt`, `seo.title`), so 422 paths map
  directly.
- `noValidate`: the server decides. After a failed save the error summary
  takes focus and lists problems in screen order; each links to its field.
- The form needs JavaScript (decision 6) and stays disabled until hydrated.
- Rich text is the allowlisted Markdown subset in `src/lib/rich-text.ts`,
  rendered by `RichText` as elements, never as HTML.
- Images: JPEG, PNG, WebP or AVIF, up to 10 MB, never SVG; every image needs
  a description of 5–200 characters. Gallery order changes with Move up and
  Move down buttons, not dragging.

### Preview

`/admin/preview/<type>/<id>` draws the public components from the admin
record, with a banner that says who can see it. It is outside the admin
shell, so it looks like the site, but it is under `/admin`: the proxy sends
`noindex` and `no-store`, and the page calls `requireSuperadmin()`.

## 4. Tests every module needs

- **Unit:** form parse (good input, each kind of bad input, empty slug made
  from the name, carried fields kept); list spec; error mapping (422 paths,
  slug taken, conflict keeps input, outage message).
- **Actions (API mocked):** a bad Origin and a missing session stop before the
  backend; a bad form never reaches it; fields not on the form come from
  the stored item even when the browser sends others; old and new public
  paths are revalidated; unknown status actions are refused.
- **Components:** any new field part (keyboard, focus after moves, linked
  errors).
- **e2e (desktop and mobile):** create draft → not public → preview →
  publish → public → edit shows → archive → not public; a conflict in two
  tabs keeps the typed text; delete refused while in use and allowed for a
  fresh draft after re-auth; SVG refused; upload without a CSRF token gets 403.

## 5. Checklist for the next module

- [ ] Rows added to `auth-and-admin.md` §9 if anything differs
- [ ] Form values, parse and `toFormValues` with tests
- [ ] List spec with allowed sorts and filters
- [ ] Actions with the seven steps above, and tests
- [ ] New, edit and preview pages; `loading.tsx` for the list
- [ ] Strings in `src/i18n/en.ts` under `admin.<module>`
- [ ] e2e flow on desktop and mobile
- [ ] Backend requirements added to §10a if the module adds a rule
- [ ] Screenshots at 375px and 1280px checked
