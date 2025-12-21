// API configuration
const API_BASE_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3000';

export interface ChatRequest {
    message: string;
    conversationId?: string;
    ontology?: string;
}

export interface ChatResponse {
    chatId: string;
    traceId: string;
    status: string;
    streamUrl: string;
}

export interface StreamUpdate {
    id: string;
    status: string;
    statusMessage: string;
    message: string;
    sql: string;
    dataJson: string;
    chart: string;
    error: string;
    updatedAt: string;
}

export interface Connector {
    id: string;
    name: string;
    type: 'sqlite' | 'csv' | 'supabase' | 'coming_soon';
    icon: string;
    status: 'active' | 'inactive' | 'coming_soon';
    tables?: string[];
    rowCount?: number;
    createdAt: string;
    ontology?: string;
}

export interface CSVUploadResponse {
    success: boolean;
    tableName: string;
    rowCount: number;
    columns: { name: string; type: string; original: string }[];
    ontologyGenerated: boolean;
    message: string;
}

export interface SupabaseConnectResponse {
    success: boolean;
    connectorId: string;
    name: string;
    tables: { name: string; columns: number; rows: number }[];
    ontologyGenerated: boolean;
    message: string;
}

export async function sendChatMessage(request: ChatRequest): Promise<ChatResponse> {
    const response = await fetch(`${API_BASE_URL}/chat`, {
        method: 'POST',
        headers: {
            'Content-Type': 'application/json',
        },
        body: JSON.stringify(request),
    });

    if (!response.ok) {
        throw new Error(`API error: ${response.status}`);
    }

    return response.json();
}

// For demo purposes, we'll use polling instead of WebSockets
// In production, you'd use Motia's stream client
export async function pollStreamUpdate(chatId: string, traceId: string): Promise<StreamUpdate | null> {
    try {
        // Use the stream-status API endpoint with POST body
        const response = await fetch(`${API_BASE_URL}/stream-status`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ chatId, traceId }),
        });
        if (!response.ok) return null;
        return response.json();
    } catch {
        return null;
    }
}

// Fetch all connectors
export async function getConnectors(): Promise<Connector[]> {
    try {
        const response = await fetch(`${API_BASE_URL}/connectors`);
        if (!response.ok) throw new Error('Failed to fetch connectors');
        const data = await response.json();
        return data.connectors || [];
    } catch (error) {
        console.warn('Failed to fetch connectors:', error);
        // Return empty array - data should come from backend
        return [];
    }
}

// Upload CSV file
export async function uploadCSV(name: string, csvContent: string, replace = false): Promise<CSVUploadResponse> {
    const response = await fetch(`${API_BASE_URL}/upload-csv`, {
        method: 'POST',
        headers: {
            'Content-Type': 'application/json',
        },
        body: JSON.stringify({ name, csvContent, replace }),
    });

    if (!response.ok) {
        const error = await response.json();
        throw new Error(error.error || 'Upload failed');
    }

    return response.json();
}

// Connect to Supabase/PostgreSQL database
export interface SupabaseConnectConfig {
    name: string;
    host: string;
    port?: number;
    user?: string;
    password: string;
    database?: string;
    schema?: string;
}

export async function connectSupabase(
    config: SupabaseConnectConfig
): Promise<SupabaseConnectResponse> {
    const response = await fetch(`${API_BASE_URL}/connect-supabase`, {
        method: 'POST',
        headers: {
            'Content-Type': 'application/json',
        },
        body: JSON.stringify({
            name: config.name,
            mode: 'fields',
            host: config.host,
            port: config.port || 5432,
            user: config.user || 'postgres',
            password: config.password,
            database: config.database || 'postgres',
            schema: config.schema || 'public',
        }),
    });

    if (!response.ok) {
        const error = await response.json();
        throw new Error(error.error || 'Connection failed');
    }

    return response.json();
}

// Update an existing connector
export async function updateConnector(
    connectorId: string,
    name?: string,
    connectionString?: string,
    schema?: string
): Promise<{ success: boolean; message: string }> {
    const response = await fetch(`${API_BASE_URL}/connectors/update`, {
        method: 'POST',
        headers: {
            'Content-Type': 'application/json',
        },
        body: JSON.stringify({ connectorId, name, connectionString, schema }),
    });

    if (!response.ok) {
        const error = await response.json();
        throw new Error(error.error || 'Update failed');
    }

    return response.json();
}

// Delete a connector
export async function deleteConnector(
    connectorId: string
): Promise<{ success: boolean; message: string }> {
    const response = await fetch(`${API_BASE_URL}/connectors/delete`, {
        method: 'POST',
        headers: {
            'Content-Type': 'application/json',
        },
        body: JSON.stringify({ connectorId }),
    });

    if (!response.ok) {
        const error = await response.json();
        throw new Error(error.error || 'Delete failed');
    }

    return response.json();
}

// Duplicate a connector with all its configuration
export async function duplicateConnector(
    connectorId: string,
    newName?: string
): Promise<{ success: boolean; message: string; connector: { id: string; name: string; type: string } }> {
    const response = await fetch(`${API_BASE_URL}/connectors/duplicate`, {
        method: 'POST',
        headers: {
            'Content-Type': 'application/json',
        },
        body: JSON.stringify({ connectorId, newName }),
    });

    if (!response.ok) {
        const error = await response.json();
        throw new Error(error.error || 'Duplicate failed');
    }

    return response.json();
}

// Ontology types
export interface OntologyNode {
    id: string;
    label: string;
    type: 'hub' | 'standard';
    x: number;
    y: number;
    description?: string;
    attributes?: string[];
    metrics?: string[];
    rowCount?: number;
}

export interface OntologyLink {
    source: string;
    target: string;
    label?: string;
    cardinality?: '1:1' | '1:N' | 'N:1' | 'N:N';
}

export interface Ontology {
    id: string;
    name: string;
    nodes: OntologyNode[];
    links: OntologyLink[];
}

export interface OntologyResponse {
    ontology: Ontology;
    available?: { id: string; name: string }[];
    source: 'connector' | 'file' | 'default';
}

// Fetch ontology data
export async function getOntology(connectorId?: string): Promise<OntologyResponse> {
    const url = connectorId
        ? `${API_BASE_URL}/ontology?connectorId=${encodeURIComponent(connectorId)}`
        : `${API_BASE_URL}/ontology`;

    const response = await fetch(url);

    if (!response.ok) {
        // Return default empty ontology
        return {
            ontology: {
                id: 'default',
                name: 'No Data Connected',
                nodes: [{
                    id: 'placeholder',
                    label: 'Connect a Data Source',
                    type: 'hub',
                    x: 400,
                    y: 300,
                    description: 'Add a connector from the Connectors page to see your data model',
                    attributes: [],
                    metrics: [],
                    rowCount: 0
                }],
                links: []
            },
            available: [],
            source: 'default'
        };
    }

    return response.json();
}

// Conversation types for Recents sidebar
export interface ConversationSummary {
    id: string;
    title: string;
    messageCount: number;
    lastUpdated: string;
}

// Get list of recent conversations for sidebar
export async function getConversations(): Promise<ConversationSummary[]> {
    try {
        const response = await fetch(`${API_BASE_URL}/conversations`);
        if (!response.ok) return [];
        const data = await response.json();
        return data.conversations || [];
    } catch {
        console.error('Failed to fetch conversations');
        return [];
    }
}

// Get a single conversation with all messages
export interface ConversationMessage {
    id: string;
    role: 'user' | 'assistant' | 'system';
    content: string;
    sqlQuery?: string;
    dataJson?: string;
    chart?: string;
    createdAt?: string;
}

export interface ConversationDetail {
    conversation: {
        id: string;
        title: string;
        createdAt: string;
        updatedAt: string;
        ontology?: string;
    };
    messages: ConversationMessage[];
}

export async function getConversation(chatId: string): Promise<ConversationDetail | null> {
    try {
        const response = await fetch(`${API_BASE_URL}/conversations/${chatId}`);
        if (!response.ok) return null;
        return response.json();
    } catch {
        console.error('Failed to fetch conversation');
        return null;
    }
}

// Delete a conversation
export async function deleteConversation(chatId: string): Promise<boolean> {
    try {
        const response = await fetch(`${API_BASE_URL}/conversations/${chatId}`, {
            method: 'DELETE',
        });
        return response.ok;
    } catch {
        console.error('Failed to delete conversation');
        return false;
    }
}
