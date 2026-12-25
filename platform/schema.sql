-- Үгийн гүүр сурах апп — Cloudflare D1 (SQLite) бүтэц. 0-р үе шат.
-- Захиалгын үндсэн бүртгэл Google Sheets-д хэвээр; orders/payments нь эрх нээхэд хэрэгтэй хуулбар.
PRAGMA foreign_keys = ON;

CREATE TABLE IF NOT EXISTS meta (k TEXT PRIMARY KEY, v TEXT);

-- Хэрэглэгч, хүүхдийн профайл
CREATE TABLE IF NOT EXISTS users (
  id INTEGER PRIMARY KEY,
  phone TEXT UNIQUE NOT NULL,
  email TEXT,
  name TEXT,
  password_hash TEXT NOT NULL,           -- PBKDF2-SHA256, давс + давталттай
  role TEXT NOT NULL DEFAULT 'student' CHECK (role IN ('student','admin')),
  device_limit INTEGER NOT NULL DEFAULT 2,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  disabled_at TEXT
);
CREATE TABLE IF NOT EXISTS learners (
  id INTEGER PRIMARY KEY,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  nickname TEXT NOT NULL,
  avatar TEXT,
  daily_goal INTEGER NOT NULL DEFAULT 10,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS learners_user ON learners(user_id);
-- Профайл зураг: апп дээр 160×160 болгож шахсан JPEG (data URL, ≤ 60 KB). v = шинэчилсэн цаг (кэшийн түлхүүр)
CREATE TABLE IF NOT EXISTS learner_photos (
  learner_id INTEGER PRIMARY KEY REFERENCES learners(id) ON DELETE CASCADE,
  img TEXT NOT NULL,
  v INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS sessions (
  id TEXT PRIMARY KEY,                   -- санамсаргүй 32 байт, cookie-д хадгална
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  device_id TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  expires_at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS devices (
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  device_id TEXT NOT NULL,
  label TEXT,
  first_seen TEXT NOT NULL DEFAULT (datetime('now')),
  last_seen TEXT NOT NULL DEFAULT (datetime('now')),
  PRIMARY KEY (user_id, device_id)
);

-- Бүтээгдэхүүн, захиалга, эрх
CREATE TABLE IF NOT EXISTS products (
  id TEXT PRIMARY KEY,                   -- b1 b2 b3 b4 biz mine build (дэлгүүрийн id-тай ижил)
  title TEXT NOT NULL,
  unlocks_app INTEGER NOT NULL DEFAULT 0,-- 1 = апп-ыг бүрэн нээнэ
  book_levels TEXT                       -- цахим номд багтах хүрээ
);
CREATE TABLE IF NOT EXISTS orders (
  id TEXT PRIMARY KEY,                   -- дэлгүүрийн захиалгын дугаар
  phone TEXT NOT NULL,
  name TEXT,
  items TEXT NOT NULL,                   -- JSON {"b1":1,...}
  total INTEGER NOT NULL,
  qpay_invoice_id TEXT,
  paid_at TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS orders_phone ON orders(phone);
CREATE TABLE IF NOT EXISTS payments (
  id INTEGER PRIMARY KEY,
  order_id TEXT NOT NULL REFERENCES orders(id),
  provider TEXT NOT NULL DEFAULT 'qpay',
  amount INTEGER NOT NULL,
  status TEXT NOT NULL,                  -- PAID гэх мэт
  raw TEXT,
  at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE TABLE IF NOT EXISTS activation_codes (
  code TEXT PRIMARY KEY,                 -- UG-XXXX-XXXX
  order_id TEXT REFERENCES orders(id),
  product_ids TEXT NOT NULL,             -- "b1,b2"
  source TEXT NOT NULL DEFAULT 'order',  -- order / sticker / admin
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  used_by INTEGER REFERENCES users(id),
  used_at TEXT
);
CREATE TABLE IF NOT EXISTS user_entitlements (
  id INTEGER PRIMARY KEY,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  product_id TEXT NOT NULL REFERENCES products(id),
  source TEXT NOT NULL,                  -- order / code / admin
  ref TEXT,                              -- захиалга эсвэл кодын дугаар
  starts_at TEXT NOT NULL DEFAULT (datetime('now')),
  expires_at TEXT,                       -- NULL = хугацаагүй
  revoked_at TEXT,
  note TEXT
);
CREATE INDEX IF NOT EXISTS ent_user ON user_entitlements(user_id);

-- Үгийн сан
CREATE TABLE IF NOT EXISTS hsk_levels (id TEXT PRIMARY KEY, name TEXT NOT NULL, ord INTEGER NOT NULL, word_count INTEGER NOT NULL);
CREATE TABLE IF NOT EXISTS vocabulary (
  id INTEGER PRIMARY KEY,                -- албан ёсны жагсаалтын № (1–11000)
  level TEXT NOT NULL REFERENCES hsk_levels(id),
  level_raw TEXT NOT NULL,               -- эх сурвалжийн бичлэг, ж: 1（4）
  hanzi TEXT NOT NULL,
  homograph INTEGER,                     -- 点1 → 1
  pinyin TEXT NOT NULL,
  pinyin_plain TEXT NOT NULL,            -- аялгагүй, хайлтад
  pos_src TEXT,
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS vocab_level ON vocabulary(level);
CREATE INDEX IF NOT EXISTS vocab_hanzi ON vocabulary(hanzi);
CREATE INDEX IF NOT EXISTS vocab_py ON vocabulary(pinyin_plain);
CREATE TABLE IF NOT EXISTS vocab_senses (
  id INTEGER PRIMARY KEY,
  vocab_id INTEGER NOT NULL REFERENCES vocabulary(id) ON DELETE CASCADE,
  ord INTEGER NOT NULL,
  pos TEXT NOT NULL,
  level TEXT NOT NULL,                   -- энэ утга аль түвшинд заагдах
  is_extra INTEGER NOT NULL DEFAULT 0,   -- 1 = өмнөх түвшний үгийн шинэ утга
  mn_meaning TEXT NOT NULL,
  explanation TEXT,
  later_note TEXT
);
CREATE INDEX IF NOT EXISTS sense_vocab ON vocab_senses(vocab_id);
CREATE INDEX IF NOT EXISTS sense_level ON vocab_senses(level);
CREATE TABLE IF NOT EXISTS example_sentences (
  id INTEGER PRIMARY KEY,
  sense_id INTEGER NOT NULL REFERENCES vocab_senses(id) ON DELETE CASCADE,
  zh TEXT NOT NULL,
  pinyin TEXT,
  mn TEXT
);
CREATE INDEX IF NOT EXISTS ex_sense ON example_sentences(sense_id);
-- Түвшин бүрийн бэлэн JSON (апп-д шууд өгнө). 2 MB-ийн мөрийн хязгаараас болж хэсэглэнэ.
CREATE TABLE IF NOT EXISTS level_json (level TEXT NOT NULL, part INTEGER NOT NULL, body TEXT NOT NULL, PRIMARY KEY (level, part));
CREATE TABLE IF NOT EXISTS vocabulary_audio (
  id INTEGER PRIMARY KEY,
  vocab_id INTEGER REFERENCES vocabulary(id) ON DELETE CASCADE,
  sentence_id INTEGER REFERENCES example_sentences(id) ON DELETE CASCADE,
  r2_key TEXT NOT NULL,
  voice TEXT,
  duration_ms INTEGER
);

-- Сурах явц
CREATE TABLE IF NOT EXISTS favorites (
  learner_id INTEGER NOT NULL REFERENCES learners(id) ON DELETE CASCADE,
  vocab_id INTEGER NOT NULL REFERENCES vocabulary(id) ON DELETE CASCADE,
  at TEXT NOT NULL DEFAULT (datetime('now')),
  PRIMARY KEY (learner_id, vocab_id)
);
CREATE TABLE IF NOT EXISTS flashcard_progress (
  learner_id INTEGER NOT NULL REFERENCES learners(id) ON DELETE CASCADE,
  vocab_id INTEGER NOT NULL REFERENCES vocabulary(id) ON DELETE CASCADE,
  card_type TEXT NOT NULL,               -- A B C D E
  ease REAL NOT NULL DEFAULT 2.5,
  interval_days REAL NOT NULL DEFAULT 0,
  reps INTEGER NOT NULL DEFAULT 0,
  lapses INTEGER NOT NULL DEFAULT 0,
  due_at TEXT NOT NULL,
  last_at TEXT,
  PRIMARY KEY (learner_id, vocab_id, card_type)
);
CREATE INDEX IF NOT EXISTS fc_due ON flashcard_progress(learner_id, due_at);
CREATE TABLE IF NOT EXISTS quiz_questions (
  id INTEGER PRIMARY KEY,
  type TEXT NOT NULL,                    -- mc match puzzle listen blank
  level TEXT REFERENCES hsk_levels(id),
  vocab_id INTEGER REFERENCES vocabulary(id) ON DELETE SET NULL,
  prompt TEXT NOT NULL,
  choices TEXT,                          -- JSON
  answer TEXT NOT NULL,
  created_by INTEGER REFERENCES users(id),
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE TABLE IF NOT EXISTS quiz_results (
  id INTEGER PRIMARY KEY,
  learner_id INTEGER NOT NULL REFERENCES learners(id) ON DELETE CASCADE,
  quiz_type TEXT NOT NULL,
  level TEXT,
  score INTEGER NOT NULL,
  max_score INTEGER NOT NULL,
  stars INTEGER NOT NULL DEFAULT 0,
  duration_s INTEGER,
  at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS qr_learner ON quiz_results(learner_id, at);
CREATE TABLE IF NOT EXISTS learning_progress (
  learner_id INTEGER NOT NULL REFERENCES learners(id) ON DELETE CASCADE,
  date TEXT NOT NULL,                    -- Улаанбаатарын цагаар YYYY-MM-DD
  new_words INTEGER NOT NULL DEFAULT 0,
  reviews INTEGER NOT NULL DEFAULT 0,
  learned INTEGER NOT NULL DEFAULT 0,
  minutes INTEGER NOT NULL DEFAULT 0,
  points INTEGER NOT NULL DEFAULT 0,
  goal_met INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY (learner_id, date)
);
CREATE TABLE IF NOT EXISTS access_log (
  id INTEGER PRIMARY KEY,
  user_id INTEGER,
  device_id TEXT,
  action TEXT NOT NULL,                  -- login / book_page / vocab / ...
  detail TEXT,
  ip TEXT,
  at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS log_user ON access_log(user_id, at);
-- vocab_id-аар хайх индексүүд: үг устгах/шинэчлэхэд FK шалгалт хүснэгтийг бүтнээр уншихгүй
CREATE INDEX IF NOT EXISTS fc_vocab ON flashcard_progress(vocab_id);
CREATE INDEX IF NOT EXISTS fav_vocab ON favorites(vocab_id);
CREATE INDEX IF NOT EXISTS qq_vocab ON quiz_questions(vocab_id);
CREATE INDEX IF NOT EXISTS va_vocab ON vocabulary_audio(vocab_id);
CREATE INDEX IF NOT EXISTS va_sentence ON vocabulary_audio(sentence_id);
