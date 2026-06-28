# Next.js 15 Upgrade Assessment

## Executive Summary

PyBuddy can likely upgrade from Next.js 14.2.35 and React 18 to Next.js 15 with moderate effort, but it should not be treated as a dependency-only bump. The official Next.js 15 release changes request-time APIs to async, changes several caching defaults, aligns App Router projects with React 19, and removes or tightens a number of older runtime/configuration behaviors. PyBuddy’s highest-confidence code impact is in dynamic App Router pages and dynamic API route handler params: `src/app/learn/[lessonId]/page.tsx`, `src/app/learn/level-[level]/[lessonId]/page.tsx`, and the course `GET` route handlers under `src/app/api/v1/courses`. The tutor APIs are less affected because they are `POST` handlers, use `Request.headers` directly instead of `next/headers`, and call external AI endpoints with `POST` fetches. The upgrade should be scheduled as a focused maintenance window with codemods, manual type fixes, full verification, and browser QA for Blockly, Skulpt, and the AI tutor stream.

## Official Breaking Changes and Severity

| Change | Severity for PyBuddy | Assessment |
|---|---:|---|
| Async Request APIs: `cookies()`, `headers()`, `draftMode()` | Low | No imports from `next/headers` and no direct `cookies()`, `headers()`, or `draftMode()` usage were found in `src`. Tutor APIs use `request.headers.get(...)`, which is not this breaking API. |
| Async `params` and `searchParams` in App Router pages, layouts, route handlers, metadata, viewport | High | Direct impact. PyBuddy types dynamic page and route handler `params` as synchronous objects. Next.js 15 expects `params` to be a Promise in pages and dynamic route handlers. Client pages must unwrap with React `use()` or avoid receiving `params` directly. |
| `fetch` requests no longer cached by default | Medium | Client-side fetch calls are already runtime requests, so behavior is mostly unchanged for lesson/map loading. Server-side assumptions should still be reviewed. External tutor POST fetches are not meaningfully affected by default GET caching changes. |
| `GET` Route Handlers no longer cached by default | Low to Medium | PyBuddy’s course `GET` handlers already declare `export const dynamic = 'force-dynamic'`, so the new default aligns with existing behavior. If static course JSON caching is desired later, opt in explicitly with `force-static` or cache headers. |
| Client Router Cache no longer reuses Page segments by default | Medium | Lesson/map navigation may re-fetch active page data more often. This is safer for freshness but could increase repeated course API calls during navigation. Layout and back/forward cache behavior remain. |
| React 19 requirement/compatibility | Medium to High | PyBuddy is an App Router app using React 18 today. React 19 requires updating `react`, `react-dom`, and `@types/react*`, then validating client-heavy code, Zustand stores, Framer Motion, Blockly, Skulpt, and dynamic imports under development Strict Mode behavior. |
| `unstable_after` experimental API | Low | No current need. It could later be useful for non-blocking tutor analytics or audit logging after responses, but should not be introduced during the upgrade. |
| Minimum Node.js version 18.18.0 | Medium | Confirm local, Docker, and deployment environments meet Node >=18.18. Current `@types/node` is 20, but runtime version must be verified separately. |
| `experimental-edge` runtime removal | Low | PyBuddy uses `export const runtime = 'nodejs'` in tutor routes. No `experimental-edge` usage was found. |
| `next/font` external package removal | Low | PyBuddy imports from built-in `next/font/google`, not `@next/font`, so no migration expected. |
| `next/image` stricter behavior | Low | Only `src/components/ui/turtle-mascot.tsx` uses `next/image`. Check for whitespace in `src` values and changed default `Content-Disposition` only if image download behavior matters. |
| `next/dynamic` restrictions | Medium | `LearnLessonPage.tsx` uses `next/dynamic` with `ssr: false` inside a client component. The official breaking restriction is against `ssr: false` in Server Components, so current placement should be acceptable, but verify build output after upgrade. |
| ESLint 9 support and `eslint-plugin-react-hooks` v5 | Medium | Project currently uses ESLint 8 and `eslint-config-next` 14.2.35. It can remain on ESLint 8 initially, but hook lint behavior may change when `eslint-config-next` is updated. |

## Per-File Impact Map

| File | Impact | Required/Recommended Action |
|---|---|---|
| `src/app/api/tutor/route.ts` | Low | No async `cookies()`/`headers()` issue. `getIdentifier()` reads `request.headers`, which remains valid. External AI `fetch` is `POST` and uncached by nature. Keep `runtime = 'nodejs'`. Smoke test rate limiting, local fallback, and OpenAI-compatible response parsing. |
| `src/app/api/tutor/stream/route.ts` | Low to Medium | No async request API issue. Streaming `POST` to AI provider should not be affected by Next.js GET caching defaults. Risk is runtime regression with React/Next build output or streaming behavior. Smoke test SSE events, fallback path, and browser `EventSource`/stream consumption. |
| `src/app/learn/[lessonId]/page.tsx` | High | This is a client page receiving `{ params: { lessonId: string } }`. In Next.js 15, `params` is async. For a client component, migrate to `props: { params: Promise<{ lessonId: string }> }` and unwrap with `use(params)`, or convert the route page to a server wrapper that awaits params and passes primitives into a client component. The server-wrapper option is cleaner and avoids putting async route mechanics in the learning UI. |
| `src/app/learn/level-[level]/[lessonId]/page.tsx` | High | Same async `params` issue. It currently derives `level` from `usePathname()` and only reads `params.lessonId` as an optional fallback. In Next.js 15, prefer awaiting both `level` and `lessonId` from `params` in a server wrapper, then pass them directly to `LearnLessonPage`; this can remove pathname regex parsing. |
| `src/app/api/v1/courses/[level]/lessons/[lessonId]/route.ts` | High | Dynamic route handler context currently types `params` synchronously. In Next.js 15, change `params` to `Promise<{ level: string; lessonId: string }>` and `const params = await segmentData.params`. Keep or revisit `dynamic = 'force-dynamic'`. |
| `src/app/api/v1/courses/[level]/route.ts` | High | Same async dynamic route handler params change: `params` should be awaited before reading `level`. |
| `src/app/api/v1/courses/route.ts` | Low | No route params. `GET` is already `force-dynamic`, so behavior remains uncached. Consider whether a static course list endpoint would benefit from explicit caching after the upgrade. |
| `src/components/learning/LearnLessonPage.tsx` | Medium | Uses `next/dynamic(..., { ssr: false })` in a client component for Blockly. This should remain valid, but build/test must verify because Blockly is browser-only and sensitive to SSR boundaries. Client `fetch('/api/v1/courses/...')` will still fetch at runtime. |
| `src/app/map/page.tsx` | Medium | Client `useSearchParams()` and client fetch should continue to work, but page segment cache changes may make navigation reload course data more often. Verify perceived loading behavior and route transitions. |
| `src/app/layout.tsx` | Low | Uses built-in `next/font/google`, supported in Next.js 15. Metadata/viewport do not use params or request APIs. |
| `next.config.mjs` | Low | Uses `output: 'standalone'` only. No deprecated experimental flags found. Confirm standalone Docker output on Next.js 15. |
| `package.json` | High | Requires coordinated updates: `next`, `eslint-config-next`, `react`, `react-dom`, `@types/react`, and `@types/react-dom`. Keep TypeScript 5. Confirm peer dependencies for Framer Motion, Testing Library, Blockly, and Skulpt. |

## Risk Matrix

| Risk | Likelihood | Impact | Mitigation |
|---|---:|---:|---|
| Build fails because dynamic route `params` remain synchronous | High | High | Run `npx @next/codemod@canary next-async-request-api .`, then manually fix page and route handler types. |
| Lesson pages break because client components receive Promise params incorrectly | Medium | High | Prefer server wrapper pages that await params and pass `lessonId`/`level` primitives into `LearnLessonPage`. |
| Blockly editor hydrates or loads incorrectly after React 19/Next 15 | Medium | High | Keep `BlockEditor` behind client-only dynamic import, run lesson page QA, and verify editor load/reset behavior. |
| Skulpt runtime side effects surface under React 19 development Strict Mode | Medium | Medium | Test run/reset cycles, turtle output, and repeated navigation in dev and production builds. Ensure side effects are contained in effects or event handlers. |
| More course API calls due to client page cache changes | Medium | Low to Medium | Observe network calls during map/lesson navigation. Add explicit caching only if stale lesson data is acceptable. |
| SSE tutor stream behavior changes in production standalone output | Low to Medium | High | Test `/api/tutor/stream` with configured API key and without key fallback after production build. |
| Deployment runtime too old | Medium | High | Verify Node >=18.18.0 in local shell, Docker base image, CI, and hosting provider. |
| Lint behavior changes from Next/React hook plugin updates | Medium | Medium | Run lint separately after dependency update and handle new warnings intentionally. |

## Migration Steps

1. Create a dedicated upgrade branch and confirm Node.js >=18.18.0 in local, CI, Docker, and production.
2. Run the official upgrade assistant without accepting code blindly: `npx @next/codemod@canary upgrade latest`.
3. Run the async request API codemod: `npx @next/codemod@canary next-async-request-api .`.
4. Manually migrate dynamic route pages. Recommended shape: keep route files as server components, await `params`, and render `LearnLessonPage` with plain props.
5. Manually migrate dynamic API route handlers under `src/app/api/v1/courses` to await `segmentData.params`.
6. Update React typings with the dependency bump: `react`, `react-dom`, `@types/react`, `@types/react-dom`, `next`, and `eslint-config-next`.
7. Review `next/dynamic` usage in `LearnLessonPage.tsx`; keep `ssr: false` only inside client component boundaries.
8. Decide whether course API routes should remain dynamic. Current `force-dynamic` is safe. If faster static course delivery is desired, design explicit cache behavior after functional parity is confirmed.
9. Run `npm run lint`, `npm test`, `npm run build`, `npx tsc --noEmit`, and `npm run test:e2e`.
10. Perform manual browser QA for `/map`, `/learn/lesson_001`, `/learn/level-2/lesson_001`, Blockly block editing, Python execution, turtle rendering, tutor non-streaming reply, and tutor streaming reply.

## Skulpt and Blockly Compatibility Notes

Skulpt and Blockly are the main client-side compatibility focus, not because the official Next.js 15 notes call them out specifically, but because they are browser-heavy libraries with mutable DOM/runtime state. `LearnLessonPage.tsx` already protects Blockly with `next/dynamic` and `ssr: false`, which should remain the right boundary as long as it stays inside a client component. React 19 development Strict Mode can still expose duplicate initialization, cleanup, or event listener issues. QA should specifically check that the editor initializes once per lesson view, resets when the lesson changes, does not duplicate generated Python code updates, and does not leak toolbox/workspace state after navigating between lessons.

For Skulpt, verify repeated run cycles rather than only first-run success. The runner should handle consecutive print programs, turtle programs, runtime errors, and lesson validation without preserving stale output. React 19 should not require code changes by itself, but any state updates triggered by long-running execution should be observed for warnings or stale closures. Production build QA matters because development-only Strict Mode behavior can differ from production runtime behavior.

## Recommended Upgrade Window and Estimated Effort

Recommended window: one focused maintenance branch, ideally when no lesson content or AI tutor feature work is in flight. The upgrade is small enough for a single engineer but touches routing, dependencies, build tooling, and browser behavior, so it should be isolated from product changes.

Estimated effort: 1 to 2 engineering days for dependency updates, codemods, dynamic params migration, lint/type/build fixes, and smoke testing. Add another half day if React 19 surfaces Blockly, Skulpt, Framer Motion, or Testing Library issues. If CI or Docker runtime versions need updates, reserve an additional half day for deployment verification.

Recommendation: proceed with the assessment-approved upgrade only after adding a checklist issue or branch plan. Do not introduce `unstable_after`, React Compiler, Turbopack workflow changes, or caching redesign in the same upgrade. Keep the first pass focused on parity: build cleanly, preserve current dynamic data behavior, and prove the learning flow and tutor flow still work.
