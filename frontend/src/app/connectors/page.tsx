'use client';

import { SharedSidebar } from '@/components/SharedSidebar';
import { useState, useEffect, useRef } from 'react';
import { getConnectors, uploadCSV, connectSupabase, updateConnector, deleteConnector, duplicateConnector, Connector } from '@/lib/api';

// Icons
const Icons = {
    Search: () => <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><circle cx="11" cy="11" r="8" /><line x1="21" y1="21" x2="16.65" y2="16.65" /></svg>,
    Filter: () => <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><polygon points="22 3 2 3 10 12.46 10 19 14 21 14 12.46 22 3" /></svg>,
    Plus: () => <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><line x1="12" y1="5" x2="12" y2="19" /><line x1="5" y1="12" x2="19" y2="12" /></svg>,
    MoreHorizontal: () => <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><circle cx="12" cy="12" r="1" /><circle cx="19" cy="12" r="1" /><circle cx="5" cy="12" r="1" /></svg>,
    Loader: () => <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="animate-spin"><circle cx="12" cy="12" r="10" strokeOpacity="0.25" /><path d="M12 2a10 10 0 0 1 10 10" /></svg>,
    ChevronDown: () => <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><polyline points="6 9 12 15 18 9" /></svg>,
    ChevronRight: () => <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><polyline points="9 18 15 12 9 6" /></svg>,
    Trash: () => <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><polyline points="3 6 5 6 21 6" /><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2" /></svg>,
    Edit: () => <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7" /><path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z" /></svg>,
    Eye: () => <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z" /><circle cx="12" cy="12" r="3" /></svg>,
    Copy: () => <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><rect x="9" y="9" width="13" height="13" rx="2" ry="2" /><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1" /></svg>,
    X: () => <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><line x1="18" y1="6" x2="6" y2="18" /><line x1="6" y1="6" x2="18" y2="18" /></svg>,
    Database: () => <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><ellipse cx="12" cy="5" rx="9" ry="3" /><path d="M21 12c0 1.66-4 3-9 3s-9-1.34-9-3" /><path d="M3 5v14c0 1.66 4 3 9 3s9-1.34 9-3V5" /></svg>,
    Table: () => <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><rect x="3" y="3" width="18" height="18" rx="2" ry="2" /><line x1="3" y1="9" x2="21" y2="9" /><line x1="3" y1="15" x2="21" y2="15" /><line x1="9" y1="3" x2="9" y2="21" /></svg>,
};

// Data Sources Configuration (exclude SQLite - it's internal)
const DATA_SOURCES = [
    { id: 'supabase', name: 'Supabase', icon: '⚡', active: true },
    { id: 'csv', name: 'CSV Upload', icon: '📄', active: true },
    { id: 'clickhouse', name: 'Clickhouse', icon: '📊', active: false },
    { id: 'postgres', name: 'Postgres', icon: '🐘', active: false },
    { id: 'redshift', name: 'Redshift', icon: '🟥', active: false },
    { id: 'snowflake', name: 'Snowflake', icon: '❄️', active: false },
    { id: 'bigquery', name: 'BigQuery', icon: '🔍', active: false },
    { id: 'azure', name: 'Azure', icon: '☁️', active: false },
    { id: 'aurora', name: 'Aurora', icon: '🅰️', active: false },
    { id: 'tableau', name: 'Tableau', icon: '📊', active: false },
    { id: 'powerbi', name: 'PowerBI', icon: '📉', active: false },
    { id: 'databricks', name: 'Databricks', icon: '🧱', active: false },
    { id: 'motherduck', name: 'Motherduck', icon: '🦆', active: false },
    { id: 'mysql', name: 'MySQL', icon: '🐬', active: false },
    { id: 'sqlserver', name: 'SQL Server', icon: '🗄️', active: false },
    { id: 'athena', name: 'Athena', icon: '🔍', active: false },
];

export default function ConnectorsPage() {
    const [connectors, setConnectors] = useState<Connector[]>([]);
    const [isLoading, setIsLoading] = useState(true);
    const [searchTerm, setSearchTerm] = useState('');
    const [filterType, setFilterType] = useState<string>('all');
    const [sortField, setSortField] = useState<'name' | 'type' | 'created'>('name');
    const [sortDirection, setSortDirection] = useState<'asc' | 'desc'>('asc');

    // Dropdown states
    const [openDropdown, setOpenDropdown] = useState<string | null>(null);

    // Detail Panel
    const [selectedConnector, setSelectedConnector] = useState<Connector | null>(null);

    // Modal State
    const [showUploadModal, setShowUploadModal] = useState(false);
    const [showSupabaseModal, setShowSupabaseModal] = useState(false);
    const [showEditModal, setShowEditModal] = useState(false);
    const [editingConnector, setEditingConnector] = useState<Connector | null>(null);

    // Upload State
    const [datasetName, setDatasetName] = useState('');
    const [csvContent, setCsvContent] = useState('');
    const [isUploading, setIsUploading] = useState(false);
    const fileInputRef = useRef<HTMLInputElement>(null);

    // Supabase State - Individual fields for better UX
    const [supabaseName, setSupabaseName] = useState('');
    const [supabaseHost, setSupabaseHost] = useState('');
    const [supabasePort, setSupabasePort] = useState('5432');
    const [supabaseUser, setSupabaseUser] = useState('postgres');
    const [supabasePassword, setSupabasePassword] = useState('');
    const [supabaseDatabase, setSupabaseDatabase] = useState('postgres');
    const [supabaseSchema, setSupabaseSchema] = useState('public');
    // Legacy support
    const [supabaseUrl, setSupabaseUrl] = useState('');

    // Scroll ref for "Add Sources"
    const addSourcesRef = useRef<HTMLDivElement>(null);

    useEffect(() => {
        fetchConnectors();
    }, []);

    // Close dropdown when clicking outside
    useEffect(() => {
        const handleClickOutside = (e: MouseEvent) => {
            const target = e.target as HTMLElement;
            if (!target.closest('[data-dropdown]')) {
                setOpenDropdown(null);
            }
        };
        document.addEventListener('click', handleClickOutside);
        return () => document.removeEventListener('click', handleClickOutside);
    }, []);

    const fetchConnectors = async () => {
        setIsLoading(true);
        const data = await getConnectors();
        setConnectors(data);
        setIsLoading(false);
    };

    const handleSourceClick = (sourceId: string) => {
        if (sourceId === 'supabase') setShowSupabaseModal(true);
        else if (sourceId === 'csv') setShowUploadModal(true);
    };

    const scrollToSources = () => {
        addSourcesRef.current?.scrollIntoView({ behavior: 'smooth' });
    };

    const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        if (!file) return;
        setDatasetName(file.name.replace(/\.csv$/i, ''));
        const reader = new FileReader();
        reader.onload = (event) => setCsvContent(event.target?.result as string);
        reader.readAsText(file);
    };

    const handleUpload = async () => {
        if (!datasetName || !csvContent) return;
        setIsUploading(true);
        try {
            await uploadCSV(datasetName, csvContent, true);
            setShowUploadModal(false);
            setDatasetName('');
            setCsvContent('');
            fetchConnectors();
        } catch (e) {
            console.error(e);
        } finally {
            setIsUploading(false);
        }
    };

    const handleSupabaseConnect = async () => {
        if (!supabaseName || !supabaseHost || !supabasePassword) return;
        setIsUploading(true);
        try {
            await connectSupabase({
                name: supabaseName,
                host: supabaseHost,
                port: parseInt(supabasePort) || 5432,
                user: supabaseUser || 'postgres',
                password: supabasePassword,
                database: supabaseDatabase || 'postgres',
                schema: supabaseSchema,
            });
            setShowSupabaseModal(false);
            setSupabaseName('');
            setSupabaseHost('');
            setSupabasePassword('');
            fetchConnectors();
        } catch (e) {
            console.error(e);
        } finally {
            setIsUploading(false);
        }
    };

    const toggleDropdown = (id: string) => {
        setOpenDropdown(openDropdown === id ? null : id);
    };

    const handleRowClick = (connector: Connector) => {
        setSelectedConnector(connector);
    };

    const handleEdit = (connector: Connector) => {
        setEditingConnector(connector);
        setSupabaseName(connector.name);
        setSupabaseUrl(''); // Can't show existing URL for security
        setSupabaseSchema('public');
        setShowEditModal(true);
        setOpenDropdown(null);
    };

    const handleDuplicate = async (connector: Connector) => {
        try {
            await duplicateConnector(connector.id);
            fetchConnectors();
        } catch (error) {
            alert(`Failed to duplicate: ${error instanceof Error ? error.message : 'Unknown error'}`);
        }
        setOpenDropdown(null);
    };

    const handleDelete = async (connector: Connector) => {
        if (confirm(`Are you sure you want to delete "${connector.name}"?`)) {
            try {
                await deleteConnector(connector.id);
                // Refresh the list
                fetchConnectors();
                // Close detail panel if this connector was selected
                if (selectedConnector?.id === connector.id) {
                    setSelectedConnector(null);
                }
            } catch (error) {
                alert(`Failed to delete: ${error instanceof Error ? error.message : 'Unknown error'}`);
            }
        }
        setOpenDropdown(null);
    };

    // Filter and sort connectors (exclude coming_soon)
    const filteredConnectors = connectors
        .filter(c => c.status !== 'coming_soon')
        .filter(c => {
            const matchesSearch = c.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
                c.type.toLowerCase().includes(searchTerm.toLowerCase());
            const matchesType = filterType === 'all' || c.type === filterType;
            return matchesSearch && matchesType;
        })
        .sort((a, b) => {
            let valA = a[sortField === 'created' ? 'createdAt' : sortField] || '';
            let valB = b[sortField === 'created' ? 'createdAt' : sortField] || '';
            valA = valA.toString().toLowerCase();
            valB = valB.toString().toLowerCase();
            if (valA < valB) return sortDirection === 'asc' ? -1 : 1;
            if (valA > valB) return sortDirection === 'asc' ? 1 : -1;
            return 0;
        });

    return (
        <div className="flex h-screen bg-[#f9fafb]">
            <SharedSidebar />
            <main className="flex-1 flex flex-col min-w-0 bg-white overflow-y-auto">
                <div className="p-4 lg:p-8 max-w-[1400px] mx-auto w-full">

                    {/* Header */}
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6 lg:mb-8">
                        <div>
                            <h1 className="text-2xl lg:text-3xl font-light text-gray-900 mb-1 lg:mb-2">Connectors</h1>
                            <p className="text-sm lg:text-base text-gray-500">Connect your data sources to start exploring with the Assistant.</p>
                        </div>
                        <button
                            onClick={scrollToSources}
                            className="bg-[#166534] hover:bg-[#14532d] text-white px-4 py-2 rounded-lg font-medium flex items-center gap-2 shadow-sm transition-colors whitespace-nowrap self-start sm:self-auto"
                        >
                            <Icons.Plus /> New Connector
                        </button>
                    </div>

                    {/* Filter Bar */}
                    <div className="flex flex-wrap items-center gap-3 mb-6">
                        <div className="flex-1 min-w-[200px] relative">
                            <span className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400">
                                <Icons.Search />
                            </span>
                            <input
                                type="text"
                                placeholder="Search active connectors..."
                                value={searchTerm}
                                onChange={(e) => setSearchTerm(e.target.value)}
                                className="w-full pl-10 pr-4 py-2 border border-gray-200 rounded-lg text-sm focus:outline-none focus:border-[#166534] focus:ring-1 focus:ring-[#166534]"
                            />
                        </div>

                        <div className="flex items-center gap-2 flex-shrink-0">
                            {/* Filter Dropdown */}
                            <div className="relative" data-dropdown="filter">
                                <button
                                    onClick={() => toggleDropdown('filter')}
                                    className={`flex items-center gap-2 px-3 py-2 border rounded-lg text-sm cursor-pointer hover:border-gray-300 transition-colors ${openDropdown === 'filter' ? 'border-[#166534] bg-green-50' : 'border-gray-200 bg-white text-gray-600'}`}
                                >
                                    <Icons.Filter />
                                    <span>Filter:</span>
                                    <span className="font-medium text-gray-900 capitalize">{filterType === 'all' ? 'All Types' : filterType}</span>
                                    <Icons.ChevronDown />
                                </button>

                                {openDropdown === 'filter' && (
                                    <div className="absolute top-full mt-1 right-0 w-56 bg-white border border-gray-200 rounded-lg shadow-xl py-1 z-50 max-h-[400px] overflow-y-auto">
                                        <button
                                            onClick={() => { setFilterType('all'); setOpenDropdown(null); }}
                                            className={`w-full text-left px-4 py-2.5 text-sm hover:bg-gray-50 flex items-center justify-between ${filterType === 'all' ? 'text-[#166534] font-medium bg-green-50' : 'text-gray-700'}`}
                                        >
                                            <span>All Types</span>
                                            {filterType === 'all' && <span>✓</span>}
                                        </button>
                                        <div className="h-px bg-gray-100 my-1"></div>
                                        {['supabase', 'csv'].map(type => (
                                            <button
                                                key={type}
                                                onClick={() => { setFilterType(type); setOpenDropdown(null); }}
                                                className={`w-full text-left px-4 py-2 text-sm hover:bg-gray-50 flex items-center gap-3 capitalize ${filterType === type ? 'text-[#166534] font-medium bg-green-50' : 'text-gray-700'}`}
                                            >
                                                <span className="text-lg w-5 text-center">
                                                    {type === 'supabase' ? '⚡' : '📄'}
                                                </span>
                                                <span className="flex-1">{type}</span>
                                                {filterType === type && <span>✓</span>}
                                            </button>
                                        ))}
                                    </div>
                                )}
                            </div>

                            {/* Sort Dropdown */}
                            <div className="relative" data-dropdown="sort">
                                <button
                                    onClick={() => toggleDropdown('sort')}
                                    className={`flex items-center gap-2 px-3 py-2 border rounded-lg text-sm cursor-pointer hover:border-gray-300 transition-colors ${openDropdown === 'sort' ? 'border-[#166534] bg-green-50' : 'border-gray-200 bg-white text-gray-600'}`}
                                >
                                    <span>Sort:</span>
                                    <span className="font-medium text-gray-900 capitalize">{sortField}</span>
                                    <span className="text-xs">{sortDirection === 'asc' ? '↑' : '↓'}</span>
                                </button>

                                {openDropdown === 'sort' && (
                                    <div className="absolute top-full mt-1 right-0 w-48 bg-white border border-gray-200 rounded-lg shadow-lg py-1 z-50">
                                        {[{ val: 'name', label: 'Name' }, { val: 'type', label: 'Type' }, { val: 'created', label: 'Created' }].map(opt => (
                                            <button
                                                key={opt.val}
                                                onClick={() => {
                                                    if (sortField === opt.val) {
                                                        setSortDirection(prev => prev === 'asc' ? 'desc' : 'asc');
                                                    } else {
                                                        setSortField(opt.val as any);
                                                        setSortDirection('asc');
                                                    }
                                                    setOpenDropdown(null);
                                                }}
                                                className={`w-full text-left px-4 py-2 text-sm hover:bg-gray-50 flex items-center justify-between ${sortField === opt.val ? 'text-[#166534] font-medium' : 'text-gray-700'}`}
                                            >
                                                {opt.label}
                                                {sortField === opt.val && <span>{sortDirection === 'asc' ? '↑' : '↓'}</span>}
                                            </button>
                                        ))}
                                    </div>
                                )}
                            </div>
                        </div>
                    </div>

                    {/* Main Content Area */}
                    <div className="flex gap-6 mb-12">
                        {/* Active Connectors Table */}
                        <div className={`bg-white border border-gray-200 rounded-lg shadow-sm relative ${selectedConnector ? 'flex-1' : 'w-full'}`}>
                            <table className="w-full text-left border-collapse">
                                <thead>
                                    <tr className="border-b border-gray-100 text-xs font-semibold text-gray-500 uppercase tracking-wider bg-gray-50/50">
                                        <th
                                            className="px-6 py-4 cursor-pointer hover:bg-gray-100 transition-colors select-none"
                                            onClick={() => { setSortField('name'); setSortDirection(prev => sortField === 'name' ? (prev === 'asc' ? 'desc' : 'asc') : 'asc'); }}
                                        >
                                            Name {sortField === 'name' && <span className="ml-1">{sortDirection === 'asc' ? '↑' : '↓'}</span>}
                                        </th>
                                        <th
                                            className="px-6 py-4 cursor-pointer hover:bg-gray-100 transition-colors select-none"
                                            onClick={() => { setSortField('type'); setSortDirection(prev => sortField === 'type' ? (prev === 'asc' ? 'desc' : 'asc') : 'asc'); }}
                                        >
                                            Type {sortField === 'type' && <span className="ml-1">{sortDirection === 'asc' ? '↑' : '↓'}</span>}
                                        </th>
                                        <th
                                            className="px-6 py-4 cursor-pointer hover:bg-gray-100 transition-colors select-none"
                                            onClick={() => { setSortField('created'); setSortDirection(prev => sortField === 'created' ? (prev === 'asc' ? 'desc' : 'asc') : 'asc'); }}
                                        >
                                            Created {sortField === 'created' && <span className="ml-1">{sortDirection === 'asc' ? '↑' : '↓'}</span>}
                                        </th>
                                        <th className="px-6 py-4 w-10"></th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-gray-100">
                                    {isLoading ? (
                                        <tr>
                                            <td colSpan={4} className="px-6 py-12 text-center text-gray-400">
                                                <div className="flex items-center justify-center gap-2">
                                                    <Icons.Loader /> Loading connectors...
                                                </div>
                                            </td>
                                        </tr>
                                    ) : filteredConnectors.length === 0 ? (
                                        <tr>
                                            <td colSpan={4} className="px-6 py-12 text-center text-gray-500">
                                                No connectors found matching your filter.
                                            </td>
                                        </tr>
                                    ) : (
                                        filteredConnectors.map((connector) => (
                                            <tr
                                                key={connector.id}
                                                className={`hover:bg-gray-50/80 transition-colors cursor-pointer ${selectedConnector?.id === connector.id ? 'bg-green-50/50' : ''}`}
                                                onClick={() => handleRowClick(connector)}
                                            >
                                                <td className="px-6 py-4">
                                                    <div className="flex items-center gap-3">
                                                        <div className="w-8 h-8 rounded bg-gray-100 flex items-center justify-center text-lg">
                                                            {connector.icon || (connector.type === 'sqlite' ? '🗄️' : connector.type === 'supabase' ? '⚡' : '📄')}
                                                        </div>
                                                        <div>
                                                            <span className="font-medium text-gray-900">{connector.name}</span>
                                                            {connector.tables && connector.tables.length > 0 && (
                                                                <p className="text-xs text-gray-400">{connector.tables.length} tables</p>
                                                            )}
                                                        </div>
                                                    </div>
                                                </td>
                                                <td className="px-6 py-4">
                                                    <div className="flex items-center gap-2">
                                                        <div className={`w-2 h-2 rounded-full ${connector.status === 'active' ? 'bg-green-500' : 'bg-gray-300'}`}></div>
                                                        <span className="text-sm text-gray-600 capitalize">{connector.type}</span>
                                                    </div>
                                                </td>
                                                <td className="px-6 py-4 text-sm text-gray-500">
                                                    {connector.createdAt || 'Unknown'}
                                                </td>
                                                <td className="px-6 py-4 text-right" onClick={e => e.stopPropagation()}>
                                                    <div className="relative inline-block" data-dropdown={`row-${connector.id}`}>
                                                        <button
                                                            onClick={(e) => { e.stopPropagation(); toggleDropdown(`row-${connector.id}`); }}
                                                            className="text-gray-400 hover:text-gray-600 p-1 rounded-full hover:bg-gray-100"
                                                        >
                                                            <Icons.MoreHorizontal />
                                                        </button>

                                                        {openDropdown === `row-${connector.id}` && (
                                                            <div className="absolute right-0 top-8 w-44 bg-white border border-gray-200 rounded-lg shadow-lg py-1 z-[100]">
                                                                <button
                                                                    onClick={() => { handleRowClick(connector); setOpenDropdown(null); }}
                                                                    className="w-full text-left px-4 py-2 text-sm text-gray-700 hover:bg-gray-50 flex items-center gap-2"
                                                                >
                                                                    <Icons.Eye /> View Details
                                                                </button>
                                                                <button
                                                                    onClick={() => handleEdit(connector)}
                                                                    className="w-full text-left px-4 py-2 text-sm text-gray-700 hover:bg-gray-50 flex items-center gap-2"
                                                                >
                                                                    <Icons.Edit /> Edit Connection
                                                                </button>
                                                                <button
                                                                    onClick={() => handleDuplicate(connector)}
                                                                    className="w-full text-left px-4 py-2 text-sm text-gray-700 hover:bg-gray-50 flex items-center gap-2"
                                                                >
                                                                    <Icons.Copy /> Duplicate
                                                                </button>
                                                                <div className="h-px bg-gray-100 my-1"></div>
                                                                <button
                                                                    onClick={() => handleDelete(connector)}
                                                                    className="w-full text-left px-4 py-2 text-sm text-red-600 hover:bg-red-50 flex items-center gap-2"
                                                                >
                                                                    <Icons.Trash /> Delete
                                                                </button>
                                                            </div>
                                                        )}
                                                    </div>
                                                </td>
                                            </tr>
                                        ))
                                    )}
                                </tbody>
                            </table>
                            <div className="px-6 py-3 border-t border-gray-100 bg-gray-50/50 text-xs text-gray-500">
                                Showing {filteredConnectors.length} results
                            </div>
                        </div>

                        {/* Detail Panel */}
                        {selectedConnector && (
                            <div className="w-80 bg-white border border-gray-200 rounded-lg shadow-sm flex-shrink-0">
                                <div className="p-4 border-b border-gray-100 flex items-center justify-between">
                                    <div className="flex items-center gap-2">
                                        <span className="text-xl">
                                            {selectedConnector.icon || (selectedConnector.type === 'sqlite' ? '🗄️' : selectedConnector.type === 'supabase' ? '⚡' : '📄')}
                                        </span>
                                        <h3 className="font-semibold text-gray-900">{selectedConnector.name}</h3>
                                    </div>
                                    <button
                                        onClick={() => setSelectedConnector(null)}
                                        className="text-gray-400 hover:text-gray-600 p-1 rounded hover:bg-gray-100"
                                    >
                                        <Icons.X />
                                    </button>
                                </div>

                                <div className="p-4 space-y-4">
                                    {/* Status */}
                                    <div>
                                        <p className="text-xs font-medium text-gray-500 uppercase mb-1">Status</p>
                                        <div className="flex items-center gap-2">
                                            <div className={`w-2 h-2 rounded-full ${selectedConnector.status === 'active' ? 'bg-green-500' : 'bg-gray-300'}`}></div>
                                            <span className="text-sm text-gray-700 capitalize">{selectedConnector.status}</span>
                                        </div>
                                    </div>

                                    {/* Type */}
                                    <div>
                                        <p className="text-xs font-medium text-gray-500 uppercase mb-1">Type</p>
                                        <span className="text-sm text-gray-700 capitalize">{selectedConnector.type}</span>
                                    </div>

                                    {/* Created */}
                                    <div>
                                        <p className="text-xs font-medium text-gray-500 uppercase mb-1">Created</p>
                                        <span className="text-sm text-gray-700">{selectedConnector.createdAt || 'Unknown'}</span>
                                    </div>

                                    {/* Row Count */}
                                    {selectedConnector.rowCount !== undefined && (
                                        <div>
                                            <p className="text-xs font-medium text-gray-500 uppercase mb-1">Total Rows</p>
                                            <span className="text-sm text-gray-700">{selectedConnector.rowCount.toLocaleString()}</span>
                                        </div>
                                    )}

                                    {/* Tables */}
                                    {selectedConnector.tables && selectedConnector.tables.length > 0 && (
                                        <div>
                                            <p className="text-xs font-medium text-gray-500 uppercase mb-2">Tables ({selectedConnector.tables.length})</p>
                                            <div className="space-y-1 max-h-48 overflow-y-auto">
                                                {selectedConnector.tables.map((table, idx) => (
                                                    <div key={idx} className="flex items-center gap-2 text-sm text-gray-700 bg-gray-50 px-3 py-2 rounded">
                                                        <Icons.Table />
                                                        <span className="truncate">{table}</span>
                                                    </div>
                                                ))}
                                            </div>
                                        </div>
                                    )}

                                    {/* Ontology */}
                                    {selectedConnector.ontology && (
                                        <div>
                                            <p className="text-xs font-medium text-gray-500 uppercase mb-1">Ontology</p>
                                            <span className="text-sm text-gray-700">{selectedConnector.ontology}</span>
                                        </div>
                                    )}
                                </div>

                                {/* Actions */}
                                <div className="p-4 border-t border-gray-100 space-y-2">
                                    <button className="w-full px-4 py-2 bg-[#166534] text-white rounded-lg text-sm font-medium hover:bg-[#14532d] transition-colors">
                                        Query with Assistant
                                    </button>
                                    <button
                                        onClick={() => handleEdit(selectedConnector)}
                                        className="w-full px-4 py-2 border border-gray-200 text-gray-700 rounded-lg text-sm font-medium hover:bg-gray-50 transition-colors"
                                    >
                                        Edit Connection
                                    </button>
                                </div>
                            </div>
                        )}
                    </div>

                    {/* Add Data Sources Grid */}
                    <div ref={addSourcesRef}>
                        <h2 className="text-lg font-semibold text-gray-900 mb-2">Add More Data Sources</h2>
                        <p className="text-sm text-gray-500 mb-6">Connect additional data sources to unlock more insights</p>

                        <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-8 gap-3">
                            {DATA_SOURCES.map(source => (
                                <div
                                    key={source.id}
                                    onClick={() => source.active && handleSourceClick(source.id)}
                                    className={`
                                        border border-gray-200 rounded-lg p-3 flex flex-col items-center justify-center gap-2 bg-white transition-all relative group h-24
                                        ${source.active
                                            ? 'hover:border-[#166534] hover:shadow-sm cursor-pointer hover:bg-green-50/10'
                                            : 'opacity-60 cursor-not-allowed hover:border-gray-300 bg-gray-50/50'
                                        }
                                    `}
                                >
                                    <div className={`
                                        text-xl transition-all duration-300 transform group-hover:scale-110
                                        ${!source.active && 'grayscale opacity-70'}
                                    `}>
                                        {source.icon}
                                    </div>
                                    <span className={`font-medium text-[11px] ${source.active ? 'text-gray-900' : 'text-gray-500'}`}>
                                        {source.name}
                                    </span>

                                    {/* Coming Soon Tooltip for Inactive */}
                                    {!source.active && (
                                        <div className="absolute inset-0 flex items-center justify-center bg-white/90 rounded-xl opacity-0 group-hover:opacity-100 transition-opacity z-10">
                                            <span className="text-xs font-semibold text-gray-600 bg-gray-100 px-2 py-1 rounded-md border border-gray-200">
                                                Coming Soon
                                            </span>
                                        </div>
                                    )}
                                </div>
                            ))}
                        </div>
                    </div>
                </div>
            </main>

            {/* CSV Modal */}
            {showUploadModal && (
                <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50" onClick={() => setShowUploadModal(false)}>
                    <div className="bg-white p-6 rounded-xl w-full max-w-md shadow-2xl" onClick={e => e.stopPropagation()}>
                        <h2 className="text-xl font-bold mb-4">Upload CSV</h2>
                        <input
                            className="mb-4 block w-full text-sm border border-gray-200 rounded-lg p-2.5 focus:border-[#166534] focus:ring-1 focus:ring-[#166534] outline-none"
                            type="text"
                            placeholder="Dataset Name"
                            value={datasetName}
                            onChange={e => setDatasetName(e.target.value)}
                        />
                        <div className="border-2 border-dashed border-gray-200 p-8 rounded-xl text-center mb-6 hover:bg-gray-50 transition-colors cursor-pointer relative" onClick={() => fileInputRef.current?.click()}>
                            <input className="hidden" ref={fileInputRef} type="file" accept=".csv" onChange={handleFileSelect} />
                            {csvContent ? (
                                <p className="text-green-600 text-sm font-medium">✓ File selected</p>
                            ) : (
                                <p className="text-gray-500 text-sm">Click to select CSV</p>
                            )}
                        </div>
                        <div className="flex justify-end gap-2">
                            <button onClick={() => setShowUploadModal(false)} className="px-4 py-2 text-gray-600 hover:text-gray-800 font-medium">Cancel</button>
                            <button onClick={handleUpload} disabled={isUploading || !csvContent} className="px-4 py-2 bg-[#166534] text-white rounded-lg font-medium hover:bg-[#14532d] disabled:opacity-50">Upload</button>
                        </div>
                    </div>
                </div>
            )}

            {/* Supabase Modal */}
            {/* Supabase Modal - TextQL-style individual fields */}
            {showSupabaseModal && (
                <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50" onClick={() => setShowSupabaseModal(false)}>
                    <div className="bg-white p-6 rounded-xl w-full max-w-lg shadow-2xl" onClick={e => e.stopPropagation()}>
                        <div className="flex items-center gap-2 mb-2">
                            <span className="text-2xl">⚡</span>
                            <h2 className="text-xl font-bold">Connect Supabase</h2>
                        </div>
                        <p className="text-sm text-gray-500 mb-4">Use Session Pooler connection from Supabase Dashboard → Settings → Database</p>

                        {/* Connector Name */}
                        <div className="mb-4">
                            <label className="block text-sm font-medium text-gray-700 mb-1">Connector Name</label>
                            <input
                                className="block w-full text-sm border border-gray-200 rounded-lg p-2.5 focus:border-[#166534] focus:ring-1 focus:ring-[#166534] outline-none"
                                type="text"
                                placeholder="e.g., My E-commerce DB"
                                value={supabaseName}
                                onChange={e => setSupabaseName(e.target.value)}
                            />
                        </div>

                        {/* Host URL */}
                        <div className="mb-4">
                            <label className="block text-sm font-medium text-gray-700 mb-1">Host URL</label>
                            <input
                                className="block w-full text-sm border border-gray-200 rounded-lg p-2.5 font-mono bg-gray-50 focus:bg-white focus:border-[#166534] focus:ring-1 focus:ring-[#166534] outline-none"
                                type="text"
                                placeholder="aws-0-us-east-1.pooler.supabase.com"
                                value={supabaseHost}
                                onChange={e => setSupabaseHost(e.target.value)}
                            />
                            <p className="text-xs text-gray-400 mt-1">Use Session Pooler host for IPv4 compatibility</p>
                        </div>

                        {/* Port and User row */}
                        <div className="grid grid-cols-2 gap-4 mb-4">
                            <div>
                                <label className="block text-sm font-medium text-gray-700 mb-1">Port</label>
                                <input
                                    className="block w-full text-sm border border-gray-200 rounded-lg p-2.5 focus:border-[#166534] focus:ring-1 focus:ring-[#166534] outline-none"
                                    type="text"
                                    placeholder="5432"
                                    value={supabasePort}
                                    onChange={e => setSupabasePort(e.target.value)}
                                />
                            </div>
                            <div>
                                <label className="block text-sm font-medium text-gray-700 mb-1">User</label>
                                <input
                                    className="block w-full text-sm border border-gray-200 rounded-lg p-2.5 focus:border-[#166534] focus:ring-1 focus:ring-[#166534] outline-none"
                                    type="text"
                                    placeholder="postgres.xxxx"
                                    value={supabaseUser}
                                    onChange={e => setSupabaseUser(e.target.value)}
                                />
                            </div>
                        </div>

                        {/* Password */}
                        <div className="mb-4">
                            <label className="block text-sm font-medium text-gray-700 mb-1">Database Password</label>
                            <input
                                className="block w-full text-sm border border-gray-200 rounded-lg p-2.5 focus:border-[#166534] focus:ring-1 focus:ring-[#166534] outline-none"
                                type="password"
                                placeholder="Your database password"
                                value={supabasePassword}
                                onChange={e => setSupabasePassword(e.target.value)}
                            />
                        </div>

                        {/* Database and Schema row */}
                        <div className="grid grid-cols-2 gap-4 mb-6">
                            <div>
                                <label className="block text-sm font-medium text-gray-700 mb-1">Database</label>
                                <input
                                    className="block w-full text-sm border border-gray-200 rounded-lg p-2.5 focus:border-[#166534] focus:ring-1 focus:ring-[#166534] outline-none"
                                    type="text"
                                    placeholder="postgres"
                                    value={supabaseDatabase}
                                    onChange={e => setSupabaseDatabase(e.target.value)}
                                />
                            </div>
                            <div>
                                <label className="block text-sm font-medium text-gray-700 mb-1">Schema</label>
                                <input
                                    className="block w-full text-sm border border-gray-200 rounded-lg p-2.5 focus:border-[#166534] focus:ring-1 focus:ring-[#166534] outline-none"
                                    type="text"
                                    placeholder="public"
                                    value={supabaseSchema}
                                    onChange={e => setSupabaseSchema(e.target.value)}
                                />
                            </div>
                        </div>

                        <div className="flex justify-end gap-2">
                            <button onClick={() => setShowSupabaseModal(false)} className="px-4 py-2 text-gray-600 hover:text-gray-800 font-medium">Cancel</button>
                            <button
                                onClick={handleSupabaseConnect}
                                disabled={isUploading || !supabaseName || !supabaseHost || !supabasePassword}
                                className="px-4 py-2 bg-[#166534] text-white rounded-lg font-medium hover:bg-[#14532d] disabled:opacity-50"
                            >
                                {isUploading ? 'Connecting...' : 'Connect'}
                            </button>
                        </div>
                    </div>
                </div>
            )}

            {/* Edit Connection Modal */}
            {showEditModal && editingConnector && (
                <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50" onClick={() => setShowEditModal(false)}>
                    <div className="bg-white p-6 rounded-xl w-full max-w-md shadow-2xl" onClick={e => e.stopPropagation()}>
                        <div className="flex items-center gap-2 mb-4">
                            <span className="text-xl">
                                {editingConnector.icon || (editingConnector.type === 'supabase' ? '⚡' : '📄')}
                            </span>
                            <h2 className="text-xl font-bold">Edit Connection</h2>
                        </div>
                        <p className="text-sm text-gray-500 mb-4">Update the connection details for "{editingConnector.name}"</p>
                        <input
                            className="mb-4 block w-full text-sm border border-gray-200 rounded-lg p-2.5 focus:border-[#166534] focus:ring-1 focus:ring-[#166534] outline-none"
                            type="text"
                            placeholder="Connection Name"
                            value={supabaseName}
                            onChange={e => setSupabaseName(e.target.value)}
                        />
                        <input
                            className="mb-4 block w-full text-sm border border-gray-200 rounded-lg p-2.5 font-mono bg-gray-50 focus:bg-white focus:border-[#166534] focus:ring-1 focus:ring-[#166534] outline-none"
                            type="password"
                            placeholder="New connection string (leave empty to keep current)"
                            value={supabaseUrl}
                            onChange={e => setSupabaseUrl(e.target.value)}
                        />
                        <input
                            className="mb-6 block w-full text-sm border border-gray-200 rounded-lg p-2.5 focus:border-[#166534] focus:ring-1 focus:ring-[#166534] outline-none"
                            type="text"
                            placeholder="Schema (default: public)"
                            value={supabaseSchema}
                            onChange={e => setSupabaseSchema(e.target.value)}
                        />
                        <div className="flex justify-end gap-2">
                            <button onClick={() => setShowEditModal(false)} className="px-4 py-2 text-gray-600 hover:text-gray-800 font-medium">Cancel</button>
                            <button
                                onClick={async () => {
                                    if (!editingConnector) return;
                                    setIsUploading(true);
                                    try {
                                        await updateConnector(
                                            editingConnector.id,
                                            supabaseName || undefined,
                                            supabaseUrl || undefined,
                                            supabaseSchema || undefined
                                        );
                                        setShowEditModal(false);
                                        setEditingConnector(null);
                                        fetchConnectors();
                                    } catch (error) {
                                        alert(`Failed to update: ${error instanceof Error ? error.message : 'Unknown error'}`);
                                    } finally {
                                        setIsUploading(false);
                                    }
                                }}
                                disabled={isUploading}
                                className="px-4 py-2 bg-[#166534] text-white rounded-lg font-medium hover:bg-[#14532d] disabled:opacity-50"
                            >
                                {isUploading ? 'Updating...' : 'Update'}
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
}
