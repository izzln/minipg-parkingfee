-- 车位月卡 · 数据模型
--
-- 边界：客户、公司、开票信息属于外部系统，本库只存 ref 和必要的快照；
--       车牌、车位、缴费、退款、员工属于本平台，落在这里。

PRAGMA journal_mode = WAL;
PRAGMA foreign_keys = ON;

-- ── 场地与车位 ────────────────────────────────

CREATE TABLE IF NOT EXISTS venues (
  id          TEXT PRIMARY KEY,
  name        TEXT NOT NULL,
  address     TEXT,
  capacity    INTEGER NOT NULL DEFAULT 0,   -- 可供分配的包月车位数
  created_at  TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS spaces (
  id           TEXT PRIMARY KEY,
  venue_id     TEXT NOT NULL REFERENCES venues(id) ON DELETE CASCADE,
  code         TEXT NOT NULL,               -- B2-018
  status       TEXT NOT NULL DEFAULT 'vacant',  -- vacant | assigned
  customer_ref TEXT,                        -- 外部系统客户 ID
  company_ref  TEXT,                        -- 外部系统公司 ID
  payer_type   TEXT NOT NULL DEFAULT 'person',  -- person | company
  assigned_at  TEXT,
  note         TEXT,
  UNIQUE (venue_id, code)
);
CREATE INDEX IF NOT EXISTS ix_spaces_venue ON spaces(venue_id, status);

-- 一个车位可以绑多张车牌（同一客户的车、或者换车过渡期）
CREATE TABLE IF NOT EXISTS vehicles (
  id         TEXT PRIMARY KEY,
  space_id   TEXT NOT NULL REFERENCES spaces(id) ON DELETE CASCADE,
  plate      TEXT NOT NULL,
  is_primary INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL,
  UNIQUE (space_id, plate)
);
-- 一个车牌同一时间只能绑一个车位，防串卡
CREATE UNIQUE INDEX IF NOT EXISTS ux_vehicle_plate ON vehicles(plate);

-- ── 价格 ──────────────────────────────────────

-- 按月定价：可以调本月，也可以提前调下月。查不到就用最近一次更早的价格。
CREATE TABLE IF NOT EXISTS venue_prices (
  venue_id     TEXT NOT NULL REFERENCES venues(id) ON DELETE CASCADE,
  month        TEXT NOT NULL,               -- YYYY-MM
  amount_cents INTEGER NOT NULL,
  updated_by   TEXT,
  updated_at   TEXT NOT NULL,
  PRIMARY KEY (venue_id, month)
);

-- ── 订单与缴费 ─────────────────────────────────

CREATE TABLE IF NOT EXISTS orders (
  id              TEXT PRIMARY KEY,
  space_id        TEXT NOT NULL REFERENCES spaces(id),
  customer_ref    TEXT NOT NULL,
  months          INTEGER NOT NULL,
  unit_cents      INTEGER NOT NULL,
  amount_cents    INTEGER NOT NULL,
  channel         TEXT NOT NULL,            -- wechat | alipay
  status          TEXT NOT NULL,            -- pending | paid | refunding | refunded | closed
  period_start    TEXT,                     -- YYYY-MM-DD
  period_end      TEXT,
  idempotency_key TEXT UNIQUE,
  created_at      TEXT NOT NULL,
  paid_at         TEXT
);
CREATE INDEX IF NOT EXISTS ix_orders_space ON orders(space_id, status);
CREATE INDEX IF NOT EXISTS ix_orders_customer ON orders(customer_ref);

-- ── 退款 ──────────────────────────────────────

CREATE TABLE IF NOT EXISTS refunds (
  id                 TEXT PRIMARY KEY,
  order_id           TEXT NOT NULL REFERENCES orders(id),
  space_id           TEXT NOT NULL,
  customer_ref       TEXT,
  amount_cents       INTEGER NOT NULL,
  reason             TEXT,
  initiator          TEXT NOT NULL,         -- customer | admin
  initiator_staff_id TEXT,
  status             TEXT NOT NULL,         -- pending_finance | refunded | rejected
  created_at         TEXT NOT NULL,
  reviewed_by        TEXT,
  reviewed_at        TEXT,
  remark             TEXT
);
CREATE INDEX IF NOT EXISTS ix_refunds_status ON refunds(status, created_at);

-- ── 发票 ──────────────────────────────────────

-- 客户在小程序提交后是 pending，管理员确认才 approved；只有 approved 能开票
CREATE TABLE IF NOT EXISTS invoice_profiles (
  id            TEXT PRIMARY KEY,
  customer_ref  TEXT NOT NULL,
  kind          TEXT NOT NULL,              -- person | company
  title         TEXT NOT NULL,
  tax_no        TEXT,
  delivery      TEXT NOT NULL,              -- wechat_card | email
  email         TEXT,
  status        TEXT NOT NULL,              -- pending | approved | rejected
  submitted_at  TEXT NOT NULL,
  reviewed_by   TEXT,
  reviewed_at   TEXT,
  reject_reason TEXT
);
CREATE INDEX IF NOT EXISTS ix_profiles_customer ON invoice_profiles(customer_ref, status);

CREATE TABLE IF NOT EXISTS invoices (
  id          TEXT PRIMARY KEY,
  order_id    TEXT REFERENCES orders(id),
  customer_ref TEXT NOT NULL,
  profile_id  TEXT NOT NULL REFERENCES invoice_profiles(id),
  amount_cents INTEGER NOT NULL,
  status      TEXT NOT NULL,                -- requested | issued
  external_id TEXT,                         -- 外部开票系统返回的单号
  created_at  TEXT NOT NULL,
  issued_at   TEXT
);

-- ── 员工与登录 ─────────────────────────────────

CREATE TABLE IF NOT EXISTS staff (
  id           TEXT PRIMARY KEY,
  openid       TEXT UNIQUE,                 -- 扫码后才写入
  name         TEXT,
  phone        TEXT,
  role         TEXT NOT NULL,               -- super | admin | finance
  status       TEXT NOT NULL,               -- invited | active | disabled
  invited_by   TEXT,
  invited_at   TEXT,
  activated_at TEXT,
  created_at   TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS sessions (
  token      TEXT PRIMARY KEY,
  staff_id   TEXT NOT NULL REFERENCES staff(id) ON DELETE CASCADE,
  created_at TEXT NOT NULL,
  expires_at TEXT NOT NULL
);

-- 扫码票据：绑定超管 / 邀请员工 / 日常登录，共用一套状态机
CREATE TABLE IF NOT EXISTS login_tickets (
  id         TEXT PRIMARY KEY,
  purpose    TEXT NOT NULL,                 -- bind_super | invite | login
  role       TEXT,
  staff_id   TEXT,
  status     TEXT NOT NULL,                 -- pending | consumed | expired
  openid     TEXT,
  created_at TEXT NOT NULL,
  expires_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS audit_logs (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  actor       TEXT,
  action      TEXT NOT NULL,
  target_type TEXT,
  target_id   TEXT,
  payload     TEXT,
  created_at  TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS ix_audit_time ON audit_logs(created_at);

-- ── 外部系统本地镜像（仅开发阶段）────────────────

CREATE TABLE IF NOT EXISTS ext_customers (
  ref          TEXT PRIMARY KEY,
  name         TEXT NOT NULL,
  phone        TEXT,
  company_ref  TEXT,
  company_name TEXT
);

CREATE TABLE IF NOT EXISTS ext_companies (
  ref     TEXT PRIMARY KEY,
  name    TEXT NOT NULL,
  tax_no  TEXT,
  contact TEXT
);

-- 外部系统的开票信息（审批通过后写回）
CREATE TABLE IF NOT EXISTS ext_invoice_profiles (
  customer_ref TEXT PRIMARY KEY,
  kind         TEXT NOT NULL,
  title        TEXT NOT NULL,
  tax_no       TEXT,
  delivery     TEXT NOT NULL,
  email        TEXT,
  updated_at   TEXT NOT NULL
);
