// MetricOS - List Conversations API Endpoint
// Returns list of recent conversations for the sidebar

import { ApiRouteConfig, Handlers } from 'motia';
import { listConversations, getMessageCount } from '../lib/db/chat-persistence';

export const config: ApiRouteConfig = {
    name: 'ListConversations',
    type: 'api',
    path: '/conversations',
    method: 'GET',
    emits: [],
    flows: ['analytics-chat'],
};

export const handler: Handlers['ListConversations'] = async (_req, { logger }) => {
    logger.info('Fetching conversations list');

    try {
        // Get conversations from SQLite
        const conversations = listConversations(20);

        const result = conversations.map(conv => ({
            id: conv.id,
            title: conv.title,
            messageCount: getMessageCount(conv.id),
            lastUpdated: conv.updatedAt,
        }));

        return {
            status: 200,
            body: { conversations: result }
        };
    } catch (error) {
        logger.error('Failed to list conversations', { error: String(error) });
        return {
            status: 500,
            body: { error: 'Failed to list conversations' }
        };
    }
};
