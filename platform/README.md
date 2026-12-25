# Үгийн гүүр сурах апп — 0-р үе шат (суурь)

Дэлгүүр, QPay, Google Sheets, AI чатад хүрэхгүй, тусдаа систем.

## Бүрэлдэхүүн
- `schema.sql` — D1 database-ийн бүтэц (users, learners, products, orders, payments, activation_codes, user_entitlements, devices, sessions, access_log, hsk_levels, vocabulary, vocab_senses, example_sentences, vocabulary_audio, level_json, favorites, flashcard_progress, quiz_questions, quiz_results, learning_progress, meta).
- `tools/build_data.py` — `hsk/work/v4/*.txt` + `hsk*_src.json` → `out/` (seed.sql, vocab-*.json, report.json).
- `tools/make_bundle.py` — `out/ugiin-guur-data.json.gz` (нэг файлд бүх өгөгдөл).
- `tools/gen_schema_js.py` — schema.sql → `worker/src/schema.js`.
- `worker/` — API Worker `ugiin-guur-app-api` (D1 binding `DB`, нууц `ADMIN_KEY`).
- `tools/upload.mjs` — багцыг Worker руу оруулна.
- `tests/api_test.py`, `tests/compare_books.py` — тест.

## Өгөгдөл шинэчлэх
```
python3 -I tools/build_data.py /mnt/project-files/hsk/work out
python3 -I tools/make_bundle.py
python3 -I tools/gen_schema_js.py
```

## Байршуулах (wrangler нэвтэрсэн компьютер дээр)
```
cd worker
npx wrangler deploy
npx wrangler secret put ADMIN_KEY          # 32+ тэмдэгт санамсаргүй
cd ..
ADMIN_KEY=... node tools/upload.mjs https://ugiin-guur-app-api.<subdomain>.workers.dev out/ugiin-guur-data.json.gz
ADMIN_KEY=... python3 tests/api_test.py https://ugiin-guur-app-api.<subdomain>.workers.dev
```

## API (0-р үе шат)
- `GET /api/health`, `GET /api/levels` — нээлттэй
- `GET /api/demo` — HSK 1-ийн эхний 50 үг (нээлттэй туршилт)
- `GET /api/vocab/<1|2|3|4|5|6|7-9>` — 1-р үе шатнаас нэвтрэлт + эрх; одоогоор зөвхөн ADMIN_KEY
- `POST /api/admin/migrate`, `POST /api/admin/import` — ADMIN_KEY
- `/admin/setup#<ADMIN_KEY>` — хөтчөөс багц оруулах хуудас (нөөц арга)

Үгийн сангийн өгөгдлийг нийтийн GitHub repo-д бүү хийгээрэй (зохиогчийн эрх).
