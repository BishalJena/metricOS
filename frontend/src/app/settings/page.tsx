'use client';

import { SharedSidebar } from '@/components/SharedSidebar';
import { useState } from 'react';

const SECTIONS = [
    'Members', 'Roles', 'Configuration', 'Organization Context', 'System Specs'
];

interface SwitchProps {
    label: string;
    checked?: boolean;
}

function Switch({ label, checked = false }: SwitchProps) {
    const [isOn, setIsOn] = useState(checked);
    return (
        <div className="flex items-center justify-between py-4 border-b border-gray-100 last:border-0">
            <span className="text-sm font-medium text-gray-700">{label}</span>
            <button
                onClick={() => setIsOn(!isOn)}
                className={`w-11 h-6 flex items-center rounded-full px-1 transition-colors ${isOn ? 'bg-[#FFA4A4]' : 'bg-gray-200'}`}
            >
                <div className={`w-4 h-4 bg-white rounded-full shadow-sm transform transition-transform ${isOn ? 'translate-x-5' : 'translate-x-0'}`} />
            </button>
        </div>
    );
}

// ... imports

export default function SettingsPage() {
    const [activeTab, setActiveTab] = useState('Configuration');

    const renderContent = () => {
        switch (activeTab) {
            case 'Members':
                return (
                    <div className="p-8 max-w-4xl">
                        <h1 className="text-2xl font-bold text-gray-900 mb-6">Members</h1>
                        <div className="bg-white border border-gray-200 rounded-xl overflow-hidden">
                            <div className="px-6 py-4 border-b border-gray-100 flex justify-between items-center">
                                <h3 className="font-medium text-gray-900">Organization Members</h3>
                                <button className="px-3 py-1.5 bg-[#FFA4A4] text-gray-900 text-sm rounded-lg hover:bg-[#ff8f8f]">Invite Member</button>
                            </div>
                            <div className="divide-y divide-gray-100">
                                <div className="px-6 py-4 flex items-center justify-between hover:bg-gray-50">
                                    <div className="flex items-center gap-3">
                                        <div className="w-8 h-8 bg-purple-100 text-purple-600 rounded-full flex items-center justify-center font-bold text-xs">U</div>
                                        <div>
                                            <div className="text-sm font-medium text-gray-900">You (Demo User)</div>
                                            <div className="text-xs text-gray-500">demo@metricos.app</div>
                                        </div>
                                    </div>
                                    <span className="px-2 py-1 bg-gray-100 text-gray-600 text-xs rounded-md">Admin</span>
                                </div>
                                <div className="px-6 py-4 flex items-center justify-between hover:bg-gray-50">
                                    <div className="flex items-center gap-3">
                                        <div className="w-8 h-8 bg-blue-100 text-blue-600 rounded-full flex items-center justify-center font-bold text-xs">A</div>
                                        <div>
                                            <div className="text-sm font-medium text-gray-900">Assistant Small</div>
                                            <div className="text-xs text-gray-500">ana@metricos.com</div>
                                        </div>
                                    </div>
                                    <span className="px-2 py-1 bg-blue-50 text-blue-600 text-xs rounded-md">Bot</span>
                                </div>
                            </div>
                        </div>
                    </div>
                );
            case 'Roles':
                return (
                    <div className="p-8 max-w-4xl">
                        <h1 className="text-2xl font-bold text-gray-900 mb-6">Roles</h1>
                        <p className="text-gray-500 mb-4">Manage permissions and access levels.</p>
                        <div className="grid gap-4">
                            {['Admin', 'Editor', 'Viewer'].map(role => (
                                <div key={role} className="flex items-center justify-between p-4 border border-gray-200 rounded-lg bg-white">
                                    <div>
                                        <h4 className="font-medium text-gray-900">{role}</h4>
                                        <p className="text-xs text-gray-500">Can manage workspace settings and members.</p>
                                    </div>
                                    <button className="text-gray-400 hover:text-[#FFA4A4]">Edit</button>
                                </div>
                            ))}
                        </div>
                    </div>
                );
            case 'Organization Context':
                return (
                    <div className="p-8 max-w-4xl">
                        <h1 className="text-2xl font-bold text-gray-900 mb-6">Organization Context</h1>
                        <textarea className="w-full h-48 p-4 border border-gray-200 rounded-xl text-sm focus:outline-none focus:border-[#FFA4A4]" placeholder="Describe your organization's business logic, jargon, and metrics here to help the Assistant understand your data context..." />
                        <div className="mt-4 flex justify-end">
                            <button className="px-4 py-2 bg-[#FFA4A4] text-gray-900 text-sm rounded-lg">Save Context</button>
                        </div>
                    </div>
                );
            case 'System Specs':
                return (
                    <div className="p-8 max-w-4xl">
                        <h1 className="text-2xl font-bold text-gray-900 mb-6">System Specifications</h1>
                        <div className="space-y-4">
                            <div className="p-4 bg-gray-50 border border-gray-200 rounded-lg">
                                <div className="text-xs text-gray-500 uppercase tracking-wider mb-1">Version</div>
                                <div className="font-mono text-sm">MetricOS v1.0.0-beta</div>
                            </div>
                            <div className="p-4 bg-gray-50 border border-gray-200 rounded-lg">
                                <div className="text-xs text-gray-500 uppercase tracking-wider mb-1">Environment</div>
                                <div className="font-mono text-sm">Production (US-East)</div>
                            </div>
                        </div>
                    </div>
                );
            case 'Configuration':
            default:
                return (
                    <div className="p-8 max-w-5xl">
                        <h1 className="text-2xl font-bold text-gray-900 mb-8">Configuration</h1>

                        <div className="grid grid-cols-1 lg:grid-cols-2 gap-12">

                            {/* Left Column */}
                            <div className="space-y-10">
                                <section>
                                    <h3 className="text-sm font-semibold text-gray-900 mb-3">Allowed Email Domains</h3>
                                    <div className="flex gap-2">
                                        <input placeholder="example.com" className="flex-1 px-3 py-2 border border-gray-200 rounded-lg text-sm focus:outline-none focus:border-[#FFA4A4]" />
                                        <button className="px-4 py-2 bg-gray-100 text-gray-600 rounded-lg text-sm font-medium hover:bg-gray-200">Submit</button>
                                    </div>
                                </section>

                                <section>
                                    <h3 className="text-sm font-semibold text-gray-900 mb-3">Customize Theme</h3>
                                    <p className="text-sm text-gray-500 mb-3">Customize the theme for your organization reports.</p>
                                    <button className="px-4 py-2 border border-gray-200 rounded-lg text-sm font-medium text-gray-700 hover:bg-gray-50">Open Theme Editor</button>
                                </section>

                                <section>
                                    <h3 className="text-sm font-semibold text-gray-900 mb-3">MCP Servers</h3>
                                    <button className="px-4 py-2 border border-gray-200 rounded-lg text-sm font-medium text-gray-700 hover:bg-gray-50">Manage MCP Servers</button>
                                </section>
                            </div>

                            {/* Right Column */}
                            <div className="space-y-10">
                                <section>
                                    <h3 className="text-sm font-semibold text-gray-900 mb-3">Tool Access Control</h3>
                                    <div className="bg-gray-50 rounded-xl border border-gray-200 px-4">
                                        <Switch label="Web Search" checked />
                                        <Switch label="SQL Execution" checked />
                                        <Switch label="Ontology Access" checked />
                                        <Switch label="Ontology Editing" checked />
                                        <Switch label="PowerBI Integration" checked />
                                        <Switch label="File Uploads" checked />
                                    </div>
                                </section>

                                <section>
                                    <h3 className="text-sm font-semibold text-gray-900 mb-3">Beta Features</h3>
                                    <div className="bg-gray-50 rounded-xl border border-gray-200 px-4">
                                        <Switch label="Dashboards" />
                                        <Switch label="Hide Example Connectors" />
                                    </div>
                                </section>

                                <section>
                                    <h3 className="text-sm font-semibold text-gray-900 mb-3">Integrations</h3>
                                    <button className="flex items-center gap-2 px-4 py-2 border border-gray-200 rounded-lg text-sm font-medium text-gray-700 hover:bg-gray-50">
                                        <span className="text-lg">Slack</span> Add to Slack
                                    </button>
                                </section>
                            </div>

                        </div>

                        <div className="mt-12 pt-8 border-t border-gray-100">
                            <div className="bg-red-50 border border-red-100 rounded-xl p-6">
                                <h3 className="text-red-700 font-semibold mb-2">Danger Zone</h3>
                                <p className="text-sm text-red-600/80 mb-4">Permanently delete this organization and all associated data.</p>
                                <button className="px-4 py-2 bg-white border border-red-200 text-red-600 rounded-lg text-sm font-medium hover:bg-red-50">Delete Organization</button>
                            </div>
                        </div>
                    </div>
                );
        }
    };

    return (
        <div className="flex h-screen bg-[#f9fafb]">
            <SharedSidebar />

            <main className="flex-1 flex flex-col min-w-0 bg-white overflow-y-auto">
                {/* Header */}
                <div className="px-8 pt-8 pb-4 border-b border-gray-100">
                    <div className="flex items-center justify-between mb-6">
                        <div className="flex items-center gap-3">
                            <div className="w-10 h-10 bg-gradient-to-br from-[#166534] to-[#22c55e] rounded-full flex items-center justify-center text-white font-medium">D</div>
                            <div>
                                <div className="text-sm font-medium text-gray-900">Demo Mode</div>
                                <div className="text-xs text-gray-500">MetricOS Hackathon Preview</div>
                            </div>
                        </div>
                        <div className="flex gap-3">
                            <button className="px-4 py-2 border border-gray-200 rounded-lg text-sm font-medium text-gray-600 hover:bg-gray-50">User Settings</button>
                            <button className="px-4 py-2 border border-gray-200 rounded-lg text-sm font-medium text-red-600 hover:bg-red-50">Sign Out</button>
                        </div>
                    </div>

                    <nav className="flex gap-6">
                        {SECTIONS.map(tab => (
                            <button
                                key={tab}
                                onClick={() => setActiveTab(tab)}
                                className={`pb-3 text-sm font-medium border-b-2 transition-colors ${activeTab === tab ? 'border-[#FFA4A4] text-[#FFA4A4]' : 'border-transparent text-gray-500 hover:text-gray-700'}`}
                            >
                                {tab}
                            </button>
                        ))}
                    </nav>
                </div>

                {/* Content */}
                {renderContent()}
            </main>
        </div>
    );
}
