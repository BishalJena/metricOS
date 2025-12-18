'use client';

import { SharedSidebar } from '@/components/SharedSidebar';
import { useState, useRef, useEffect, useCallback } from 'react';
import { sendChatMessage, pollStreamUpdate, StreamUpdate } from '@/lib/api';

// --- Types ---

interface Message {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  timestamp: string;
  status?: 'streaming' | 'complete' | 'error';
  // Enhanced fields for "Notebook" style
  steps?: ExecutionStep[];
}

interface ExecutionStep {
  id: string;
  type: 'code' | 'sql' | 'data' | 'visualization' | 'analysis';
  title: string;
  status: 'running' | 'complete' | 'pending';
  content?: string; // Code or Text
  output?: string; // Logs or Data JSON or Image URL
  language?: string;
}

interface Conversation {
  id: string;
  title: string;
  messages: Message[];
}

// --- Icons ---
const Icons = {
  Send: () => <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><line x1="22" y1="2" x2="11" y2="13" /><polygon points="22 2 15 22 11 13 2 9 22 2" /></svg>,
  User: () => <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2" /><circle cx="12" cy="7" r="4" /></svg>,
  Plus: () => <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M12 5v14M5 12h14" /></svg>,
  Wrench: () => <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M14.7 6.3a1 1 0 0 0 0 1.4l1.6 1.6a1 1 0 0 0 1.4 0l3.77-3.77a6 6 0 0 1-7.94 7.94l-6.91 6.91a2.12 2.12 0 0 1-3-3l6.91-6.91a6 6 0 0 1 7.94-7.94l-3.76 3.76z" /></svg>,
  FileText: () => <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" /><polyline points="14 2 14 8 20 8" /><line x1="16" y1="13" x2="8" y2="13" /><line x1="16" y1="17" x2="8" y2="17" /><polyline points="10 9 9 9 8 9" /></svg>,
  Code: () => <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><polyline points="16 18 22 12 16 6" /><polyline points="8 6 2 12 8 18" /></svg>,
  Play: () => <svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor" stroke="none"><polygon points="5 3 19 12 5 21 5 3" /></svg>,
  Check: () => <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#10b981" strokeWidth="3"><polyline points="20 6 9 17 4 12" /></svg>,
  Image: () => <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><rect x="3" y="3" width="18" height="18" rx="2" /><circle cx="8.5" cy="8.5" r="1.5" /><polyline points="21 15 16 10 5 21" /></svg>,
  Globe: () => <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><circle cx="12" cy="12" r="10" /><line x1="2" y1="12" x2="22" y2="12" /><path d="M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z" /></svg>,
  Database: () => <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><ellipse cx="12" cy="5" rx="9" ry="3" /><path d="M21 12c0 1.66-4 3-9 3s-9-1.34-9-3" /><path d="M3 5v14c0 1.66 4 3 9 3s9-1.34 9-3V5" /></svg>,
  Graph: () => <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><circle cx="18" cy="5" r="3" /><circle cx="6" cy="12" r="3" /><circle cx="18" cy="19" r="3" /><line x1="8.59" y1="13.51" x2="15.42" y2="17.49" /><line x1="15.41" y1="6.51" x2="8.59" y2="10.49" /></svg>,
  Paperclip: () => <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M21.44 11.05l-9.19 9.19a6 6 0 0 1-8.49-8.49l9.19-9.19a4 4 0 0 1 5.66 5.66l-9.2 9.19a2 2 0 0 1-2.83-2.83l8.49-8.48" /></svg>,
  Tableau: () => <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M12 2v20M2 12h20M12 2l10 10M2 12L12 22" /></svg>, // Mock spark
  PowerBI: () => <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><rect x="2" y="10" width="4" height="12" /><rect x="10" y="6" width="4" height="16" /><rect x="18" y="2" width="4" height="20" /></svg>,
};

// --- Helper: Map stream update to execution steps ---
function mapStreamToSteps(update: StreamUpdate): ExecutionStep[] {
  const steps: ExecutionStep[] = [];
  const status = update.status;

  // Understanding step (always show first)
  const understandingComplete = ['compiling', 'querying', 'summarizing', 'complete'].includes(status);
  steps.push({
    id: 's0',
    type: 'analysis',
    title: 'Understanding',
    status: status === 'understanding' || status === 'received' ? 'running' : understandingComplete ? 'complete' : 'pending',
    content: update.statusMessage || 'Analyzing your question...'
  });

  // SQL step (show when SQL is available or compiling)
  if (update.sql || ['compiling', 'querying', 'summarizing', 'complete'].includes(status)) {
    const sqlComplete = ['querying', 'summarizing', 'complete'].includes(status);
    steps.push({
      id: 's1',
      type: 'sql',
      title: 'SQL Query',
      status: status === 'compiling' ? 'running' : sqlComplete ? 'complete' : 'pending',
      content: update.sql || 'Generating SQL...'
    });
  }

  // Data step (show when data is available or querying)
  if (update.dataJson || ['querying', 'summarizing', 'complete'].includes(status)) {
    const dataComplete = ['summarizing', 'complete'].includes(status);
    steps.push({
      id: 's2',
      type: 'data',
      title: 'Query Results',
      status: status === 'querying' ? 'running' : dataComplete ? 'complete' : 'pending',
      output: update.dataJson || 'Running query...'
    });
  }

  // Analysis step (show when message is available or summarizing)
  if (update.message || ['summarizing', 'complete'].includes(status)) {
    steps.push({
      id: 's3',
      type: 'analysis',
      title: 'Analysis',
      status: status === 'summarizing' ? 'running' : status === 'complete' ? 'complete' : 'pending',
      content: update.message || 'Generating summary...'
    });
  }

  // Visualization step (if chart is available)
  if (update.chart) {
    steps.push({
      id: 's4',
      type: 'visualization',
      title: 'Visualization',
      status: 'complete',
      output: update.chart
    });
  }

  return steps;
}

// --- Main Component ---

export default function Home() {
  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [activeId, setActiveId] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const [inputValue, setInputValue] = useState('');
  const pollingRef = useRef<NodeJS.Timeout | null>(null);

  const activeConversation = conversations.find(c => c.id === activeId);
  const messages = activeConversation?.messages || [];

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  // Cleanup polling on unmount
  useEffect(() => {
    return () => {
      if (pollingRef.current) {
        clearInterval(pollingRef.current);
      }
    };
  }, []);

  // Poll for stream updates
  const pollForUpdates = useCallback((chatId: string, traceId: string, assistantMsgId: string) => {
    // Clear any existing polling
    if (pollingRef.current) {
      clearInterval(pollingRef.current);
    }

    pollingRef.current = setInterval(async () => {
      try {
        const update = await pollStreamUpdate(chatId, traceId);
        if (!update) return;

        // Map stream data to UI steps
        const steps = mapStreamToSteps(update);

        // Update conversation state
        setConversations(prev => prev.map(c => {
          if (c.id !== chatId) return c;
          return {
            ...c,
            messages: c.messages.map(m => {
              if (m.id !== assistantMsgId) return m;
              return {
                ...m,
                steps,
                status: update.status === 'complete' ? 'complete' : update.status === 'error' ? 'error' : 'streaming',
                content: update.error || update.statusMessage || m.content
              };
            })
          };
        }));

        // Stop polling on complete or error
        if (update.status === 'complete' || update.status === 'error') {
          if (pollingRef.current) {
            clearInterval(pollingRef.current);
            pollingRef.current = null;
          }
          setIsLoading(false);
        }
      } catch (error) {
        console.error('Polling error:', error);
      }
    }, 1000); // Poll every 1 second
  }, []);

  const handleSend = async (content: string) => {
    if (!content.trim() || isLoading) return;

    let chatId = activeId;
    if (!chatId) {
      chatId = `chat_${Date.now()}`;
      setConversations(prev => [{ id: chatId!, title: content.slice(0, 20) + '...', messages: [] }, ...prev]);
      setActiveId(chatId);
    }

    // User Message
    const userMsg: Message = {
      id: `msg_${Date.now()}`,
      role: 'user',
      content,
      timestamp: new Date().toISOString(),
    };

    // Assistant Placeholder - will be updated by stream polling
    const assistantMsgId = `msg_${Date.now() + 1}`;
    const assistantMsg: Message = {
      id: assistantMsgId,
      role: 'assistant',
      content: 'Processing your question...',
      timestamp: new Date().toISOString(),
      status: 'streaming',
      steps: [{
        id: 's0',
        type: 'analysis',
        title: 'Understanding',
        status: 'running',
        content: 'Connecting to backend...'
      }],
    };

    setConversations(prev =>
      prev.map(c =>
        c.id === chatId
          ? { ...c, messages: [...c.messages, userMsg, assistantMsg] }
          : c
      )
    );

    setInputValue('');
    setIsLoading(true);

    try {
      // Call real API
      const response = await sendChatMessage({
        message: content,
        conversationId: chatId
      });

      // Start polling for updates
      pollForUpdates(chatId!, response.traceId, assistantMsgId);

    } catch (error) {
      console.error('API error:', error);

      // Update with error state
      setConversations(prev =>
        prev.map(c =>
          c.id === chatId
            ? {
              ...c,
              messages: c.messages.map(m =>
                m.id === assistantMsgId
                  ? {
                    ...m,
                    status: 'error' as const,
                    content: `Failed to connect to backend: ${error instanceof Error ? error.message : 'Unknown error'}`,
                    steps: [{
                      id: 's0',
                      type: 'analysis' as const,
                      title: 'Error',
                      status: 'complete' as const,
                      content: `Connection failed. Make sure the Motia backend is running on port 3001.\n\nRun: cd app && npm run dev`
                    }]
                  }
                  : m
              )
            }
            : c
        )
      );
      setIsLoading(false);
    }
  };


  return (
    <div className="flex h-screen bg-[#f9fafb]">
      <SharedSidebar />

      <main className="flex-1 flex flex-col min-w-0 bg-white">

        {/* Messages / Welcome */}
        <div className="flex-1 overflow-y-auto scroll-smooth">
          {messages.length === 0 ? (
            <WelcomeScreen onSend={handleSend} />
          ) : (
            <div className="max-w-4xl mx-auto px-6 py-8 space-y-10">
              {messages.map(msg => <ThreadMessage key={msg.id} message={msg} />)}
              <div ref={messagesEndRef} />
            </div>
          )}
        </div>

        {/* Suggestion Chips */}
        {messages.length > 0 && !isLoading && (
          <div className="max-w-4xl mx-auto px-6 mb-4 w-full flex gap-2 overflow-x-auto">
            {['Show me a visualization', "Let's keep going", 'Create automated playbook'].map(chip => (
              <button
                key={chip}
                onClick={() => handleSend(chip)}
                className="whitespace-nowrap px-4 py-2 bg-[#fff1f1] text-[#b94a4a] border border-[#FFA4A4]/50 rounded-full text-xs font-medium hover:bg-[#ffe4e4] transition-colors flex items-center gap-2"
              >
                {chip === 'Show me a visualization' && <Icons.Image />}
                {chip}
              </button>
            ))}
          </div>
        )}

        {/* Input Area */}
        <div className="p-6 pt-2">
          <div className="max-w-4xl mx-auto relative cursor-text group">

            {/* Main Border Container */}
            <div className={`relative flex flex-col bg-white rounded-xl border transition-all shadow-sm ${isLoading ? 'border-gray-200' : 'border-gray-300 focus-within:border-[#FFA4A4] focus-within:ring-1 focus-within:ring-[#FFA4A4]'}`}>

              {/* Status Header */}
              <div className="px-4 py-2 border-b border-gray-100 bg-gray-50/50 rounded-t-xl">
                <span className="text-xs text-gray-500 font-medium">{isLoading ? 'Ana is analyzing...' : 'Ana is waiting for your input'}</span>
              </div>

              {/* Text Input */}
              <textarea
                value={inputValue}
                onChange={e => setInputValue(e.target.value)}
                onKeyDown={e => e.key === 'Enter' && !e.shiftKey && handleSend(inputValue)}
                disabled={isLoading}
                placeholder="Message Ana..."
                className="w-full py-4 px-4 text-gray-900 placeholder:text-gray-400 bg-transparent outline-none text-[15px] resize-none min-h-[60px]"
                rows={2}
              />

              {/* Bottom Toolbar */}
              <div className="px-3 pb-3 flex items-center justify-between">
                <div className="flex items-center gap-2 relative">
                  {/* Plus Menu */}
                  <PopoverMenu
                    trigger={<button className="w-9 h-9 flex items-center justify-center rounded-lg border border-gray-200 text-gray-500 hover:bg-gray-50 hover:text-gray-700 transition-colors"><Icons.Plus /></button>}
                    content={
                      <div className="w-56 py-1">
                        <button className="w-full text-left px-4 py-2 hover:bg-gray-50 text-sm text-gray-700 flex items-center gap-3">
                          <span className="text-gray-400"><Icons.Paperclip /></span> Attach a file
                        </button>
                        <div className="h-px bg-gray-100 my-1"></div>
                        <button className="w-full text-left px-4 py-2 hover:bg-gray-50 text-sm text-gray-400 flex items-center gap-3 cursor-not-allowed">
                          <span className="text-orange-300"><Icons.Tableau /></span> Attach Tableau
                        </button>
                        <button className="w-full text-left px-4 py-2 hover:bg-gray-50 text-sm text-gray-400 flex items-center gap-3 cursor-not-allowed">
                          <span className="text-yellow-400"><Icons.PowerBI /></span> Attach Power BI
                        </button>
                      </div>
                    }
                  />

                  {/* Settings Menu */}
                  <PopoverMenu
                    trigger={<button className="w-9 h-9 flex items-center justify-center rounded-lg border border-gray-200 text-gray-500 hover:bg-gray-50 hover:text-gray-700 transition-colors"><Icons.Wrench /></button>}
                    content={
                      <div className="w-64 p-4">
                        <div className="text-xs font-semibold text-gray-500 mb-3 uppercase tracking-wider">Settings</div>
                        <div className="space-y-3">
                          <ToggleRow icon={<Icons.Globe />} label="Web Search" defaultChecked={true} />
                          <ToggleRow icon={<Icons.Database />} label="Text to SQL" defaultChecked={false} />
                          <ToggleRow icon={<Icons.Graph />} label="Ontology" defaultChecked={false} />
                        </div>
                      </div>
                    }
                  />

                  {/* Reports Button */}
                  <div className="relative group/tooltip">
                    <button className="h-9 px-3 flex items-center gap-2 rounded-lg border border-gray-200 text-gray-600 bg-gray-50 hover:bg-gray-100 transition-colors text-sm font-medium">
                      <Icons.FileText /> Reports
                    </button>
                    {/* Tooltip */}
                    <div className="absolute bottom-full left-1/2 -translate-x-1/2 mb-2 px-3 py-1.5 bg-white border border-gray-200 shadow-lg text-gray-700 text-xs rounded-lg whitespace-nowrap opacity-0 group-hover/tooltip:opacity-100 transition-opacity pointer-events-none">
                      Enable report mode
                    </div>
                  </div>
                </div>

                {/* Send Button */}
                <button
                  onClick={() => handleSend(inputValue)}
                  disabled={!inputValue.trim()}
                  className={`p-2 rounded-lg transition-all ${inputValue.trim() ? 'bg-[#FFA4A4] text-gray-900 hover:bg-[#ff8f8f] shadow-md' : 'bg-gray-100 text-gray-300'}`}
                >
                  <Icons.Send />
                </button>
              </div>
            </div>

            {/* Disclaimer */}
            <div className="text-right mt-2 flex justify-end">
              <span className="text-[10px] text-gray-400">Ana can make mistakes. Please double-check responses.</span>
            </div>

          </div>
        </div>
      </main>
    </div>
  );
}

// --- Helper Components ---

function PopoverMenu({ trigger, content }: { trigger: React.ReactNode, content: React.ReactNode }) {
  const [isOpen, setIsOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (menuRef.current && !menuRef.current.contains(event.target as Node)) {
        setIsOpen(false);
      }
    }
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  return (
    <div className="relative" ref={menuRef}>
      <div onClick={() => setIsOpen(!isOpen)}>{trigger}</div>
      {isOpen && (
        <div className="absolute bottom-full left-0 mb-2 bg-white rounded-xl shadow-xl border border-gray-100 z-50 animate-in fade-in zoom-in-95 duration-100 origin-bottom-left">
          {content}
        </div>
      )}
    </div>
  );
}

function ToggleRow({ icon, label, defaultChecked }: { icon: React.ReactNode, label: string, defaultChecked: boolean }) {
  const [checked, setChecked] = useState(defaultChecked);
  return (
    <div className="flex items-center justify-between">
      <div className="flex items-center gap-3 text-gray-500">
        {icon}
        <span className="text-sm">{label}</span>
      </div>
      <button
        onClick={() => setChecked(!checked)}
        className={`w-9 h-5 rounded-full transition-colors relative ${checked ? 'bg-[#FFA4A4]' : 'bg-gray-200'}`}
      >
        <div className={`absolute top-0.5 w-4 h-4 bg-white rounded-full transition-transform shadow-sm ${checked ? 'left-4.5 translate-x-0.5' : 'left-0.5'}`} />
      </button>
    </div>
  );
}

function WelcomeScreen({ onSend }: { onSend: (msg: string) => void }) {
  const suggestions = [
    { label: "Check total revenue", query: "What's our total revenue?" },
    { label: "Top customers", query: "Show me top 5 customers by order value" },
    { label: "Product breakdown", query: "Revenue breakdown by product category" },
    { label: "Visualization", query: "Show me a visualization of hourly patterns" },
  ];

  return (
    <div className="flex flex-col items-center justify-center h-[80vh] text-center px-4">
      <div className="w-16 h-16 bg-[#BADFDB] rounded-2xl flex items-center justify-center shadow-xl shadow-[#BADFDB]/30 mb-8 border border-[#a0ceca]">
        <span className="text-[#b94a4a] text-2xl font-bold">M</span>
      </div>
      <h1 className="text-3xl font-semibold text-gray-900 mb-2 tracking-tight">Welcome to MetricOS</h1>
      <p className="text-gray-500 mb-10 max-w-md">I can help you explore your data, write SQL, and create visualizations. Just ask!</p>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-3 max-w-2xl w-full">
        {suggestions.map((s, i) => (
          <button
            key={i}
            onClick={() => onSend(s.query)}
            className="flex flex-col items-start p-4 rounded-xl border border-gray-200 hover:border-[#FFA4A4]/50 hover:bg-[#fff1f1] transition-all text-left group bg-white shadow-sm hover:shadow-md"
          >
            <span className="font-medium text-gray-800 group-hover:text-[#b94a4a] transition-colors">{s.label}</span>
            <span className="text-xs text-gray-400 mt-1">{s.query}</span>
          </button>
        ))}
      </div>
    </div>
  );
}

// --- Thread Style Message Component ---

function ThreadMessage({ message }: { message: Message }) {
  const isUser = message.role === 'user';

  return (
    <div className="flex gap-4 group">
      {/* Avatar Column */}
      <div className="flex-shrink-0 flex flex-col items-center">
        {isUser ? (
          <div className="w-8 h-8 rounded-full bg-indigo-100 flex items-center justify-center text-indigo-700 font-medium text-xs">
            B
          </div>
        ) : (
          <div className="w-8 h-8 rounded-lg bg-[#FFA4A4] flex items-center justify-center text-gray-900 font-bold text-xs shadow-sm">
            M
          </div>
        )}
      </div>

      {/* Content Column */}
      <div className="flex-1 min-w-0 space-y-2">
        {/* Header */}
        <div className="flex items-center gap-2">
          <span className="font-semibold text-sm text-gray-900">{isUser ? 'Bishalspace' : 'Ana'}</span>
          {!isUser && (
            <span className="px-1.5 py-0.5 rounded bg-blue-50 text-blue-700 text-[10px] font-medium border border-blue-100">AI</span>
          )}
        </div>

        {/* Body */}
        {isUser ? (
          <div className="bg-gray-100/80 px-4 py-3 rounded-lg text-gray-800 max-w-2xl text-[15px] leading-relaxed">
            {message.content}
          </div>
        ) : (
          <div className="space-y-6">
            {/* Intro Text */}
            {message.content && (
              <div className="text-gray-800 text-[15px] leading-relaxed max-w-3xl">
                {message.content}
              </div>
            )}

            {/* Execution Steps */}
            {message.steps?.map((step) => (
              <div key={step.id} className="border border-gray-200 rounded-lg overflow-hidden bg-white shadow-sm max-w-4xl transition-all">
                {/* Step Header */}
                <div className="px-4 py-2 bg-gray-50/80 border-b border-gray-200 flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    {step.status === 'running' ? (
                      <div className="w-3 h-3 border-2 border-[#FFA4A4] border-t-transparent rounded-full animate-spin" />
                    ) : step.status === 'complete' ? (
                      <Icons.Check />
                    ) : (
                      <div className="w-3 h-3 rounded-full bg-gray-300" />
                    )}
                    <span className="text-xs font-semibold uppercase tracking-wider text-gray-600">{step.title}</span>
                  </div>
                  <div className="flex gap-2">
                    <button className="text-[10px] uppercase font-medium text-gray-400 hover:text-gray-600">Code</button>
                    <button className="text-[10px] uppercase font-medium text-gray-400 hover:text-gray-600">Output</button>
                  </div>
                </div>

                {/* Step Content */}
                <div className="p-0">
                  {step.type === 'code' || step.type === 'sql' ? (
                    <div className="bg-[#fbfcff] p-4 font-mono text-xs text-gray-800 overflow-x-auto border-t border-dashed border-gray-100">
                      <pre>{step.content}</pre>
                    </div>
                  ) : null}

                  {step.type === 'data' && step.output ? (
                    <div className="p-4 font-mono text-xs text-gray-600 whitespace-pre-wrap bg-white">
                      {step.output}
                    </div>
                  ) : null}

                  {step.type === 'visualization' && step.output ? (
                    <div className="p-4 flex flex-col items-center bg-white">
                      {/* Mock Heatmap */}
                      <div className="w-full h-64 bg-gradient-to-br from-yellow-100 via-orange-100 to-red-100 rounded border border-gray-100 flex items-center justify-center relative overflow-hidden">
                        <div className="absolute inset-0 flex flex-wrap content-start">
                          {Array.from({ length: 40 }).map((_, i) => (
                            <div key={i} className="w-[10%] h-[20%] border-[0.5px] border-white/50" style={{ backgroundColor: `rgba(255, 100, 0, ${Math.random() * 0.8 + 0.1})` }}></div>
                          ))}
                        </div>
                        <button className="absolute bottom-2 right-2 px-2 py-1 bg-white/90 shadow text-[10px] rounded border border-gray-200 flex items-center gap-1 hover:bg-white">
                          <Icons.Image /> Open
                        </button>
                      </div>
                      <p className="mt-2 text-xs text-center text-gray-400 italic">Generated using Python matplotlib</p>
                    </div>
                  ) : null}

                  {step.type === 'analysis' && step.content ? (
                    <div className="p-5 text-sm text-gray-800 leading-relaxed space-y-2 bg-white">
                      {step.content.split('\n').map((line, i) => {
                        if (line.startsWith('###')) return <h3 key={i} className="text-base font-bold text-gray-900 mt-4 mb-2">{line.replace('###', '')}</h3>
                        if (line.startsWith('**')) return <strong key={i} className="block mt-2">{line.replace(/\*\*/g, '')}</strong>
                        return <p key={i}>{line}</p>
                      })}
                    </div>
                  ) : null}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
