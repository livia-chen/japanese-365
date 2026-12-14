# Japanese 365 — Codex implementation brief

## Existing data
- Read schema/lesson.schema.json and data/lessons/day-NNN.json. Day 001–011 are seed summaries, not full transcripts; historical quizzes may be absent. Null pitch means unverified, never render as 0.
- private/feedback/ contains self-assessment and verified quiz data. Never infer quiz scores from self-assessment. Day 011 score is unknown.
- config/learning.json defines visual tokens and spaced-review schedule.
- Preserve all existing data and README. Do not overwrite concurrent updates.

## Build
Create a mobile-first responsive Japanese knowledge base: daily courses, vocabulary and grammar organized by knowledge rather than chronology alone, search, quiz with answer reveal, personal notes and favorites, weak-topic tracker, spaced review by actual study date, and consistent learning cards. Render Japanese text and kana with suitable fonts; export deterministic 1080×1920 PNG cards with no AI image generation. Use existing theme. Provide JSON upload and paste import with schema validation, incremental upsert, conflict preview, backup and restore. Course identity is day number; avoid duplicate entries. Derive vocabulary/grammar indexes and lesson list from files, not manually maintained lists. Support optional review/reading/assessment fields in future lessons.
 
## Security and deployment
Repository is private. Keep it private. Use an authenticated hosting solution with HTTPS and owner-only access; validate access on server, never ship GitHub tokens to client. Do not bundle private/feedback or personal notes into public assets. Store personal records separately behind authentication; securely import historical feedback after authorization. Do not treat a private GitHub repo as proof that a deployed site is private. If deployment or auth cannot be configured, report exact blocker, no public fallback without consent.

## Sync
Configure automatic build/redeploy on main changes to data/lessons, plus schema validation and tests; alternatively authenticated server-side data loading with safe cache invalidation. Keep web source separate from data. A future ChatGPT task can create next day JSON on main after checking schema, file existence and most recent day; no overwrite of history. For update, fetch current blob SHA first. Feedback writes only to private/feedback, not public bundle. Never commit credentials. Provide a sync status with last successful data version and failures. Test actual new lesson ingestion, invalid JSON rejection, authentication, mobile layout, and PNG export. Report working HTTPS URL only after real deployment and access check.

