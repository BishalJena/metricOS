// MetricOS - Response Builder Step
// Generates natural language summary and finalizes the response

import { EventConfig, Handlers } from 'motia';
import { generateSummary, suggestChartType } from '../lib/llm/openrouter';
import { QueryIntent } from '../lib/ontology/types';
import { addMessage } from '../lib/db/chat-persistence';

export const config: EventConfig = {
    name: 'BuildResponse',
    type: 'event',
    subscribes: ['query.complete'],
    emits: ['chart.generate'], // Emit to Python chart generator
    flows: ['analytics-chat'],
    infrastructure: {
        handler: { timeout: 30 },
    },
};

export const handler: Handlers['BuildResponse'] = async (input, { streams, logger, emit }) => {
    const { chatId, traceId, sql, dataJson, intent, originalQuestion, rowCount } = input as QueryCompleteEvent;

    // Parse dataJson if it's a string, or use empty array
    let data: Record<string, unknown>[] = [];
    try {
        data = dataJson ? JSON.parse(dataJson) : [];
    } catch {
        data = [];
    }

    logger.info('Building response', { chatId, rowCount: data.length || rowCount || 0 });

    // Update stream - summarizing phase
    await streams.chatResponse.set(chatId, traceId, {
        id: traceId,
        status: 'summarizing',
        statusMessage: 'Generating summary...',
        message: '',
        sql,
        dataJson: JSON.stringify(data),
        chart: "",
        error: "",
        updatedAt: new Date().toISOString(),
    });

    try {
        // Generate natural language summary
        const summary = await generateSummary(originalQuestion, sql, data, intent);

        logger.info('Summary generated', { chatId, summaryLength: summary.length });

        // Suggest chart type based on data
        const chartConfig = suggestChartType(data, intent, originalQuestion);
        const chartJson = chartConfig ? JSON.stringify(chartConfig) : "";

        logger.info('Chart suggested', { chatId, chartType: chartConfig?.type || 'none' });

        // Initial stream update with Recharts JSON fallback
        await streams.chatResponse.set(chatId, traceId, {
            id: traceId,
            status: 'complete',
            statusMessage: 'Done',
            message: summary,
            sql,
            dataJson: JSON.stringify(data),
            chart: chartJson, // Recharts JSON as immediate fallback
            error: "",
            updatedAt: new Date().toISOString(),
        });

        // Save assistant response to SQLite
        addMessage({
            conversationId: chatId,
            role: 'assistant',
            content: summary,
            sqlQuery: sql,
            dataJson: JSON.stringify(data),
        });

        // Emit chart.generate for Python matplotlib step (async - will update stream with PNG)
        if (chartConfig && data.length > 0 && data.length <= 50) {
            logger.info('Emitting chart.generate for matplotlib', { chatId, chartType: chartConfig.type });

            await emit({
                topic: 'chart.generate',
                data: {
                    chatId,
                    traceId,
                    data,
                    chartType: chartConfig.type,
                    xKey: chartConfig.xKey,
                    yKey: chartConfig.yKey,
                    title: originalQuestion.substring(0, 60)
                }
            });
        }

        logger.info('Response complete', { chatId });

    } catch (error) {
        logger.error('Response building failed', { chatId, error: String(error) });

        // Fallback: provide data without summary
        const fallbackMessage = `Query returned ${data.length} rows. Here's the data:`;

        await streams.chatResponse.set(chatId, traceId, {
            id: traceId,
            status: 'complete',
            statusMessage: 'Done (summary unavailable)',
            message: fallbackMessage,
            sql,
            dataJson: JSON.stringify(data),
            chart: "",
            error: "",
            updatedAt: new Date().toISOString(),
        });

        // Still save fallback to SQLite
        addMessage({
            conversationId: chatId,
            role: 'assistant',
            content: fallbackMessage,
            sqlQuery: sql,
            dataJson: JSON.stringify(data),
        });
    }
};

// Types
interface QueryCompleteEvent {
    chatId: string;
    traceId: string;
    sql: string;
    dataJson: string; // JSON string of data rows
    rowCount: number;
    duration: number;
    intent: QueryIntent;
    ontologyName: string;
    originalQuestion: string;
}

