import React from 'react';
import {
    LineChart,
    Line,
    AreaChart,
    Area,
    BarChart,
    Bar,
    XAxis,
    YAxis,
    CartesianGrid,
    Tooltip,
    Legend,
    ResponsiveContainer,
} from 'recharts';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { TrendingUp, TrendingDown, Minus } from 'lucide-react';

interface TrendDataPoint {
    date: string;
    revenue: number;
    profit: number;
    transactions: number;
    items?: number;
}

interface TrendChartProps {
    data: TrendDataPoint[];
    title?: string;
    description?: string;
    chartType?: 'line' | 'area' | 'bar';
    showControls?: boolean;
    height?: number;
}

export function TrendChart({ 
    data, 
    title = "Sales Trend Analysis",
    description = "Revenue and profit trends over time",
    chartType: initialChartType = 'line',
    showControls = true,
    height = 300
}: TrendChartProps) {
    const [chartType, setChartType] = React.useState<'line' | 'area' | 'bar'>(initialChartType);
    const [metric, setMetric] = React.useState<'revenue' | 'profit' | 'transactions'>('revenue');

    const formatCurrency = (value: number) => {
        return new Intl.NumberFormat('en-UG', {
            style: 'currency',
            currency: 'UGX',
            minimumFractionDigits: 0,
            maximumFractionDigits: 0,
        }).format(value);
    };

    const calculateTrend = () => {
        if (data.length < 2) return 'stable';
        
        const firstValue = data[0][metric];
        const lastValue = data[data.length - 1][metric];
        
        if (lastValue > firstValue * 1.05) return 'up';
        if (lastValue < firstValue * 0.95) return 'down';
        return 'stable';
    };

    const getTrendIcon = () => {
        const trend = calculateTrend();
        switch (trend) {
            case 'up':
                return <TrendingUp className="h-4 w-4 text-green-500" />;
            case 'down':
                return <TrendingDown className="h-4 w-4 text-red-500" />;
            default:
                return <Minus className="h-4 w-4 text-gray-500" />;
        }
    };

    const renderChart = () => {
        const commonProps = {
            data,
            margin: { top: 5, right: 30, left: 20, bottom: 5 },
        };

        const tooltipFormatter = (value: number, name: string) => {
            if (name === 'transactions') {
                return [value, 'Transactions'];
            }
            return [formatCurrency(value), name.charAt(0).toUpperCase() + name.slice(1)];
        };

        switch (chartType) {
            case 'area':
                return (
                    <AreaChart {...commonProps}>
                        <defs>
                            <linearGradient id="colorRevenue" x1="0" y1="0" x2="0" y2="1">
                                <stop offset="5%" stopColor="#8884d8" stopOpacity={0.8}/>
                                <stop offset="95%" stopColor="#8884d8" stopOpacity={0}/>
                            </linearGradient>
                            <linearGradient id="colorProfit" x1="0" y1="0" x2="0" y2="1">
                                <stop offset="5%" stopColor="#82ca9d" stopOpacity={0.8}/>
                                <stop offset="95%" stopColor="#82ca9d" stopOpacity={0}/>
                            </linearGradient>
                        </defs>
                        <CartesianGrid strokeDasharray="3 3" />
                        <XAxis dataKey="date" />
                        <YAxis />
                        <Tooltip formatter={tooltipFormatter} />
                        <Legend />
                        <Area 
                            type="monotone" 
                            dataKey="revenue" 
                            stroke="#8884d8" 
                            fillOpacity={1} 
                            fill="url(#colorRevenue)" 
                            name="Revenue"
                        />
                        <Area 
                            type="monotone" 
                            dataKey="profit" 
                            stroke="#82ca9d" 
                            fillOpacity={1} 
                            fill="url(#colorProfit)" 
                            name="Profit"
                        />
                    </AreaChart>
                );
            case 'bar':
                return (
                    <BarChart {...commonProps}>
                        <CartesianGrid strokeDasharray="3 3" />
                        <XAxis dataKey="date" />
                        <YAxis />
                        <Tooltip formatter={tooltipFormatter} />
                        <Legend />
                        <Bar dataKey="revenue" fill="#8884d8" name="Revenue" />
                        <Bar dataKey="profit" fill="#82ca9d" name="Profit" />
                    </BarChart>
                );
            default:
                return (
                    <LineChart {...commonProps}>
                        <CartesianGrid strokeDasharray="3 3" />
                        <XAxis dataKey="date" />
                        <YAxis />
                        <Tooltip formatter={tooltipFormatter} />
                        <Legend />
                        <Line 
                            type="monotone" 
                            dataKey="revenue" 
                            stroke="#8884d8" 
                            strokeWidth={2} 
                            name="Revenue"
                            dot={{ r: 4 }}
                            activeDot={{ r: 6 }}
                        />
                        <Line 
                            type="monotone" 
                            dataKey="profit" 
                            stroke="#82ca9d" 
                            strokeWidth={2} 
                            name="Profit"
                            dot={{ r: 4 }}
                            activeDot={{ r: 6 }}
                        />
                    </LineChart>
                );
        }
    };

    if (!data || data.length === 0) {
        return (
            <Card>
                <CardHeader>
                    <CardTitle>{title}</CardTitle>
                    <CardDescription>{description}</CardDescription>
                </CardHeader>
                <CardContent>
                    <div className="flex items-center justify-center h-64 text-muted-foreground">
                        No trend data available
                    </div>
                </CardContent>
            </Card>
        );
    }

    return (
        <Card>
            <CardHeader>
                <div className="flex items-center justify-between">
                    <div>
                        <CardTitle className="flex items-center gap-2">
                            {title}
                            {getTrendIcon()}
                        </CardTitle>
                        <CardDescription>{description}</CardDescription>
                    </div>
                    {showControls && (
                        <div className="flex gap-2">
                            <Select value={chartType} onValueChange={(value: 'line' | 'area' | 'bar') => setChartType(value)}>
                                <SelectTrigger className="w-28">
                                    <SelectValue />
                                </SelectTrigger>
                                <SelectContent>
                                    <SelectItem value="line">Line</SelectItem>
                                    <SelectItem value="area">Area</SelectItem>
                                    <SelectItem value="bar">Bar</SelectItem>
                                </SelectContent>
                            </Select>
                            <Select value={metric} onValueChange={(value: 'revenue' | 'profit' | 'transactions') => setMetric(value)}>
                                <SelectTrigger className="w-32">
                                    <SelectValue />
                                </SelectTrigger>
                                <SelectContent>
                                    <SelectItem value="revenue">Revenue</SelectItem>
                                    <SelectItem value="profit">Profit</SelectItem>
                                    <SelectItem value="transactions">Transactions</SelectItem>
                                </SelectContent>
                            </Select>
                        </div>
                    )}
                </div>
            </CardHeader>
            <CardContent>
                <div style={{ height: `${height}px` }}>
                    <ResponsiveContainer width="100%" height="100%">
                        {renderChart()}
                    </ResponsiveContainer>
                </div>
            </CardContent>
        </Card>
    );
}
