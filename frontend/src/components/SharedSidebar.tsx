'use client';

import Link from 'next/link';
import { usePathname, useSearchParams } from 'next/navigation';
import { useState, useEffect, useRef, Suspense } from 'react';
import { getConversations, deleteConversation, ConversationSummary } from '@/lib/api';

const Icons = {
    NewChat: () => <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M12 5v14M5 12h14" /></svg>,
    Threads: () => <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" /></svg>,
    Playbooks: () => <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20" /><path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z" /></svg>,
    Inbox: () => <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M4 4h16c1.1 0 2 .9 2 2v12c0 1.1-.9 2-2 2H4c-1.1 0-2-.9-2-2V6c0-1.1.9-2 2-2z" /><polyline points="22,6 12,13 2,6" /></svg>,
    Connectors: () => <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><circle cx="12" cy="12" r="3" /><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1 0 2.83 2 2 0 0 1-2.83 0l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-2 2 2 2 0 0 1-2-2v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 0 1-2.83 0 2 2 0 0 1 0-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1-2-2 2 2 0 0 1 2-2h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 0 1 0-2.83 2 2 0 0 1 2.83 0l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 2-2 2 2 0 0 1 2 2v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 0 1 2.83 0 2 2 0 0 1 0 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 2 2 2 2 0 0 1-2 2h-.09a1.65 1.65 0 0 0-1.51 1z" /></svg>,
    Ontology: () => <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16z" /><polyline points="3.27 6.96 12 12.01 20.73 6.96" /><line x1="12" y1="22.08" x2="12" y2="12" /></svg>,
    Settings: () => <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><circle cx="12" cy="12" r="3" /><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1 0 2.83 2 2 0 0 1-2.83 0l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-2 2 2 2 0 0 1-2-2v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 0 1-2.83 0 2 2 0 0 1 0-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1-2-2 2 2 0 0 1 2-2h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 0 1 0-2.83 2 2 0 0 1 2.83 0l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 2-2 2 2 0 0 1 2 2v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 0 1 2.83 0 2 2 0 0 1 0 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 2 2 2 2 0 0 1-2 2h-.09a1.65 1.65 0 0 0-1.51 1z" /></svg>,
    ChevronDown: () => <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M6 9l6 6 6-6" /></svg>,
    ChevronLeft: () => <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M15 18l-6-6 6-6" /></svg>,
    ChevronRight: () => <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M9 18l6-6-6-6" /></svg>,
    Menu: () => <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><line x1="3" y1="12" x2="21" y2="12" /><line x1="3" y1="6" x2="21" y2="6" /><line x1="3" y1="18" x2="21" y2="18" /></svg>,
    Chat: () => <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" /></svg>,
    Trash: () => <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><polyline points="3 6 5 6 21 6" /><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2" /></svg>,
};

// Breakpoint for auto-collapse (lg breakpoint = 1024px)
const COLLAPSE_BREAKPOINT = 1024;

// Wrapper component with Suspense boundary
export function SharedSidebar() {
    return (
        <Suspense fallback={<SidebarFallback />}>
            <SharedSidebarContent />
        </Suspense>
    );
}

// Fallback for Suspense
function SidebarFallback() {
    return <aside className="w-16 bg-[#BADFDB] flex flex-col py-4" />;
}

// Main sidebar content (uses useSearchParams)
function SharedSidebarContent() {
    const pathname = usePathname();
    const searchParams = useSearchParams();
    const activeChatId = searchParams.get('chat');
    const [isCollapsed, setIsCollapsed] = useState(false);
    const [isAutoCollapsed, setIsAutoCollapsed] = useState(false);
    const [recentChats, setRecentChats] = useState<ConversationSummary[]>([]);

    // Track deleted IDs locally to filter from server refreshes
    const deletedIdsRef = useRef<Set<string>>(new Set());

    // Fetch recent conversations (filtering out locally deleted ones)
    useEffect(() => {
        const fetchRecents = async () => {
            const conversations = await getConversations();
            // Filter out any IDs we've deleted locally
            const filtered = conversations.filter(c => !deletedIdsRef.current.has(c.id));
            setRecentChats(filtered.slice(0, 5)); // Show max 5 in sidebar
        };
        fetchRecents();
        // Refresh every 30 seconds
        const interval = setInterval(fetchRecents, 30000);
        return () => clearInterval(interval);
    }, []);

    // Auto-collapse on smaller screens
    useEffect(() => {
        const handleResize = () => {
            const shouldAutoCollapse = window.innerWidth < COLLAPSE_BREAKPOINT;
            setIsAutoCollapsed(shouldAutoCollapse);
            if (shouldAutoCollapse) {
                setIsCollapsed(true);
            }
        };

        // Check on mount
        handleResize();

        window.addEventListener('resize', handleResize);
        return () => window.removeEventListener('resize', handleResize);
    }, []);

    const isActive = (path: string) => pathname === path;

    // Handle chat deletion with optimistic UI update
    const handleDeleteChat = async (chatId: string, e: React.MouseEvent) => {
        e.preventDefault();
        e.stopPropagation();

        if (!confirm('Delete this conversation?')) return;

        // Track this ID as deleted locally (prevents reappearing on refresh)
        deletedIdsRef.current.add(chatId);

        // Optimistic update - remove from UI immediately
        setRecentChats(prev => prev.filter(c => c.id !== chatId));

        // If viewing the deleted chat, redirect to home immediately
        if (activeChatId === chatId) {
            window.location.href = '/';
        }

        // Call API in background - don't need to wait since we're tracking locally
        deleteConversation(chatId).then(success => {
            if (!success) {
                console.error('Failed to delete on server, but hidden locally');
            }
        });
    };

    const toggleCollapse = () => {
        setIsCollapsed(!isCollapsed);
    };

    return (
        <aside
            className={`
                ${isCollapsed ? 'w-[60px]' : 'w-[260px]'} 
                bg-[#BADFDB] text-gray-900 flex flex-col flex-shrink-0 h-screen sticky top-0 border-r border-[#a0ceca]
                transition-all duration-300 ease-in-out
            `}
        >
            {/* Header */}
            <div className={`p-4 flex items-center ${isCollapsed ? 'justify-center' : 'justify-between'}`}>
                {isCollapsed ? (
                    <button
                        onClick={toggleCollapse}
                        className="w-8 h-8 bg-white rounded-sm flex items-center justify-center hover:bg-white/80 transition-colors"
                        title="Expand sidebar"
                    >
                        <span className="text-[#FFA4A4] text-xs font-bold">M</span>
                    </button>
                ) : (
                    <>
                        <Link href="/" className="flex items-center gap-2 font-bold text-lg hover:opacity-90 transition-opacity">
                            <div className="w-6 h-6 bg-white rounded-sm flex items-center justify-center">
                                <span className="text-[#FFA4A4] text-xs">M</span>
                            </div>
                            MetricOS
                        </Link>
                        <button
                            onClick={toggleCollapse}
                            className="text-gray-500 hover:text-gray-900 transition-colors"
                            title="Collapse sidebar"
                        >
                            <Icons.ChevronLeft />
                        </button>
                    </>
                )}
            </div>

            {/* New Thread Button */}
            <div className={`${isCollapsed ? 'px-2' : 'px-3'} mb-2`}>
                <a
                    href="/"
                    className={`
                        w-full flex items-center gap-2 ${isCollapsed ? 'justify-center px-2' : 'px-3'} py-2 
                        bg-white/50 hover:bg-white/80 rounded-md text-sm font-medium text-gray-900 
                        transition-colors border border-transparent shadow-sm
                    `}
                    title={isCollapsed ? 'New Thread' : undefined}
                >
                    <Icons.NewChat />
                    {!isCollapsed && 'New Thread'}
                </a>
            </div>

            {/* Main Navigation */}
            <div className="flex-1 overflow-y-auto py-2">
                {!isCollapsed && (
                    <div className="px-4 py-2 text-xs font-semibold text-gray-500 uppercase tracking-wider">Platform</div>
                )}
                <nav className={`space-y-0.5 ${isCollapsed ? 'px-1' : 'px-2'}`}>
                    <NavItem href="/" icon={<Icons.Threads />} label="Threads" active={isActive('/')} collapsed={isCollapsed} />
                    <NavItem href="/inbox" icon={<Icons.Inbox />} label="Inbox" active={isActive('/inbox')} collapsed={isCollapsed} />
                </nav>

                {!isCollapsed && (
                    <>
                        <div className="mt-6 px-4 py-2 text-xs font-semibold text-gray-500 uppercase tracking-wider">Recents</div>
                        {recentChats.length > 0 ? (
                            <nav className="px-2 space-y-0.5">
                                {recentChats.map(chat => {
                                    const isActive = activeChatId === chat.id;
                                    return (
                                        <div
                                            key={chat.id}
                                            className="group relative flex items-center"
                                        >
                                            <Link
                                                href={`/?chat=${chat.id}`}
                                                className={`flex-1 flex items-center gap-2 px-3 py-1.5 rounded-lg text-sm transition-colors truncate ${isActive
                                                    ? 'bg-[#a0ceca]/50 text-gray-900 font-medium'
                                                    : 'text-gray-600 hover:bg-[#a0ceca]/30'
                                                    }`}
                                                title={chat.title}
                                            >
                                                <Icons.Chat />
                                                <span className="truncate pr-6">{chat.title}</span>
                                            </Link>
                                            <button
                                                onClick={(e) => handleDeleteChat(chat.id, e)}
                                                className="absolute right-2 p-1 rounded hover:bg-red-100 text-gray-400 hover:text-red-500 opacity-0 group-hover:opacity-100 transition-opacity"
                                                title="Delete conversation"
                                            >
                                                <Icons.Trash />
                                            </button>
                                        </div>
                                    );
                                })}
                            </nav>
                        ) : (
                            <div className="px-3 py-2 text-xs text-gray-400 italic">
                                No recent threads yet
                            </div>
                        )}
                    </>
                )}
            </div>

            {/* Bottom Navigation */}
            <div className={`${isCollapsed ? 'p-2' : 'p-3'} border-t border-gray-900/10 space-y-1`}>
                <NavItem href="/connectors" icon={<Icons.Connectors />} label="Connectors" active={isActive('/connectors')} collapsed={isCollapsed} />
                <NavItem href="/ontology" icon={<Icons.Ontology />} label="Ontology" active={isActive('/ontology')} collapsed={isCollapsed} />
                <NavItem href="/settings" icon={<Icons.Settings />} label="Settings" active={isActive('/settings')} collapsed={isCollapsed} />
            </div>

            {/* Expand button when collapsed */}
            {isCollapsed && (
                <div className="p-2 border-t border-gray-900/10">
                    <button
                        onClick={toggleCollapse}
                        className="w-full flex items-center justify-center p-2 rounded-lg text-gray-500 hover:bg-[#a0ceca]/50 hover:text-gray-900 transition-colors"
                        title="Expand sidebar"
                    >
                        <Icons.ChevronRight />
                    </button>
                </div>
            )}
        </aside>
    );
}

function NavItem({ icon, label, href, active = false, collapsed = false }: {
    icon: React.ReactNode,
    label: string,
    href: string,
    active?: boolean,
    collapsed?: boolean
}) {
    return (
        <Link
            href={href}
            className={`
                flex items-center gap-2 ${collapsed ? 'justify-center px-2' : 'px-3'} py-2 rounded-lg text-sm font-medium transition-colors 
                ${active ? 'bg-[#FFA4A4] text-gray-900 shadow-sm' : 'text-gray-700 hover:bg-[#a0ceca]/50 hover:text-gray-900'}
            `}
            title={collapsed ? label : undefined}
        >
            <span className="opacity-80 flex-shrink-0">{icon}</span>
            {!collapsed && label}
        </Link>
    );
}
