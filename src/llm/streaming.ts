// ============================================================
// src/llm/streaming.ts — SSE Streaming Engine
// ============================================================

export interface StreamEvent {
  type: 'thinking' | 'text' | 'tool_call' | 'source' | 'proactive' | 'done' | 'error';
  content?: string;
  metadata?: Record<string, unknown>;
}

/** Create SSE Response for Hono */
export function createSSEResponse(
  handler: (send: (event: StreamEvent) => void) => Promise<void>
): Response {
  const encoder = new TextEncoder();
  const stream = new ReadableStream({
    async start(controller) {
      const send = (event: StreamEvent) => {
        const data = `data: ${JSON.stringify(event)}\n\n`;
        controller.enqueue(encoder.encode(data));
      };

      try {
        await handler(send);
      } catch (err) {
        send({ type: 'error', content: err instanceof Error ? err.message : 'Unknown error' });
      } finally {
        controller.close();
      }
    },
  });

  return new Response(stream, {
    headers: {
      'Content-Type': 'text/event-stream',
      'Cache-Control': 'no-cache',
      'Connection': 'keep-alive',
      'X-Accel-Buffering': 'no',
    },
  });
}
