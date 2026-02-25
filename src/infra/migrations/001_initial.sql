-- ============================================================
-- migrations/001_initial.sql — Symbol AI Database Schema
-- ============================================================

-- المستخدمون
CREATE TABLE IF NOT EXISTS users (
  id TEXT PRIMARY KEY,
  name TEXT,
  email TEXT UNIQUE,
  role TEXT NOT NULL DEFAULT 'user' CHECK (role IN ('user', 'admin', 'supervisor_tuwaiq', 'supervisor_laban')),
  preferences JSONB NOT NULL DEFAULT '{}',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  last_seen_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- الجلسات
CREATE TABLE IF NOT EXISTS sessions (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id),
  title TEXT,
  message_count INTEGER NOT NULL DEFAULT 0,
  total_cost NUMERIC(10, 6) NOT NULL DEFAULT 0,
  topics TEXT[] DEFAULT '{}',
  is_active BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_sessions_user ON sessions(user_id, updated_at DESC);

-- الرسائل
CREATE TABLE IF NOT EXISTS messages (
  id TEXT PRIMARY KEY,
  session_id TEXT NOT NULL REFERENCES sessions(id) ON DELETE CASCADE,
  role TEXT NOT NULL CHECK (role IN ('user', 'assistant', 'system')),
  content TEXT NOT NULL,
  metadata JSONB DEFAULT '{}',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_messages_session ON messages(session_id, created_at);

-- قاعدة المعرفة
CREATE TABLE IF NOT EXISTS knowledge_documents (
  id TEXT PRIMARY KEY,
  content TEXT NOT NULL,
  content_hash TEXT NOT NULL,
  source TEXT NOT NULL,
  category TEXT NOT NULL DEFAULT 'general',
  subcategory TEXT,
  language TEXT NOT NULL DEFAULT 'ar',
  reliability NUMERIC(3, 2) NOT NULL DEFAULT 0.7,
  access_count INTEGER NOT NULL DEFAULT 0,
  search_vector TSVECTOR,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  last_accessed_at TIMESTAMPTZ
);

CREATE INDEX IF NOT EXISTS idx_knowledge_search ON knowledge_documents USING GIN(search_vector);
CREATE INDEX IF NOT EXISTS idx_knowledge_category ON knowledge_documents(category);
CREATE UNIQUE INDEX IF NOT EXISTS idx_knowledge_hash ON knowledge_documents(content_hash);

-- Trigger for search_vector
CREATE OR REPLACE FUNCTION update_search_vector()
RETURNS TRIGGER AS $$
BEGIN
  NEW.search_vector := to_tsvector('simple', NEW.content);
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trg_knowledge_search_vector ON knowledge_documents;
CREATE TRIGGER trg_knowledge_search_vector
  BEFORE INSERT OR UPDATE ON knowledge_documents
  FOR EACH ROW EXECUTE FUNCTION update_search_vector();

-- ملخصات الجلسات
CREATE TABLE IF NOT EXISTS conversation_summaries (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id),
  session_id TEXT NOT NULL REFERENCES sessions(id),
  summary TEXT NOT NULL,
  topics TEXT[] DEFAULT '{}',
  key_decisions TEXT[] DEFAULT '{}',
  user_sentiment TEXT DEFAULT 'neutral',
  unresolved_questions TEXT[] DEFAULT '{}',
  extracted_facts TEXT[] DEFAULT '{}',
  extracted_preferences TEXT[] DEFAULT '{}',
  message_count INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- الذاكرة طويلة المدى
CREATE TABLE IF NOT EXISTS memory_entries (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id),
  type TEXT NOT NULL CHECK (type IN ('fact', 'preference', 'decision', 'topic', 'skill_level', 'interaction_pattern')),
  content TEXT NOT NULL,
  importance NUMERIC(3, 2) NOT NULL DEFAULT 0.5,
  confidence NUMERIC(3, 2) NOT NULL DEFAULT 0.7,
  source TEXT NOT NULL DEFAULT 'inferred',
  access_count INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  last_accessed_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  expires_at TIMESTAMPTZ
);

CREATE INDEX IF NOT EXISTS idx_memory_user ON memory_entries(user_id, importance DESC);

-- تتبع التكلفة
CREATE TABLE IF NOT EXISTS cost_entries (
  id SERIAL PRIMARY KEY,
  request_id TEXT NOT NULL,
  user_id TEXT NOT NULL REFERENCES users(id),
  model TEXT NOT NULL,
  input_tokens INTEGER NOT NULL,
  output_tokens INTEGER NOT NULL,
  thinking_tokens INTEGER NOT NULL DEFAULT 0,
  total_cost NUMERIC(10, 6) NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_cost_user_month ON cost_entries(user_id, created_at);

-- إشارات التعلم
CREATE TABLE IF NOT EXISTS learning_signals (
  id TEXT PRIMARY KEY,
  type TEXT NOT NULL CHECK (type IN ('explicit', 'implicit', 'correction', 'preference')),
  value NUMERIC(3, 2) NOT NULL,
  context TEXT NOT NULL,
  user_id TEXT NOT NULL REFERENCES users(id),
  message_id TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_learning_user ON learning_signals(user_id, created_at DESC);
