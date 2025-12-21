// MetricOS - Delete Conversation API Endpoint
// Deletes a conversation and all its messages

import { ApiRouteConfig, Handlers } from 'motia';
import { deleteConversation, getConversation } from '../lib/db/chat-persistence';

export const config: ApiRouteConfig = {
    name: 'DeleteConversation',
    type: 'api',
    path: '/conversations/:id',
    method: 'DELETE',
    emits: [],
    flows: ['analytics-chat'],
};

export const handler: Handlers['DeleteConversation'] = async (req, { logger }) => {
    const pathParams = (req as unknown as { pathParams: { id?: string } }).pathParams || {};
    const conversationId = pathParams.id;

    if (!conversationId) {
        return {
            status: 400,
            body: { error: 'Conversation ID is required' }
        };
    }

    logger.info('Deleting conversation', { conversationId });

    try {
        // Check if conversation exists
        const conversation = getConversation(conversationId);
        if (!conversation) {
            return {
                status: 404,
                body: { error: 'Conversation not found' }
            };
        }

        // Delete the conversation
        deleteConversation(conversationId);

        logger.info('Conversation deleted', { conversationId });

        return {
            status: 200,
            body: {
                success: true,
                message: 'Conversation deleted successfully',
                conversationId
            }
        };
    } catch (error) {
        logger.error('Failed to delete conversation', {
            conversationId,
            error: String(error)
        });
        return {
            status: 500,
            body: { error: 'Failed to delete conversation' }
        };
    }
};
