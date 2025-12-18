// MetricOS - Chat Persistence Layer
// SQLite-based storage for conversations and messages

import { getDatabase } from './sqlite';

// =============================================================================
// Schema Initialization
// =============================================================================

let initialized = false;

/**
 * Initialize chat tables if they don't exist
 */
export function initChatSchema(): void {
    if (initialized) return;

    const db = getDatabase();

    // Conversations table
    db.exec(`
        CREATE TABLE IF NOT EXISTS conversations (
            id TEXT PRIMARY KEY,
            title TEXT NOT NULL,
            created_at TEXT NOT NULL DEFAULT (datetime('now')),
            updated_at TEXT NOT NULL DEFAULT (datetime('now')),
            ontology TEXT,
            metadata TEXT
        )
    `);

    // Messages table
    db.exec(`
        CREATE TABLE IF NOT EXISTS messages (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            conversation_id TEXT NOT NULL,
            role TEXT NOT NULL CHECK(role IN ('user', 'assistant', 'system')),
            content TEXT NOT NULL,
            sql_query TEXT,
            data_json TEXT,
            chart TEXT,
            created_at TEXT NOT NULL DEFAULT (datetime('now')),
            FOREIGN KEY (conversation_id) REFERENCES conversations(id) ON DELETE CASCADE
        )
    `);

    // Index for faster conversation lookups
    db.exec(`
        CREATE INDEX IF NOT EXISTS idx_messages_conversation 
        ON messages(conversation_id)
    `);

    initialized = true;
}

// =============================================================================
// Conversation Operations
// =============================================================================

export interface Conversation {
    id: string;
    title: string;
    createdAt: string;
    updatedAt: string;
    ontology?: string;
    metadata?: Record<string, unknown>;
}

export interface Message {
    id?: number;
    conversationId: string;
    role: 'user' | 'assistant' | 'system';
    content: string;
    sqlQuery?: string;
    dataJson?: string;
    chart?: string;
    createdAt?: string;
}

/**
 * Create a new conversation
 */
export function createConversation(id: string, title: string, ontology?: string): Conversation {
    initChatSchema();
    const db = getDatabase();

    const now = new Date().toISOString();

    db.prepare(`
        INSERT INTO conversations (id, title, created_at, updated_at, ontology)
        VALUES (?, ?, ?, ?, ?)
    `).run(id, title, now, now, ontology || null);

    return {
        id,
        title,
        createdAt: now,
        updatedAt: now,
        ontology,
    };
}

/**
 * Get a conversation by ID
 */
export function getConversation(id: string): Conversation | null {
    initChatSchema();
    const db = getDatabase();

    const row = db.prepare(`
        SELECT id, title, created_at as createdAt, updated_at as updatedAt, ontology, metadata
        FROM conversations WHERE id = ?
    `).get(id) as ConversationRow | undefined;

    if (!row) return null;

    return {
        id: row.id,
        title: row.title,
        createdAt: row.createdAt,
        updatedAt: row.updatedAt,
        ontology: row.ontology || undefined,
        metadata: row.metadata ? JSON.parse(row.metadata) : undefined,
    };
}

/**
 * List recent conversations
 */
export function listConversations(limit: number = 20): Conversation[] {
    initChatSchema();
    const db = getDatabase();

    const rows = db.prepare(`
        SELECT id, title, created_at as createdAt, updated_at as updatedAt, ontology, metadata
        FROM conversations
        ORDER BY updated_at DESC
        LIMIT ?
    `).all(limit) as ConversationRow[];

    return rows.map(row => ({
        id: row.id,
        title: row.title,
        createdAt: row.createdAt,
        updatedAt: row.updatedAt,
        ontology: row.ontology || undefined,
        metadata: row.metadata ? JSON.parse(row.metadata) : undefined,
    }));
}

/**
 * Update conversation title and timestamp
 */
export function updateConversation(id: string, updates: { title?: string }): void {
    initChatSchema();
    const db = getDatabase();

    if (updates.title) {
        db.prepare(`
            UPDATE conversations 
            SET title = ?, updated_at = datetime('now')
            WHERE id = ?
        `).run(updates.title, id);
    } else {
        db.prepare(`
            UPDATE conversations SET updated_at = datetime('now') WHERE id = ?
        `).run(id);
    }
}

/**
 * Delete a conversation and its messages
 */
export function deleteConversation(id: string): void {
    initChatSchema();
    const db = getDatabase();

    db.prepare('DELETE FROM messages WHERE conversation_id = ?').run(id);
    db.prepare('DELETE FROM conversations WHERE id = ?').run(id);
}

// =============================================================================
// Message Operations
// =============================================================================

/**
 * Add a message to a conversation
 */
export function addMessage(message: Message): Message {
    initChatSchema();
    const db = getDatabase();

    // Ensure conversation exists
    const conv = getConversation(message.conversationId);
    if (!conv) {
        // Auto-create conversation with first message as title
        const title = message.role === 'user'
            ? message.content.substring(0, 50) + (message.content.length > 50 ? '...' : '')
            : 'New Conversation';
        createConversation(message.conversationId, title);
    }

    const result = db.prepare(`
        INSERT INTO messages (conversation_id, role, content, sql_query, data_json, chart, created_at)
        VALUES (?, ?, ?, ?, ?, ?, datetime('now'))
    `).run(
        message.conversationId,
        message.role,
        message.content,
        message.sqlQuery || null,
        message.dataJson || null,
        message.chart || null
    );

    // Update conversation timestamp
    updateConversation(message.conversationId, {});

    return {
        ...message,
        id: result.lastInsertRowid as number,
        createdAt: new Date().toISOString(),
    };
}

/**
 * Get all messages for a conversation
 */
export function getMessages(conversationId: string): Message[] {
    initChatSchema();
    const db = getDatabase();

    const rows = db.prepare(`
        SELECT id, conversation_id as conversationId, role, content, 
               sql_query as sqlQuery, data_json as dataJson, chart, created_at as createdAt
        FROM messages
        WHERE conversation_id = ?
        ORDER BY created_at ASC
    `).all(conversationId) as MessageRow[];

    return rows.map(row => ({
        id: row.id,
        conversationId: row.conversationId,
        role: row.role as 'user' | 'assistant' | 'system',
        content: row.content,
        sqlQuery: row.sqlQuery || undefined,
        dataJson: row.dataJson || undefined,
        chart: row.chart || undefined,
        createdAt: row.createdAt,
    }));
}

/**
 * Get message count for a conversation
 */
export function getMessageCount(conversationId: string): number {
    initChatSchema();
    const db = getDatabase();

    const result = db.prepare(`
        SELECT COUNT(*) as count FROM messages WHERE conversation_id = ?
    `).get(conversationId) as { count: number };

    return result.count;
}

// =============================================================================
// Utility Types
// =============================================================================

interface ConversationRow {
    id: string;
    title: string;
    createdAt: string;
    updatedAt: string;
    ontology: string | null;
    metadata: string | null;
}

interface MessageRow {
    id: number;
    conversationId: string;
    role: string;
    content: string;
    sqlQuery: string | null;
    dataJson: string | null;
    chart: string | null;
    createdAt: string;
}
