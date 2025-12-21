'use client';

import { SharedSidebar } from '@/components/SharedSidebar';
import { useState, useRef, useEffect } from 'react';

const Icons = {
    Search: () => <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><circle cx="11" cy="11" r="8" /><line x1="21" y1="21" x2="16.65" y2="16.65" /></svg>,
    Edit: () => <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7" /><path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z" /></svg>,
    Create: () => <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><line x1="12" y1="5" x2="12" y2="19" /><line x1="5" y1="12" x2="19" y2="12" /></svg>,
    Table: () => <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><rect x="3" y="3" width="18" height="18" rx="2" /><path d="M3 9h18M9 21V9" /></svg>,
    Trash: () => <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><polyline points="3 6 5 6 21 6" /><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2" /></svg>,
    Close: () => <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><line x1="18" y1="6" x2="6" y2="18" /><line x1="6" y1="6" x2="18" y2="18" /></svg>,
    Bulb: () => <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M15 14c.2-1 .7-1.7 1.5-2.5 1-1 1.5-2 1.5-3.5 0-3.3-2.7-6-6-6s-6 2.7-6 6c0 1.5.5 2.5 1.5 3.5.8.8 1.3 1.5 1.5 2.5" /><path d="M9 18h6" /><path d="M10 22h4" /></svg>,
    ChevronDown: () => <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><polyline points="6 9 12 15 18 9" /></svg>,
    Code: () => <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3"><polyline points="16 18 22 12 16 6" /><polyline points="8 6 2 12 8 18" /></svg>,
    Database: () => <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><ellipse cx="12" cy="5" rx="9" ry="3" /><path d="M21 12c0 1.66-4 3-9 3s-9-1.34-9-3" /><path d="M3 5v14c0 1.66 4 3 9 3s9-1.34 9-3V5" /></svg>,
    ChevronLeft: () => <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><polyline points="15 18 9 12 15 6" /></svg>,
    ChevronRight: () => <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><polyline points="9 18 15 12 9 6" /></svg>,
};

// Types
interface Node {
    id: string;
    label: string;
    description?: string;
    x: number;
    y: number;
    type: 'hub' | 'standard';
    attributes?: string[];
    metrics?: string[];
    rowCount?: number;
}

interface Link {
    source: string;
    target: string;
    label?: string;
    cardinality?: '1:1' | '1:N' | 'N:1' | 'N:N';
}

// Default empty ontology when no data connected
const DEFAULT_EMPTY_NODES: Node[] = [
    {
        id: 'placeholder',
        label: 'Connect a Data Source',
        type: 'hub',
        x: 400,
        y: 300,
        description: 'Add a connector from the Connectors page to visualize your data model',
        attributes: [],
        metrics: [],
        rowCount: 0
    }
];

export default function OntologyPage() {
    const [nodes, setNodes] = useState<Node[]>(DEFAULT_EMPTY_NODES);
    const [links, setLinks] = useState<Link[]>([]);
    const [selectedNodeId, setSelectedNodeId] = useState<string | null>(null);
    const [draggedNode, setDraggedNode] = useState<string | null>(null);

    // Inspector State
    const [activeTab, setActiveTab] = useState<'Overview' | 'Attributes' | 'Metrics' | 'Links'>('Overview');

    // UI State
    const [showTablesSidebar, setShowTablesSidebar] = useState(true);
    const [isEditMode, setIsEditMode] = useState(false);
    const [showOntologyDropdown, setShowOntologyDropdown] = useState(false);
    const [ontologyName, setOntologyName] = useState('No Data Connected');
    const [availableOntologies, setAvailableOntologies] = useState<{ id: string; name: string }[]>([]);
    const [isLoading, setIsLoading] = useState(true);

    // Pan & Zoom State
    const [panOffset, setPanOffset] = useState({ x: 0, y: 0 });
    const [zoom, setZoom] = useState(1);
    const [isPanning, setIsPanning] = useState(false);
    const [lastMousePos, setLastMousePos] = useState({ x: 0, y: 0 });

    const svgRef = useRef<SVGSVGElement>(null);
    const selectedNode = nodes.find(n => n.id === selectedNodeId);

    // Fetch ontology data on mount
    useEffect(() => {
        const fetchOntology = async () => {
            setIsLoading(true);
            try {
                const response = await fetch(`${process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3001'}/ontology`);
                if (response.ok) {
                    const data = await response.json();
                    if (data.ontology && data.ontology.nodes && data.ontology.nodes.length > 0) {
                        setNodes(data.ontology.nodes);
                        setLinks(data.ontology.links || []);
                        setOntologyName(data.ontology.name || 'Ontology');
                    }
                    if (data.available) {
                        setAvailableOntologies(data.available);
                    }
                }
            } catch (error) {
                console.warn('Failed to fetch ontology:', error);
            } finally {
                setIsLoading(false);
            }
        };
        fetchOntology();
    }, []);

    // Auto-hide Tables sidebar on small screens
    useEffect(() => {
        const handleResize = () => {
            if (window.innerWidth < 1024) {
                setShowTablesSidebar(false);
            }
        };
        handleResize();
        window.addEventListener('resize', handleResize);
        return () => window.removeEventListener('resize', handleResize);
    }, []);

    // Close Dropdown on Click Outside
    useEffect(() => {
        const handleClickOutside = () => setShowOntologyDropdown(false);
        if (showOntologyDropdown) {
            document.addEventListener('click', handleClickOutside);
            return () => document.removeEventListener('click', handleClickOutside);
        }
    }, [showOntologyDropdown]);

    // Handle ontology selection from dropdown
    const selectOntology = async (ontologyId: string, ontologyLabel: string) => {
        setShowOntologyDropdown(false);
        setIsLoading(true);
        try {
            const response = await fetch(`${process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3001'}/ontology?connectorId=${encodeURIComponent(ontologyId)}`);
            if (response.ok) {
                const data = await response.json();
                if (data.ontology && data.ontology.nodes && data.ontology.nodes.length > 0) {
                    setNodes(data.ontology.nodes);
                    setLinks(data.ontology.links || []);
                    setOntologyName(data.ontology.name || ontologyLabel);
                    // Reset pan/zoom for new ontology
                    setPanOffset({ x: 0, y: 0 });
                    setZoom(1);
                    setSelectedNodeId(null);
                }
            }
        } catch (error) {
            console.warn('Failed to fetch ontology:', error);
        } finally {
            setIsLoading(false);
        }
    };

    // --- Graph Interaction Handlers ---

    const handleMouseDown = (e: React.MouseEvent, nodeId?: string) => {
        if (nodeId) {
            e.stopPropagation();
            setSelectedNodeId(nodeId);
            setDraggedNode(nodeId);
            return;
        }
        setIsPanning(true);
        setLastMousePos({ x: e.clientX, y: e.clientY });
        setSelectedNodeId(null);
    };

    const handleMouseMove = (e: React.MouseEvent) => {
        if (isPanning) {
            const dx = e.clientX - lastMousePos.x;
            const dy = e.clientY - lastMousePos.y;
            setPanOffset(prev => ({ x: prev.x + dx, y: prev.y + dy }));
            setLastMousePos({ x: e.clientX, y: e.clientY });
            return;
        }

        if (draggedNode && svgRef.current) {
            const CTM = svgRef.current.getScreenCTM();
            if (!CTM) return;
            const x = (e.clientX - CTM.e - panOffset.x) / (CTM.a * zoom);
            const y = (e.clientY - CTM.f - panOffset.y) / (CTM.d * zoom);
            setNodes(prev => prev.map(n => n.id === draggedNode ? { ...n, x, y } : n));
        }
    };

    const handleMouseUp = () => {
        setDraggedNode(null);
        setIsPanning(false);
    };

    const handleWheel = (e: React.WheelEvent) => {
        e.preventDefault();
        e.stopPropagation();
        if (!svgRef.current) return;

        const zoomSensitivity = 0.001;
        const delta = -e.deltaY * zoomSensitivity;
        const newZoom = Math.min(Math.max(zoom + delta, 0.2), 3);
        setZoom(newZoom);
    };

    const getNode = (id: string) => nodes.find(n => n.id === id);

    return (
        <div className="flex h-screen bg-[#f8f9fa]" onMouseUp={handleMouseUp} onMouseMove={handleMouseMove}>
            <style jsx global>{`
                @keyframes flow {
                    to { stroke-dashoffset: -20; }
                }
                .animate-flow {
                    animation: flow 1s linear infinite;
                }
            `}</style>

            <SharedSidebar />

            <main className="flex-1 flex flex-col min-w-0 bg-white relative overflow-hidden">
                {/* Header Navbar */}
                <div className="min-h-[80px] border-b border-gray-200 flex flex-wrap items-center justify-between gap-4 px-4 lg:px-6 py-3 bg-white z-20 shrink-0">
                    {/* Left: Title & Description */}
                    <div className="min-w-0 flex-shrink">
                        <div className="flex items-center gap-2 mb-1">
                            <h1 className="text-lg lg:text-xl font-bold text-gray-900 truncate">{ontologyName}</h1>
                            <button
                                onClick={() => setIsEditMode(!isEditMode)}
                                className={`transition-colors flex-shrink-0 ${isEditMode ? 'text-[#166534]' : 'text-gray-400 hover:text-gray-600'}`}
                                title={isEditMode ? "Exit Edit Mode" : "Edit Ontology Name"}
                            >
                                <Icons.Edit />
                            </button>
                        </div>
                        <p className="text-xs lg:text-sm text-gray-500 hidden sm:block">Build and manage your data model with objects, attributes, and relationships</p>
                    </div>

                    {/* Right: Dropdown & Stats */}
                    <div className="flex items-center gap-6">
                        {/* Dropdown */}
                        <div className="relative">
                            <button
                                onClick={(e) => { e.stopPropagation(); setShowOntologyDropdown(!showOntologyDropdown); }}
                                className={`flex items-center gap-2 px-3 py-1.5 border rounded-lg transition-colors bg-white ${showOntologyDropdown ? 'border-[#166534] ring-1 ring-[#166534]' : 'border-gray-200 hover:border-gray-300 hover:bg-gray-50'}`}
                            >
                                <div className="w-5 h-5 bg-blue-100 rounded flex items-center justify-center text-blue-600">
                                    <Icons.Table />
                                </div>
                                <span className="text-sm font-medium text-gray-900 truncate max-w-[150px]">{ontologyName}</span>
                                <span className="text-gray-400"><Icons.ChevronDown /></span>
                            </button>
                            {/* Dropdown Content */}
                            {showOntologyDropdown && (
                                <div className="absolute top-full right-0 mt-1 w-64 bg-white border border-gray-200 rounded-lg shadow-lg z-50 p-1 animate-fade-in" onClick={e => e.stopPropagation()}>
                                    <div className="p-2 border-b border-gray-100">
                                        <div className="flex items-center gap-2 px-2 py-1.5 bg-gray-50 rounded text-sm text-gray-500">
                                            <Icons.Search />
                                            <input
                                                autoFocus
                                                placeholder="Search for ontologies..."
                                                className="bg-transparent outline-none w-full"
                                                onClick={e => e.stopPropagation()}
                                            />
                                        </div>
                                    </div>
                                    <div className="p-1">
                                        {availableOntologies.length > 0 ? (
                                            availableOntologies.map(ont => (
                                                <div
                                                    key={ont.id}
                                                    className="flex items-center justify-between px-2 py-2 hover:bg-gray-50 rounded cursor-pointer"
                                                    onClick={() => selectOntology(ont.id, ont.name)}
                                                >
                                                    <div className="flex items-center gap-2 text-sm font-medium">
                                                        <div className="w-5 h-5 bg-blue-100 rounded flex items-center justify-center"><Icons.Table /></div>
                                                        {ont.name}
                                                    </div>
                                                </div>
                                            ))
                                        ) : (
                                            <div className="px-2 py-3 text-xs text-gray-400 text-center">
                                                No ontologies available.<br />Connect a data source first.
                                            </div>
                                        )}
                                    </div>
                                </div>
                            )}
                        </div>

                        {/* Divider */}
                        <div className="h-8 w-px bg-gray-200"></div>

                        {/* Stats */}
                        <div className="flex items-center gap-2 lg:gap-4 text-xs lg:text-sm text-gray-500 flex-shrink-0">
                            <span><span className="font-medium text-gray-900">{nodes.length}</span> <span className="hidden sm:inline">objects</span></span>
                            <span><span className="font-medium text-gray-900">{nodes.reduce((acc, n) => acc + (n.attributes?.length || 0), 0)}</span> <span className="hidden sm:inline">attributes</span></span>
                            <span><span className="font-medium text-gray-900">{links.length}</span> <span className="hidden sm:inline">links</span></span>
                        </div>
                    </div>
                </div>

                {/* Main Content Area (Sidebar + Graph) */}
                <div className="flex-1 flex overflow-hidden relative">

                    {/* Collapsible Left Sidebar (Tables) */}
                    <div className={`
                        border-r border-gray-200 bg-white flex flex-col transition-all duration-300 z-10 relative
                        ${showTablesSidebar ? 'w-80' : 'w-4'}
                    `}>
                        {showTablesSidebar ? (
                            <div className="flex flex-col h-full w-80">
                                <div className="p-4 border-b border-gray-200 flex items-center justify-between">
                                    <h2 className="font-semibold text-gray-900">Tables</h2>
                                    <button onClick={() => setShowTablesSidebar(false)} className="text-gray-400 hover:text-gray-600">
                                        <Icons.Close />
                                    </button>
                                </div>
                                <div className="p-4 border-b border-gray-100">
                                    <div className="relative">
                                        <span className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400"><Icons.Search /></span>
                                        <input
                                            placeholder="Search tables for ontology..."
                                            className="w-full pl-9 pr-4 py-2 border border-gray-200 rounded-lg text-sm bg-gray-50 focus:outline-none focus:border-[#10b981] focus:bg-white transition-colors"
                                        />
                                    </div>
                                </div>
                                {nodes.length > 0 && nodes[0].id !== 'placeholder' ? (
                                    <div className="flex-1 overflow-y-auto p-2">
                                        {nodes.map(node => (
                                            <div
                                                key={node.id}
                                                onClick={() => setSelectedNodeId(node.id)}
                                                className={`
                                                    p-3 rounded-lg cursor-pointer mb-2 transition-all
                                                    ${selectedNodeId === node.id
                                                        ? 'bg-[#10b981]/10 border border-[#10b981]'
                                                        : 'bg-gray-50 hover:bg-gray-100 border border-transparent'}
                                                `}
                                            >
                                                <div className="flex items-center gap-2">
                                                    <div className={`w-2 h-2 rounded-full ${node.type === 'hub' ? 'bg-[#10b981]' : 'bg-[#6366f1]'}`} />
                                                    <span className="font-medium text-gray-900 text-sm">{node.label}</span>
                                                </div>
                                                <div className="flex items-center gap-3 mt-1 ml-4 text-xs text-gray-500">
                                                    <span>{node.attributes?.length || 0} attrs</span>
                                                    <span>{node.metrics?.length || 0} metrics</span>
                                                </div>
                                            </div>
                                        ))}
                                    </div>
                                ) : (
                                    <div className="flex-1 flex flex-col items-center justify-center text-center p-8 text-gray-400">
                                        <div className="w-16 h-16 bg-gray-50 rounded-xl flex items-center justify-center mb-4 text-gray-300">
                                            <Icons.Table />
                                        </div>
                                        <h3 className="font-medium text-gray-900 mb-1">No synced tables</h3>
                                        <p className="text-xs">Connect a database from the Connectors page</p>
                                    </div>
                                )}
                            </div>
                        ) : (
                            <button
                                onClick={() => setShowTablesSidebar(true)}
                                className="absolute top-1/2 -right-3 -translate-y-1/2 w-6 h-12 bg-white border border-gray-200 border-l-0 rounded-r-lg shadow-sm flex items-center justify-center text-gray-400 hover:text-gray-600 hover:shadow-md transition-all z-20 cursor-pointer"
                            >
                                <Icons.ChevronRight />
                            </button>
                        )}
                    </div>

                    {/* Graph Area */}
                    <div
                        className="flex-1 relative overflow-hidden bg-[radial-gradient(#e5e7eb_1px,transparent_1px)] select-none bg-white"
                        style={{ backgroundPosition: `${panOffset.x}px ${panOffset.y}px`, backgroundSize: `${20 * zoom}px ${20 * zoom}px` }}
                        onWheel={handleWheel}
                    >
                        {/* Floating Search Bar */}
                        <div className="absolute top-6 left-6 z-20 w-80">
                            <div className="bg-white border border-gray-200 rounded-lg shadow-sm flex items-center px-4 py-2.5 gap-3 hover:border-gray-300 transition-colors cursor-text group">
                                <span className="text-gray-400 group-hover:text-gray-600"><Icons.Search /></span>
                                <input
                                    className="w-full text-sm outline-none text-gray-700 placeholder:text-gray-400"
                                    placeholder="Search objects, attributes, metrics..."
                                />
                            </div>
                        </div>

                        {/* Toolbar */}
                        <div className="absolute bottom-6 left-6 z-20 flex flex-col gap-2">
                            <div className="bg-white rounded-lg border border-gray-200 shadow-sm flex flex-col divide-y divide-gray-200">
                                <button onClick={() => setZoom(z => Math.min(z * 1.2, 3))} className="w-9 h-9 flex items-center justify-center hover:bg-gray-50 text-gray-600">+</button>
                                <button onClick={() => setZoom(z => Math.max(z / 1.2, 0.2))} className="w-9 h-9 flex items-center justify-center hover:bg-gray-50 text-gray-600">-</button>
                                <button onClick={() => { setZoom(1); setPanOffset({ x: 0, y: 0 }); }} className="w-9 h-9 flex items-center justify-center hover:bg-gray-50 text-gray-600" title="Reset View">
                                    <Icons.Table />
                                </button>
                            </div>
                        </div>

                        <div className="absolute top-6 right-6 z-20">
                            <button
                                onClick={() => alert("Create Object Wizard coming soon!")}
                                className="flex items-center gap-2 px-4 py-2 bg-[#166534] text-white rounded-lg text-sm font-medium shadow-sm hover:bg-[#14532d] transition-colors"
                            >
                                <Icons.Create /> Create
                            </button>
                        </div>

                        {/* Graph SVG */}
                        <svg
                            ref={svgRef}
                            className={`w-full h-full ${isPanning ? 'cursor-grabbing' : 'cursor-grab'}`}
                            onMouseDown={(e) => handleMouseDown(e)}
                        >
                            <defs>
                                <filter id="node-shadow" x="-50%" y="-50%" width="200%" height="200%">
                                    <feDropShadow dx="0" dy="2" stdDeviation="3" floodOpacity="0.08" />
                                </filter>
                            </defs>

                            <g transform={`translate(${panOffset.x}, ${panOffset.y}) scale(${zoom})`}>
                                {/* Links */}
                                {links.map((link, i) => {
                                    const source = getNode(link.source);
                                    const target = getNode(link.target);
                                    if (!source || !target) return null;

                                    const mx = (source.x + target.x) / 2;
                                    const my = (source.y + target.y) / 2 - 50;

                                    const pathD = `M ${source.x} ${source.y} Q ${mx} ${my} ${target.x} ${target.y}`;

                                    return (
                                        <g key={i}>
                                            <path
                                                d={pathD}
                                                fill="none"
                                                stroke="#10b981"
                                                strokeWidth="1.5"
                                                strokeDasharray="6,4"
                                                className="animate-flow"
                                            />
                                            {link.cardinality && (
                                                <foreignObject x={mx - 20} y={my - 12} width="40" height="24" style={{ overflow: 'visible' }}>
                                                    <div className="flex items-center justify-center">
                                                        <span className="px-1.5 py-0.5 bg-white border border-gray-200 rounded text-[10px] font-medium text-gray-500 shadow-sm whitespace-nowrap">
                                                            {link.cardinality} : {link.label}
                                                        </span>
                                                    </div>
                                                </foreignObject>
                                            )}
                                        </g>
                                    );
                                })}

                                {/* HTML Nodes */}
                                {nodes.map(node => {
                                    const isSelected = selectedNodeId === node.id;
                                    const isHub = node.type === 'hub';
                                    const width = 180;
                                    const height = 44;

                                    return (
                                        <g
                                            key={node.id}
                                            transform={`translate(${node.x}, ${node.y})`}
                                            onMouseDown={(e) => handleMouseDown(e, node.id)}
                                            className="cursor-pointer transition-transform hover:scale-105"
                                        >
                                            <foreignObject x={-width / 2} y={-height / 2} width={width} height={height} style={{ overflow: 'visible' }}>
                                                <div className={`
                                                    flex items-center h-full bg-white rounded-lg shadow-sm border transition-all select-none
                                                    ${isSelected ? 'border-[#10b981] ring-1 ring-[#10b981] shadow-md' : 'border-gray-200 hover:border-gray-300'}
                                                `}>
                                                    <div className={`
                                                        w-10 h-full flex items-center justify-center rounded-l-lg border-r border-gray-100
                                                        ${isHub ? 'bg-[#166534] text-white' : 'bg-[#dcfce7] text-[#166534]'}
                                                    `}>
                                                        {isHub ? <Icons.Table /> : <Icons.Bulb />}
                                                    </div>

                                                    <div className="flex-1 px-3 flex flex-col justify-center min-w-0">
                                                        <span className="text-sm font-semibold text-gray-800 truncate leading-tight">{node.label}</span>
                                                    </div>

                                                    <div className="pr-2">
                                                        <div className="w-6 h-6 rounded-md bg-gray-50 border border-gray-100 flex items-center justify-center text-gray-400">
                                                            <Icons.Code />
                                                        </div>
                                                    </div>

                                                    <div className="absolute -top-1 left-1/2 -translate-x-1/2 w-2 h-2 bg-white border border-[#10b981] rounded-full opacity-0 group-hover:opacity-100"></div>
                                                    <div className="absolute -bottom-1 left-1/2 -translate-x-1/2 w-2 h-2 bg-white border border-[#10b981] rounded-full opacity-0 group-hover:opacity-100"></div>
                                                </div>
                                            </foreignObject>
                                        </g>
                                    );
                                })}
                            </g>
                        </svg>
                    </div>

                    {/* Inspector Panel (Slide-over) */}
                    {selectedNode && (
                        <div className="w-[420px] border-l border-gray-200 bg-white shadow-2xl z-40 flex flex-col h-full animate-slide-in-right absolute right-0 top-0 bottom-0">
                            {/* Panel Header */}
                            <div className="p-5 border-b border-gray-100 flex items-start justify-between bg-white">
                                <div className="flex gap-4">
                                    <div className={`
                                        w-12 h-12 rounded-xl flex items-center justify-center text-xl shadow-sm
                                        ${selectedNode.type === 'hub' ? 'bg-[#166534] text-white' : 'bg-[#dcfce7] text-[#166534]'}
                                    `}>
                                        {selectedNode.type === 'hub' ? <Icons.Table /> : <Icons.Bulb />}
                                    </div>
                                    <div>
                                        <div className="flex items-center gap-2">
                                            <h2 className="text-lg font-bold text-gray-900">{selectedNode.label}</h2>
                                            <button
                                                className="text-gray-400 hover:text-gray-600"
                                                onClick={() => alert("Edit Node details coming soon!")}
                                            >
                                                <Icons.Edit />
                                            </button>
                                        </div>
                                        <div className="flex items-center gap-3 mt-1 text-xs text-gray-500">
                                            <span>{selectedNode.attributes?.length || 0} columns</span>
                                            <span className="w-1 h-1 bg-gray-300 rounded-full"></span>
                                            <span>{links.filter(l => l.source === selectedNode.id || l.target === selectedNode.id).length} links</span>
                                            <span className="w-1 h-1 bg-gray-300 rounded-full"></span>
                                            <span className="text-[#166534] bg-[#dcfce7] px-1.5 py-0.5 rounded font-medium">Active</span>
                                        </div>
                                    </div>
                                </div>
                                <button onClick={() => setSelectedNodeId(null)} className="p-1 hover:bg-gray-50 rounded-lg text-gray-400 hover:text-gray-600 transition-colors">
                                    <Icons.Close />
                                </button>
                            </div>

                            {/* Tabs */}
                            <div className="flex px-5 border-b border-gray-200">
                                {['Overview', 'Attributes', 'Metrics', 'Links'].map(tab => (
                                    <button
                                        key={tab}
                                        onClick={() => setActiveTab(tab as any)}
                                        className={`mr-6 py-3 text-sm font-medium border-b-2 transition-colors ${activeTab === tab ? 'border-[#166534] text-[#166534]' : 'border-transparent text-gray-500 hover:text-gray-700'}`}
                                    >
                                        {tab}
                                    </button>
                                ))}
                            </div>

                            {/* Panel Content */}
                            <div className="flex-1 overflow-y-auto p-5 bg-[#f9fafb]">
                                {activeTab === 'Overview' && (
                                    <div className="space-y-6">
                                        <div className="bg-white p-4 rounded-xl border border-gray-200 shadow-sm">
                                            <h3 className="text-xs font-bold text-gray-500 uppercase tracking-wider mb-3">Data Source</h3>
                                            <div className="flex gap-2 mb-3">
                                                <button className="px-3 py-1.5 bg-[#effdf5] text-[#166534] rounded-lg text-xs font-medium border border-[#bbf7d0]">Table</button>
                                                <button className="px-3 py-1.5 bg-white text-gray-600 rounded-lg text-xs font-medium border border-gray-200 hover:bg-gray-50">Custom Query</button>
                                            </div>
                                            <div className="flex items-center gap-2 p-2.5 bg-gray-50 border border-gray-200 rounded-lg text-xs font-mono text-gray-600 break-all">
                                                <Icons.Database />
                                                tql-dev-demo.{selectedNode.id}_data
                                            </div>
                                        </div>

                                        <div className="bg-white p-4 rounded-xl border border-gray-200 shadow-sm">
                                            <h3 className="text-xs font-bold text-gray-500 uppercase tracking-wider mb-3">Statistics</h3>
                                            <div className="grid grid-cols-2 gap-4">
                                                <div className="p-3 bg-gray-50 rounded-lg border border-gray-100">
                                                    <div className="text-2xl font-bold text-gray-900">{selectedNode.attributes?.length || 0}</div>
                                                    <div className="text-xs text-gray-500 font-medium mt-1">Columns</div>
                                                </div>
                                                <div className="p-3 bg-gray-50 rounded-lg border border-gray-100">
                                                    <div className="text-2xl font-bold text-gray-900">{selectedNode.rowCount?.toLocaleString() || 0}</div>
                                                    <div className="text-xs text-gray-500 font-medium mt-1">Rows</div>
                                                </div>
                                            </div>
                                        </div>

                                        <div className="bg-white p-4 rounded-xl border border-gray-200 shadow-sm">
                                            <h3 className="text-xs font-bold text-gray-500 uppercase tracking-wider mb-3">Description</h3>
                                            <textarea
                                                className="w-full border border-gray-200 rounded-lg p-3 text-sm text-gray-700 focus:outline-none focus:border-[#166534] focus:ring-1 focus:ring-[#166534] bg-white resize-none"
                                                rows={4}
                                                placeholder="Add a description..."
                                                defaultValue={selectedNode.description}
                                            />
                                        </div>
                                    </div>
                                )}

                                {activeTab === 'Attributes' && (
                                    <div className="bg-white rounded-xl border border-gray-200 shadow-sm overflow-hidden">
                                        <div className="px-4 py-3 border-b border-gray-100 bg-gray-50 flex justify-between items-center">
                                            <span className="text-xs font-semibold text-gray-500 uppercase">Column Name</span>
                                            <span className="text-xs font-semibold text-gray-500 uppercase">Type</span>
                                        </div>
                                        <div className="divide-y divide-gray-100">
                                            {selectedNode.attributes?.map((attr, i) => (
                                                <div key={i} className="flex items-center justify-between px-4 py-3 hover:bg-gray-50 transition-colors group cursor-pointer">
                                                    <div className="flex items-center gap-3">
                                                        <div className="w-1.5 h-1.5 rounded-full bg-gray-300 group-hover:bg-[#166534] transition-colors"></div>
                                                        <span className="text-sm font-medium text-gray-700 group-hover:text-gray-900">{attr}</span>
                                                    </div>
                                                    <span className="text-xs text-gray-400 font-mono bg-gray-50 px-2 py-1 rounded">varchar</span>
                                                </div>
                                            ))}
                                        </div>
                                    </div>
                                )}
                            </div>

                            {/* Footer Data Preview */}
                            <div className="p-5 border-t border-gray-200 bg-white">
                                <div className="flex items-center justify-between mb-3">
                                    <h3 className="text-xs font-bold text-gray-500 uppercase tracking-wider">Data Preview</h3>
                                    <button className="text-xs font-medium text-[#166534] hover:text-[#14532d]">View Full Table →</button>
                                </div>
                                <div className="border border-gray-200 rounded-lg overflow-hidden">
                                    <table className="w-full text-xs text-left">
                                        <thead className="bg-gray-50 text-gray-500 font-medium">
                                            <tr>
                                                <th className="px-3 py-2 border-b border-gray-200">ID</th>
                                                <th className="px-3 py-2 border-b border-gray-200">Name</th>
                                                <th className="px-3 py-2 border-b border-gray-200">Created</th>
                                            </tr>
                                        </thead>
                                        <tbody className="divide-y divide-gray-100">
                                            {[1, 2, 3].map(i => (
                                                <tr key={i} className="hover:bg-gray-50">
                                                    <td className="px-3 py-2 text-gray-600 font-mono">e7f-{i}8a</td>
                                                    <td className="px-3 py-2 text-gray-900">Item {i}</td>
                                                    <td className="px-3 py-2 text-gray-500">2024-01-0{i}</td>
                                                </tr>
                                            ))}
                                        </tbody>
                                    </table>
                                </div>
                            </div>
                        </div>
                    )}
                </div>
            </main>
        </div>
    );
}
