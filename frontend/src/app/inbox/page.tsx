'use client';

import { SharedSidebar } from '@/components/SharedSidebar';
import { Icons } from '@/components/Icons';

export default function InboxPage() {
    return (
        <div className="flex h-screen bg-[#f9fafb]">
            <SharedSidebar />

            <main className="flex-1 flex flex-col min-w-0 bg-white">
                <div className="p-4 lg:p-8 max-w-7xl mx-auto w-full flex-1 flex flex-col">
                    <div className="mb-6">
                        <h1 className="text-2xl lg:text-3xl font-light text-gray-900 mb-2">Inbox</h1>
                        <p className="text-sm lg:text-base text-gray-500">Automated reports and notifications from your playbooks.</p>
                    </div>

                    {/* Coming Soon State */}
                    <div className="flex-1 border-2 border-dashed border-gray-200 rounded-xl flex flex-col items-center justify-center text-center p-8 min-h-[400px]">
                        <div className="w-20 h-20 bg-gradient-to-br from-[#166534] to-[#22c55e] rounded-2xl flex items-center justify-center mb-6 shadow-lg">
                            <Icons.Inbox />
                        </div>
                        <div className="inline-flex items-center gap-2 px-4 py-1.5 bg-green-50 text-green-700 rounded-full text-sm font-medium mb-4">
                            <span className="w-2 h-2 bg-green-500 rounded-full animate-pulse"></span>
                            Coming Soon
                        </div>
                        <h3 className="text-xl font-semibold text-gray-900 mb-2">Automated Reports & Playbooks</h3>
                        <p className="text-sm text-gray-500 max-w-md mb-6">
                            Create playbooks to automate data analysis. Schedule reports, set up alerts,
                            and receive insights directly in your inbox.
                        </p>
                        <div className="flex flex-wrap gap-3 justify-center text-xs text-gray-400">
                            <span className="px-3 py-1.5 bg-gray-50 rounded-full">📊 Scheduled Reports</span>
                            <span className="px-3 py-1.5 bg-gray-50 rounded-full">🔔 Smart Alerts</span>
                            <span className="px-3 py-1.5 bg-gray-50 rounded-full">📧 Email Digests</span>
                            <span className="px-3 py-1.5 bg-gray-50 rounded-full">🔄 Recurring Analysis</span>
                        </div>
                    </div>
                </div>
            </main>
        </div>
    );
}
