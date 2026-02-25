// ============================================================
// tests/unit/deepspeed-compression.test.ts — Compression Tests
// ============================================================

import { describe, it, expect } from 'bun:test';
import { CommunicationCompressor } from '../../src/deepspeed/compression';

describe('CommunicationCompressor', () => {
  it('should not compress during warmup stage', () => {
    const compressor = new CommunicationCompressor({ warmupRatio: 0.15 });
    const result = compressor.compress('بعض البيانات للضغط');
    expect(result.method).toBe('none');
    expect(result.compressionRatio).toBe(1);
  });

  it('should start compressing after warmup', () => {
    const compressor = new CommunicationCompressor({ warmupRatio: 0.01 });
    // Process enough to pass warmup
    for (let i = 0; i < 20; i++) {
      compressor.compress('warmup data ' + i);
    }

    const longData = 'x'.repeat(200);
    const result = compressor.compress(longData);
    expect(result.compressedSize).toBeLessThanOrEqual(result.originalSize);
  });

  it('should not compress small data', () => {
    const compressor = new CommunicationCompressor({
      warmupRatio: 0.01,
      minSizeForCompression: 100,
    });
    // Pass warmup
    for (let i = 0; i < 20; i++) {
      compressor.compress('data ' + i);
    }

    const result = compressor.compress('short');
    expect(result.method).toBe('none');
  });

  it('should deduplicate repeated lines', () => {
    const compressor = new CommunicationCompressor({ warmupRatio: 0.01 });
    for (let i = 0; i < 20; i++) compressor.compress('warmup ' + i);

    const repeatedContent = Array(10).fill('هذا السطر المتكرر').join('\n');
    const result = compressor.compress(repeatedContent);
    expect(result.compressedSize).toBeLessThan(result.originalSize);
  });

  it('should compact whitespace', () => {
    const compressor = new CommunicationCompressor({ warmupRatio: 0.01 });
    for (let i = 0; i < 20; i++) compressor.compress('warmup ' + i);

    const spacyContent = 'كلمة     كلمة     كلمة\n\n\n\n\nسطر     آخر     مع     مسافات'.repeat(5);
    const result = compressor.compress(spacyContent);
    expect(result.compressedSize).toBeLessThan(result.originalSize);
  });

  it('should quantize long content', () => {
    const compressor = new CommunicationCompressor({ warmupRatio: 0.01 });
    for (let i = 0; i < 20; i++) compressor.compress('warmup data ' + i);

    const longContent = Array(50)
      .fill('هذه جملة طويلة تحتوي على معلومات مفصلة للضغط. ')
      .join('');
    const result = compressor.compress(longContent);
    expect(result.method).toBe('quantize');
    expect(result.compressedSize).toBeLessThan(result.originalSize);
  });

  it('should decompress to the same compressed data', () => {
    const compressor = new CommunicationCompressor({ warmupRatio: 0.01 });
    for (let i = 0; i < 20; i++) compressor.compress('warmup ' + i);

    const data = 'test data for compression '.repeat(20);
    const compressed = compressor.compress(data);
    const decompressed = compressor.decompress(compressed);
    expect(decompressed).toBe(compressed.data);
  });

  it('should track compression stats', () => {
    const compressor = new CommunicationCompressor({ warmupRatio: 0.01 });
    for (let i = 0; i < 20; i++) compressor.compress('warmup ' + i);

    compressor.compress('x'.repeat(200));
    compressor.compress('y'.repeat(300));

    const stats = compressor.getStats();
    expect(stats.totalCompressed).toBeGreaterThan(0);
    expect(stats.totalOriginalBytes).toBeGreaterThan(0);
    expect(stats.warmupComplete).toBe(true);
  });

  it('should track average compression error', () => {
    const compressor = new CommunicationCompressor({ warmupRatio: 0.01 });
    for (let i = 0; i < 20; i++) compressor.compress('warmup ' + i);

    for (let i = 0; i < 10; i++) {
      compressor.compress('data '.repeat(100));
    }

    const avgError = compressor.getAverageError();
    expect(avgError).toBeGreaterThanOrEqual(0);
  });
});
