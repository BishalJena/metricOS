'use client';

import React, { useState, useEffect } from 'react';

// Icons
const Icons = {
    Download: () => (
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
            <polyline points="7 10 12 15 17 10" />
            <line x1="12" y1="15" x2="12" y2="3" />
        </svg>
    ),
    Chart: () => (
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <line x1="18" y1="20" x2="18" y2="10" />
            <line x1="12" y1="20" x2="12" y2="4" />
            <line x1="6" y1="20" x2="6" y2="14" />
        </svg>
    ),
    FileText: () => (
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
            <polyline points="14 2 14 8 20 8" />
            <line x1="16" y1="13" x2="8" y2="13" />
            <line x1="16" y1="17" x2="8" y2="17" />
            <polyline points="10 9 9 9 8 9" />
        </svg>
    ),
};

export interface ReportData {
    title: string;
    generatedAt: string;
    database: string;
    keyMetrics: Array<{ label: string; value: string }>;
    insights: string[];
    queries: Array<{ question: string; summary: string }>;
}

interface ReportCardProps {
    data: ReportData;
}

// Separate PDF Button component that only renders on client
function PDFButton({ data }: { data: ReportData }) {
    const [PDFComponents, setPDFComponents] = useState<{
        PDFDownloadLink: React.ComponentType<{ document: React.ReactElement; fileName: string; children: (props: { loading: boolean }) => React.ReactNode }>;
        ReportPDF: React.ComponentType<{ data: ReportData }>;
    } | null>(null);

    useEffect(() => {
        // Only import on client side
        Promise.all([
            import('@react-pdf/renderer'),
            import('./ReportPDF')
        ]).then(([pdfRenderer, reportPDF]) => {
            setPDFComponents({
                PDFDownloadLink: pdfRenderer.PDFDownloadLink as React.ComponentType<{ document: React.ReactElement; fileName: string; children: (props: { loading: boolean }) => React.ReactNode }>,
                ReportPDF: reportPDF.default
            });
        }).catch(err => {
            console.error('Failed to load PDF components:', err);
        });
    }, []);

    if (!PDFComponents) {
        return (
            <button
                className="w-full flex items-center justify-center gap-2 px-4 py-3 bg-gray-200 text-gray-500 font-medium rounded-lg"
                disabled
            >
                <Icons.Download />
                Loading PDF...
            </button>
        );
    }

    const { PDFDownloadLink, ReportPDF } = PDFComponents;

    return (
        <PDFDownloadLink
            document={<ReportPDF data={data} />}
            fileName={`MetricOS_Report_${new Date().toISOString().split('T')[0]}.pdf`}
        >
            {({ loading }) => (
                <button
                    className="w-full flex items-center justify-center gap-2 px-4 py-3 bg-[#FFA4A4] hover:bg-[#ff9090] text-gray-900 font-medium rounded-lg transition-colors shadow-sm"
                    disabled={loading}
                >
                    <Icons.Download />
                    {loading ? 'Preparing PDF...' : 'Download PDF Report'}
                </button>
            )}
        </PDFDownloadLink>
    );
}

export default function ReportCard({ data }: ReportCardProps) {
    const formattedDate = new Date(data.generatedAt).toLocaleDateString('en-US', {
        year: 'numeric',
        month: 'long',
        day: 'numeric',
        hour: '2-digit',
        minute: '2-digit'
    });

    return (
        <div className="bg-white border border-gray-200 rounded-xl shadow-sm overflow-hidden max-w-2xl">
            {/* Header */}
            <div className="bg-gradient-to-r from-[#BADFDB] to-[#a0ceca] px-6 py-4">
                <div className="flex items-start justify-between">
                    <div className="flex items-center gap-3">
                        <div className="w-10 h-10 bg-white/30 backdrop-blur rounded-lg flex items-center justify-center text-gray-700">
                            <Icons.FileText />
                        </div>
                        <div>
                            <h3 className="text-lg font-semibold text-gray-900">{data.title}</h3>
                            <p className="text-sm text-gray-700">{data.database} • {formattedDate}</p>
                        </div>
                    </div>
                </div>
            </div>

            {/* Key Metrics */}
            {data.keyMetrics.length > 0 && (
                <div className="px-6 py-4 border-b border-gray-100">
                    <h4 className="text-xs font-semibold text-gray-500 uppercase tracking-wider mb-3">Key Metrics</h4>
                    <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                        {data.keyMetrics.map((metric, idx) => (
                            <div key={idx} className="bg-gray-50 rounded-lg p-3 text-center">
                                <div className="text-xl font-bold text-gray-900">{metric.value}</div>
                                <div className="text-xs text-gray-500 mt-1">{metric.label}</div>
                            </div>
                        ))}
                    </div>
                </div>
            )}

            {/* Insights */}
            {data.insights.length > 0 && (
                <div className="px-6 py-4 border-b border-gray-100">
                    <h4 className="text-xs font-semibold text-gray-500 uppercase tracking-wider mb-3">Key Insights</h4>
                    <ul className="space-y-2">
                        {data.insights.map((insight, idx) => (
                            <li key={idx} className="flex items-start gap-2 text-sm text-gray-700">
                                <span className="text-[#166534] mt-0.5">•</span>
                                <span>{insight}</span>
                            </li>
                        ))}
                    </ul>
                </div>
            )}

            {/* Queries Summary */}
            {data.queries.length > 0 && (
                <div className="px-6 py-4 border-b border-gray-100">
                    <h4 className="text-xs font-semibold text-gray-500 uppercase tracking-wider mb-3">Queries Analyzed</h4>
                    <div className="space-y-2">
                        {data.queries.slice(0, 3).map((query, idx) => (
                            <div key={idx} className="bg-gray-50 rounded-lg p-3">
                                <div className="text-sm font-medium text-gray-900 truncate">{query.question}</div>
                                <div className="text-xs text-gray-500 mt-1 line-clamp-2">{query.summary}</div>
                            </div>
                        ))}
                    </div>
                </div>
            )}

            {/* Download Button */}
            <div className="px-6 py-4 bg-gray-50">
                <PDFButton data={data} />
            </div>
        </div>
    );
}

