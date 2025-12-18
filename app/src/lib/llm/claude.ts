// MetricOS - Claude LLM Integration
// Wrapper for Claude API calls

import Anthropic from '@anthropic-ai/sdk';
import { QueryIntent, QueryIntentSchema } from '../ontology/types';

// Initialize Anthropic client
const anthropic = new Anthropic({
    apiKey: process.env.ANTHROPIC_API_KEY,
});

/**
 * Extract intent from natural language using Claude
 */
export async function extractIntent(
    question: string,
    ontologyContext: string,
    conversationHistory: ConversationMessage[]
): Promise<QueryIntent> {
    const systemPrompt = buildIntentExtractionPrompt(ontologyContext);

    const messages: Anthropic.MessageParam[] = [];

    // Add conversation history for context
    for (const msg of conversationHistory.slice(-5)) { // Last 5 messages
        messages.push({
            role: msg.role === 'user' ? 'user' : 'assistant',
            content: msg.content,
        });
    }

    // Add the current question if not already in history
    if (messages.length === 0 || messages[messages.length - 1].content !== question) {
        messages.push({
            role: 'user',
            content: question,
        });
    }

    const response = await anthropic.messages.create({
        model: 'claude-3-5-sonnet-20241022',
        max_tokens: 1024,
        system: systemPrompt,
        messages,
    });

    // Extract JSON from response
    const content = response.content[0];
    if (content.type !== 'text') {
        throw new Error('Unexpected response type from Claude');
    }

    const jsonMatch = content.text.match(/```json\n?([\s\S]*?)\n?```/);
    const jsonStr = jsonMatch ? jsonMatch[1] : content.text;

    try {
        const parsed = JSON.parse(jsonStr);
        const validated = QueryIntentSchema.parse(parsed);
        validated.originalQuestion = question;
        return validated;
    } catch (error) {
        console.error('Failed to parse intent:', content.text);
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

    const response = await anthropic.messages.create({
        model: 'claude-3-5-sonnet-20241022',
        max_tokens: 512,
        messages: [{ role: 'user', content: prompt }],
    });

    const content = response.content[0];
    if (content.type !== 'text') {
        throw new Error('Unexpected response type from Claude');
    }

    return content.text;
}

/**
 * Build the system prompt for intent extraction
 */
function buildIntentExtractionPrompt(ontologyContext: string): string {
    return `You are an expert data analyst AI that extracts query intent from natural language questions.

Your task is to analyze the user's question and extract a structured intent that can be compiled into SQL.

${ontologyContext}

## Instructions

1. Identify which Objects (tables) the user is asking about
2. Determine if they want metrics (aggregations) or raw data (object query)
3. Extract any filters (date ranges, categories, etc.)
4. Detect grouping requirements (by category, by month, etc.)
5. Note any sorting or limit requirements

## Output Format

Return ONLY a JSON object wrapped in \`\`\`json ... \`\`\` with this structure:

\`\`\`json
{
  "type": "metric_query" | "object_query" | "exploration" | "clarification",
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

Now analyze the user's question and return the intent JSON.`;
}

// Types
interface ConversationMessage {
    role: 'user' | 'assistant';
    content: string;
    timestamp: string;
}
