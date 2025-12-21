// MetricOS - Get Single Conversation API Endpoint
// Returns a conversation with all its messages

import { ApiRouteConfig, Handlers } from 'motia';
import { getConversation, getMessages } from '../lib/db/chat-persistence';

export const config: ApiRouteConfig = {
    name: 'GetConversation',
    type: 'api',
    path: '/conversations/:id',
    method: 'GET',
    emits: [],
    flows: ['analytics-chat'],
};

export const handler: Handlers['GetConversation'] = async (req, { logger }) => {
    const chatId = (req as unknown as { pathParams: { id: string } }).pathParams?.id;

    if (!chatId) {
        return {
            status: 400,
            body: { error: 'Missing conversation ID' }
        };
    }

    logger.info('Fetching conversation', { chatId });

    try {
        const conversation = getConversation(chatId);

        if (!conversation) {
            return {
                status: 404,
                body: { error: 'Conversation not found' }
            };
        }

        const messages = getMessages(chatId);

        return {
            status: 200,
            body: {
                conversation: {
                    id: conversation.id,
                    title: conversation.title,
                    createdAt: conversation.createdAt,
                    updatedAt: conversation.updatedAt,
                    ontology: conversation.ontology,
                },
                messages: messages.map(msg => ({
                    id: `msg_${msg.id}`,
                    role: msg.role,
                    content: msg.content,
                    sqlQuery: msg.sqlQuery,
                    dataJson: msg.dataJson,
                    chart: msg.chart,
                    createdAt: msg.createdAt,
                }))
            }
        };
    } catch (error) {
        logger.error('Failed to get conversation', { error: String(error), chatId });
        return {
            status: 500,
            body: { error: 'Failed to get conversation' }
        };
    }
};
