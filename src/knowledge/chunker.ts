// ============================================================
// src/knowledge/chunker.ts — Smart Document Chunking
// ============================================================

import type { ChunkOptions } from '../types/knowledge';
import { estimateTokens } from '../lib/utils';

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
  chunk(text: string, options: ChunkOptions): Chunk[] {
    switch (options.strategy) {
      case 'header':
        return this.chunkByHeaders(text, options);
      case 'paragraph':
        return this.chunkByParagraphs(text, options);
      case 'semantic':
      case 'sentence':
      default:
        return this.chunkBySentencesWithOverlap(text, options);
    }
  }

  autoChunk(text: string, maxTokens = 512): Chunk[] {
    if (text.match(/^#{1,6}\s/m)) {
      return this.chunk(text, { maxTokens, overlapTokens: 50, strategy: 'header', preserveContext: true });
    }
    if ((text.match(/\n\n/g) || []).length > 3) {
      return this.chunk(text, { maxTokens, overlapTokens: 50, strategy: 'paragraph', preserveContext: true });
    }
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
    const sentences = text.match(/[^.!?。؟]+[.!?。؟]+\s*/g) || [text];
    const chunks: Chunk[] = [];
    let currentChunk = '';
    let startChar = 0;
    let index = 0;

    for (const sentence of sentences) {
      const estimatedTokenCount = estimateTokens(currentChunk + sentence);

      if (estimatedTokenCount > options.maxTokens && currentChunk) {
        chunks.push({
          text: currentChunk.trim(),
          index: index++,
          startChar,
          endChar: startChar + currentChunk.length,
          metadata: { hasHeader: false },
        });

        if (options.preserveContext) {
          const lastSentences = currentChunk.match(/[^.!?。؟]+[.!?。؟]+\s*/g) || [];
          const overlap = lastSentences.slice(-2).join('');
          startChar += currentChunk.length - overlap.length;
          currentChunk = overlap + sentence;
        } else {
          startChar += currentChunk.length;
          currentChunk = sentence;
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

      const combined = currentChunk ? currentChunk + '\n\n' + section : section;
      if (estimateTokens(combined) > options.maxTokens && currentChunk) {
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
}
