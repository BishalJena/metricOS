'use client';

import React from 'react';
import { Document, Page, Text, View, StyleSheet } from '@react-pdf/renderer';
import type { ReportData } from './ReportCard';

// PDF Styles using react-pdf's StyleSheet
const styles = StyleSheet.create({
    page: {
        padding: 40,
        fontFamily: 'Helvetica',
        backgroundColor: '#FFFFFF',
    },
    header: {
        marginBottom: 30,
        borderBottom: '2px solid #BADFDB',
        paddingBottom: 20,
    },
    logo: {
        fontSize: 24,
        fontWeight: 'bold',
        color: '#1f2937',
        marginBottom: 4,
    },
    subtitle: {
        fontSize: 10,
        color: '#6b7280',
    },
    title: {
        fontSize: 20,
        fontWeight: 'bold',
        color: '#1f2937',
        marginTop: 15,
        marginBottom: 5,
    },
    metadata: {
        fontSize: 10,
        color: '#6b7280',
    },
    section: {
        marginBottom: 25,
    },
    sectionTitle: {
        fontSize: 12,
        fontWeight: 'bold',
        color: '#166534',
        textTransform: 'uppercase',
        letterSpacing: 1,
        marginBottom: 12,
        borderBottom: '1px solid #e5e7eb',
        paddingBottom: 6,
    },
    metricsGrid: {
        flexDirection: 'row',
        flexWrap: 'wrap',
        gap: 10,
    },
    metricBox: {
        width: '23%',
        backgroundColor: '#f9fafb',
        borderRadius: 6,
        padding: 12,
        alignItems: 'center',
    },
    metricValue: {
        fontSize: 18,
        fontWeight: 'bold',
        color: '#1f2937',
    },
    metricLabel: {
        fontSize: 8,
        color: '#6b7280',
        marginTop: 4,
        textAlign: 'center',
    },
    insightItem: {
        flexDirection: 'row',
        marginBottom: 8,
    },
    bullet: {
        width: 15,
        fontSize: 10,
        color: '#166534',
    },
    insightText: {
        flex: 1,
        fontSize: 10,
        color: '#374151',
        lineHeight: 1.5,
    },
    queryBox: {
        backgroundColor: '#f9fafb',
        borderRadius: 6,
        padding: 12,
        marginBottom: 10,
    },
    queryQuestion: {
        fontSize: 10,
        fontWeight: 'bold',
        color: '#1f2937',
        marginBottom: 4,
    },
    querySummary: {
        fontSize: 9,
        color: '#6b7280',
        lineHeight: 1.4,
    },
    footer: {
        position: 'absolute',
        bottom: 30,
        left: 40,
        right: 40,
        borderTop: '1px solid #e5e7eb',
        paddingTop: 10,
        flexDirection: 'row',
        justifyContent: 'space-between',
    },
    footerText: {
        fontSize: 8,
        color: '#9ca3af',
    },
    pageNumber: {
        fontSize: 8,
        color: '#9ca3af',
    },
});

interface ReportPDFProps {
    data: ReportData;
}

export default function ReportPDF({ data }: ReportPDFProps) {
    const formattedDate = new Date(data.generatedAt).toLocaleDateString('en-US', {
        year: 'numeric',
        month: 'long',
        day: 'numeric',
    });

    return (
        <Document
            title={data.title}
            author="MetricOS"
            subject="Executive Summary Report"
            creator="MetricOS Analytics Platform"
        >
            <Page size="A4" style={styles.page}>
                {/* Header */}
                <View style={styles.header}>
                    <Text style={styles.logo}>MetricOS</Text>
                    <Text style={styles.subtitle}>Analytics Intelligence Platform</Text>
                    <Text style={styles.title}>{data.title}</Text>
                    <Text style={styles.metadata}>
                        Database: {data.database} | Generated: {formattedDate}
                    </Text>
                </View>

                {/* Key Metrics Section */}
                {data.keyMetrics.length > 0 && (
                    <View style={styles.section}>
                        <Text style={styles.sectionTitle}>Key Metrics</Text>
                        <View style={styles.metricsGrid}>
                            {data.keyMetrics.map((metric, idx) => (
                                <View key={idx} style={styles.metricBox}>
                                    <Text style={styles.metricValue}>{metric.value}</Text>
                                    <Text style={styles.metricLabel}>{metric.label}</Text>
                                </View>
                            ))}
                        </View>
                    </View>
                )}

                {/* Key Insights Section */}
                {data.insights.length > 0 && (
                    <View style={styles.section}>
                        <Text style={styles.sectionTitle}>Key Insights</Text>
                        {data.insights.map((insight, idx) => (
                            <View key={idx} style={styles.insightItem}>
                                <Text style={styles.bullet}>•</Text>
                                <Text style={styles.insightText}>{insight}</Text>
                            </View>
                        ))}
                    </View>
                )}

                {/* Queries Analyzed Section */}
                {data.queries.length > 0 && (
                    <View style={styles.section}>
                        <Text style={styles.sectionTitle}>Queries Analyzed</Text>
                        {data.queries.slice(0, 5).map((query, idx) => (
                            <View key={idx} style={styles.queryBox}>
                                <Text style={styles.queryQuestion}>{query.question}</Text>
                                <Text style={styles.querySummary}>
                                    {query.summary.length > 150
                                        ? query.summary.substring(0, 150) + '...'
                                        : query.summary}
                                </Text>
                            </View>
                        ))}
                    </View>
                )}

                {/* Footer */}
                <View style={styles.footer} fixed>
                    <Text style={styles.footerText}>
                        Generated by MetricOS | Confidential
                    </Text>
                    <Text
                        style={styles.pageNumber}
                        render={({ pageNumber, totalPages }) => `Page ${pageNumber} of ${totalPages}`}
                    />
                </View>
            </Page>
        </Document>
    );
}
