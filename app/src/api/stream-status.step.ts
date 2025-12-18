// MetricOS - Stream Status API Endpoint
// Provides HTTP access to stream data for frontend polling
// (Workaround since Motia streams use WebSockets internally)

import { ApiRouteConfig, Handlers } from 'motia';
import { z } from 'zod';

const streamStatusSchema = z.object({
    chatId: z.string().min(1),
    traceId: z.string().min(1),
});

export const config: ApiRouteConfig = {
    name: 'GetStreamStatus',
    type: 'api',
    path: '/stream-status',
    method: 'POST',  // Use POST to access body params reliably
    bodySchema: streamStatusSchema,
    emits: [],
    flows: ['analytics-chat'],
};

export const handler: Handlers['GetStreamStatus'] = async (req, { streams, logger }) => {
    const { chatId, traceId } = req.body;

    logger.info('Getting stream status', { chatId, traceId });

    try {
        // Get stream data
        const data = await streams.chatResponse.get(chatId, traceId);

        if (!data) {
            return {
                status: 404,
                body: { error: 'Stream not found', chatId, traceId }
            };
        }

        return {
            status: 200,
            body: data
        };
    } catch (error) {
        logger.error('Failed to get stream status', { chatId, traceId, error: String(error) });
        return {
            status: 500,
            body: { error: 'Failed to get stream status' }
        };
    }
};
