// ============================================================
// src/learning/learning-module.ts — Learning Module
// ============================================================

import type { Message } from '../types/core';
import { logger } from '../lib/logger';

interface FeedbackSignal {
  type: 'explicit' | 'implicit' | 'correction' | 'preference';
  value: number;
  context: string;
  userId?: string;
  messageId?: string;
}

export class LearningModule {
  private db: any;

  constructor(db: any) {
    this.db = db;
  }

  /**
   * Detect implicit feedback from conversation patterns
   */
  detectImplicitFeedback(
    userMessage: string,
    assistantResponse: string,
    recentMessages: Message[],
  ): FeedbackSignal | null {
    // User continues conversation = positive signal
    if (recentMessages.length >= 2) {
      const lastAssistant = recentMessages.findLast((m: Message) => m.role === 'assistant');
      if (lastAssistant) {
        // Check if user is correcting
        if (/لا.*أقصد|مش كذا|غلط|خطأ|no.*I meant|wrong|incorrect/i.test(userMessage)) {
          return {
            type: 'correction',
            value: -0.5,
            context: `User corrected: "${userMessage.substring(0, 100)}"`,
          };
        }

        // Thanks = positive
        if (/شكر|ممتاز|رائع|أحسنت|thanks|great|excellent|perfect/i.test(userMessage)) {
          return {
            type: 'implicit',
            value: 0.8,
            context: `User expressed satisfaction: "${userMessage.substring(0, 50)}"`,
          };
        }

        // User continues on topic = mild positive
        if (recentMessages.length >= 4) {
          return {
            type: 'implicit',
            value: 0.3,
            context: 'User continuing conversation (engagement)',
          };
        }
      }
    }

    return null;
  }

  async recordFeedback(signal: FeedbackSignal & { userId: string; messageId: string }): Promise<void> {
    if (this.db) {
      try {
        const id = `ls_${crypto.randomUUID().replace(/-/g, '').substring(0, 16)}`;
        await this.db.query(
          `INSERT INTO learning_signals (id, type, value, context, user_id, message_id)
           VALUES ($1, $2, $3, $4, $5, $6)`,
          [id, signal.type, signal.value, signal.context, signal.userId, signal.messageId]
        );
      } catch (err) {
        logger.warn({ err }, 'Failed to record learning signal');
      }
    }

    logger.info({
      type: signal.type,
      value: signal.value,
      context: signal.context.substring(0, 50),
    }, 'Learning signal recorded');
  }
}
