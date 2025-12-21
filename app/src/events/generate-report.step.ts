// MetricOS - Report Generator Step
// Generates executive summary from conversation data

import { EventConfig, Handlers } from 'motia';
import { getMessages } from '../lib/db/chat-persistence';

export const config: EventConfig = {
    name: 'GenerateReport',
    type: 'event',
    subscribes: ['intent.extracted'],
    emits: [],
    flows: ['analytics-chat'],
};

interface IntentExtractedEvent {
    chatId: string;
    traceId: string;
    intent: { type: string };
    ontologyName: string;
    originalQuestion: string;
}

interface ReportData {
    title: string;
    generatedAt: string;
    database: string;
    keyMetrics: Array<{ label: string; value: string }>;
    insights: string[];
    queries: Array<{ question: string; summary: string }>;
}

export const handler: Handlers['GenerateReport'] = async (input, { streams, logger }) => {
    const { chatId, traceId, intent, ontologyName, originalQuestion } = input as IntentExtractedEvent;

    // Only handle report_generation intent
    if (intent.type !== 'report_generation') {
        return;
    }

    logger.info('Generating executive report', { chatId });

    try {
        // Update stream - generating report
        await streams.chatResponse.set(chatId, traceId, {
            id: traceId,
            status: 'running',
            statusMessage: 'Generating executive summary...',
            message: '',
            sql: '',
            dataJson: '',
            chart: '',
            error: '',
            updatedAt: new Date().toISOString(),
        });

        // Fetch all messages from the conversation
        const messages = getMessages(chatId);

        // Extract key data from conversation
        const reportData = extractReportData(messages, ontologyName);

        // Generate report JSON - this will be rendered as a special card in the frontend
        const reportJson = JSON.stringify(reportData);

        // Update stream with completed report
        await streams.chatResponse.set(chatId, traceId, {
            id: traceId,
            status: 'complete',
            statusMessage: 'Report generated',
            message: 'Here is your executive summary report. You can download it as a PDF using the button below.',
            sql: '',
            dataJson: reportJson,
            chart: 'report', // Special marker for frontend to render report card
            error: '',
            updatedAt: new Date().toISOString(),
        });

        logger.info('Report generated successfully', { chatId });

    } catch (error) {
        logger.error('Report generation failed', { chatId, error: String(error) });

        await streams.chatResponse.set(chatId, traceId, {
            id: traceId,
            status: 'error',
            statusMessage: 'Failed to generate report',
            message: '',
            sql: '',
            dataJson: '',
            chart: '',
            error: String(error),
            updatedAt: new Date().toISOString(),
        });
    }
};

/**
 * Extract report data from conversation messages
 */
function extractReportData(messages: Array<{ role: string; content: string; dataJson?: string; sqlQuery?: string }>, ontologyName: string): ReportData {
    const queries: Array<{ question: string; summary: string }> = [];
    const keyMetrics: Array<{ label: string; value: string }> = [];
    const insights: string[] = [];

    // Track metrics extracted from data
    let totalQueries = 0;
    let totalRows = 0;

    for (let i = 0; i < messages.length; i++) {
        const msg = messages[i];

        // Count user questions
        if (msg.role === 'user' && !msg.content.toLowerCase().includes('create report')) {
            totalQueries++;

            // Find the assistant response
            const response = messages[i + 1];
            if (response && response.role === 'assistant') {
                queries.push({
                    question: msg.content,
                    summary: response.content?.substring(0, 200) || 'Query executed successfully'
                });

                // Extract data metrics
                if (response.dataJson) {
                    try {
                        const data = JSON.parse(response.dataJson);
                        if (Array.isArray(data)) {
                            totalRows += data.length;

                            // Extract first numeric values as metrics
                            if (data.length > 0 && keyMetrics.length < 4) {
                                const firstRow = data[0];
                                for (const [key, value] of Object.entries(firstRow)) {
                                    if (typeof value === 'number' && keyMetrics.length < 4) {
                                        keyMetrics.push({
                                            label: formatLabel(key),
                                            value: formatValue(value)
                                        });
                                    }
                                }
                            }
                        }
                    } catch {
                        // Ignore parse errors
                    }
                }
            }
        }
    }

    // Add summary metrics
    if (keyMetrics.length === 0) {
        keyMetrics.push({ label: 'Queries Run', value: String(totalQueries) });
        keyMetrics.push({ label: 'Rows Analyzed', value: String(totalRows) });
    }

    // Generate insights from the data
    if (queries.length > 0) {
        insights.push(`Analyzed ${totalQueries} queries across your ${ontologyName} database.`);
        insights.push(`Total data points processed: ${totalRows} rows.`);
        if (queries.length > 0) {
            insights.push(`Key focus area: ${queries[0].question}`);
        }
    } else {
        insights.push('No queries have been run in this conversation yet.');
        insights.push('Run some queries and then generate a report to see insights.');
    }

    return {
        title: 'Executive Summary Report',
        generatedAt: new Date().toISOString(),
        database: ontologyName,
        keyMetrics,
        insights,
        queries: queries.slice(0, 5) // Max 5 queries in report
    };
}

function formatLabel(key: string): string {
    return key
        .replace(/_/g, ' ')
        .replace(/([a-z])([A-Z])/g, '$1 $2')
        .split(' ')
        .map(word => word.charAt(0).toUpperCase() + word.slice(1))
        .join(' ');
}

function formatValue(value: number): string {
    if (value >= 1000000) {
        return `${(value / 1000000).toFixed(1)}M`;
    } else if (value >= 1000) {
        return `${(value / 1000).toFixed(1)}K`;
    }
    return value.toLocaleString();
}
