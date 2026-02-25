// ============================================================
// src/deepspeed/index.ts — DeepSpeed Module Exports
// مجموعة تحسينات مستوحاة من Microsoft DeepSpeed
// ============================================================

export { MoERouter, type Expert, type GatingResult, type LoadBalanceStats } from './moe-router';
export { ZeROMemoryOptimizer, type OptimizedContext, type MemoryStats } from './zero-memory';
export { DataEfficiencyModule, type DataEfficiencyResult, type DifficultyMetric } from './data-efficiency';
export { PipelineOptimizer, type PipelineStats } from './pipeline-optimizer';
export { CommunicationCompressor, type CompressedData, type CompressionStats } from './compression';
export { SparseContextManager, type SparseContextResult } from './sparse-context';
export { AdaptivePrecisionSelector, type PrecisionDecision, type PrecisionLevel } from './adaptive-precision';
