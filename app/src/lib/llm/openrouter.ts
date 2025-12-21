// MetricOS - LLM Integration via OpenRouter
// Supports Claude, GPT-4, and other models through OpenRouter's unified API

import { QueryIntent, QueryIntentSchema } from '../ontology/types';

// OpenRouter API configuration
const OPENROUTER_API_URL = 'https://openrouter.ai/api/v1/chat/completions';
const OPENROUTER_API_KEY = process.env.OPENROUTER_API_KEY;

// Default model - Claude 3.5 Sonnet via OpenRouter
const DEFAULT_MODEL = process.env.LLM_MODEL || 'anthropic/claude-3.5-sonnet';

interface ChatMessage {
    role: 'system' | 'user' | 'assistant';
    content: string;
}

interface OpenRouterResponse {
    choices: Array<{
        message: {
            content: string;
        };
    }>;
}

/**
 * Make a request to OpenRouter API
 */
async function callOpenRouter(
    messages: ChatMessage[],
    model: string = DEFAULT_MODEL,
    maxTokens: number = 1024
): Promise<string> {
    if (!OPENROUTER_API_KEY) {
        throw new Error('OPENROUTER_API_KEY environment variable is not set');
    }

    const response = await fetch(OPENROUTER_API_URL, {
        method: 'POST',
        headers: {
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${OPENROUTER_API_KEY}`,
            'HTTP-Referer': 'https://metricsops.dev', // Required by OpenRouter
            'X-Title': 'MetricOS Analytics Agent',
        },
        body: JSON.stringify({
            model,
            messages,
            max_tokens: maxTokens,
            temperature: 0.1, // Low temperature for deterministic output
        }),
    });

    if (!response.ok) {
        const error = await response.text();
        throw new Error(`OpenRouter API error: ${response.status} - ${error}`);
    }

    const data: OpenRouterResponse = await response.json();
    return data.choices[0]?.message?.content || '';
}

/**
 * Extract intent from natural language using LLM
 */
export async function extractIntent(
    question: string,
    ontologyContext: string,
    conversationHistory: ConversationMessage[]
): Promise<QueryIntent> {
    const systemPrompt = buildIntentExtractionPrompt(ontologyContext);

    const messages: ChatMessage[] = [
        { role: 'system', content: systemPrompt },
    ];

    // Add conversation history for context (last 5 messages)
    for (const msg of conversationHistory.slice(-5)) {
        messages.push({
            role: msg.role === 'user' ? 'user' : 'assistant',
            content: msg.content,
        });
    }

    // Add the current question if not already in history
    if (messages.length === 1 || messages[messages.length - 1].content !== question) {
        messages.push({
            role: 'user',
            content: question,
        });
    }

    const responseText = await callOpenRouter(messages);

    // Extract JSON from response
    const jsonMatch = responseText.match(/```json\n?([\s\S]*?)\n?```/);
    const jsonStr = jsonMatch ? jsonMatch[1] : responseText;

    try {
        const parsed = JSON.parse(jsonStr);
        const validated = QueryIntentSchema.parse(parsed);
        validated.originalQuestion = question;
        return validated;
    } catch (error) {
        console.error('Failed to parse intent:', responseText);
        throw new Error(`Failed to parse intent from LLM response: ${error}`);
    }
}

/**
 * Generate a natural language summary of query results
 */
export async function generateSummary(
    question: string,
    sql: string,
    data: Record<string, unknown>[],
    intent: QueryIntent
): Promise<string> {
    const dataPreview = JSON.stringify(data.slice(0, 10), null, 2);

    const prompt = `You are a data analyst assistant. Summarize the following query results in a clear, concise way.

User's question: "${question}"

SQL query executed:
\`\`\`sql
${sql}
\`\`\`

Results (${data.length} rows, showing first 10):
\`\`\`json
${dataPreview}
\`\`\`

Provide a natural language summary of the results. Be specific with numbers. If there are trends or insights, mention them. Keep it under 3 sentences for simple queries, up to 5 for complex ones.`;

    const messages: ChatMessage[] = [
        { role: 'user', content: prompt },
    ];

    return await callOpenRouter(messages, DEFAULT_MODEL, 512);
}

/**
 * Build the system prompt for intent extraction
 */
function buildIntentExtractionPrompt(ontologyContext: string): string {
    return `You are an expert data analyst AI that extracts query intent from natural language questions.

Your task is to analyze the user's question and extract a structured intent that can be compiled into SQL.

${ontologyContext}

## Instructions

1. **CRITICAL: Only extract filters EXPLICITLY mentioned by the user.** Do NOT invent or assume date ranges, time periods, or any other filters. If the user doesn't mention a date, do NOT add a date filter. If the user asks "best marketing campaign" without specifying a time, query ALL campaigns.
2. **Use conversation history for context.** If the user refers to previous results (e.g., "show me a visualization", "chart that", "break it down by month"), look at the previous messages to understand what data they're referring to.
3. Identify which Objects (tables) the user is asking about
4. Determine if they want metrics (aggregations) or raw data (object query)
5. Extract ONLY filters explicitly stated (date ranges, categories, etc.)
6. Detect grouping requirements (by category, by month, etc.)
7. Note any sorting or limit requirements
8. For vague follow-up questions (like "visualize that"), infer the intent from the previous query context

## Context-Aware Examples

Previous: User asked "How many users?" and got 15 users
Current: "Show me a visualization" 
→ Infer they want to visualize user counts, perhaps by status or over time

Previous: User asked about sales by category
Current: "Break it down by month"
→ Add time grouping to the previous category breakdown

## Output Format

Return ONLY a JSON object wrapped in \`\`\`json ... \`\`\` with this structure:

\`\`\`json
{
  "type": "metric_query" | "object_query" | "exploration" | "clarification" | "report_generation",
  "objects": ["ObjectName", ...],
  "metrics": ["Metric Name", ...],  // for metric_query
  "attributes": ["attribute", ...],  // for object_query
  "filters": [
    {"attribute": "name", "operator": "=", "value": "..."}
  ],
  "groupBy": ["attribute"],
  "orderBy": {"field": "...", "direction": "asc" | "desc"},
  "limit": 10,
  "clarificationNeeded": "..."  // if type is clarification
}
\`\`\`

## Report Generation
If the user asks to "create report", "generate summary", "executive summary", "summarize findings", or similar - return type "report_generation" with objects: []. This will create a summary of the conversation so far.

## Operator Reference
- "=" - equals
- "!=" - not equals
- ">" "<" ">=" "<=" - comparisons
- "like" - contains text (will add wildcards)
- "in" - value is one of array
- "between" - value is between array[0] and array[1]

## Examples

User: "Show me total revenue by category"
\`\`\`json
{
  "type": "metric_query",
  "objects": ["Order", "Product"],
  "metrics": ["Total Revenue"],
  "groupBy": ["category"],
  "orderBy": {"field": "Total Revenue", "direction": "desc"}
}
\`\`\`

User: "Top 10 customers"
\`\`\`json
{
  "type": "object_query",
  "objects": ["Customer"],
  "attributes": ["name", "email"],
  "limit": 10
}
\`\`\`

User: "Create report" or "Generate executive summary"
\`\`\`json
{
  "type": "report_generation",
  "objects": []
}
\`\`\`

Now analyze the user's question and return the intent JSON.`;
}

// Types
interface ConversationMessage {
    role: 'user' | 'assistant';
    content: string;
    timestamp: string;
}

// Chart configuration type
export interface ChartConfig {
    type: 'bar' | 'line' | 'pie' | 'table';
    xKey: string;
    yKey: string;
    title?: string;
}

/**
 * Suggest the best chart type based on data and intent
 * Uses heuristics to pick the most appropriate visualization
 */
export function suggestChartType(
    data: Record<string, unknown>[],
    intent: QueryIntent,
    question: string
): ChartConfig | null {
    if (!data || data.length === 0) return null;

    const keys = Object.keys(data[0]);
    if (keys.length < 2) return null;

    // Find string key (x-axis) and number key (y-axis)
    const stringKey = keys.find(k => typeof data[0][k] === 'string') || keys[0];
    const numberKey = keys.find(k => {
        const val = data[0][k];
        return typeof val === 'number' || (typeof val === 'string' && !isNaN(Number(val)));
    }) || keys[1];

    // Check for time-series patterns
    const lowerQuestion = question.toLowerCase();
    const isTimeSeries =
        lowerQuestion.includes('over time') ||
        lowerQuestion.includes('by month') ||
        lowerQuestion.includes('by day') ||
        lowerQuestion.includes('by week') ||
        lowerQuestion.includes('by year') ||
        lowerQuestion.includes('trend') ||
        keys.some(k => ['date', 'month', 'year', 'day', 'created_at', 'time'].includes(k.toLowerCase()));

    // Check for proportion/percentage patterns
    const isProportion =
        lowerQuestion.includes('percentage') ||
        lowerQuestion.includes('proportion') ||
        lowerQuestion.includes('distribution') ||
        lowerQuestion.includes('breakdown') ||
        (data.length <= 6 && intent.groupBy && intent.groupBy.length > 0);

    // Determine chart type
    let chartType: 'bar' | 'line' | 'pie' | 'table' = 'bar';

    if (isTimeSeries) {
        chartType = 'line';
    } else if (isProportion && data.length <= 6) {
        chartType = 'pie';
    } else if (data.length > 20) {
        chartType = 'table'; // Too many data points for chart
    } else if (intent.groupBy && intent.groupBy.length > 0) {
        chartType = 'bar';
    }

    // Generate title from question
    const title = question.length > 50 ? question.substring(0, 47) + '...' : question;

    return {
        type: chartType,
        xKey: stringKey,
        yKey: numberKey,
        title
    };
}

