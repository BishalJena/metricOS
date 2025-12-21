'use client';

import {
    BarChart, Bar,
    LineChart, Line,
    PieChart, Pie, Cell,
    ResponsiveContainer,
    XAxis, YAxis, CartesianGrid, Tooltip, Legend
} from 'recharts';

// Color palette for charts
const COLORS = ['#0EA5E9', '#10B981', '#F59E0B', '#EF4444', '#8B5CF6', '#EC4899', '#06B6D4', '#84CC16'];

export interface ChartConfig {
    type: 'bar' | 'line' | 'pie' | 'table';
    xKey?: string;
    yKey?: string;
    title?: string;
}

interface ChartRendererProps {
    config: ChartConfig;
    data: Record<string, unknown>[];
}

export function ChartRenderer({ config, data }: ChartRendererProps) {
    if (!data || data.length === 0) {
        return (
            <div className="text-gray-500 text-sm italic p-4">
                No data to visualize
            </div>
        );
    }

    // Auto-detect keys if not provided
    const keys = Object.keys(data[0]);
    const xKey = config.xKey || keys[0];
    const yKey = config.yKey || keys.find(k => typeof data[0][k] === 'number' || !isNaN(Number(data[0][k]))) || keys[1];

    // Convert string numbers to actual numbers for charts
    const chartData = data.map(row => ({
        ...row,
        [yKey]: typeof row[yKey] === 'string' ? parseFloat(row[yKey] as string) || 0 : row[yKey]
    }));

    const renderChart = () => {
        switch (config.type) {
            case 'bar':
                return (
                    <ResponsiveContainer width="100%" height={300}>
                        <BarChart data={chartData} margin={{ top: 20, right: 30, left: 20, bottom: 60 }}>
                            <CartesianGrid strokeDasharray="3 3" stroke="#e5e7eb" />
                            <XAxis
                                dataKey={xKey}
                                tick={{ fontSize: 12, fill: '#6b7280' }}
                                angle={-45}
                                textAnchor="end"
                                height={80}
                            />
                            <YAxis tick={{ fontSize: 12, fill: '#6b7280' }} />
                            <Tooltip
                                contentStyle={{
                                    backgroundColor: '#fff',
                                    border: '1px solid #e5e7eb',
                                    borderRadius: '8px',
                                    boxShadow: '0 4px 6px -1px rgb(0 0 0 / 0.1)'
                                }}
                            />
                            <Bar dataKey={yKey} fill="#0EA5E9" radius={[4, 4, 0, 0]} />
                        </BarChart>
                    </ResponsiveContainer>
                );

            case 'line':
                return (
                    <ResponsiveContainer width="100%" height={300}>
                        <LineChart data={chartData} margin={{ top: 20, right: 30, left: 20, bottom: 60 }}>
                            <CartesianGrid strokeDasharray="3 3" stroke="#e5e7eb" />
                            <XAxis
                                dataKey={xKey}
                                tick={{ fontSize: 12, fill: '#6b7280' }}
                                angle={-45}
                                textAnchor="end"
                                height={80}
                            />
                            <YAxis tick={{ fontSize: 12, fill: '#6b7280' }} />
                            <Tooltip
                                contentStyle={{
                                    backgroundColor: '#fff',
                                    border: '1px solid #e5e7eb',
                                    borderRadius: '8px'
                                }}
                            />
                            <Line
                                type="monotone"
                                dataKey={yKey}
                                stroke="#0EA5E9"
                                strokeWidth={2}
                                dot={{ fill: '#0EA5E9', strokeWidth: 2 }}
                            />
                        </LineChart>
                    </ResponsiveContainer>
                );

            case 'pie':
                return (
                    <ResponsiveContainer width="100%" height={300}>
                        <PieChart>
                            <Pie
                                data={chartData}
                                dataKey={yKey}
                                nameKey={xKey}
                                cx="50%"
                                cy="50%"
                                outerRadius={100}
                                label={({ name, percent }) => `${name}: ${((percent ?? 0) * 100).toFixed(0)}%`}
                                labelLine={{ stroke: '#9ca3af' }}
                            >
                                {chartData.map((_, index) => (
                                    <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                                ))}
                            </Pie>
                            <Tooltip />
                            <Legend />
                        </PieChart>
                    </ResponsiveContainer>
                );

            case 'table':
            default:
                return (
                    <div className="overflow-x-auto">
                        <table className="min-w-full divide-y divide-gray-200">
                            <thead className="bg-gray-50">
                                <tr>
                                    {keys.map(key => (
                                        <th
                                            key={key}
                                            className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider"
                                        >
                                            {key}
                                        </th>
                                    ))}
                                </tr>
                            </thead>
                            <tbody className="bg-white divide-y divide-gray-200">
                                {data.slice(0, 10).map((row, i) => (
                                    <tr key={i} className="hover:bg-gray-50">
                                        {keys.map(key => (
                                            <td key={key} className="px-4 py-2 text-sm text-gray-700">
                                                {String(row[key])}
                                            </td>
                                        ))}
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                        {data.length > 10 && (
                            <p className="text-xs text-gray-500 mt-2 px-4">
                                Showing 10 of {data.length} rows
                            </p>
                        )}
                    </div>
                );
        }
    };

    return (
        <div className="bg-white rounded-lg border border-gray-200 p-4 my-3">
            {config.title && (
                <h3 className="text-sm font-medium text-gray-700 mb-3">{config.title}</h3>
            )}
            {renderChart()}
        </div>
    );
}

// Helper to parse chart config from string
export function parseChartConfig(chartString: string): ChartConfig | null {
    if (!chartString) return null;
    try {
        return JSON.parse(chartString) as ChartConfig;
    } catch {
        return null;
    }
}
