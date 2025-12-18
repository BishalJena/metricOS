// MetricOS - Chat API Endpoint
// Receives user questions and kicks off the query pipeline

import { ApiRouteConfig, Handlers } from 'motia';
import { z } from 'zod';
import { getDefaultOntologyName } from '../lib/ontology/loader';
import { addMessage, getMessages, getConversation } from '../lib/db/chat-persistence';

const chatRequestSchema = z.object({
    /** The user's natural language question */
    message: z.string().min(1, 'Message is required'),

    /** Optional conversation ID for follow-up questions */
    conversationId: z.string().optional(),

    /** Which ontology to use (auto-detected if not specified) */
    ontology: z.string().optional(),
});

export const config: ApiRouteConfig = {
    name: 'Chat',
    type: 'api',
    path: '/chat',
    method: 'POST',
    bodySchema: chatRequestSchema,
    emits: ['chat.start'],
    flows: ['analytics-chat'],
};

export const handler: Handlers['Chat'] = async (req, { emit, streams, traceId, logger }) => {
    const { message, conversationId, ontology: requestedOntology } = req.body;
    const chatId = conversationId || `chat_${Date.now()}`;

    // Use dynamic ontology detection if not specified
    const ontology = requestedOntology || getDefaultOntologyName();

    logger.info('Chat request received', { chatId, message, ontology });

    // Initialize response in stream
    await streams.chatResponse.set(chatId, traceId, {
        id: traceId,
        status: 'received',
        statusMessage: 'Processing your question...',
        message: '',
        sql: "",
        dataJson: "",
        chart: "",
        error: "",
        updatedAt: new Date().toISOString(),
    });

    // Save user message to SQLite
    addMessage({
        conversationId: chatId,
        role: 'user',
        content: message,
    });

    // Get conversation history from SQLite for context
    const messages = getMessages(chatId);
    const history: ConversationMessage[] = messages.map(m => ({
        role: m.role,
        content: m.content,
        timestamp: m.createdAt || new Date().toISOString(),
        sql: m.sqlQuery,
    }));

    // Emit event to start the pipeline
    await emit({
        topic: 'chat.start',
        data: {
            chatId,
            traceId,
            message,
            ontology,
            history,
        },
    });

    logger.info('Chat pipeline started', { chatId, traceId });

    // Return immediately - client will receive updates via stream
    return {
        status: 200,
        body: {
            chatId,
            traceId,
            status: 'processing',
            streamUrl: `/streams/chatResponse/${chatId}`,
        },
    };
};

// Types
interface ConversationMessage {
    role: 'user' | 'assistant' | 'system';
    content: string;
    timestamp: string;
    sql?: string;
    chart?: string;
}

