// MetricOS - Chat Response Stream
// Real-time streaming of chat responses to the frontend

import { StreamConfig } from 'motia';
import { z } from 'zod';

/**
 * Chat response stream - delivers incremental updates to the client
 * as the query pipeline processes the user's question
 */
export const config: StreamConfig = {
    name: 'chatResponse',
    baseConfig: {
        storageType: 'default',
    },
    schema: z.object({
        /** Unique response ID (correlates with traceId) */
        id: z.string(),

        /** Current processing status */
        status: z.string(),

        /** Human-readable status message */
        statusMessage: z.string(),

        /** AI-generated response text (streams incrementally) */
        message: z.string(),

        /** Generated SQL query (empty string if not yet compiled) */
        sql: z.string(),

        /** Query results as JSON string (empty string if not yet queried) */
        dataJson: z.string(),

        /** Base64 encoded chart image (empty string if not yet visualized) */
        chart: z.string(),

        /** Error message (empty string if no error) */
        error: z.string(),

        /** Timestamp of last update */
        updatedAt: z.string(),
    }),
};
