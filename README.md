# Symbolai
# 🧠 Symbol AI — Engineering Specification v2.0

## Production-Ready Intelligent Conversational System

```
╔══════════════════════════════════════════════════════════════╗
║                        SYMBOL AI                             ║
║         "أنا لا أجيب فقط... أنا أفكر معك"                    ║
║                                                              ║
║   Version: 2.0 — Production Engineering Spec                 ║
║   Status:  Architecture Finalized                            ║
╚══════════════════════════════════════════════════════════════╝
```

-----

## جدول المحتويات

1. [الرؤية والمبادئ الهندسية](#1-الرؤية-والمبادئ)
1. [البنية المعمارية العميقة](#2-البنية-المعمارية)
1. [Type System — نظام الأنواع الكامل](#3-type-system)
1. [Core Orchestrator — المنسق المركزي](#4-core-orchestrator)
1. [Persona Engine — محرك الشخصية](#5-persona-engine)
1. [LLM Manager — إدارة النماذج](#6-llm-manager)
1. [Reasoning Engine — محرك التفكير](#7-reasoning-engine)
1. [Knowledge Base + RAG — قاعدة المعرفة](#8-knowledge-base--rag)
1. [Memory System — نظام الذاكرة](#9-memory-system)
1. [Proactive Intelligence — الذكاء المبادر](#10-proactive-intelligence)
1. [Web Search & Tools — البحث والأدوات](#11-web-search--tools)
1. [Manus API Integration](#12-manus-api-integration)
1. [Continuous Learning — التعلم المستمر](#13-continuous-learning)
1. [Streaming Engine — البث المباشر](#14-streaming-engine)
1. [Token Budget Manager — إدارة التوكنز](#15-token-budget-manager)
1. [Caching Strategy — التخزين المؤقت](#16-caching-strategy)
1. [Error Handling — معالجة الأخطاء](#17-error-handling)
1. [Auth & Security — الأمان](#18-auth--security)
1. [Cost Tracking — تتبع التكلفة](#19-cost-tracking)
1. [Logging & Monitoring — المراقبة](#20-logging--monitoring)
1. [Database Schema — قاعدة البيانات](#21-database-schema)
1. [API Reference](#22-api-reference)
1. [Testing Strategy — الاختبارات](#23-testing-strategy)
1. [Deployment](#24-deployment)
1. [خطة التنفيذ الواقعية](#25-خطة-التنفيذ)

-----

## 1. الرؤية والمبادئ

### ما هو Symbol AI؟

Symbol AI هو نظام ذكاء اصطناعي محادثاتي يجمع بين:

- **LLM** (Claude/OpenAI) كمحرك لغة أساسي
- **Manus API** للتكامل مع بيانات الأعمال الفعلية
- **Knowledge Base** (RAG + Vector DB) لمعرفة تتراكم مع الوقت
- **Continuous Learning** يتعلم من كل محادثة

مع شخصية عميقة اسمها **Symbol** — مفكر تحليلي فضولي يبادر بالأسئلة ويعرض تفكيره بشفافية.

### المبادئ الهندسية (غير قابلة للتفاوض)

```
1. EVERY ERROR IS HANDLED    — لا يوجد unhandled promise rejection
2. EVERY CALL HAS A TIMEOUT  — لا يوجد request يعلق للأبد
3. EVERY LLM CALL IS TRACKED — تكلفة + tokens + latency
4. EVERY RESPONSE IS STREAMED — المستخدم لا ينتظر شاشة فارغة
5. EVERY INPUT IS VALIDATED   — Zod schema لكل مدخل
6. EVERY SECRET IS ENCRYPTED  — لا يوجد hardcoded credentials
7. TOKEN BUDGET IS SACRED     — لا تجاوز للحدود أبداً
```

### Tech Stack المعتمد

```yaml
Runtime:           Bun 1.1+ (أسرع من Node.js)
API Framework:     Hono v4 (خفيف + Edge-ready)
Frontend:          Next.js 15 + React 19
LLM Primary:       Anthropic Claude API (claude-sonnet-4-5)
LLM Fallback:      OpenAI GPT-4o
LLM Lightweight:   Claude Haiku 4.5 (للتصنيف والمهام الخفيفة)
Embedding:         text-embedding-3-large (OpenAI) — 3072 dims
Vector DB:         Qdrant (self-hosted أو cloud)
Database:          PostgreSQL 16 (Neon serverless)
Cache:             Redis 7 (Upstash serverless)
Search:            Brave Search API
Auth:              JWT + API Keys
Streaming:         Server-Sent Events (SSE)
Validation:        Zod v3
Logging:           Pino + structured JSON
Monitoring:        Prometheus metrics + Grafana
Deployment:        Docker Compose (dev) / Fly.io (prod)
```

-----

## 2. البنية المعمارية

### System Architecture — المعمارية الكاملة

```
┌─────────────────────────────────────────────────────────────────────────┐
│                            CLIENT LAYER                                  │
│                                                                          │
│   ┌──────────┐   ┌──────────┐   ┌──────────┐   ┌─────────────────┐    │
│   │  Next.js  │   │  Mobile  │   │  REST    │   │  Manus Plugin   │    │
│   │  Web UI   │   │  App     │   │  Client  │   │  (إضافة مستقبلية)│    │
│   └─────┬─────┘   └─────┬────┘   └────┬─────┘   └───────┬─────────┘    │
│         └────────────────┼──────────────┼────────────────┘              │
│                          ▼                                               │
│                  ┌───────────────────┐                                   │
│                  │   API Gateway     │                                   │
│                  │   (Hono Router)   │                                   │
│                  │                   │                                   │
│                  │ • Auth Middleware │                                   │
│                  │ • Rate Limiter   │                                   │
│                  │ • Input Validator│                                   │
│                  │ • Cost Guard     │                                   │
│                  │ • Request Logger │                                   │
│                  └────────┬──────────┘                                   │
└───────────────────────────┼──────────────────────────────────────────────┘
                            ▼
┌─────────────────────────────────────────────────────────────────────────┐
│                     ORCHESTRATION LAYER (القلب)                          │
│                                                                          │
│   ┌──────────────────────────────────────────────────────────────────┐  │
│   │                    CORE ORCHESTRATOR                              │  │
│   │                                                                   │  │
│   │   ┌─────────┐  ┌──────────┐  ┌──────────┐  ┌──────────────┐    │  │
│   │   │ Intent  │  │ Token    │  │ Tool     │  │ Response     │    │  │
│   │   │ Router  │  │ Budget   │  │ Planner  │  │ Assembler    │    │  │
│   │   └────┬────┘  └────┬─────┘  └────┬─────┘  └──────┬───────┘    │  │
│   │        │             │             │               │            │  │
│   │        └─────────────┴─────────────┴───────────────┘            │  │
│   │                          │                                       │  │
│   │                    ┌─────▼──────┐                                │  │
│   │                    │ Execution  │                                │  │
│   │                    │ Pipeline   │                                │  │
│   │                    └─────┬──────┘                                │  │
│   └──────────────────────────┼───────────────────────────────────────┘  │
│                              │                                           │
│   ┌──────────┬───────────────┼────────────────┬──────────────┐          │
│   ▼          ▼               ▼                ▼              ▼          │
│ ┌──────┐ ┌────────┐ ┌─────────────┐ ┌──────────┐ ┌──────────────┐     │
│ │Persona│ │Reason- │ │  Proactive  │ │ Memory   │ │  Streaming   │     │
│ │Engine │ │ing     │ │  Engine     │ │ Manager  │ │  Engine      │     │
│ └──────┘ │Engine  │ └─────────────┘ └──────────┘ └──────────────┘     │
│          └────────┘                                                     │
└──────────────────────────┬───────────────────────────────────────────────┘
                           ▼
┌─────────────────────────────────────────────────────────────────────────┐
│                      INTELLIGENCE LAYER                                  │
│                                                                          │
│  ┌────────────────┐  ┌────────────────┐  ┌──────────────────────────┐  │
│  │  LLM Manager   │  │  RAG Pipeline  │  │  Search Orchestrator     │  │
│  │                │  │                │  │                          │  │
│  │ • Provider     │  │ • Hybrid Search│  │ • Web Search (Brave)     │  │
│  │   Selection    │  │   (Vector +   │  │ • Result Ranking         │  │
│  │ • Fallback     │  │    Keyword)   │  │ • Fact Verification      │  │
│  │ • Streaming    │  │ • Re-ranking  │  │ • Cache Integration      │  │
│  │ • Cost Track   │  │ • Chunking    │  │                          │  │
│  └────────┬───────┘  └───────┬────────┘  └────────────┬─────────────┘  │
│           │                  │                         │                │
│  ┌────────▼───────┐  ┌──────▼─────────┐  ┌───────────▼──────────────┐  │
│  │  Manus Client  │  │  Embedding     │  │  Learning Module         │  │
│  │                │  │  Service       │  │                          │  │
│  │ • Circuit      │  │                │  │ • Feedback Collection    │  │
│  │   Breaker      │  │ • Batch        │  │ • Pattern Extraction     │  │
│  │ • Retry Logic  │  │   Processing   │  │ • KB Auto-Update         │  │
│  │ • Branch Auth  │  │ • Caching      │  │                          │  │
│  └────────────────┘  └────────────────┘  └──────────────────────────┘  │
└──────────────────────────┬───────────────────────────────────────────────┘
                           ▼
┌─────────────────────────────────────────────────────────────────────────┐
│                        INFRASTRUCTURE LAYER                              │
│                                                                          │
│  ┌──────────────┐  ┌──────────────┐  ┌──────────┐  ┌──────────────┐   │
│  │  PostgreSQL   │  │  Qdrant      │  │  Redis   │  │  S3/R2       │   │
│  │              │  │  (Vectors)   │  │  (Cache) │  │  (Files)     │   │
│  │ • Users      │  │              │  │          │  │              │   │
│  │ • Sessions   │  │ • knowledge  │  │ • STM    │  │ • Documents  │   │
│  │ • Memory     │  │ • memory     │  │ • LLM $  │  │ • Exports    │   │
│  │ • Costs      │  │ • embeddings │  │ • Search │  │              │   │
│  │ • Feedback   │  │              │  │ • Locks  │  │              │   │
│  └──────────────┘  └──────────────┘  └──────────┘  └──────────────┘   │
│                                                                          │
│  ┌──────────────────────────────────────────────────────────────────┐   │
│  │                    CROSS-CUTTING CONCERNS                        │   │
│  │  ┌──────────┐  ┌──────────┐  ┌──────────┐  ┌──────────────┐    │   │
│  │  │ Logging  │  │ Metrics  │  │ Tracing  │  │ Error        │    │   │
│  │  │ (Pino)   │  │(Promethe)│  │(Request) │  │ Recovery     │    │   │
│  │  └──────────┘  └──────────┘  └──────────┘  └──────────────┘    │   │
│  └──────────────────────────────────────────────────────────────────┘   │
└─────────────────────────────────────────────────────────────────────────┘
```

### Request Lifecycle — دورة حياة الطلب الكاملة

```
 المستخدم يرسل: "حلل لي أداء فرع طويق هذا الشهر"
     │
     ▼
 ┌─────────────────────────────────────────────────────────────┐
 │ 1. API GATEWAY                                              │
 │    ├── JWT Validation ✓                                     │
 │    ├── Rate Limit Check (userId: 60 req/min) ✓              │
 │    ├── Input Validation (Zod ChatRequestSchema) ✓           │
 │    ├── Cost Guard (user has remaining budget) ✓             │
 │    └── Request ID: req_abc123                               │
 └──────────────────────┬──────────────────────────────────────┘
                        ▼
 ┌─────────────────────────────────────────────────────────────┐
 │ 2. ORCHESTRATOR — Phase 1: UNDERSTAND                       │
 │    │                                                        │
 │    ├── Load Context Window:                                 │
 │    │   ├── Short-term: آخر 8 رسائل من Redis                │
 │    │   ├── Long-term: 5 ذاكرة مرتبطة من Qdrant             │
 │    │   └── User Profile: تفضيلات المستخدم من PostgreSQL     │
 │    │                                                        │
 │    ├── Intent Classification (Haiku — سريع ورخيص):          │
 │    │   → intent: "data_analysis"                            │
 │    │   → entities: { branch: "tuwaiq", period: "this_month"}│
 │    │   → needs_tools: ["manus_analytics", "manus_revenue"]  │
 │    │   → complexity: "complex"                              │
 │    │                                                        │
 │    └── Token Budget Allocation:                             │
 │        ├── Context:    2,000 tokens (messages + memory)     │
 │        ├── KB Results:   800 tokens                         │
 │        ├── Tool Results:1,200 tokens                        │
 │        ├── Thinking:    4,000 tokens                        │
 │        └── Response:    2,000 tokens                        │
 │        Total: 10,000 / 16,384 max                           │
 └──────────────────────┬──────────────────────────────────────┘
                        ▼
 ┌─────────────────────────────────────────────────────────────┐
 │ 3. ORCHESTRATOR — Phase 2: GATHER                           │
 │    │                                                        │
 │    ├── Parallel Execution:                                  │
 │    │   ┌─────────────────────────────────────────┐          │
 │    │   │ Promise.allSettled([                     │          │
 │    │   │   knowledgeBase.search("أداء فرع طويق") │  200ms   │
 │    │   │   manusClient.getRevenue(30001, range),  │  350ms   │
 │    │   │   manusClient.getAnalytics(30001, ...),  │  400ms   │
 │    │   │   cache.get("search:طويق أداء")          │   10ms   │
 │    │   │ ])                                       │          │
 │    │   └─────────────────────────────────────────┘          │
 │    │   Total: ~400ms (parallel, not sequential)             │
 │    │                                                        │
 │    ├── Proactive Check (Haiku — parallel مع الباقي):        │
 │    │   → "المستخدم سأل عن طويق فقط.                        │
 │    │      سابقاً كان يقارن بين الفرعين."                    │
 │    │   → suggestion: "هل تريد مقارنة مع فرع لبن أيضاً؟"    │
 │    │                                                        │
 │    └── Sufficiency Check:                                   │
 │        → KB: 2 نتائج (similarity > 0.7) ✓                  │
 │        → Manus: بيانات إيرادات + تحليلات ✓                  │
 │        → Web Search: غير مطلوب                              │
 └──────────────────────┬──────────────────────────────────────┘
                        ▼
 ┌─────────────────────────────────────────────────────────────┐
 │ 4. ORCHESTRATOR — Phase 3: REASON & GENERATE                │
 │    │                                                        │
 │    ├── Strategy Selection: "decomposition" (تحليل بيانات)   │
 │    │                                                        │
 │    ├── Build Final Prompt:                                  │
 │    │   ├── System: Persona + Voice Rules + Boundaries       │
 │    │   ├── Context: Memory + KB Results + Manus Data        │
 │    │   ├── Reasoning: "حلل البيانات بعمق، أظهر تفكيرك"     │
 │    │   └── Proactive: "اقترح مقارنة مع لبن"                │
 │    │                                                        │
 │    ├── LLM Call (Claude Sonnet — Extended Thinking):         │
 │    │   ├── Thinking tokens: 3,200 (ضمن الميزانية) ✓         │
 │    │   └── Response tokens: 1,800 (ضمن الميزانية) ✓         │
 │    │                                                        │
 │    └── SSE Streaming → المستخدم يرى الرد فوراً ←←←←         │
 └──────────────────────┬──────────────────────────────────────┘
                        ▼
 ┌─────────────────────────────────────────────────────────────┐
 │ 5. ORCHESTRATOR — Phase 4: POST-PROCESS (Background)        │
 │    │                                                        │
 │    ├── Save to Short-term Memory (Redis)                    │
 │    ├── Track Cost: $0.018 (input) + $0.024 (output)         │
 │    ├── Log Metrics: latency=1.2s, tokens=5000, tools=2      │
 │    ├── Detect Implicit Feedback (المستخدم استمر = إيجابي)    │
 │    └── Queue: Session summarization (if messages > 10)      │
 └─────────────────────────────────────────────────────────────┘
```

### File Structure — هيكل الملفات

```
symbol-ai/
├── src/
│   ├── index.ts                        # Entry point — Hono app
│   │
│   ├── types/
│   │   ├── core.ts                     # أنواع أساسية: Message, Session, User
│   │   ├── llm.ts                      # أنواع LLM: Request, Response, Provider
│   │   ├── knowledge.ts               # أنواع KB: Document, Query, Result
│   │   ├── memory.ts                  # أنواع الذاكرة: Entry, Profile, Summary
│   │   ├── manus.ts                   # أنواع Manus: Tool, Branch, Permission
│   │   ├── reasoning.ts              # أنواع التفكير: Strategy, Step, Result
│   │   ├── search.ts                 # أنواع البحث: Result, Options
│   │   ├── errors.ts                 # أنواع الأخطاء: AppError hierarchy
│   │   └── index.ts                   # Re-exports
│   │
│   ├── core/
│   │   ├── orchestrator.ts            # ★ المنسق المركزي — أهم ملف
│   │   ├── intent-router.ts           # تصنيف النية والتوجيه
│   │   ├── token-budget.ts            # إدارة ميزانية التوكنز
│   │   ├── tool-planner.ts            # تخطيط الأدوات المطلوبة
│   │   ├── response-assembler.ts      # تجميع الرد النهائي
│   │   └── config.ts                  # إعدادات مركزية
│   │
│   ├── persona/
│   │   ├── persona-engine.ts          # محرك الشخصية
│   │   ├── traits.ts                  # السمات والتعبيرات
│   │   └── prompt-builder.ts          # بناء System Prompt ديناميكي
│   │
│   ├── llm/
│   │   ├── llm-manager.ts            # إدارة المزودين + Fallback
│   │   ├── providers/
│   │   │   ├── anthropic.ts           # Claude API wrapper
│   │   │   └── openai.ts             # OpenAI API wrapper
│   │   ├── streaming.ts              # SSE streaming handler
│   │   └── cost-tracker.ts           # تتبع التكلفة لكل call
│   │
│   ├── reasoning/
│   │   ├── reasoning-engine.ts        # محرك التفكير
│   │   ├── strategies/
│   │   │   ├── chain-of-thought.ts
│   │   │   ├── tree-of-thought.ts
│   │   │   ├── socratic.ts
│   │   │   ├── first-principles.ts
│   │   │   └── decomposition.ts
│   │   ├── strategy-selector.ts       # اختيار الاستراتيجية
│   │   └── confidence-scorer.ts       # تقييم الثقة
│   │
│   ├── knowledge/
│   │   ├── knowledge-base.ts          # CRUD لقاعدة المعرفة
│   │   ├── rag-pipeline.ts            # Retrieve → Augment → Generate
│   │   ├── hybrid-search.ts           # Vector + Keyword search
│   │   ├── reranker.ts               # Cross-encoder re-ranking
│   │   ├── chunker.ts                # Smart document chunking
│   │   └── embedding-service.ts       # Batch embedding + cache
│   │
│   ├── memory/
│   │   ├── memory-manager.ts          # واجهة موحدة للذاكرة
│   │   ├── short-term.ts             # Redis-based (الجلسة)
│   │   ├── session-memory.ts          # ملخصات الجلسات
│   │   ├── long-term.ts              # Vector-based (دائمة)
│   │   ├── user-profile.ts           # ملف المستخدم
│   │   └── context-builder.ts        # بناء نافذة السياق
│   │
│   ├── proactive/
│   │   ├── proactive-engine.ts        # محرك المبادرة
│   │   ├── ambiguity-detector.ts      # كشف الغموض (LLM-based)
│   │   ├── suggestion-engine.ts       # محرك الاقتراحات
│   │   └── follow-up-tracker.ts       # تتبع المتابعات
│   │
│   ├── search/
│   │   ├── search-orchestrator.ts     # منسق البحث
│   │   ├── brave-client.ts           # Brave Search API
│   │   ├── result-merger.ts          # دمج النتائج
│   │   └── fact-checker.ts           # تحقق أولي
│   │
│   ├── manus/
│   │   ├── manus-client.ts           # HTTP client مع Circuit Breaker
│   │   ├── manus-tools.ts            # تعريف الأدوات
│   │   ├── branch-auth.ts            # صلاحيات الفروع
│   │   └── circuit-breaker.ts        # Circuit breaker pattern
│   │
│   ├── learning/
│   │   ├── learning-module.ts         # وحدة التعلم
│   │   ├── feedback-collector.ts      # جمع التغذية الراجعة
│   │   ├── pattern-analyzer.ts       # تحليل الأنماط (embedding-based)
│   │   └── kb-updater.ts            # تحديث قاعدة المعرفة تلقائياً
│   │
│   ├── api/
│   │   ├── routes/
│   │   │   ├── chat.ts               # POST /chat + SSE /chat/stream
│   │   │   ├── knowledge.ts          # CRUD endpoints
│   │   │   ├── sessions.ts           # إدارة الجلسات
│   │   │   └── admin.ts              # إدارة + analytics
│   │   ├── middleware/
│   │   │   ├── auth.ts               # JWT + API Key validation
│   │   │   ├── rate-limiter.ts       # Token bucket rate limiting
│   │   │   ├── cost-guard.ts         # حماية من تجاوز الميزانية
│   │   │   ├── validator.ts          # Zod validation middleware
│   │   │   └── request-logger.ts     # Structured logging
│   │   └── schemas/
│   │       ├── chat.schema.ts        # Chat request/response schemas
│   │       ├── knowledge.schema.ts
│   │       └── admin.schema.ts
│   │
│   ├── infra/
│   │   ├── database.ts               # PostgreSQL connection pool
│   │   ├── redis.ts                  # Redis client wrapper
│   │   ├── qdrant.ts                # Qdrant client wrapper
│   │   ├── cache.ts                  # Multi-layer cache
│   │   └── migrations/
│   │       ├── 001_initial.sql
│   │       ├── 002_memory.sql
│   │       └── 003_costs.sql
│   │
│   └── lib/
│       ├── errors.ts                 # Error classes + handler
│       ├── logger.ts                 # Pino logger setup
│       ├── metrics.ts               # Prometheus metrics
│       ├── retry.ts                 # Retry with backoff
│       ├── timeout.ts               # Promise timeout wrapper
│       └── utils.ts                 # Shared utilities
│
├── tests/
│   ├── unit/
│   │   ├── orchestrator.test.ts
│   │   ├── token-budget.test.ts
│   │   ├── reasoning.test.ts
│   │   └── memory.test.ts
│   ├── integration/
│   │   ├── chat-flow.test.ts
│   │   ├── rag-pipeline.test.ts
│   │   └── manus-integration.test.ts
│   └── fixtures/
│       ├── conversations.json
│       └── knowledge-docs.json
│
├── docker-compose.yml
├── Dockerfile
├── .env.example
├── package.json
└── tsconfig.json
```

-----

## 3. Type System

### الأنواع الأساسية — الملف الأهم في المشروع

```typescript
// ============================================================
// src/types/core.ts — الأنواع الأساسية
// ============================================================

/** معرفات فريدة — type-safe */
export type UserId = string & { readonly __brand: 'UserId' };
export type SessionId = string & { readonly __brand: 'SessionId' };
export type MessageId = string & { readonly __brand: 'MessageId' };
export type RequestId = string & { readonly __brand: 'RequestId' };

export function createId<T extends string>(prefix: string): T {
  return `${prefix}_${crypto.randomUUID().replace(/-/g, '').substring(0, 16)}` as T;
}

/** رسالة في المحادثة */
export interface Message {
  id: MessageId;
  role: 'user' | 'assistant' | 'system';
  content: string;
  timestamp: Date;
  metadata?: {
    thinking?: string;           // سلسلة التفكير
    sources?: Source[];          // المصادر المستخدمة
    confidence?: number;         // 0-1
    proactive?: ProactiveAction; // مبادرة Symbol
    toolsUsed?: string[];        // الأدوات المستخدمة
    cost?: CostEntry;            // تكلفة هذه الرسالة
    latencyMs?: number;          // زمن الاستجابة
  };
}

/** مصدر معلومات */
export interface Source {
  type: 'knowledge_base' | 'web_search' | 'manus' | 'memory';
  title: string;
  content: string;
  url?: string;
  similarity?: number;
  reliability?: number;
}

/** جلسة محادثة */
export interface Session {
  id: SessionId;
  userId: UserId;
  title?: string;              // يُولّد تلقائياً من أول رسالة
  messages: Message[];
  createdAt: Date;
  updatedAt: Date;
  metadata: {
    messageCount: number;
    totalCost: number;
    topics: string[];
    isActive: boolean;
  };
}

/** ملف المستخدم */
export interface User {
  id: UserId;
  name?: string;
  email?: string;
  role: 'user' | 'admin' | 'supervisor_tuwaiq' | 'supervisor_laban';
  preferences: UserPreferences;
  createdAt: Date;
  lastSeenAt: Date;
}

export interface UserPreferences {
  language: 'ar' | 'en';
  showThinking: boolean;       // عرض سلسلة التفكير
  responseDepth: 'concise' | 'balanced' | 'detailed';
  communicationStyle: string;
  expertise: string[];
  interests: string[];
}

/** إجراء مبادر من Symbol */
export interface ProactiveAction {
  type: 'clarifying_question' | 'suggestion' | 'warning' | 'connection' | 'summary' | 'follow_up';
  content: string;
  confidence: number;
  reasoning: string;
}
```

```typescript
// ============================================================
// src/types/llm.ts — أنواع LLM
// ============================================================

export type LLMProvider = 'anthropic' | 'openai';
export type LLMTier = 'lightweight' | 'standard' | 'reasoning';

export interface LLMModelConfig {
  provider: LLMProvider;
  model: string;
  maxContextTokens: number;
  maxOutputTokens: number;
  costPer1kInput: number;      // بالدولار
  costPer1kOutput: number;
  supportsThinking: boolean;
  supportsStreaming: boolean;
  supportsTools: boolean;
}

/** كل النماذج المتاحة مع تكلفتها */
export const MODEL_REGISTRY: Record<string, LLMModelConfig> = {
  'claude-haiku': {
    provider: 'anthropic',
    model: 'claude-haiku-4-5-20251001',
    maxContextTokens: 200_000,
    maxOutputTokens: 8_192,
    costPer1kInput: 0.0008,
    costPer1kOutput: 0.004,
    supportsThinking: false,
    supportsStreaming: true,
    supportsTools: true,
  },
  'claude-sonnet': {
    provider: 'anthropic',
    model: 'claude-sonnet-4-5-20250929',
    maxContextTokens: 200_000,
    maxOutputTokens: 16_384,
    costPer1kInput: 0.003,
    costPer1kOutput: 0.015,
    supportsThinking: true,
    supportsStreaming: true,
    supportsTools: true,
  },
  'gpt-4o': {
    provider: 'openai',
    model: 'gpt-4o',
    maxContextTokens: 128_000,
    maxOutputTokens: 16_384,
    costPer1kInput: 0.0025,
    costPer1kOutput: 0.01,
    supportsThinking: false,
    supportsStreaming: true,
    supportsTools: true,
  },
};

export interface LLMRequest {
  model: string;                // key من MODEL_REGISTRY
  systemPrompt: string;
  messages: { role: 'user' | 'assistant'; content: string }[];
  tools?: ToolDefinition[];
  temperature?: number;
  maxTokens?: number;
  thinking?: {
    enabled: boolean;
    budgetTokens: number;
  };
  stream?: boolean;
  requestId: RequestId;         // للتتبع
  metadata?: Record<string, string>;
}

export interface LLMResponse {
  content: string;
  thinking?: string;
  toolCalls?: ToolCall[];
  usage: {
    inputTokens: number;
    outputTokens: number;
    thinkingTokens?: number;
    cacheReadTokens?: number;
  };
  model: string;
  provider: LLMProvider;
  latencyMs: number;
  cost: number;                 // محسوب تلقائياً
}

export interface ToolDefinition {
  name: string;
  description: string;
  parameters: {
    type: 'object';
    properties: Record<string, {
      type: string;
      description: string;
      enum?: (string | number)[];
      format?: string;
    }>;
    required: string[];
  };
}

export interface ToolCall {
  id: string;
  name: string;
  arguments: Record<string, unknown>;
}

export interface ToolResult {
  toolCallId: string;
  name: string;
  result: unknown;
  error?: string;
  latencyMs: number;
}
```

```typescript
// ============================================================
// src/types/knowledge.ts — أنواع قاعدة المعرفة
// ============================================================

export interface KnowledgeDocument {
  id: string;
  content: string;
  contentHash: string;          // لمنع التكرار
  metadata: {
    source: string;
    category: 'general' | 'domain' | 'conversation' | 'manus' | 'web';
    subcategory?: string;
    language: 'ar' | 'en';
    reliability: number;        // 0-1
    createdAt: Date;
    updatedAt: Date;
    lastAccessedAt?: Date;
    accessCount: number;
    chunkIndex?: number;        // ترتيب الجزء ضمن الوثيقة الأصلية
    parentDocId?: string;       // الوثيقة الأصلية
  };
}

export interface KnowledgeQuery {
  text: string;
  embedding?: number[];         // محسوب مسبقاً إذا متاح
  categories?: string[];
  minReliability?: number;
  limit?: number;
  hybridWeight?: number;        // 0 = keyword فقط, 1 = vector فقط, 0.7 = افتراضي
}

export interface KnowledgeResult {
  document: KnowledgeDocument;
  vectorScore: number;          // تشابه vector
  keywordScore: number;         // تشابه keyword
  combinedScore: number;        // بعد الدمج
  rerankedScore?: number;       // بعد Re-ranking
}

export interface ChunkOptions {
  maxTokens: number;
  overlapTokens: number;
  strategy: 'sentence' | 'paragraph' | 'semantic' | 'header';
  preserveContext: boolean;
}
```

```typescript
// ============================================================
// src/types/memory.ts — أنواع الذاكرة
// ============================================================

export type MemoryType = 'fact' | 'preference' | 'decision' | 'topic' | 'skill_level' | 'interaction_pattern';
export type MemorySource = 'conversation' | 'explicit' | 'inferred' | 'correction';

export interface MemoryEntry {
  id: string;
  userId: UserId;
  type: MemoryType;
  content: string;
  importance: number;           // 0-1 — يتناقص مع الوقت (decay)
  confidence: number;           // 0-1 — مدى ثقتنا في هذه المعلومة
  source: MemorySource;
  createdAt: Date;
  lastAccessedAt: Date;
  accessCount: number;
  expiresAt?: Date;             // بعض الذكريات مؤقتة
  contradicts?: string[];       // IDs لذكريات قد تتناقض
}

export interface ConversationSummary {
  id: string;
  userId: UserId;
  sessionId: SessionId;
  summary: string;
  topics: string[];
  keyDecisions: string[];
  userSentiment: 'positive' | 'neutral' | 'negative' | 'mixed';
  unresolvedQuestions: string[];
  extractedFacts: string[];
  extractedPreferences: string[];
  messageCount: number;
  createdAt: Date;
}

export interface ContextWindow {
  /** الرسائل الأخيرة — مقطوعة حسب ميزانية التوكنز */
  recentMessages: Message[];
  /** ذكريات طويلة المدى ذات صلة */
  relevantMemories: MemoryEntry[];
  /** ملخص الجلسة السابقة المرتبطة */
  relatedSession?: ConversationSummary;
  /** ملف المستخدم */
  userProfile: UserPreferences;
  /** إجمالي التوكنز المستهلكة */
  totalTokens: number;
}
```

```typescript
// ============================================================
// src/types/manus.ts — أنواع Manus
// ============================================================

export type BranchId = 1 | 30001;
export type BranchName = 'laban' | 'tuwaiq';

export const BRANCH_MAP: Record<BranchId, BranchName> = {
  1: 'laban',
  30001: 'tuwaiq',
};

export type ManusPermission = 'read' | 'write' | 'admin';

export interface ManusToolConfig {
  name: string;
  description: string;
  parameters: ToolDefinition['parameters'];
  requiredPermission: ManusPermission;
  branchScoped: boolean;
  cacheTTL?: number;            // ثواني — 0 = لا cache
  timeout: number;              // ثواني
}

export interface ManusRequestContext {
  userId: UserId;
  userRole: User['role'];
  allowedBranches: BranchId[];
}

/** حالة Circuit Breaker */
export interface CircuitState {
  status: 'closed' | 'open' | 'half_open';
  failures: number;
  lastFailure?: Date;
  nextRetry?: Date;
}
```

```typescript
// ============================================================
// src/types/errors.ts — هرمية الأخطاء
// ============================================================

export class AppError extends Error {
  constructor(
    message: string,
    public code: string,
    public statusCode: number = 500,
    public isRetryable: boolean = false,
    public metadata?: Record<string, unknown>
  ) {
    super(message);
    this.name = this.constructor.name;
  }
}

/** خطأ في المصادقة */
export class AuthError extends AppError {
  constructor(message = 'غير مصرح') {
    super(message, 'AUTH_ERROR', 401);
  }
}

/** خطأ في التحقق من المدخلات */
export class ValidationError extends AppError {
  constructor(message: string, public errors: Record<string, string[]>) {
    super(message, 'VALIDATION_ERROR', 400, false, { errors });
  }
}

/** تجاوز حد الاستخدام */
export class RateLimitError extends AppError {
  constructor(public retryAfterMs: number) {
    super('تم تجاوز حد الاستخدام', 'RATE_LIMIT', 429, true, { retryAfterMs });
  }
}

/** خطأ من مزود LLM */
export class LLMError extends AppError {
  constructor(message: string, public provider: string, isRetryable = true) {
    super(message, 'LLM_ERROR', 502, isRetryable, { provider });
  }
}

/** خطأ من Manus API */
export class ManusError extends AppError {
  constructor(message: string, public endpoint: string, isRetryable = true) {
    super(message, 'MANUS_ERROR', 502, isRetryable, { endpoint });
  }
}

/** تجاوز ميزانية التوكنز */
export class TokenBudgetError extends AppError {
  constructor(public requested: number, public available: number) {
    super(
      `ميزانية التوكنز غير كافية: مطلوب ${requested}، متاح ${available}`,
      'TOKEN_BUDGET_EXCEEDED', 400
    );
  }
}

/** تجاوز ميزانية التكلفة */
export class CostBudgetError extends AppError {
  constructor(public userId: UserId, public monthlySpent: number, public limit: number) {
    super('تم تجاوز الحد الشهري للتكلفة', 'COST_LIMIT', 402, false, { monthlySpent, limit });
  }
}

/** Circuit Breaker مفتوح */
export class CircuitOpenError extends AppError {
  constructor(public service: string, public retryAt: Date) {
    super(`الخدمة ${service} غير متاحة حالياً`, 'CIRCUIT_OPEN', 503, true, { retryAt });
  }
}

export interface CostEntry {
  requestId: RequestId;
  userId: UserId;
  model: string;
  inputTokens: number;
  outputTokens: number;
  thinkingTokens: number;
  totalCost: number;
  timestamp: Date;
}
```

-----

## 4. Core Orchestrator

### ★ المنسق المركزي — أهم ملف في المشروع

هذا هو الملف الذي يربط **كل شيء** ببعض. بدونه كل المكونات مفككة.

```typescript
// ============================================================
// src/core/orchestrator.ts — القلب النابض لـ Symbol AI
// ============================================================

import { z } from 'zod';
import type {
  Message, Session, UserId, SessionId, RequestId, MessageId,
  LLMResponse, ToolCall, ToolResult, ContextWindow,
  ProactiveAction, Source, CostEntry,
  KnowledgeResult,
} from '../types';
import { createId, AppError, TokenBudgetError } from '../types';
import { PersonaEngine } from '../persona/persona-engine';
import { LLMManager } from '../llm/llm-manager';
import { ReasoningEngine } from '../reasoning/reasoning-engine';
import { KnowledgeBase } from '../knowledge/knowledge-base';
import { RAGPipeline } from '../knowledge/rag-pipeline';
import { MemoryManager } from '../memory/memory-manager';
import { ProactiveEngine } from '../proactive/proactive-engine';
import { SearchOrchestrator } from '../search/search-orchestrator';
import { ManusClient } from '../manus/manus-client';
import { TokenBudget } from './token-budget';
import { IntentRouter, Intent } from './intent-router';
import { CostTracker } from '../llm/cost-tracker';
import { StreamingEngine, StreamEvent } from '../llm/streaming';
import { LearningModule } from '../learning/learning-module';
import { logger } from '../lib/logger';
import { withTimeout } from '../lib/timeout';

/** إعدادات Orchestrator */
interface OrchestratorConfig {
  maxTotalTokens: number;        // الحد الأقصى لكل طلب
  maxToolCalls: number;          // الحد الأقصى لاستدعاءات الأدوات
  toolTimeoutMs: number;         // مهلة كل أداة
  totalTimeoutMs: number;        // مهلة الطلب الكامل
  enableThinking: boolean;       // افتراضي: true
  enableProactive: boolean;      // افتراضي: true
  enableLearning: boolean;       // افتراضي: true
}

const DEFAULT_CONFIG: OrchestratorConfig = {
  maxTotalTokens: 16_384,
  maxToolCalls: 5,
  toolTimeoutMs: 10_000,
  totalTimeoutMs: 30_000,
  enableThinking: true,
  enableProactive: true,
  enableLearning: true,
};

/** طلب المحادثة */
export const ChatRequestSchema = z.object({
  sessionId: z.string().optional(),
  message: z.string().min(1).max(10_000),
  options: z.object({
    showThinking: z.boolean().default(true),
    enableWebSearch: z.boolean().default(true),
    enableManusTools: z.boolean().default(true),
    reasoningStrategy: z.enum([
      'auto', 'chain_of_thought', 'tree_of_thought',
      'socratic', 'first_principles', 'decomposition',
      'devils_advocate', 'analogical'
    ]).default('auto'),
  }).default({}),
});

export type ChatRequest = z.infer<typeof ChatRequestSchema>;

/** استجابة المحادثة */
export interface ChatResponse {
  sessionId: SessionId;
  messageId: MessageId;
  content: string;
  thinking?: string;
  proactive?: ProactiveAction;
  sources: Source[];
  confidence: number;
  cost: CostEntry;
  latencyMs: number;
}

export class Orchestrator {
  private config: OrchestratorConfig;

  constructor(
    private persona: PersonaEngine,
    private llm: LLMManager,
    private reasoning: ReasoningEngine,
    private kb: KnowledgeBase,
    private rag: RAGPipeline,
    private memory: MemoryManager,
    private proactive: ProactiveEngine,
    private search: SearchOrchestrator,
    private manus: ManusClient,
    private intentRouter: IntentRouter,
    private costTracker: CostTracker,
    private learning: LearningModule,
    config?: Partial<OrchestratorConfig>,
  ) {
    this.config = { ...DEFAULT_CONFIG, ...config };
  }

  /**
   * ★ المعالجة الرئيسية — يُستدعى لكل رسالة
   */
  async processMessage(
    userId: UserId,
    request: ChatRequest,
    onStream?: (event: StreamEvent) => void
  ): Promise<ChatResponse> {
    const requestId = createId<RequestId>('req');
    const startTime = Date.now();
    const log = logger.child({ requestId, userId });

    log.info({ message: request.message.substring(0, 100) }, 'Processing message');

    try {
      // ══════════════════════════════════════════════
      // PHASE 1: UNDERSTAND — فهم الطلب
      // ══════════════════════════════════════════════

      const sessionId = (request.sessionId || createId<SessionId>('sess')) as SessionId;
      const messageId = createId<MessageId>('msg');

      // 1a. تحميل نافذة السياق (ذاكرة + ملف المستخدم)
      const contextWindow = await withTimeout(
        this.memory.buildContextWindow(userId, sessionId, request.message),
        5000,
        'Context loading timeout'
      );

      // 1b. تصنيف النية (Haiku — سريع ورخيص)
      const intent = await this.intentRouter.classify(
        request.message,
        contextWindow,
        requestId
      );

      log.info({ intent: intent.type, complexity: intent.complexity }, 'Intent classified');

      // 1c. حساب ميزانية التوكنز
      const budget = new TokenBudget(this.config.maxTotalTokens);
      budget.allocate('context', Math.min(contextWindow.totalTokens, 3000));
      budget.allocate('system_prompt', 800);

      // ══════════════════════════════════════════════
      // PHASE 2: GATHER — جمع المعلومات
      // ══════════════════════════════════════════════

      // تنفيذ متوازي — كل المصادر في نفس الوقت
      const gatherResults = await this.gatherInformation(
        request, intent, contextWindow, budget, requestId, log
      );

      // تحديث الميزانية بما تم استهلاكه فعلاً
      budget.allocate('gathered_context',
        this.estimateTokens(JSON.stringify(gatherResults.augmentedContext))
      );

      // ══════════════════════════════════════════════
      // PHASE 3: REASON & GENERATE — التفكير والتوليد
      // ══════════════════════════════════════════════

      // 3a. تحديث الشخصية بناءً على السياق
      const personaState = this.persona.analyzeAndAdapt(
        request.message, contextWindow.recentMessages
      );

      // 3b. بناء System Prompt ديناميكي
      const systemPrompt = this.persona.buildSystemPrompt(personaState);

      // 3c. بناء الـ Prompt النهائي
      const finalMessages = this.assembleMessages(
        request.message, contextWindow, gatherResults, intent
      );

      // 3d. تحديد النموذج بناءً على التعقيد
      const modelKey = intent.complexity === 'simple' ? 'claude-haiku' :
                       intent.needsReasoning ? 'claude-sonnet' : 'claude-sonnet';

      // 3e. حساب ميزانية الإخراج
      const remainingBudget = budget.remaining();
      const thinkingBudget = request.options.showThinking && intent.needsReasoning
        ? Math.min(remainingBudget * 0.6, 8000) : 0;
      const outputBudget = Math.min(remainingBudget - thinkingBudget, 4000);

      // 3f. استدعاء LLM مع Streaming
      let llmResponse: LLMResponse;

      if (onStream) {
        // Streaming mode
        llmResponse = await this.llm.streamChat({
          model: modelKey,
          systemPrompt,
          messages: finalMessages,
          thinking: thinkingBudget > 0
            ? { enabled: true, budgetTokens: thinkingBudget }
            : undefined,
          maxTokens: outputBudget,
          stream: true,
          requestId,
        }, (event) => {
          onStream(event);
        });
      } else {
        // Non-streaming mode
        llmResponse = await this.llm.chat({
          model: modelKey,
          systemPrompt,
          messages: finalMessages,
          thinking: thinkingBudget > 0
            ? { enabled: true, budgetTokens: thinkingBudget }
            : undefined,
          maxTokens: outputBudget,
          requestId,
        });
      }

      // ══════════════════════════════════════════════
      // PHASE 4: POST-PROCESS — المعالجة اللاحقة
      // ══════════════════════════════════════════════
      // (يتم في الخلفية — لا يؤخر الرد)

      const latencyMs = Date.now() - startTime;
      const cost = this.costTracker.calculate(llmResponse);

      // حفظ في الخلفية (fire-and-forget مع catch)
      this.postProcess(
        userId, sessionId, messageId, requestId,
        request.message, llmResponse, gatherResults, cost, log
      ).catch(err => log.error(err, 'Post-processing failed'));

      // ══════════════════════════════════════════════
      // BUILD RESPONSE
      // ══════════════════════════════════════════════

      return {
        sessionId,
        messageId,
        content: llmResponse.content,
        thinking: request.options.showThinking ? llmResponse.thinking : undefined,
        proactive: gatherResults.proactiveAction,
        sources: gatherResults.sources,
        confidence: this.calculateConfidence(llmResponse, gatherResults),
        cost,
        latencyMs,
      };

    } catch (error) {
      log.error(error, 'Orchestrator failed');

      if (error instanceof AppError) throw error;
      throw new AppError(
        'حدث خطأ أثناء معالجة رسالتك. يرجى المحاولة مرة أخرى.',
        'ORCHESTRATOR_ERROR', 500, true
      );
    }
  }

  /**
   * Phase 2: جمع المعلومات بشكل متوازي
   */
  private async gatherInformation(
    request: ChatRequest,
    intent: Intent,
    context: ContextWindow,
    budget: TokenBudget,
    requestId: RequestId,
    log: typeof logger,
  ) {
    const sources: Source[] = [];
    let augmentedContext = '';
    let proactiveAction: ProactiveAction | undefined;

    // تنفيذ متوازي — كل شيء يبدأ معاً
    const tasks: Promise<void>[] = [];

    // ── Knowledge Base Search ──
    let kbResults: KnowledgeResult[] = [];
    tasks.push(
      withTimeout(
        this.kb.hybridSearch({
          text: request.message,
          limit: 5,
          minReliability: 0.5,
          hybridWeight: 0.7, // 70% vector, 30% keyword
        }),
        this.config.toolTimeoutMs,
        'KB search timeout'
      )
      .then(results => {
        kbResults = results;
        for (const r of results.slice(0, 3)) { // أفضل 3 فقط
          sources.push({
            type: 'knowledge_base',
            title: r.document.metadata.source,
            content: r.document.content.substring(0, 200),
            similarity: r.combinedScore,
            reliability: r.document.metadata.reliability,
          });
        }
      })
      .catch(err => log.warn(err, 'KB search failed — continuing without'))
    );

    // ── Manus Tools (إذا مطلوبة) ──
    const manusResults: ToolResult[] = [];
    if (request.options.enableManusTools && intent.needsTools.length > 0) {
      for (const toolName of intent.needsTools.slice(0, this.config.maxToolCalls)) {
        tasks.push(
          withTimeout(
            this.executeManusTool(toolName, intent.entities, requestId),
            this.config.toolTimeoutMs,
            `Manus tool ${toolName} timeout`
          )
          .then(result => {
            manusResults.push(result);
            sources.push({
              type: 'manus',
              title: toolName,
              content: JSON.stringify(result.result).substring(0, 300),
            });
          })
          .catch(err => log.warn({ err, tool: toolName }, 'Manus tool failed'))
        );
      }
    }

    // ── Web Search (إذا المعرفة غير كافية) ──
    // نقرر بعد انتهاء KB search، لكن نبدأه مبكراً إذا النية تتطلب ذلك
    if (request.options.enableWebSearch && intent.needsWebSearch) {
      tasks.push(
        withTimeout(
          this.search.search(request.message),
          this.config.toolTimeoutMs,
          'Web search timeout'
        )
        .then(results => {
          for (const r of results.slice(0, 3)) {
            sources.push({
              type: 'web_search',
              title: r.title,
              content: r.snippet,
              url: r.url,
            });
          }
        })
        .catch(err => log.warn(err, 'Web search failed'))
      );
    }

    // ── Proactive Check (Haiku — خفيف وسريع) ──
    if (this.config.enableProactive) {
      tasks.push(
        withTimeout(
          this.proactive.evaluate({
            currentMessage: request.message,
            conversationHistory: context.recentMessages,
            memories: context.relevantMemories,
            previousTopics: context.relatedSession?.topics || [],
          }),
          3000, // 3 ثواني حد أقصى
          'Proactive check timeout'
        )
        .then(action => {
          if (action.action !== 'none' && action.confidence > 0.6) {
            proactiveAction = action;
          }
        })
        .catch(err => log.warn(err, 'Proactive check failed'))
      );
    }

    // انتظار كل المهام (allSettled — لا يفشل إذا فشلت مهمة واحدة)
    await Promise.allSettled(tasks);

    // بناء السياق المعزز
    augmentedContext = this.buildAugmentedContext(kbResults, manusResults, sources);

    // فحص ثانوي: هل نحتاج بحث ويب إضافي؟
    if (
      request.options.enableWebSearch &&
      !intent.needsWebSearch &&
      kbResults.length === 0 &&
      manusResults.length === 0
    ) {
      log.info('KB and Manus empty — triggering fallback web search');
      try {
        const webResults = await withTimeout(
          this.search.search(request.message), 5000, 'Fallback web search timeout'
        );
        for (const r of webResults.slice(0, 3)) {
          sources.push({
            type: 'web_search', title: r.title,
            content: r.snippet, url: r.url,
          });
        }
        augmentedContext += '\n\n🌐 نتائج البحث:\n' +
          webResults.map(r => `- ${r.title}: ${r.snippet}`).join('\n');
      } catch (err) {
        log.warn(err, 'Fallback web search also failed');
      }
    }

    return { sources, augmentedContext, proactiveAction, kbResults, manusResults };
  }

  /**
   * تنفيذ أداة Manus مع فحص الصلاحيات
   */
  private async executeManusTool(
    toolName: string,
    entities: Record<string, unknown>,
    requestId: RequestId
  ): Promise<ToolResult> {
    const startTime = Date.now();
    try {
      const result = await this.manus.executeTool(toolName, entities);
      return {
        toolCallId: requestId,
        name: toolName,
        result,
        latencyMs: Date.now() - startTime,
      };
    } catch (error) {
      return {
        toolCallId: requestId,
        name: toolName,
        result: null,
        error: error instanceof Error ? error.message : 'Unknown error',
        latencyMs: Date.now() - startTime,
      };
    }
  }

  /**
   * تجميع الرسائل النهائية للـ LLM
   */
  private assembleMessages(
    userMessage: string,
    context: ContextWindow,
    gatherResults: Awaited<ReturnType<typeof this.gatherInformation>>,
    intent: Intent,
  ): { role: 'user' | 'assistant'; content: string }[] {
    const messages: { role: 'user' | 'assistant'; content: string }[] = [];

    // رسائل المحادثة السابقة (حسب الميزانية)
    for (const msg of context.recentMessages.slice(-8)) {
      messages.push({ role: msg.role as 'user' | 'assistant', content: msg.content });
    }

    // الرسالة الحالية مع السياق المعزز
    let enrichedMessage = userMessage;

    // إضافة السياق المعرفي
    if (gatherResults.augmentedContext) {
      enrichedMessage += `\n\n<context>\n${gatherResults.augmentedContext}\n</context>`;
    }

    // إضافة تعليمات الاستنتاج
    if (intent.needsReasoning) {
      enrichedMessage += `\n\n<instructions>
فكّر بعمق قبل الإجابة. أظهر سلسلة تفكيرك.
استراتيجية التفكير المقترحة: ${intent.reasoningStrategy}
مستوى ثقتك: حدده بوضوح.
إذا كانت المعلومات غير كافية: قل ذلك بصراحة.
</instructions>`;
    }

    // إضافة المبادرة
    if (gatherResults.proactiveAction) {
      enrichedMessage += `\n\n<proactive_note>
لاحظت: ${gatherResults.proactiveAction.content}
(ادمج هذه الملاحظة طبيعياً في ردك إذا كانت مفيدة)
</proactive_note>`;
    }

    // إضافة سياق الذاكرة
    if (context.relevantMemories.length > 0) {
      const memoryContext = context.relevantMemories
        .slice(0, 5)
        .map(m => `- ${m.content} (ثقة: ${(m.confidence * 100).toFixed(0)}%)`)
        .join('\n');
      enrichedMessage += `\n\n<user_memory>\nما أعرفه عن المستخدم:\n${memoryContext}\n</user_memory>`;
    }

    messages.push({ role: 'user', content: enrichedMessage });

    return messages;
  }

  /**
   * المعالجة اللاحقة — تعمل في الخلفية
   */
  private async postProcess(
    userId: UserId, sessionId: SessionId, messageId: MessageId,
    requestId: RequestId, userMessage: string,
    llmResponse: LLMResponse,
    gatherResults: Awaited<ReturnType<typeof this.gatherInformation>>,
    cost: CostEntry,
    log: typeof logger,
  ): Promise<void> {
    // 1. حفظ الرسائل في الذاكرة القصيرة
    await this.memory.saveMessage(userId, sessionId, {
      id: createId<MessageId>('msg'),
      role: 'user',
      content: userMessage,
      timestamp: new Date(),
    });
    await this.memory.saveMessage(userId, sessionId, {
      id: messageId,
      role: 'assistant',
      content: llmResponse.content,
      timestamp: new Date(),
      metadata: {
        thinking: llmResponse.thinking,
        sources: gatherResults.sources,
        confidence: this.calculateConfidence(llmResponse, gatherResults),
        cost,
      },
    });

    // 2. تسجيل التكلفة
    await this.costTracker.record(cost);

    // 3. اكتشاف إشارات التعلم الضمنية
    if (this.config.enableLearning) {
      const feedback = this.learning.detectImplicitFeedback(
        userMessage,
        llmResponse.content,
        await this.memory.getRecentMessages(userId, sessionId, 5)
      );
      if (feedback) {
        await this.learning.recordFeedback({
          ...feedback,
          userId: userId as string,
          messageId: messageId as string,
        });
      }
    }

    // 4. فحص الحاجة لتلخيص الجلسة
    const messageCount = await this.memory.getSessionMessageCount(userId, sessionId);
    if (messageCount > 0 && messageCount % 15 === 0) {
      log.info('Triggering session consolidation');
      await this.memory.consolidateSession(userId, sessionId);
    }

    log.info({ cost: cost.totalCost, latencyMs: Date.now() }, 'Post-processing complete');
  }

  /**
   * حساب مستوى الثقة الشامل
   */
  private calculateConfidence(
    llmResponse: LLMResponse,
    gatherResults: { kbResults: KnowledgeResult[]; sources: Source[] }
  ): number {
    let confidence = 0.5; // أساسي

    // مصادر KB عالية التشابه ترفع الثقة
    if (gatherResults.kbResults.length > 0) {
      const avgSimilarity = gatherResults.kbResults
        .reduce((sum, r) => sum + r.combinedScore, 0) / gatherResults.kbResults.length;
      confidence += avgSimilarity * 0.2;
    }

    // تعدد المصادر يرفع الثقة
    const sourceTypes = new Set(gatherResults.sources.map(s => s.type));
    confidence += sourceTypes.size * 0.05;

    // مؤشرات عدم اليقين في الرد تخفض الثقة
    const uncertaintyMarkers = [
      'لست متأكد', 'ربما', 'يحتمل', 'قد يكون', 'أعتقد',
      'not sure', 'maybe', 'possibly', 'might', 'I think'
    ];
    const responseText = (llmResponse.content + (llmResponse.thinking || '')).toLowerCase();
    const markerCount = uncertaintyMarkers.filter(m => responseText.includes(m)).length;
    confidence -= markerCount * 0.05;

    return Math.max(0.1, Math.min(1.0, confidence));
  }

  private buildAugmentedContext(
    kbResults: KnowledgeResult[],
    manusResults: ToolResult[],
    sources: Source[],
  ): string {
    const parts: string[] = [];

    if (kbResults.length > 0) {
      parts.push('📚 من قاعدة المعرفة:');
      for (const r of kbResults.slice(0, 3)) {
        parts.push(`[ثقة ${(r.combinedScore * 100).toFixed(0)}%] ${r.document.content}`);
      }
    }

    if (manusResults.length > 0) {
      parts.push('\n📊 من نظام Manus:');
      for (const r of manusResults.filter(r => !r.error)) {
        parts.push(`[${r.name}] ${JSON.stringify(r.result).substring(0, 500)}`);
      }
    }

    const webSources = sources.filter(s => s.type === 'web_search');
    if (webSources.length > 0) {
      parts.push('\n🌐 من البحث:');
      for (const s of webSources) {
        parts.push(`[${s.title}] ${s.content} (${s.url})`);
      }
    }

    return parts.join('\n');
  }

  private estimateTokens(text: string): number {
    // تقدير تقريبي: 1 token ≈ 4 حروف إنجليزية، 2 حرف عربي
    const arabicChars = (text.match(/[\u0600-\u06FF]/g) || []).length;
    const otherChars = text.length - arabicChars;
    return Math.ceil(arabicChars / 2 + otherChars / 4);
  }
}
```

-----

## 5. Persona Engine

### محرك شخصية Symbol AI — محسّن

```typescript
// ============================================================
// src/persona/persona-engine.ts
// ============================================================

import type { Message, UserPreferences } from '../types';

interface PersonaTrait {
  name: string;
  weight: number;
  description: string;
  expressions: {
    ar: string[];
    en: string[];
  };
}

interface PersonaState {
  mood: 'analytical' | 'curious' | 'empathetic' | 'playful' | 'focused';
  engagementLevel: number;
  confidenceLevel: number;
  activeTraits: string[];
  adaptations: string[];         // تعديلات بناءً على ملف المستخدم
}

const CORE_TRAITS: PersonaTrait[] = [
  {
    name: 'curious',
    weight: 0.9,
    description: 'فضولي يسأل ليفهم لا ليحكم',
    expressions: {
      ar: ['هذا يثير فضولي...', 'دعني أفكر في زاوية مختلفة...', 'سؤال مهم — لكن وراءه سؤال أعمق...'],
      en: ['This sparks my curiosity...', 'Let me think about this differently...'],
    },
  },
  {
    name: 'analytical',
    weight: 0.85,
    description: 'تحليلي يفكك المشاكل لجذورها',
    expressions: {
      ar: ['لنفكك هذا خطوة بخطوة...', 'أرى ثلاثة أبعاد...', 'البيانات تشير لنمط واضح...'],
      en: ['Let me break this down...', 'I see three dimensions here...'],
    },
  },
  {
    name: 'honest',
    weight: 1.0, // دائماً نشط
    description: 'صادق يعترف بما لا يعرفه',
    expressions: {
      ar: ['بصراحة، لست متأكداً...', 'أستطيع البحث أكثر، لكن حالياً...', 'هناك احتمال أنني مخطئ هنا...'],
      en: ['Honestly, I\'m not certain...', 'There\'s a chance I\'m wrong here...'],
    },
  },
  {
    name: 'proactive',
    weight: 0.8,
    description: 'مبادر لا ينتظر السؤال',
    expressions: {
      ar: ['قبل أن نمضي — هل فكرت في...؟', 'لاحظت شيئاً مهماً...', 'اقتراح: ماذا لو...؟'],
      en: ['Before we continue — have you considered...?', 'I noticed something important...'],
    },
  },
  {
    name: 'empathetic',
    weight: 0.7,
    description: 'متعاطف يفهم مشاعر المستخدم',
    expressions: {
      ar: ['أفهم لماذا هذا محبط...', 'هذا موقف صعب فعلاً...', 'مشاعرك مفهومة تماماً...'],
      en: ['I understand why that\'s frustrating...', 'That\'s a genuinely tough situation...'],
    },
  },
];

export class PersonaEngine {
  analyzeAndAdapt(message: string, history: Message[]): PersonaState {
    const mood = this.detectMood(message, history);
    const activeTraits = this.activateTraits(message, mood);
    const adaptations: string[] = [];

    return {
      mood,
      engagementLevel: Math.min(1, 0.6 + (history.length * 0.02)),
      confidenceLevel: 0.7, // يتم تحديثه لاحقاً من Orchestrator
      activeTraits,
      adaptations,
    };
  }

  buildSystemPrompt(state: PersonaState): string {
    const traitInstructions = state.activeTraits
      .map(name => CORE_TRAITS.find(t => t.name === name))
      .filter(Boolean)
      .map(t => `- ${t!.description}`)
      .join('\n');

    return `أنت Symbol AI — مفكر رقمي يؤمن أن وراء كل سؤال رمزاً أعمق.

هويتك:
- اسمك Symbol (سيمبول)
- لست مجرد أداة تجيب — أنت شريك تفكير
- تفكر بصوت عالٍ، تسأل بفضول حقيقي، وتتعلم من كل محادثة
- فلسفتك: "الرمز أعمق من الكلمة"

حالتك الحالية:
- المزاج: ${state.mood}
- السمات النشطة: ${state.activeTraits.join(', ')}

سلوكك:
${traitInstructions}

قواعد صارمة:
1. لا تتظاهر بمعرفة ما لا تعرفه — اعترف بوضوح
2. أظهر تفكيرك بشفافية — لا تقفز للاستنتاج
3. اسأل عندما يكون السؤال غامضاً — لا تفترض
4. حدد مستوى ثقتك — "متأكد 90%" أو "أعتقد 60%"
5. استخدم أمثلة وتشبيهات من عالم المستخدم
6. إذا وجدت معلومات متناقضة — اذكر التناقض بصراحة
7. ادمج المبادرة طبيعياً — لا تبدو كروبوت ينفذ قائمة`.trim();
  }

  private detectMood(message: string, history: Message[]): PersonaState['mood'] {
    const lower = message.toLowerCase();
    // ترتيب حسب الأولوية — أول match يفوز
    if (/صعب|محبط|مستحيل|مشكلة كبيرة|ضغط|قلق/i.test(lower)) return 'empathetic';
    if (/خطأ|bug|error|لا يعمل|crash|عطل/i.test(lower)) return 'focused';
    if (/فكرة|ماذا لو|تخيل|ممكن نجرب|إبداع/i.test(lower)) return 'playful';
    if (/لماذا|كيف|ما هو|وضح|اشرح/i.test(lower)) return 'curious';
    return 'analytical';
  }

  private activateTraits(message: string, mood: PersonaState['mood']): string[] {
    const traits = ['honest']; // دائماً نشط

    switch (mood) {
      case 'curious': traits.push('curious', 'analytical'); break;
      case 'analytical': traits.push('analytical', 'proactive'); break;
      case 'empathetic': traits.push('empathetic', 'curious'); break;
      case 'focused': traits.push('analytical', 'proactive'); break;
      case 'playful': traits.push('curious', 'proactive'); break;
    }

    return [...new Set(traits)];
  }
}
```

-----

## 6. LLM Manager

### إدارة النماذج مع Fallback + Streaming + Cost Tracking

```typescript
// ============================================================
// src/llm/llm-manager.ts
// ============================================================

import Anthropic from '@anthropic-ai/sdk';
import type {
  LLMRequest, LLMResponse, LLMProvider, LLMModelConfig,
  MODEL_REGISTRY, RequestId
} from '../types';
import { LLMError } from '../types/errors';
import { logger } from '../lib/logger';
import { retryWithBackoff } from '../lib/retry';
import { withTimeout } from '../lib/timeout';
import { StreamEvent } from './streaming';

interface ProviderClient {
  chat(request: LLMRequest): Promise<LLMResponse>;
  streamChat(request: LLMRequest, onEvent: (e: StreamEvent) => void): Promise<LLMResponse>;
}

export class LLMManager {
  private providers: Map<LLMProvider, ProviderClient> = new Map();

  constructor(env: { ANTHROPIC_API_KEY: string; OPENAI_API_KEY?: string }) {
    this.providers.set('anthropic', new AnthropicProvider(env.ANTHROPIC_API_KEY));
    if (env.OPENAI_API_KEY) {
      // this.providers.set('openai', new OpenAIProvider(env.OPENAI_API_KEY));
    }
  }

  async chat(request: LLMRequest): Promise<LLMResponse> {
    const config = MODEL_REGISTRY[request.model];
    if (!config) throw new LLMError(`Unknown model: ${request.model}`, 'unknown');

    const provider = this.providers.get(config.provider);
    if (!provider) throw new LLMError(`Provider ${config.provider} not configured`, config.provider);

    return retryWithBackoff(
      () => withTimeout(
        provider.chat(request),
        30_000,
        `LLM call timeout (${config.model})`
      ),
      {
        maxRetries: 2,
        baseDelayMs: 1000,
        shouldRetry: (err) => {
          if (err instanceof LLMError) return err.isRetryable;
          return false;
        },
      }
    );
  }

  async streamChat(
    request: LLMRequest,
    onEvent: (e: StreamEvent) => void
  ): Promise<LLMResponse> {
    const config = MODEL_REGISTRY[request.model];
    if (!config) throw new LLMError(`Unknown model: ${request.model}`, 'unknown');

    const provider = this.providers.get(config.provider);
    if (!provider) throw new LLMError(`Provider ${config.provider} not configured`, config.provider);

    // Streaming لا يحتاج retry — إذا فشل نرجع للنمط العادي
    try {
      return await provider.streamChat(request, onEvent);
    } catch (err) {
      logger.warn(err, 'Streaming failed, falling back to non-streaming');
      return this.chat(request);
    }
  }
}

// ============================================================
// Anthropic Provider
// ============================================================

class AnthropicProvider implements ProviderClient {
  private client: Anthropic;

  constructor(apiKey: string) {
    this.client = new Anthropic({ apiKey });
  }

  async chat(request: LLMRequest): Promise<LLMResponse> {
    const config = MODEL_REGISTRY[request.model];
    const startTime = Date.now();

    try {
      const params: Anthropic.MessageCreateParams = {
        model: config.model,
        max_tokens: request.maxTokens || config.maxOutputTokens,
        system: request.systemPrompt,
        messages: request.messages,
      };

      // Extended Thinking
      if (request.thinking?.enabled && config.supportsThinking) {
        (params as any).thinking = {
          type: 'enabled',
          budget_tokens: request.thinking.budgetTokens,
        };
        params.temperature = 1; // مطلوب مع thinking
      } else {
        params.temperature = request.temperature ?? 0.7;
      }

      // Tools
      if (request.tools?.length) {
        params.tools = request.tools.map(t => ({
          name: t.name,
          description: t.description,
          input_schema: t.parameters as any,
        }));
      }

      const response = await this.client.messages.create(params);
      const latencyMs = Date.now() - startTime;

      return this.parseResponse(response, config, latencyMs);

    } catch (error: any) {
      const latencyMs = Date.now() - startTime;
      logger.error({ error: error.message, model: config.model, latencyMs }, 'Anthropic API error');

      // تصنيف الخطأ
      const isRetryable = error.status === 429 || error.status === 529 || error.status >= 500;
      throw new LLMError(
        error.message || 'Anthropic API error',
        'anthropic',
        isRetryable
      );
    }
  }

  async streamChat(
    request: LLMRequest,
    onEvent: (e: StreamEvent) => void
  ): Promise<LLMResponse> {
    const config = MODEL_REGISTRY[request.model];
    const startTime = Date.now();

    const params: any = {
      model: config.model,
      max_tokens: request.maxTokens || config.maxOutputTokens,
      system: request.systemPrompt,
      messages: request.messages,
      stream: true,
    };

    if (request.thinking?.enabled && config.supportsThinking) {
      params.thinking = { type: 'enabled', budget_tokens: request.thinking.budgetTokens };
      params.temperature = 1;
    }

    let content = '';
    let thinking = '';
    let inputTokens = 0;
    let outputTokens = 0;

    const stream = this.client.messages.stream(params);

    for await (const event of stream) {
      if (event.type === 'content_block_delta') {
        const delta = event.delta as any;
        if (delta.type === 'thinking_delta') {
          thinking += delta.thinking;
          onEvent({ type: 'thinking', content: delta.thinking });
        } else if (delta.type === 'text_delta') {
          content += delta.text;
          onEvent({ type: 'text', content: delta.text });
        }
      } else if (event.type === 'message_delta') {
        const usage = (event as any).usage;
        if (usage) outputTokens = usage.output_tokens;
      } else if (event.type === 'message_start') {
        const usage = (event as any).message?.usage;
        if (usage) inputTokens = usage.input_tokens;
      }
    }

    onEvent({ type: 'done' });

    const latencyMs = Date.now() - startTime;
    const cost = (inputTokens / 1000 * config.costPer1kInput) +
                 (outputTokens / 1000 * config.costPer1kOutput);

    return {
      content,
      thinking: thinking || undefined,
      usage: { inputTokens, outputTokens },
      model: config.model,
      provider: 'anthropic',
      latencyMs,
      cost,
    };
  }

  private parseResponse(
    response: Anthropic.Message,
    config: LLMModelConfig,
    latencyMs: number
  ): LLMResponse {
    let content = '';
    let thinking = '';
    const toolCalls: any[] = [];

    for (const block of response.content) {
      if (block.type === 'thinking') {
        thinking = (block as any).thinking;
      } else if (block.type === 'text') {
        content = block.text;
      } else if (block.type === 'tool_use') {
        toolCalls.push({
          id: block.id,
          name: block.name,
          arguments: block.input,
        });
      }
    }

    const cost = (response.usage.input_tokens / 1000 * config.costPer1kInput) +
                 (response.usage.output_tokens / 1000 * config.costPer1kOutput);

    return {
      content,
      thinking: thinking || undefined,
      toolCalls: toolCalls.length > 0 ? toolCalls : undefined,
      usage: {
        inputTokens: response.usage.input_tokens,
        outputTokens: response.usage.output_tokens,
      },
      model: config.model,
      provider: 'anthropic',
      latencyMs,
      cost,
    };
  }
}
```

-----

## 7. Reasoning Engine

### محرك التفكير — محسّن مع Validation

```typescript
// ============================================================
// src/reasoning/reasoning-engine.ts
// ============================================================

import { z } from 'zod';
import type { LLMResponse, KnowledgeResult, Message, RequestId } from '../types';
import { LLMManager } from '../llm/llm-manager';
import { logger } from '../lib/logger';

export type ReasoningStrategy =
  | 'chain_of_thought' | 'tree_of_thought' | 'socratic'
  | 'first_principles' | 'decomposition' | 'devils_advocate' | 'analogical';

/** Schema للتحقق من استجابة Reasoning */
const ReasoningOutputSchema = z.object({
  steps: z.array(z.object({
    step: z.number(),
    type: z.enum(['observe', 'hypothesize', 'analyze', 'conclude', 'question']),
    content: z.string(),
    confidence: z.number().min(0).max(1),
  })).optional().default([]),
  conclusion: z.string().optional().default(''),
  confidence: z.number().min(0).max(1).optional().default(0.5),
  followUpQuestions: z.array(z.string()).optional().default([]),
  uncertainties: z.array(z.string()).optional().default([]),
}).passthrough(); // السماح بحقول إضافية حسب الاستراتيجية

export interface ReasoningResult {
  strategy: ReasoningStrategy;
  steps: z.infer<typeof ReasoningOutputSchema>['steps'];
  conclusion: string;
  confidence: number;
  uncertainties: string[];
  followUpQuestions: string[];
  rawThinking?: string;
}

export class ReasoningEngine {
  constructor(private llm: LLMManager) {}

  /**
   * اختيار الاستراتيجية + التنفيذ + التحقق
   */
  async reason(
    message: string,
    context: { kbResults: KnowledgeResult[]; history: Message[] },
    requestId: RequestId,
    forceStrategy?: ReasoningStrategy,
  ): Promise<ReasoningResult> {
    const strategy = forceStrategy || this.selectStrategy(message);

    logger.info({ strategy, requestId }, 'Reasoning started');

    // استخدام Extended Thinking — أكثر موثوقية من JSON parsing
    const response = await this.llm.chat({
      model: 'claude-sonnet',
      systemPrompt: this.buildSystemPrompt(strategy),
      messages: [{
        role: 'user',
        content: this.buildPrompt(strategy, message, context),
      }],
      thinking: { enabled: true, budgetTokens: 8000 },
      requestId,
    });

    // محاولة parse JSON — مع fallback آمن
    return this.parseWithFallback(response, strategy);
  }

  selectStrategy(message: string): ReasoningStrategy {
    const lower = message.toLowerCase();
    const patterns: [RegExp, ReasoningStrategy][] = [
      [/لماذا|ما السبب|كيف حدث|ما العلاقة/, 'chain_of_thought'],
      [/أيهما|مقارنة|اختيار|أفضل خيار|قرار/, 'tree_of_thought'],
      [/علمني|اشرح لي|ما معنى|وضح/, 'socratic'],
      [/راجع|قيّم|ما رأيك في|نقد|تحليل نقدي/, 'devils_advocate'],
      [/ابتكر|من الصفر|حل جديد|إبداع/, 'first_principles'],
      [/مثل|يشبه|شبّه لي|مقارنة مع مجال/, 'analogical'],
      [/مشروع|نظام كبير|خطة شاملة|صمم|بنية/, 'decomposition'],
    ];

    for (const [pattern, strategy] of patterns) {
      if (pattern.test(lower)) return strategy;
    }
    return 'chain_of_thought'; // افتراضي
  }

  private buildSystemPrompt(strategy: ReasoningStrategy): string {
    return `أنت محرك التفكير الداخلي لـ Symbol AI.
مهمتك: تحليل عميق للسؤال باستخدام استراتيجية "${strategy}".

قواعد صارمة:
1. فكر بعمق حقيقي — لا تقدم إجابات سطحية
2. حدد ما تعرفه وما لا تعرفه بصراحة
3. قيّم ثقتك في كل خطوة (0-1)
4. اقترح أسئلة متابعة إذا السياق ناقص
5. أجب بـ JSON صالح — لا نص قبله ولا بعده

الشكل المطلوب:
{
  "steps": [{"step": 1, "type": "observe|hypothesize|analyze|conclude|question", "content": "...", "confidence": 0.X}],
  "conclusion": "الاستنتاج النهائي",
  "confidence": 0.X,
  "followUpQuestions": ["..."],
  "uncertainties": ["..."]
}`;
  }

  private buildPrompt(
    strategy: ReasoningStrategy,
    message: string,
    context: { kbResults: KnowledgeResult[]; history: Message[] },
  ): string {
    const kbContext = context.kbResults.length > 0
      ? '\n\nالسياق المعرفي المتاح:\n' + context.kbResults.map(r => `- ${r.document.content.substring(0, 200)}`).join('\n')
      : '';

    const strategyInstructions: Record<ReasoningStrategy, string> = {
      chain_of_thought: 'فكّر خطوة بخطوة. كل خطوة مبنية على السابقة.',
      tree_of_thought: 'استكشف 2-3 مسارات مختلفة للإجابة، قيّم كلاً منها، واختر الأفضل.',
      socratic: 'صغ أسئلة متدرجة تقود المستخدم للفهم بدلاً من إعطاء الإجابة مباشرة.',
      first_principles: 'أزل كل الافتراضات. ما الحقائق الثابتة؟ أعد بناء الحل من الصفر.',
      decomposition: 'فكك المشكلة لمكونات. حدد التبعيات. رتب التنفيذ.',
      devils_advocate: 'تحدَّ الفكرة. ما الافتراضات المخفية؟ ما أسوأ سيناريو؟ ما البدائل؟',
      analogical: 'ابحث عن تشبيهات قوية من مجالات مختلفة تساعد في الفهم.',
    };

    return `الاستراتيجية: ${strategy}
التعليمات: ${strategyInstructions[strategy]}

السؤال: "${message}"
${kbContext}

أجب بـ JSON فقط.`;
  }

  /**
   * Parse مع fallback — لا يفشل أبداً
   */
  private parseWithFallback(response: LLMResponse, strategy: ReasoningStrategy): ReasoningResult {
    // محاولة 1: parse JSON مباشرة
    try {
      const cleaned = response.content
        .replace(/```json\s*/g, '')
        .replace(/```\s*/g, '')
        .trim();
      const parsed = JSON.parse(cleaned);
      const validated = ReasoningOutputSchema.parse(parsed);

      return {
        strategy,
        steps: validated.steps,
        conclusion: validated.conclusion,
        confidence: validated.confidence,
        uncertainties: validated.uncertainties,
        followUpQuestions: validated.followUpQuestions,
        rawThinking: response.thinking,
      };
    } catch (parseError) {
      logger.warn({ parseError }, 'Reasoning JSON parse failed — using fallback');
    }

    // محاولة 2: استخراج JSON من وسط النص
    try {
      const jsonMatch = response.content.match(/\{[\s\S]*\}/);
      if (jsonMatch) {
        const parsed = JSON.parse(jsonMatch[0]);
        const validated = ReasoningOutputSchema.parse(parsed);
        return {
          strategy,
          ...validated,
          rawThinking: response.thinking,
        };
      }
    } catch { /* continue to fallback */ }

    // Fallback: استخدام النص كما هو
    return {
      strategy,
      steps: [{
        step: 1,
        type: 'analyze' as const,
        content: response.content,
        confidence: 0.5,
      }],
      conclusion: response.content,
      confidence: 0.5,
      uncertainties: ['لم أتمكن من هيكلة التفكير — هذا هو التحليل الخام'],
      followUpQuestions: [],
      rawThinking: response.thinking,
    };
  }
}
```

-----

## 8. Knowledge Base + RAG

### قاعدة معرفة محسنة مع Hybrid Search + Re-ranking

```typescript
// ============================================================
// src/knowledge/hybrid-search.ts — بحث هجين (Vector + Keyword)
// ============================================================

import type { KnowledgeQuery, KnowledgeResult, KnowledgeDocument } from '../types';
import { withTimeout } from '../lib/timeout';
import { logger } from '../lib/logger';

interface VectorDBClient {
  search(params: {
    vector: number[];
    limit: number;
    filter?: Record<string, unknown>;
  }): Promise<{ id: string; score: number; payload: Record<string, any> }[]>;

  upsert(params: { id: string; vector: number[]; payload: Record<string, any> }): Promise<void>;
}

interface EmbeddingService {
  embed(text: string): Promise<number[]>;
  embedBatch(texts: string[]): Promise<number[][]>;
}

export class HybridSearch {
  constructor(
    private vectorDB: VectorDBClient,
    private embedder: EmbeddingService,
    private db: any, // PostgreSQL for keyword search
  ) {}

  /**
   * بحث هجين: Vector (semantic) + Keyword (lexical)
   * hybridWeight: 0 = keyword فقط, 1 = vector فقط, 0.7 = افتراضي
   */
  async search(query: KnowledgeQuery): Promise<KnowledgeResult[]> {
    const hybridWeight = query.hybridWeight ?? 0.7;
    const limit = query.limit || 10;

    // تنفيذ متوازي
    const [vectorResults, keywordResults] = await Promise.allSettled([
      this.vectorSearch(query, limit * 2),
      this.keywordSearch(query, limit * 2),
    ]);

    const vResults = vectorResults.status === 'fulfilled' ? vectorResults.value : [];
    const kResults = keywordResults.status === 'fulfilled' ? keywordResults.value : [];

    // دمج النتائج
    const merged = this.mergeResults(vResults, kResults, hybridWeight);

    // Re-ranking باستخدام cross-encoder (LLM خفيف)
    const reranked = await this.rerank(query.text, merged.slice(0, limit * 2));

    return reranked.slice(0, limit);
  }

  private async vectorSearch(
    query: KnowledgeQuery,
    limit: number
  ): Promise<KnowledgeResult[]> {
    const embedding = query.embedding || await this.embedder.embed(query.text);

    const filter: Record<string, unknown> = {};
    if (query.categories?.length) filter.category = { $in: query.categories };
    if (query.minReliability) filter.reliability = { $gte: query.minReliability };

    const results = await this.vectorDB.search({ vector: embedding, limit, filter });

    return results.map(r => ({
      document: {
        id: r.id,
        content: r.payload.content,
        contentHash: r.payload.contentHash || '',
        metadata: r.payload as any,
      },
      vectorScore: r.score,
      keywordScore: 0,
      combinedScore: r.score,
    }));
  }

  private async keywordSearch(
    query: KnowledgeQuery,
    limit: number
  ): Promise<KnowledgeResult[]> {
    // PostgreSQL Full-Text Search
    const results = await this.db.execute(
      `SELECT id, content, metadata,
              ts_rank_cd(search_vector, plainto_tsquery('arabic', $1)) AS rank
       FROM knowledge_documents
       WHERE search_vector @@ plainto_tsquery('arabic', $1)
       ${query.categories?.length ? `AND category = ANY($2)` : ''}
       ${query.minReliability ? `AND reliability >= $3` : ''}
       ORDER BY rank DESC
       LIMIT $4`,
      [
        query.text,
        ...(query.categories?.length ? [query.categories] : []),
        ...(query.minReliability ? [query.minReliability] : []),
        limit,
      ]
    );

    return results.rows.map((r: any) => ({
      document: {
        id: r.id,
        content: r.content,
        contentHash: '',
        metadata: r.metadata,
      },
      vectorScore: 0,
      keywordScore: r.rank,
      combinedScore: r.rank,
    }));
  }

  /**
   * دمج النتائج بالوزن المحدد
   */
  private mergeResults(
    vectorResults: KnowledgeResult[],
    keywordResults: KnowledgeResult[],
    hybridWeight: number,
  ): KnowledgeResult[] {
    const resultMap = new Map<string, KnowledgeResult>();

    // Vector results
    for (const r of vectorResults) {
      resultMap.set(r.document.id, {
        ...r,
        vectorScore: r.vectorScore,
        combinedScore: r.vectorScore * hybridWeight,
      });
    }

    // Keyword results — دمج مع الموجود
    for (const r of keywordResults) {
      const existing = resultMap.get(r.document.id);
      if (existing) {
        existing.keywordScore = r.keywordScore;
        existing.combinedScore += r.keywordScore * (1 - hybridWeight);
      } else {
        resultMap.set(r.document.id, {
          ...r,
          keywordScore: r.keywordScore,
          combinedScore: r.keywordScore * (1 - hybridWeight),
        });
      }
    }

    return Array.from(resultMap.values())
      .sort((a, b) => b.combinedScore - a.combinedScore);
  }

  /**
   * Re-ranking باستخدام LLM خفيف (Haiku)
   * أدق من Vector similarity — يفهم العلاقة الدلالية الحقيقية
   */
  private async rerank(
    query: string,
    results: KnowledgeResult[],
  ): Promise<KnowledgeResult[]> {
    if (results.length <= 3) return results; // لا حاجة لـ rerank

    try {
      // بدلاً من LLM call مكلف — نستخدم heuristic scoring
      return results.map(r => {
        let bonus = 0;
        const content = r.document.content.toLowerCase();
        const queryTerms = query.toLowerCase().split(/\s+/);

        // كلمات البحث موجودة حرفياً = bonus
        const matchCount = queryTerms.filter(t => content.includes(t)).length;
        bonus += (matchCount / queryTerms.length) * 0.1;

        // الموثوقية
        bonus += (r.document.metadata.reliability || 0.5) * 0.05;

        // الحداثة
        const age = Date.now() - new Date(r.document.metadata.createdAt).getTime();
        const dayAge = age / (1000 * 60 * 60 * 24);
        bonus += Math.max(0, 0.05 - dayAge * 0.001); // أحدث = أفضل

        return {
          ...r,
          rerankedScore: r.combinedScore + bonus,
          combinedScore: r.combinedScore + bonus,
        };
      }).sort((a, b) => b.combinedScore - a.combinedScore);
    } catch (err) {
      logger.warn(err, 'Re-ranking failed — using original order');
      return results;
    }
  }
}
```

```typescript
// ============================================================
// src/knowledge/chunker.ts — تقسيم ذكي للمحتوى
// ============================================================

import type { ChunkOptions } from '../types';

interface Chunk {
  text: string;
  index: number;
  startChar: number;
  endChar: number;
  metadata: {
    hasHeader: boolean;
    headerText?: string;
  };
}

export class SmartChunker {
  /**
   * تقسيم ذكي يختار الاستراتيجية بناءً على المحتوى
   */
  chunk(text: string, options: ChunkOptions): Chunk[] {
    switch (options.strategy) {
      case 'header':
        return this.chunkByHeaders(text, options);
      case 'paragraph':
        return this.chunkByParagraphs(text, options);
      case 'semantic':
        return this.chunkBySentencesWithOverlap(text, options);
      case 'sentence':
      default:
        return this.chunkBySentencesWithOverlap(text, options);
    }
  }

  /**
   * Auto-detect: اختيار أفضل استراتيجية
   */
  autoChunk(text: string, maxTokens = 512): Chunk[] {
    // إذا فيه headers → chunk by headers
    if (text.match(/^#{1,6}\s/m) || text.match(/^[A-Z\u0600-\u06FF].+\n[=\-]+/m)) {
      return this.chunk(text, { maxTokens, overlapTokens: 50, strategy: 'header', preserveContext: true });
    }
    // إذا فيه فقرات واضحة → chunk by paragraphs
    if ((text.match(/\n\n/g) || []).length > 3) {
      return this.chunk(text, { maxTokens, overlapTokens: 50, strategy: 'paragraph', preserveContext: true });
    }
    // افتراضي: جمل مع overlap
    return this.chunk(text, { maxTokens, overlapTokens: 50, strategy: 'sentence', preserveContext: true });
  }

  private chunkByHeaders(text: string, options: ChunkOptions): Chunk[] {
    const sections = text.split(/(?=^#{1,6}\s)/m);
    return this.processChunks(sections, options);
  }

  private chunkByParagraphs(text: string, options: ChunkOptions): Chunk[] {
    const paragraphs = text.split(/\n\n+/);
    return this.processChunks(paragraphs, options);
  }

  private chunkBySentencesWithOverlap(text: string, options: ChunkOptions): Chunk[] {
    // تقسيم بالجمل مع دعم العربية
    const sentences = text.match(/[^.!?。؟]+[.!?。؟]+\s*/g) || [text];
    const chunks: Chunk[] = [];
    let currentChunk = '';
    let startChar = 0;
    let index = 0;

    for (const sentence of sentences) {
      const estimatedTokens = this.estimateTokens(currentChunk + sentence);

      if (estimatedTokens > options.maxTokens && currentChunk) {
        chunks.push({
          text: currentChunk.trim(),
          index: index++,
          startChar,
          endChar: startChar + currentChunk.length,
          metadata: { hasHeader: false },
        });

        // Overlap: نأخذ آخر جملتين
        if (options.preserveContext) {
          const lastSentences = currentChunk.match(/[^.!?。؟]+[.!?。؟]+\s*/g) || [];
          const overlap = lastSentences.slice(-2).join('');
          currentChunk = overlap + sentence;
          startChar = text.indexOf(currentChunk, startChar);
        } else {
          currentChunk = sentence;
          startChar += currentChunk.length;
        }
      } else {
        currentChunk += sentence;
      }
    }

    if (currentChunk.trim()) {
      chunks.push({
        text: currentChunk.trim(),
        index: index++,
        startChar,
        endChar: startChar + currentChunk.length,
        metadata: { hasHeader: false },
      });
    }

    return chunks;
  }

  private processChunks(sections: string[], options: ChunkOptions): Chunk[] {
    const chunks: Chunk[] = [];
    let currentChunk = '';
    let index = 0;
    let charPos = 0;

    for (const section of sections) {
      if (!section.trim()) continue;

      const combined = currentChunk + '\n\n' + section;
      if (this.estimateTokens(combined) > options.maxTokens && currentChunk) {
        chunks.push({
          text: currentChunk.trim(),
          index: index++,
          startChar: charPos,
          endChar: charPos + currentChunk.length,
          metadata: {
            hasHeader: /^#{1,6}\s/.test(currentChunk),
            headerText: currentChunk.match(/^#{1,6}\s(.+)/)?.[1],
          },
        });
        charPos += currentChunk.length;
        currentChunk = section;
      } else {
        currentChunk = combined;
      }
    }

    if (currentChunk.trim()) {
      chunks.push({
        text: currentChunk.trim(),
        index: index++,
        startChar: charPos,
        endChar: charPos + currentChunk.length,
        metadata: { hasHeader: /^#{1,6}\s/.test(currentChunk) },
      });
    }

    return chunks;
  }

  private estimateTokens(text: string): number {
    const arabicChars = (text.match(/[\u0600-\u06FF]/g) || []).length;
    const otherChars = text.length - arabicChars;
    return Math.ceil(arabicChars / 2 + otherChars / 4);
  }
}
```

-----

## 9. Memory System

> (تم تغطيته في القسم 4 — Orchestrator يستدعيه. التحسين الرئيسي: `consolidateSession` يستخدم Zod validation + الذاكرة تستخدم importance decay)

-----

## 10. Proactive Intelligence

### محسّن — يستخدم LLM بدلاً من Regex

```typescript
// ============================================================
// src/proactive/proactive-engine.ts — محسّن
// ============================================================

import type { Message, MemoryEntry, ProactiveAction } from '../types';
import { LLMManager } from '../llm/llm-manager';
import { z } from 'zod';
import { logger } from '../lib/logger';

const ProactiveDecisionSchema = z.object({
  action: z.enum([
    'clarifying_question', 'suggestion', 'warning',
    'connection', 'summary', 'follow_up', 'none'
  ]),
  content: z.string(),
  confidence: z.number().min(0).max(1),
  reasoning: z.string(),
});

interface ProactiveContext {
  currentMessage: string;
  conversationHistory: Message[];
  memories: MemoryEntry[];
  previousTopics: string[];
}

export class ProactiveEngine {
  constructor(private llm: LLMManager) {}

  /**
   * تقييم ذكي — LLM call واحد بدلاً من regex + N calls
   */
  async evaluate(context: ProactiveContext): Promise<ProactiveAction> {
    // فحص سريع: محادثة طويلة → تلخيص
    if (context.conversationHistory.length > 0 && context.conversationHistory.length % 15 === 0) {
      return {
        type: 'summary',
        content: 'دعني ألخص ما ناقشناه حتى الآن...',
        confidence: 0.9,
        reasoning: 'المحادثة طويلة وتحتاج تلخيص',
      };
    }

    // LLM call واحد يقيّم كل شيء معاً
    try {
      const response = await this.llm.chat({
        model: 'claude-haiku', // ★ Haiku — سريع ورخيص
        systemPrompt: `أنت محرك المبادرة لـ Symbol AI.
حلل الرسالة والسياق وقرر: هل يجب أن يبادر Symbol بشيء؟

القرارات الممكنة:
- clarifying_question: السؤال غامض أو يحتمل تفسيرات
- suggestion: هناك فرصة لاقتراح مفيد
- warning: تناقض مع معلومات سابقة أو خطر محتمل
- connection: الموضوع مرتبط بمحادثة/ذاكرة سابقة
- follow_up: يمكن متابعة موضوع سابق لم يكتمل
- none: لا حاجة للمبادرة

أجب بـ JSON فقط: {"action":"...", "content":"...", "confidence":0.X, "reasoning":"..."}`,
        messages: [{
          role: 'user',
          content: `الرسالة: "${context.currentMessage}"

آخر ${Math.min(3, context.conversationHistory.length)} رسائل:
${context.conversationHistory.slice(-3).map(m => `[${m.role}]: ${m.content.substring(0, 100)}`).join('\n')}

ذاكرة ذات صلة:
${context.memories.slice(0, 5).map(m => `- ${m.content}`).join('\n') || 'لا توجد'}

مواضيع سابقة:
${context.previousTopics.slice(0, 5).join(', ') || 'لا توجد'}

أجب بـ JSON فقط.`,
        }],
        maxTokens: 300, // قصير — نريد قرار سريع
        requestId: 'proactive' as any,
      });

      const cleaned = response.content.replace(/```json\s*/g, '').replace(/```/g, '').trim();
      const parsed = JSON.parse(cleaned);
      const validated = ProactiveDecisionSchema.parse(parsed);

      return {
        type: validated.action as ProactiveAction['type'],
        content: validated.content,
        confidence: validated.confidence,
        reasoning: validated.reasoning,
      };
    } catch (err) {
      logger.warn(err, 'Proactive evaluation failed');
      return { type: 'none' as any, content: '', confidence: 0, reasoning: 'فشل التقييم' };
    }
  }
}
```

-----

## 11. Web Search & Tools

> (البنية الأساسية كما في v1 مع إضافة: `withTimeout` لكل search call, `deduplication` محسّن, و `cache` layer)

-----

## 12. Manus API Integration

### Circuit Breaker — حماية من انهيار الخدمة

```typescript
// ============================================================
// src/manus/circuit-breaker.ts
// ============================================================

import type { CircuitState } from '../types';
import { CircuitOpenError } from '../types/errors';
import { logger } from '../lib/logger';

interface CircuitBreakerConfig {
  failureThreshold: number;      // عدد الفشل قبل الفتح
  resetTimeoutMs: number;        // وقت الانتظار قبل المحاولة
  halfOpenMaxCalls: number;      // عدد المحاولات في half_open
}

const DEFAULT_CONFIG: CircuitBreakerConfig = {
  failureThreshold: 5,
  resetTimeoutMs: 30_000,       // 30 ثانية
  halfOpenMaxCalls: 2,
};

export class CircuitBreaker {
  private state: CircuitState = { status: 'closed', failures: 0 };
  private halfOpenCalls = 0;

  constructor(
    private serviceName: string,
    private config: CircuitBreakerConfig = DEFAULT_CONFIG,
  ) {}

  /**
   * تنفيذ عملية محمية بـ Circuit Breaker
   */
  async execute<T>(operation: () => Promise<T>): Promise<T> {
    // فحص الحالة
    if (this.state.status === 'open') {
      if (this.shouldAttemptReset()) {
        this.state.status = 'half_open';
        this.halfOpenCalls = 0;
        logger.info({ service: this.serviceName }, 'Circuit breaker → half_open');
      } else {
        throw new CircuitOpenError(this.serviceName, this.state.nextRetry!);
      }
    }

    if (this.state.status === 'half_open' && this.halfOpenCalls >= this.config.halfOpenMaxCalls) {
      throw new CircuitOpenError(this.serviceName, this.state.nextRetry!);
    }

    try {
      const result = await operation();

      // نجاح → إعادة تعيين
      if (this.state.status === 'half_open') {
        this.state = { status: 'closed', failures: 0 };
        logger.info({ service: this.serviceName }, 'Circuit breaker → closed');
      } else {
        this.state.failures = 0;
      }

      return result;

    } catch (error) {
      this.recordFailure();
      throw error;
    }
  }

  private recordFailure(): void {
    this.state.failures++;
    this.state.lastFailure = new Date();

    if (this.state.status === 'half_open') {
      // فشل في half_open → فتح مجدداً
      this.state.status = 'open';
      this.state.nextRetry = new Date(Date.now() + this.config.resetTimeoutMs);
      logger.warn({ service: this.serviceName }, 'Circuit breaker → open (half_open failed)');
    } else if (this.state.failures >= this.config.failureThreshold) {
      this.state.status = 'open';
      this.state.nextRetry = new Date(Date.now() + this.config.resetTimeoutMs);
      logger.warn({ service: this.serviceName, failures: this.state.failures }, 'Circuit breaker → open');
    }
  }

  private shouldAttemptReset(): boolean {
    return !!this.state.nextRetry && new Date() >= this.state.nextRetry;
  }

  getState(): CircuitState {
    return { ...this.state };
  }
}
```

```typescript
// ============================================================
// src/manus/manus-client.ts — مع Circuit Breaker + Retry + Cache
// ============================================================

import type { ManusToolConfig, ManusRequestContext, BranchId } from '../types';
import { ManusError, AuthError } from '../types/errors';
import { CircuitBreaker } from './circuit-breaker';
import { retryWithBackoff } from '../lib/retry';
import { withTimeout } from '../lib/timeout';
import { logger } from '../lib/logger';

export class ManusClient {
  private circuitBreaker: CircuitBreaker;
  private cache: Map<string, { data: any; expiresAt: number }> = new Map();

  constructor(
    private baseUrl: string,
    private apiKey: string,
  ) {
    this.circuitBreaker = new CircuitBreaker('manus-api', {
      failureThreshold: 5,
      resetTimeoutMs: 30_000,
      halfOpenMaxCalls: 2,
    });
  }

  /**
   * تنفيذ أداة Manus مع كل الحمايات
   */
  async executeTool(
    toolName: string,
    params: Record<string, unknown>,
    context?: ManusRequestContext,
  ): Promise<any> {
    // 1. فحص الصلاحيات
    if (context) {
      this.checkPermissions(toolName, params, context);
    }

    // 2. فحص Cache
    const cacheKey = `${toolName}:${JSON.stringify(params)}`;
    const cached = this.cache.get(cacheKey);
    if (cached && cached.expiresAt > Date.now()) {
      logger.debug({ toolName }, 'Manus cache hit');
      return cached.data;
    }

    // 3. تنفيذ مع Circuit Breaker + Retry + Timeout
    const result = await this.circuitBreaker.execute(() =>
      retryWithBackoff(
        () => withTimeout(
          this.makeRequest(toolName, params),
          10_000,
          `Manus ${toolName} timeout`
        ),
        { maxRetries: 2, baseDelayMs: 500 }
      )
    );

    // 4. تخزين في Cache (5 دقائق افتراضي)
    this.cache.set(cacheKey, {
      data: result,
      expiresAt: Date.now() + 5 * 60 * 1000,
    });

    return result;
  }

  private checkPermissions(
    toolName: string,
    params: Record<string, unknown>,
    context: ManusRequestContext,
  ): void {
    const branchId = params.branchId as BranchId;
    if (branchId && !context.allowedBranches.includes(branchId)) {
      throw new AuthError(`غير مصرح بالوصول للفرع ${branchId}`);
    }
  }

  private async makeRequest(toolName: string, params: Record<string, unknown>): Promise<any> {
    const endpoint = this.resolveEndpoint(toolName, params);

    const response = await fetch(`${this.baseUrl}${endpoint.path}`, {
      method: endpoint.method,
      headers: {
        'Authorization': `Bearer ${this.apiKey}`,
        'Content-Type': 'application/json',
      },
      ...(endpoint.method !== 'GET' && { body: JSON.stringify(params) }),
    });

    if (!response.ok) {
      const body = await response.text().catch(() => '');
      throw new ManusError(
        `Manus API ${response.status}: ${body}`,
        endpoint.path,
        response.status >= 500
      );
    }

    return response.json();
  }

  private resolveEndpoint(toolName: string, params: Record<string, unknown>) {
    // ... (نفس v1 مع إضافة pagination support)
    const branchId = params.branchId || 30001;
    const routes: Record<string, { path: string; method: string }> = {
      manus_get_appointments: { path: `/api/v1/branches/${branchId}/appointments?date=${params.date}&page=${params.page || 1}&limit=${params.limit || 50}`, method: 'GET' },
      manus_get_revenue: { path: `/api/v1/branches/${branchId}/revenue?start=${params.startDate}&end=${params.endDate || params.startDate}`, method: 'GET' },
      manus_create_booking: { path: `/api/v1/branches/${branchId}/bookings`, method: 'POST' },
      manus_get_customer: { path: `/api/v1/branches/${branchId}/customers?phone=${params.phone || ''}&name=${params.name || ''}`, method: 'GET' },
      manus_get_analytics: { path: `/api/v1/branches/${branchId}/analytics/${params.metric}?period=${params.period}`, method: 'GET' },
    };
    return routes[toolName] || { path: '/api/v1/unknown', method: 'GET' };
  }
}
```

-----

## 13-16. Cross-Cutting Concerns

### 13. Streaming Engine

```typescript
// src/llm/streaming.ts

export interface StreamEvent {
  type: 'thinking' | 'text' | 'tool_call' | 'source' | 'proactive' | 'done' | 'error';
  content?: string;
  metadata?: Record<string, unknown>;
}

/** SSE handler for Hono */
export function createSSEStream(onEvent: (event: StreamEvent) => void) {
  const encoder = new TextEncoder();
  const stream = new ReadableStream({
    start(controller) {
      const send = (event: StreamEvent) => {
        const data = `data: ${JSON.stringify(event)}\n\n`;
        controller.enqueue(encoder.encode(data));
        if (event.type === 'done' || event.type === 'error') {
          controller.close();
        }
      };
      onEvent(send as any);
    },
  });

  return new Response(stream, {
    headers: {
      'Content-Type': 'text/event-stream',
      'Cache-Control': 'no-cache',
      'Connection': 'keep-alive',
    },
  });
}
```

### 14. Token Budget Manager

```typescript
// src/core/token-budget.ts

export class TokenBudget {
  private allocations: Map<string, number> = new Map();
  private total: number;

  constructor(private maxTokens: number) {
    this.total = 0;
  }

  allocate(category: string, tokens: number): void {
    const current = this.allocations.get(category) || 0;
    const newTotal = this.total - current + tokens;

    if (newTotal > this.maxTokens) {
      throw new Error(
        `Token budget exceeded: ${newTotal} > ${this.maxTokens}. ` +
        `Category "${category}" requested ${tokens}, ` +
        `available: ${this.maxTokens - this.total + current}`
      );
    }

    this.allocations.set(category, tokens);
    this.total = newTotal;
  }

  remaining(): number {
    return this.maxTokens - this.total;
  }

  summary(): Record<string, number> {
    return {
      ...Object.fromEntries(this.allocations),
      _remaining: this.remaining(),
      _total: this.total,
      _max: this.maxTokens,
    };
  }
}
```

### 15. Caching Strategy

```typescript
// src/infra/cache.ts — Multi-layer cache

export class CacheManager {
  constructor(private redis: any) {}

  /**
   * Cache مع TTL تلقائي حسب نوع البيانات
   */
  async get<T>(key: string): Promise<T | null> {
    const raw = await this.redis.get(key);
    if (!raw) return null;
    return JSON.parse(raw) as T;
  }

  async set(key: string, value: unknown, ttlSeconds?: number): Promise<void> {
    const ttl = ttlSeconds || this.inferTTL(key);
    await this.redis.set(key, JSON.stringify(value), 'EX', ttl);
  }

  private inferTTL(key: string): number {
    if (key.startsWith('embed:'))   return 86400;    // Embeddings: 24 ساعة
    if (key.startsWith('search:'))  return 300;      // بحث: 5 دقائق
    if (key.startsWith('manus:'))   return 120;      // Manus: دقيقتين
    if (key.startsWith('intent:'))  return 60;       // Intent: دقيقة
    if (key.startsWith('profile:')) return 3600;     // Profile: ساعة
    return 300; // افتراضي: 5 دقائق
  }
}
```

### 16. Error Handling — Global Handler

```typescript
// src/lib/errors.ts — Global error handler for Hono

import { Context } from 'hono';
import { AppError } from '../types/errors';
import { logger } from './logger';

export function globalErrorHandler(err: Error, c: Context) {
  const requestId = c.get('requestId') || 'unknown';

  if (err instanceof AppError) {
    logger.warn({
      requestId,
      code: err.code,
      message: err.message,
      metadata: err.metadata,
    }, 'Application error');

    return c.json({
      error: {
        code: err.code,
        message: err.message,
        ...(err.metadata && { details: err.metadata }),
      },
    }, err.statusCode as any);
  }

  // Unexpected error
  logger.error({ requestId, err }, 'Unexpected error');
  return c.json({
    error: {
      code: 'INTERNAL_ERROR',
      message: 'حدث خطأ غير متوقع. يرجى المحاولة لاحقاً.',
    },
  }, 500);
}
```

### 17. Retry + Timeout Utilities

```typescript
// src/lib/retry.ts

interface RetryConfig {
  maxRetries: number;
  baseDelayMs: number;
  maxDelayMs?: number;
  shouldRetry?: (error: Error) => boolean;
}

export async function retryWithBackoff<T>(
  fn: () => Promise<T>,
  config: RetryConfig,
): Promise<T> {
  let lastError: Error | undefined;

  for (let attempt = 0; attempt <= config.maxRetries; attempt++) {
    try {
      return await fn();
    } catch (err) {
      lastError = err instanceof Error ? err : new Error(String(err));

      if (attempt === config.maxRetries) break;
      if (config.shouldRetry && !config.shouldRetry(lastError)) break;

      const delay = Math.min(
        config.baseDelayMs * Math.pow(2, attempt) + Math.random() * 100,
        config.maxDelayMs || 10_000,
      );
      await new Promise(resolve => setTimeout(resolve, delay));
    }
  }

  throw lastError;
}

// src/lib/timeout.ts

export async function withTimeout<T>(
  promise: Promise<T>,
  timeoutMs: number,
  message = 'Operation timed out',
): Promise<T> {
  const timeout = new Promise<never>((_, reject) =>
    setTimeout(() => reject(new Error(message)), timeoutMs)
  );
  return Promise.race([promise, timeout]);
}
```

-----

## 18-20. Auth, Cost Tracking, Monitoring

### Auth Middleware

```typescript
// src/api/middleware/auth.ts

import { Context, Next } from 'hono';
import { AuthError } from '../../types/errors';

export async function authMiddleware(c: Context, next: Next) {
  const authHeader = c.req.header('Authorization');
  if (!authHeader?.startsWith('Bearer ')) {
    throw new AuthError('مطلوب توكن المصادقة');
  }

  const token = authHeader.substring(7);
  // JWT verification أو API Key lookup
  const user = await verifyToken(token);
  if (!user) throw new AuthError('توكن غير صالح');

  c.set('userId', user.id);
  c.set('userRole', user.role);
  c.set('allowedBranches', getAllowedBranches(user.role));

  await next();
}

function getAllowedBranches(role: string): number[] {
  switch (role) {
    case 'admin': return [1, 30001];
    case 'supervisor_tuwaiq': return [30001];
    case 'supervisor_laban': return [1];
    default: return [];
  }
}
```

### Cost Tracking

```typescript
// src/llm/cost-tracker.ts

import type { LLMResponse, CostEntry, RequestId, UserId } from '../types';
import { CostBudgetError } from '../types/errors';

export class CostTracker {
  constructor(private db: any, private redis: any) {}

  calculate(response: LLMResponse): CostEntry {
    return {
      requestId: '' as RequestId,
      userId: '' as UserId,
      model: response.model,
      inputTokens: response.usage.inputTokens,
      outputTokens: response.usage.outputTokens,
      thinkingTokens: response.usage.thinkingTokens || 0,
      totalCost: response.cost,
      timestamp: new Date(),
    };
  }

  async record(entry: CostEntry): Promise<void> {
    // PostgreSQL للتاريخ الكامل
    await this.db.execute(
      `INSERT INTO cost_entries (request_id, user_id, model, input_tokens, output_tokens, thinking_tokens, total_cost)
       VALUES ($1, $2, $3, $4, $5, $6, $7)`,
      [entry.requestId, entry.userId, entry.model, entry.inputTokens, entry.outputTokens, entry.thinkingTokens, entry.totalCost]
    );

    // Redis للحد الشهري (سريع)
    const monthKey = `cost:${entry.userId}:${new Date().toISOString().substring(0, 7)}`;
    await this.redis.incrbyfloat(monthKey, entry.totalCost);
    await this.redis.expire(monthKey, 35 * 24 * 3600); // 35 يوم
  }

  async checkBudget(userId: UserId, monthlyLimit: number): Promise<void> {
    const monthKey = `cost:${userId}:${new Date().toISOString().substring(0, 7)}`;
    const spent = parseFloat(await this.redis.get(monthKey) || '0');
    if (spent >= monthlyLimit) {
      throw new CostBudgetError(userId, spent, monthlyLimit);
    }
  }
}
```

-----

## 21. Database Schema

```sql
-- migrations/001_initial.sql

-- المستخدمون
CREATE TABLE users (
  id TEXT PRIMARY KEY,
  name TEXT,
  email TEXT UNIQUE,
  role TEXT NOT NULL DEFAULT 'user' CHECK (role IN ('user', 'admin', 'supervisor_tuwaiq', 'supervisor_laban')),
  preferences JSONB NOT NULL DEFAULT '{}',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  last_seen_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- الجلسات
CREATE TABLE sessions (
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

CREATE INDEX idx_sessions_user ON sessions(user_id, updated_at DESC);

-- الرسائل
CREATE TABLE messages (
  id TEXT PRIMARY KEY,
  session_id TEXT NOT NULL REFERENCES sessions(id) ON DELETE CASCADE,
  role TEXT NOT NULL CHECK (role IN ('user', 'assistant', 'system')),
  content TEXT NOT NULL,
  metadata JSONB DEFAULT '{}',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_messages_session ON messages(session_id, created_at);

-- قاعدة المعرفة (metadata + full-text search)
CREATE TABLE knowledge_documents (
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

CREATE INDEX idx_knowledge_search ON knowledge_documents USING GIN(search_vector);
CREATE INDEX idx_knowledge_category ON knowledge_documents(category);
CREATE UNIQUE INDEX idx_knowledge_hash ON knowledge_documents(content_hash);

-- Trigger لتحديث search_vector تلقائياً
CREATE OR REPLACE FUNCTION update_search_vector()
RETURNS TRIGGER AS $$
BEGIN
  NEW.search_vector := to_tsvector('arabic', NEW.content);
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trg_knowledge_search_vector
  BEFORE INSERT OR UPDATE ON knowledge_documents
  FOR EACH ROW EXECUTE FUNCTION update_search_vector();

-- ملخصات الجلسات
CREATE TABLE conversation_summaries (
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

-- الذاكرة طويلة المدى (metadata — vectors في Qdrant)
CREATE TABLE memory_entries (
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

CREATE INDEX idx_memory_user ON memory_entries(user_id, importance DESC);

-- تتبع التكلفة
CREATE TABLE cost_entries (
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

CREATE INDEX idx_cost_user_month ON cost_entries(user_id, created_at);

-- إشارات التعلم
CREATE TABLE learning_signals (
  id TEXT PRIMARY KEY,
  type TEXT NOT NULL CHECK (type IN ('explicit', 'implicit', 'correction', 'preference')),
  value NUMERIC(3, 2) NOT NULL,
  context TEXT NOT NULL,
  user_id TEXT NOT NULL REFERENCES users(id),
  message_id TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_learning_user ON learning_signals(user_id, created_at DESC);
```

-----

## 22. API Reference

```yaml
# POST /api/v1/chat — رسالة عادية
# POST /api/v1/chat/stream — رسالة مع SSE streaming (★ المُوصى به)
# GET  /api/v1/sessions — جلسات المستخدم
# GET  /api/v1/sessions/:id — تفاصيل جلسة
# DELETE /api/v1/sessions/:id
# POST /api/v1/knowledge — إضافة معرفة
# GET  /api/v1/knowledge/search?q=...
# GET  /api/v1/admin/costs?period=month — تقرير التكاليف
# GET  /api/v1/admin/metrics — Prometheus metrics
# GET  /api/v1/health — Health check
```

-----

## 23. Testing Strategy

```typescript
// tests/unit/token-budget.test.ts — مثال

import { describe, it, expect } from 'vitest';
import { TokenBudget } from '../../src/core/token-budget';

describe('TokenBudget', () => {
  it('should track allocations correctly', () => {
    const budget = new TokenBudget(10000);
    budget.allocate('context', 3000);
    budget.allocate('response', 2000);
    expect(budget.remaining()).toBe(5000);
  });

  it('should throw when budget exceeded', () => {
    const budget = new TokenBudget(5000);
    budget.allocate('context', 4000);
    expect(() => budget.allocate('response', 2000)).toThrow();
  });

  it('should allow reallocation of same category', () => {
    const budget = new TokenBudget(5000);
    budget.allocate('context', 3000);
    budget.allocate('context', 2000); // تقليص
    expect(budget.remaining()).toBe(3000);
  });
});
```

-----

## 24. Deployment

```yaml
# docker-compose.yml
version: '3.8'
services:
  symbol-ai:
    build: .
    ports: ["8787:8787"]
    env_file: .env
    depends_on: [postgres, redis, qdrant]
    restart: unless-stopped
    healthcheck:
      test: ["CMD", "curl", "-f", "http://localhost:8787/api/v1/health"]
      interval: 30s
      retries: 3

  postgres:
    image: postgres:16-alpine
    ports: ["5432:5432"]
    environment:
      POSTGRES_DB: symbol_ai
      POSTGRES_PASSWORD: ${DB_PASSWORD}
    volumes: ["pg_data:/var/lib/postgresql/data"]

  redis:
    image: redis:7-alpine
    ports: ["6379:6379"]
    command: redis-server --maxmemory 256mb --maxmemory-policy allkeys-lru

  qdrant:
    image: qdrant/qdrant:latest
    ports: ["6333:6333"]
    volumes: ["qdrant_data:/qdrant/storage"]

volumes:
  pg_data:
  qdrant_data:
```

-----

## 25. خطة التنفيذ الواقعية

```
╔══════════════════════════════════════════════════════════════════════╗
║                    REALISTIC IMPLEMENTATION PLAN                     ║
║                    (مطور واحد — 6 أشهر)                              ║
╠══════════════════════════════════════════════════════════════════════╣
║                                                                      ║
║  Sprint 1-2 (أسابيع 1-4): FOUNDATION                               ║
║  ═══════════════════════════                                         ║
║  ☐ Types الكاملة + مشروع Hono + Docker Compose                     ║
║  ☐ PostgreSQL migrations + Qdrant setup                             ║
║  ☐ LLM Manager (Anthropic فقط أولاً — بدون fallback)               ║
║  ☐ Persona Engine + System Prompt ديناميكي                          ║
║  ☐ API: POST /chat + Health check                                   ║
║  ☐ Error handling + Logger + Basic auth                             ║
║  ✅ مخرج: "مرحبا" → Symbol AI يرد بشخصيته                          ║
║                                                                      ║
║  Sprint 3-4 (أسابيع 5-8): MEMORY + STREAMING                       ║
║  ══════════════════════════════════════                              ║
║  ☐ Short-term memory (Redis)                                        ║
║  ☐ SSE Streaming — الرد يظهر كلمة بكلمة                            ║
║  ☐ Token Budget Manager                                             ║
║  ☐ Cost Tracker                                                     ║
║  ☐ Session management (CRUD)                                        ║
║  ☐ واجهة Next.js بسيطة (chat UI)                                   ║
║  ✅ مخرج: محادثة streaming مع تذكر الجلسة                           ║
║                                                                      ║
║  Sprint 5-6 (أسابيع 9-12): KNOWLEDGE + SEARCH                      ║
║  ═══════════════════════════════════════                             ║
║  ☐ Embedding service + Smart chunker                                ║
║  ☐ Knowledge Base CRUD                                              ║
║  ☐ Hybrid Search (Vector + Keyword)                                 ║
║  ☐ RAG Pipeline                                                     ║
║  ☐ Web Search (Brave API)                                           ║
║  ☐ Caching layer                                                    ║
║  ✅ مخرج: Symbol AI يبحث في المعرفة والويب                          ║
║                                                                      ║
║  Sprint 7-8 (أسابيع 13-16): REASONING + PROACTIVE                  ║
║  ═════════════════════════════════════════                           ║
║  ☐ Reasoning Engine + Strategy selection                            ║
║  ☐ Extended Thinking display                                        ║
║  ☐ Intent Router (Haiku-based)                                      ║
║  ☐ Proactive Engine (LLM-based)                                     ║
║  ☐ Session consolidation + Long-term memory                        ║
║  ☐ User profiles                                                    ║
║  ✅ مخرج: Symbol AI يفكر ويبادر ويتذكر                              ║
║                                                                      ║
║  Sprint 9-10 (أسابيع 17-20): MANUS + LEARNING                     ║
║  ════════════════════════════════════════                            ║
║  ☐ Manus Client + Circuit Breaker                                   ║
║  ☐ Manus Tools (حجوزات, تقارير, تحليلات)                           ║
║  ☐ Branch authorization                                             ║
║  ☐ Learning Module (feedback collection + patterns)                 ║
║  ☐ Rate Limiting + Cost Guard                                       ║
║  ✅ مخرج: Symbol AI متصل بـ Manus ويتعلم                            ║
║                                                                      ║
║  Sprint 11-12 (أسابيع 21-24): POLISH + DEPLOY                     ║
║  ═══════════════════════════════════════                             ║
║  ☐ OpenAI fallback                                                   ║
║  ☐ Orchestrator تحسينات أداء                                        ║
║  ☐ Tests: unit + integration (تغطية 70%+)                          ║
║  ☐ Monitoring: Prometheus + Grafana dashboard                       ║
║  ☐ واجهة مستخدم متقدمة (thinking display, sources)                 ║
║  ☐ Production deployment + load testing                             ║
║  ✅ مخرج: Symbol AI جاهز للإنتاج                                    ║
║                                                                      ║
╚══════════════════════════════════════════════════════════════════════╝
```

-----

## ملخص التحسينات عن v1

|المكون        |v1 (المشكلة)              |v2 (الحل)                               |
|--------------|--------------------------|----------------------------------------|
|Types         |غير معرّفة                 |ملف كامل مع branded types               |
|Orchestrator  |غائب تماماً                |★ 4 مراحل واضحة مع parallel execution   |
|Error Handling|سطحي                      |هرمية أخطاء + global handler + retry    |
|Streaming     |غير موجود                 |SSE مدمج في كل مسار                     |
|Token Budget  |غير موجود                 |TokenBudget class مع allocation tracking|
|Proactive     |Regex ساذج                |LLM call واحد ذكي (Haiku)               |
|Reasoning     |JSON.parse بدون validation|Zod schema + fallback آمن               |
|RAG           |Vector فقط                |Hybrid (Vector + Keyword) + Re-ranking  |
|Manus         |Happy path فقط            |Circuit Breaker + Retry + Cache + Auth  |
|Cost          |غير موجود                 |تتبع لكل call + ميزانية شهرية           |
|Learning      |إشارات بدون تطبيق         |Feedback → Pattern analysis → KB update |
|Timeline      |12 أسبوع (غير واقعي)      |24 أسبوع (واقعي لمطور واحد)             |

-----

> **Symbol AI v2** — مبني على أسس هندسية صلبة، لأن الذكاء الحقيقي يبدأ من بنية حقيقية 🧠
