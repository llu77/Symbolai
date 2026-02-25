// ============================================================
// src/core/orchestrator.ts — ★ القلب النابض لـ Symbol AI
// ============================================================

import { z } from 'zod';
import type {
  Message, UserId, SessionId, RequestId, MessageId,
  LLMResponse, ToolResult, Source, CostEntry, ProactiveAction,
} from '../types';
import type { KnowledgeResult } from '../types/knowledge';
import type { ContextWindow } from '../types/memory';
import { createId, AppError } from '../types';
import { PersonaEngine } from '../persona/persona-engine';
import { LLMManager } from '../llm/llm-manager';
import { CostTracker } from '../llm/cost-tracker';
import { TokenBudget } from './token-budget';
import { IntentRouter, type Intent } from './intent-router';
import type { ReasoningEngine } from '../reasoning/reasoning-engine';
import type { MemoryManager } from '../memory/memory-manager';
import type { ProactiveEngine } from '../proactive/proactive-engine';
import type { SearchOrchestrator } from '../search/search-orchestrator';
import type { ManusClient } from '../manus/manus-client';
import type { LearningModule } from '../learning/learning-module';
import type { KnowledgeBase } from '../knowledge/knowledge-base';
import type { StreamEvent } from '../llm/streaming';
import { logger } from '../lib/logger';
import { withTimeout } from '../lib/timeout';
import { estimateTokens } from '../lib/utils';
import {
  MoERouter, ZeROMemoryOptimizer, DataEfficiencyModule,
  SparseContextManager, AdaptivePrecisionSelector, CommunicationCompressor,
} from '../deepspeed';

/** إعدادات Orchestrator */
interface OrchestratorConfig {
  maxTotalTokens: number;
  maxToolCalls: number;
  toolTimeoutMs: number;
  totalTimeoutMs: number;
  enableThinking: boolean;
  enableProactive: boolean;
  enableLearning: boolean;
  /** تفعيل تحسينات DeepSpeed */
  enableDeepSpeed: boolean;
}

const DEFAULT_CONFIG: OrchestratorConfig = {
  maxTotalTokens: 16_384,
  maxToolCalls: 5,
  toolTimeoutMs: 10_000,
  totalTimeoutMs: 30_000,
  enableThinking: true,
  enableProactive: true,
  enableLearning: true,
  enableDeepSpeed: true,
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
      'devils_advocate', 'analogical',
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
  private intentRouter: IntentRouter;

  // ── DeepSpeed Modules ──
  private moeRouter: MoERouter;
  private zeroMemory: ZeROMemoryOptimizer;
  private dataEfficiency: DataEfficiencyModule;
  private sparseContext: SparseContextManager;
  private adaptivePrecision: AdaptivePrecisionSelector;
  private compressor: CommunicationCompressor;

  constructor(
    private persona: PersonaEngine,
    private llm: LLMManager,
    private costTracker: CostTracker,
    appConfig: any,
    private reasoning?: ReasoningEngine | null,
    private kb?: KnowledgeBase | null,
    private memory?: MemoryManager | null,
    private proactive?: ProactiveEngine | null,
    private search?: SearchOrchestrator | null,
    private manus?: ManusClient | null,
    private learning?: LearningModule | null,
    config?: Partial<OrchestratorConfig>,
  ) {
    this.config = { ...DEFAULT_CONFIG, ...config };
    this.intentRouter = new IntentRouter(this.llm);

    // DeepSpeed initialization
    this.moeRouter = new MoERouter();
    this.zeroMemory = new ZeROMemoryOptimizer();
    this.dataEfficiency = new DataEfficiencyModule();
    this.sparseContext = new SparseContextManager();
    this.adaptivePrecision = new AdaptivePrecisionSelector();
    this.compressor = new CommunicationCompressor();

    logger.info('DeepSpeed modules initialized — MoE, ZeRO, DataEfficiency, Sparse, MoQ, Compression');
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

      // 1a. تحميل نافذة السياق
      let contextWindow: ContextWindow | null = null;
      if (this.memory) {
        try {
          contextWindow = await withTimeout(
            this.memory.buildContextWindow(userId, sessionId, request.message),
            5000,
            'Context loading timeout'
          );
        } catch (err) {
          log.warn({ err }, 'Context loading failed — continuing without');
        }
      }

      // 1b. تصنيف النية
      const intent = await this.intentRouter.classify(
        request.message, contextWindow, requestId
      );

      log.info({ intent: intent.type, complexity: intent.complexity }, 'Intent classified');

      // ── DeepSpeed: MoE Expert Routing ──
      let moeResult;
      if (this.config.enableDeepSpeed) {
        moeResult = this.moeRouter.route(request.message, {
          conversationLength: contextWindow?.recentMessages?.length,
        });
        log.info({
          expert: moeResult.primaryExpert.id,
          gateScore: moeResult.gateScore.toFixed(3),
        }, 'MoE expert routed');
      }

      // ── DeepSpeed: Adaptive Precision (MoQ) ──
      let precisionDecision;
      if (this.config.enableDeepSpeed) {
        precisionDecision = this.adaptivePrecision.selectPrecision(request.message);
        log.info({
          precision: precisionDecision.level,
          eigenvalue: precisionDecision.eigenvalue.toFixed(3),
          model: precisionDecision.profile.modelKey,
        }, 'MoQ precision selected');
      }

      // ── DeepSpeed: Sparse Context for long conversations ──
      if (this.config.enableDeepSpeed && contextWindow?.recentMessages &&
          contextWindow.recentMessages.length > 8) {
        const sparseResult = this.sparseContext.applySparseAttention(
          contextWindow.recentMessages, 3000
        );
        contextWindow = {
          ...contextWindow,
          recentMessages: sparseResult.selectedMessages,
          totalTokens: sparseResult.sparseTokens,
        };
        log.info({
          sparsity: (sparseResult.sparsityRatio * 100).toFixed(1) + '%',
          selected: sparseResult.selectedMessages.length,
          patterns: sparseResult.patternsUsed,
        }, 'Sparse context applied');
      }

      // ── DeepSpeed: ZeRO Memory Optimization ──
      if (this.config.enableDeepSpeed && contextWindow) {
        const optimized = this.zeroMemory.optimizeContext(
          contextWindow.recentMessages || [],
          contextWindow.relevantMemories || [],
          request.message,
        );
        contextWindow = {
          ...contextWindow,
          recentMessages: optimized.messages,
          relevantMemories: optimized.memories,
          totalTokens: optimized.totalTokens,
        };
        if (optimized.compressionRatio < 0.9) {
          log.info({
            compression: (optimized.compressionRatio * 100).toFixed(1) + '%',
            layers: optimized.layersUsed,
          }, 'ZeRO memory optimized');
        }
      }

      // 1c. حساب ميزانية التوكنز
      const budget = new TokenBudget(this.config.maxTotalTokens);
      budget.allocate('system_prompt', 800);
      if (contextWindow) {
        budget.allocate('context', Math.min(contextWindow.totalTokens, 3000));
      }

      // ══════════════════════════════════════════════
      // PHASE 2: GATHER — جمع المعلومات
      // ══════════════════════════════════════════════

      const gatherResults = await this.gatherInformation(
        request, intent, contextWindow, budget, requestId, log
      );

      if (gatherResults.augmentedContext) {
        budget.allocate('gathered_context',
          estimateTokens(gatherResults.augmentedContext)
        );
      }

      // ══════════════════════════════════════════════
      // PHASE 3: REASON & GENERATE — التفكير والتوليد
      // ══════════════════════════════════════════════

      // 3a. تحديث الشخصية
      const recentMessages = contextWindow?.recentMessages || [];
      const personaState = this.persona.analyzeAndAdapt(request.message, recentMessages);

      // 3b. بناء System Prompt
      const systemPrompt = this.persona.buildSystemPrompt(personaState);

      // 3c. بناء الرسائل النهائية
      const finalMessages = this.assembleMessages(
        request.message, contextWindow, gatherResults, intent
      );

      // 3d. اختيار النموذج — DeepSpeed MoQ + MoE
      let modelKey: string;
      let thinkingBudget: number;
      let outputBudget: number;

      if (this.config.enableDeepSpeed && precisionDecision && moeResult) {
        // MoQ: اختيار النموذج حسب eigenvalue المهمة
        modelKey = precisionDecision.profile.modelKey;

        // MoE: تعديل حسب الخبير
        const expert = moeResult.primaryExpert;
        if (expert.preferredModel) {
          // الخبير يفرض نموذجه فقط إذا كانت الدقة المطلوبة تسمح
          if (precisionDecision.level !== 'ultra_low' && precisionDecision.level !== 'low') {
            modelKey = expert.preferredModel;
          }
        }

        // MoQ: ميزانية التفكير حسب الدقة
        const remainingBudget = budget.remaining();
        thinkingBudget = precisionDecision.profile.enableThinking && request.options.showThinking
          ? Math.min(remainingBudget * 0.6, precisionDecision.profile.thinkingBudget)
          : 0;
        outputBudget = Math.min(
          remainingBudget - thinkingBudget,
          precisionDecision.profile.maxTokens
        );
      } else {
        modelKey = intent.complexity === 'simple' ? 'claude-haiku' : 'claude-sonnet';
        const remainingBudget = budget.remaining();
        thinkingBudget = request.options.showThinking && intent.needsReasoning
          ? Math.min(remainingBudget * 0.6, 8000) : 0;
        outputBudget = Math.min(remainingBudget - thinkingBudget, 4000);
      }

      // 3f. استدعاء LLM
      let llmResponse: LLMResponse;

      if (onStream) {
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

      const latencyMs = Date.now() - startTime;
      const cost = this.costTracker.calculate(llmResponse);
      cost.requestId = requestId;
      cost.userId = userId;

      // ── DeepSpeed: تسجيل أداء الخبير والدقة ──
      if (this.config.enableDeepSpeed) {
        const responseQuality = this.calculateConfidence(llmResponse, gatherResults);
        if (moeResult) {
          this.moeRouter.updateExpertQuality(moeResult.primaryExpert.id, responseQuality);
        }
        if (precisionDecision) {
          this.adaptivePrecision.recordPerformance(
            precisionDecision.level, responseQuality, latencyMs, cost.totalCost
          );
        }
        this.dataEfficiency.advanceCurriculum();
      }

      // Background post-processing
      this.postProcess(
        userId, sessionId, messageId, requestId,
        request.message, llmResponse, gatherResults, cost, log
      ).catch(err => log.error({ err }, 'Post-processing failed'));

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
      log.error({ err: error }, 'Orchestrator failed');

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
    context: ContextWindow | null,
    _budget: TokenBudget,
    requestId: RequestId,
    log: typeof logger,
  ) {
    const sources: Source[] = [];
    let augmentedContext = '';
    let proactiveAction: ProactiveAction | undefined;
    let kbResults: KnowledgeResult[] = [];
    const manusResults: ToolResult[] = [];

    const tasks: Promise<void>[] = [];

    // ── Knowledge Base Search ──
    if (this.kb) {
      tasks.push(
        withTimeout(
          this.kb.hybridSearch({
            text: request.message,
            limit: 5,
            minReliability: 0.5,
            hybridWeight: 0.7,
          }),
          this.config.toolTimeoutMs,
          'KB search timeout'
        )
        .then(results => {
          kbResults = results;
          for (const r of results.slice(0, 3)) {
            sources.push({
              type: 'knowledge_base',
              title: r.document.metadata.source,
              content: r.document.content.substring(0, 200),
              similarity: r.combinedScore,
              reliability: r.document.metadata.reliability,
            });
          }
        })
        .catch(err => log.warn({ err }, 'KB search failed — continuing without'))
      );
    }

    // ── Manus Tools ──
    if (this.manus && request.options.enableManusTools && intent.needsTools.length > 0) {
      for (const toolName of intent.needsTools.slice(0, this.config.maxToolCalls)) {
        tasks.push(
          withTimeout(
            this.manus.executeTool(toolName, intent.entities),
            this.config.toolTimeoutMs,
            `Manus tool ${toolName} timeout`
          )
          .then(result => {
            manusResults.push({
              toolCallId: requestId,
              name: toolName,
              result,
              latencyMs: 0,
            });
            sources.push({
              type: 'manus',
              title: toolName,
              content: JSON.stringify(result).substring(0, 300),
            });
          })
          .catch(err => log.warn({ err, tool: toolName }, 'Manus tool failed'))
        );
      }
    }

    // ── Web Search ──
    if (this.search && request.options.enableWebSearch && intent.needsWebSearch) {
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
        .catch(err => log.warn({ err }, 'Web search failed'))
      );
    }

    // ── Proactive Check ──
    if (this.proactive && this.config.enableProactive && context) {
      tasks.push(
        withTimeout(
          this.proactive.evaluate({
            currentMessage: request.message,
            conversationHistory: context.recentMessages,
            memories: context.relevantMemories,
            previousTopics: context.relatedSession?.topics || [],
          }),
          3000,
          'Proactive check timeout'
        )
        .then(action => {
          if (action.type !== 'none' as any && action.confidence > 0.6) {
            proactiveAction = action;
          }
        })
        .catch(err => log.warn({ err }, 'Proactive check failed'))
      );
    }

    await Promise.allSettled(tasks);

    // Build augmented context
    augmentedContext = this.buildAugmentedContext(kbResults, manusResults, sources);

    return { sources, augmentedContext, proactiveAction, kbResults, manusResults };
  }

  /**
   * تجميع الرسائل النهائية للـ LLM
   */
  private assembleMessages(
    userMessage: string,
    context: ContextWindow | null,
    gatherResults: { augmentedContext: string; proactiveAction?: ProactiveAction },
    intent: Intent,
  ): { role: 'user' | 'assistant'; content: string }[] {
    const messages: { role: 'user' | 'assistant'; content: string }[] = [];

    // Previous messages
    if (context?.recentMessages) {
      for (const msg of context.recentMessages.slice(-8)) {
        if (msg.role === 'user' || msg.role === 'assistant') {
          messages.push({ role: msg.role, content: msg.content });
        }
      }
    }

    // Current message with augmented context
    let enrichedMessage = userMessage;

    if (gatherResults.augmentedContext) {
      enrichedMessage += `\n\n<context>\n${gatherResults.augmentedContext}\n</context>`;
    }

    if (intent.needsReasoning) {
      enrichedMessage += `\n\n<instructions>
فكّر بعمق قبل الإجابة. أظهر سلسلة تفكيرك.
استراتيجية التفكير المقترحة: ${intent.reasoningStrategy}
مستوى ثقتك: حدده بوضوح.
إذا كانت المعلومات غير كافية: قل ذلك بصراحة.
</instructions>`;
    }

    if (gatherResults.proactiveAction) {
      enrichedMessage += `\n\n<proactive_note>
لاحظت: ${gatherResults.proactiveAction.content}
(ادمج هذه الملاحظة طبيعياً في ردك إذا كانت مفيدة)
</proactive_note>`;
    }

    if (context?.relevantMemories && context.relevantMemories.length > 0) {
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
    _requestId: RequestId, userMessage: string,
    llmResponse: LLMResponse,
    gatherResults: { sources: Source[] },
    cost: CostEntry,
    log: typeof logger,
  ): Promise<void> {
    // Save messages
    if (this.memory) {
      try {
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
            cost,
          },
        });
      } catch (err) {
        log.warn({ err }, 'Failed to save messages to memory');
      }
    }

    // Record cost
    await this.costTracker.record(cost);

    log.info({ cost: cost.totalCost.toFixed(4), latencyMs: llmResponse.latencyMs }, 'Post-processing complete');
  }

  /**
   * حساب مستوى الثقة
   */
  private calculateConfidence(
    llmResponse: LLMResponse,
    gatherResults: { kbResults: KnowledgeResult[]; sources: Source[] }
  ): number {
    let confidence = 0.5;

    if (gatherResults.kbResults.length > 0) {
      const avgSimilarity = gatherResults.kbResults
        .reduce((sum, r) => sum + r.combinedScore, 0) / gatherResults.kbResults.length;
      confidence += avgSimilarity * 0.2;
    }

    const sourceTypes = new Set(gatherResults.sources.map(s => s.type));
    confidence += sourceTypes.size * 0.05;

    const uncertaintyMarkers = [
      'لست متأكد', 'ربما', 'يحتمل', 'قد يكون', 'أعتقد',
      'not sure', 'maybe', 'possibly', 'might', 'I think'
    ];
    const responseText = (llmResponse.content + (llmResponse.thinking || '')).toLowerCase();
    const markerCount = uncertaintyMarkers.filter(m => responseText.includes(m)).length;
    confidence -= markerCount * 0.05;

    return Math.max(0.1, Math.min(1.0, confidence));
  }

  /**
   * إحصائيات DeepSpeed — للمراقبة والتحسين
   */
  getDeepSpeedStats() {
    return {
      moe: this.moeRouter.getLoadBalanceStats(),
      zeroMemory: this.zeroMemory.getStats(),
      dataEfficiency: this.dataEfficiency.getStats(),
      compression: this.compressor.getStats(),
      adaptivePrecision: this.adaptivePrecision.getCostSavingsEstimate(),
    };
  }

  private buildAugmentedContext(
    kbResults: KnowledgeResult[],
    manusResults: ToolResult[],
    sources: Source[],
  ): string {
    const parts: string[] = [];

    if (kbResults.length > 0) {
      parts.push('من قاعدة المعرفة:');
      for (const r of kbResults.slice(0, 3)) {
        parts.push(`[ثقة ${(r.combinedScore * 100).toFixed(0)}%] ${r.document.content}`);
      }
    }

    if (manusResults.length > 0) {
      parts.push('\nمن نظام Manus:');
      for (const r of manusResults.filter(r => !r.error)) {
        parts.push(`[${r.name}] ${JSON.stringify(r.result).substring(0, 500)}`);
      }
    }

    const webSources = sources.filter(s => s.type === 'web_search');
    if (webSources.length > 0) {
      parts.push('\nمن البحث:');
      for (const s of webSources) {
        parts.push(`[${s.title}] ${s.content} (${s.url})`);
      }
    }

    return parts.join('\n');
  }
}
