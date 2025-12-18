// MetricOS - Intent Extractor Step
// Uses Claude to extract structured intent from natural language

import { EventConfig, Handlers } from 'motia';
import { loadOntology, buildOntologyContext } from '../lib/ontology/index';
import { extractIntent } from '../lib/llm/openrouter';

export const config: EventConfig = {
    name: 'ExtractIntent',
    type: 'event',
    subscribes: ['chat.start'],
    emits: ['intent.extracted'],
    flows: ['analytics-chat'],
    infrastructure: {
        handler: { timeout: 30 }, // LLM calls can take time
    },
};

export const handler: Handlers['ExtractIntent'] = async (input, { emit, streams, logger }) => {
    const { chatId, traceId, message, ontology: ontologyName, history } = input as ChatStartEvent;

    logger.info('Extracting intent', { chatId, message });

    // Update stream - understanding phase
    await streams.chatResponse.set(chatId, traceId, {
        id: traceId,
        status: 'understanding',
        statusMessage: 'Understanding your question...',
        message: '',
        sql: "",
        dataJson: "",
        chart: "",
        error: "",
        updatedAt: new Date().toISOString(),
    });

    try {
        // Load ontology for context
        const ontology = await loadOntology(ontologyName);
        const ontologyContext = buildOntologyContext(ontology);

        // Extract intent using Claude
        const intent = await extractIntent(message, ontologyContext, history || []);

        logger.info('Intent extracted', { chatId, intentType: intent.type, objects: intent.objects });

        // Check if clarification is needed
        if (intent.type === 'clarification') {
            await streams.chatResponse.set(chatId, traceId, {
                id: traceId,
                status: 'complete',
                statusMessage: 'Need more information',
                message: intent.clarificationNeeded || 'Could you please clarify your question?',
                sql: "",
                dataJson: "",
                chart: "",
                error: "",
                updatedAt: new Date().toISOString(),
            });
            return; // Don't emit further events
        }

        // Emit intent for next step
        await emit({
            topic: 'intent.extracted',
            data: {
                chatId,
                traceId,
                intent,
                ontologyName,
                originalQuestion: message,
            },
        });

    } catch (error) {
        logger.error('Intent extraction failed', { chatId, error: String(error) });

        await streams.chatResponse.set(chatId, traceId, {
            id: traceId,
            status: 'error',
            statusMessage: 'Failed to understand your question',
            message: '',
            sql: "",
            dataJson: "",
            chart: "",
            error: String(error),
            updatedAt: new Date().toISOString(),
        });
    }
};

// Types
interface ChatStartEvent {
    chatId: string;
    traceId: string;
    message: string;
    ontology: string;
    history?: { role: 'user' | 'assistant'; content: string; timestamp: string }[];
}
