// MetricOS - SQL Compiler Step
// Deterministically compiles intent to SQL using the ontology

import { EventConfig, Handlers } from 'motia';
import { loadOntology, compileSQL } from '../lib/ontology/index';
import { QueryIntent } from '../lib/ontology/types';

export const config: EventConfig = {
    name: 'CompileSQL',
    type: 'event',
    subscribes: ['intent.extracted'],
    emits: ['sql.generated'],
    flows: ['analytics-chat'],
};

export const handler: Handlers['CompileSQL'] = async (input, { emit, streams, logger }) => {
    const { chatId, traceId, intent, ontologyName, originalQuestion } = input as IntentExtractedEvent;

    // Skip report_generation - handled by GenerateReport step
    if (intent.type === 'report_generation') {
        return;
    }

    logger.info('Compiling SQL', { chatId, intentType: intent.type });

    // Update stream - compiling phase
    await streams.chatResponse.set(chatId, traceId, {
        id: traceId,
        status: 'compiling',
        statusMessage: 'Generating SQL query...',
        message: '',
        sql: "",
        dataJson: "",
        chart: "",
        error: "",
        updatedAt: new Date().toISOString(),
    });

    try {
        // Load ontology
        const ontology = await loadOntology(ontologyName);

        // Compile SQL (DETERMINISTIC - no LLM here!)
        const sql = compileSQL(intent, ontology);

        logger.info('SQL compiled', { chatId, sqlLength: sql.length });
        logger.debug('Generated SQL', { chatId, sql });

        // Update stream with SQL
        await streams.chatResponse.set(chatId, traceId, {
            id: traceId,
            status: 'compiling',
            statusMessage: 'SQL query generated',
            message: '',
            sql,
            dataJson: "",
            chart: "",
            error: "",
            updatedAt: new Date().toISOString(),
        });

        // Emit for next step
        await emit({
            topic: 'sql.generated',
            data: {
                chatId,
                traceId,
                sql,
                intent,
                ontologyName,
                originalQuestion,
            },
        });

    } catch (error) {
        logger.error('SQL compilation failed', { chatId, error: String(error) });

        await streams.chatResponse.set(chatId, traceId, {
            id: traceId,
            status: 'error',
            statusMessage: 'Failed to generate SQL query',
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
interface IntentExtractedEvent {
    chatId: string;
    traceId: string;
    intent: QueryIntent;
    ontologyName: string;
    originalQuestion: string;
}
