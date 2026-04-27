import React, { useState, useEffect } from 'react';
import { Head } from '@inertiajs/react';
import { AppShell } from '@/components/app-shell';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Skeleton } from '@/components/ui/skeleton';
import { 
    TrendChart, 
    TopPerformers, 
    PerformanceMetrics,
    MetricComparison 
} from '@/components/analytics';
import { 
    BarChart3, 
    TrendingUp, 
    RefreshCw,
    Loader2,
    AlertCircle,
    Activity,
    Target
} from 'lucide-react';

interface AnalyticsData {
    trend_data: Array<{
        date: string;
        revenue: number;
        profit: number;
        transactions: number;
        items: number;
    }>;
    top_selling_bottles: Array<any>;
    most_profitable_bottles: Array<any>;
    current_period: {
        revenue: number;
        profit: number;
        transactions: number;
        profit_margin: number;
    };
    previous_period: {
        revenue: number;
        profit: number;
        transactions: number;
        profit_margin: number;
    };
    kpis: {
        revenue_growth: number;
        profit_growth: number;
        transaction_growth: number;
        avg_transaction_value: number;
        items_per_transaction: number;
    };
}

export default function AnalyticsIndex() {
    const [analyticsData, setAnalyticsData] = useState<AnalyticsData | null>(null);
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const [period, setPeriod] = useState('30');
    const [lastUpdated, setLastUpdated] = useState<Date | null>(null);

    useEffect(() => {
        loadAnalytics();
    }, [period]);

    const loadAnalytics = async () => {
        setLoading(true);
        setError(null);

        try {
            const response = await fetch(`/api/analytics?days=${period}`);
            const result = await response.json();

            if (result.success) {
                setAnalyticsData(result.data);
                setLastUpdated(new Date());
            } else {
                setError(result.message || 'Failed to load analytics');
            }
        } catch (err) {
            setError('Network error occurred while loading analytics');
        } finally {
            setLoading(false);
        }
    };

    const formatDateTime = (date: Date) => {
        return date.toLocaleString('en-US', {
            month: 'short',
            day: 'numeric',
            hour: '2-digit',
            minute: '2-digit'
        });
    };

    const LoadingSkeleton = () => (
        <div className="space-y-6">
            {Array.from({ length: 3 }).map((_, i) => (
                <Card key={i}>
                    <CardHeader>
                        <Skeleton className="h-6 w-48" />
                        <Skeleton className="h-4 w-64" />
                    </CardHeader>
                    <CardContent>
                        <Skeleton className="h-64 w-full" />
                    </CardContent>
                </Card>
            ))}
        </div>
    );

    return (
        <AppShell>
            <Head title="Analytics & Trends" />
            
            <div className="space-y-6">
                {/* Header */}
                <div className="flex items-center justify-between">
                    <div>
                        <h1 className="text-3xl font-bold tracking-tight">Analytics & Trends</h1>
                        <p className="text-muted-foreground">
                            Comprehensive performance analysis and trend visualization
                        </p>
                    </div>
                    <div className="flex items-center gap-2">
                        <Select value={period} onValueChange={setPeriod}>
                            <SelectTrigger className="w-32">
                                <SelectValue />
                            </SelectTrigger>
                            <SelectContent>
                                <SelectItem value="7">7 Days</SelectItem>
                                <SelectItem value="30">30 Days</SelectItem>
                                <SelectItem value="90">90 Days</SelectItem>
                                <SelectItem value="365">1 Year</SelectItem>
                            </SelectContent>
                        </Select>
                        <Button
                            variant="outline"
                            size="sm"
                            onClick={loadAnalytics}
                            disabled={loading}
                        >
                            {loading ? (
                                <Loader2 className="h-4 w-4 animate-spin" />
                            ) : (
                                <RefreshCw className="h-4 w-4" />
                            )}
                        </Button>
                    </div>
                </div>

                {/* Last Updated */}
                {lastUpdated && !loading && (
                    <Alert>
                        <Activity className="h-4 w-4" />
                        <AlertDescription>
                            Last updated: {formatDateTime(lastUpdated)}
                        </AlertDescription>
                    </Alert>
                )}

                {/* Error Display */}
                {error && (
                    <Alert variant="destructive">
                        <AlertCircle className="h-4 w-4" />
                        <AlertDescription>{error}</AlertDescription>
                    </Alert>
                )}

                {/* Loading State */}
                {loading && <LoadingSkeleton />}

                {/* Analytics Content */}
                {!loading && analyticsData && (
                    <Tabs defaultValue="overview" className="space-y-6">
                        <TabsList className="grid w-full grid-cols-4">
                            <TabsTrigger value="overview">Overview</TabsTrigger>
                            <TabsTrigger value="trends">Trends</TabsTrigger>
                            <TabsTrigger value="performance">Performance</TabsTrigger>
                            <TabsTrigger value="comparison">Comparison</TabsTrigger>
                        </TabsList>

                        {/* Overview Tab */}
                        <TabsContent value="overview" className="space-y-6">
                            {/* KPI Metrics */}
                            <PerformanceMetrics
                                title="Key Performance Indicators"
                                description={`Performance metrics for the last ${period} days`}
                                metrics={[
                                    {
                                        label: 'Revenue Growth',
                                        value: analyticsData.kpis.revenue_growth,
                                        format: 'percentage',
                                        change: analyticsData.kpis.revenue_growth,
                                        changeLabel: 'vs previous period',
                                    },
                                    {
                                        label: 'Profit Growth',
                                        value: analyticsData.kpis.profit_growth,
                                        format: 'percentage',
                                        change: analyticsData.kpis.profit_growth,
                                        changeLabel: 'vs previous period',
                                    },
                                    {
                                        label: 'Transaction Growth',
                                        value: analyticsData.kpis.transaction_growth,
                                        format: 'percentage',
                                        change: analyticsData.kpis.transaction_growth,
                                        changeLabel: 'vs previous period',
                                    },
                                    {
                                        label: 'Avg Transaction Value',
                                        value: analyticsData.kpis.avg_transaction_value,
                                        format: 'currency',
                                    },
                                ]}
                            />

                            {/* Quick Trend Overview */}
                            <TrendChart
                                data={analyticsData.trend_data}
                                title="Revenue & Profit Trend"
                                description="Daily performance over the selected period"
                                showControls={true}
                                height={350}
                            />

                            {/* Top Performers Summary */}
                            <TopPerformers
                                topSelling={analyticsData.top_selling_bottles}
                                mostProfitable={analyticsData.most_profitable_bottles}
                                limit={5}
                            />
                        </TabsContent>

                        {/* Trends Tab */}
                        <TabsContent value="trends" className="space-y-6">
                            <TrendChart
                                data={analyticsData.trend_data}
                                title="Revenue Trend Analysis"
                                description="Detailed revenue trends with multiple visualization options"
                                showControls={true}
                                height={400}
                            />

                            <div className="grid md:grid-cols-2 gap-6">
                                <TrendChart
                                    data={analyticsData.trend_data}
                                    title="Profit Trend"
                                    description="Profit performance over time"
                                    chartType="area"
                                    showControls={false}
                                    height={300}
                                />
                                <TrendChart
                                    data={analyticsData.trend_data}
                                    title="Transaction Volume"
                                    description="Number of transactions over time"
                                    chartType="bar"
                                    showControls={false}
                                    height={300}
                                />
                            </div>
                        </TabsContent>

                        {/* Performance Tab */}
                        <TabsContent value="performance" className="space-y-6">
                            <PerformanceMetrics
                                title="Current Period Performance"
                                description="Detailed performance metrics"
                                columns={3}
                                metrics={[
                                    {
                                        label: 'Total Revenue',
                                        value: analyticsData.current_period.revenue,
                                        format: 'currency',
                                        change: analyticsData.kpis.revenue_growth,
                                    },
                                    {
                                        label: 'Total Profit',
                                        value: analyticsData.current_period.profit,
                                        format: 'currency',
                                        change: analyticsData.kpis.profit_growth,
                                    },
                                    {
                                        label: 'Profit Margin',
                                        value: analyticsData.current_period.profit_margin,
                                        format: 'percentage',
                                    },
                                    {
                                        label: 'Total Transactions',
                                        value: analyticsData.current_period.transactions,
                                        format: 'number',
                                        change: analyticsData.kpis.transaction_growth,
                                    },
                                    {
                                        label: 'Avg Transaction Value',
                                        value: analyticsData.kpis.avg_transaction_value,
                                        format: 'currency',
                                    },
                                    {
                                        label: 'Items per Transaction',
                                        value: analyticsData.kpis.items_per_transaction,
                                        format: 'number',
                                    },
                                ]}
                            />

                            <TopPerformers
                                topSelling={analyticsData.top_selling_bottles}
                                mostProfitable={analyticsData.most_profitable_bottles}
                                title="Detailed Performance Rankings"
                                description="Complete rankings of top performing bottles"
                                limit={10}
                            />
                        </TabsContent>

                        {/* Comparison Tab */}
                        <TabsContent value="comparison" className="space-y-6">
                            <MetricComparison
                                title="Period-over-Period Comparison"
                                currentPeriod={`Last ${period} days`}
                                previousPeriod={`Previous ${period} days`}
                                metrics={[
                                    {
                                        label: 'Revenue',
                                        current: analyticsData.current_period.revenue,
                                        previous: analyticsData.previous_period.revenue,
                                        format: 'currency',
                                    },
                                    {
                                        label: 'Profit',
                                        current: analyticsData.current_period.profit,
                                        previous: analyticsData.previous_period.profit,
                                        format: 'currency',
                                    },
                                    {
                                        label: 'Transactions',
                                        current: analyticsData.current_period.transactions,
                                        previous: analyticsData.previous_period.transactions,
                                        format: 'number',
                                    },
                                    {
                                        label: 'Profit Margin',
                                        current: analyticsData.current_period.profit_margin,
                                        previous: analyticsData.previous_period.profit_margin,
                                        format: 'percentage',
                                    },
                                ]}
                            />

                            <Card>
                                <CardHeader>
                                    <CardTitle className="flex items-center gap-2">
                                        <Target className="h-5 w-5" />
                                        Growth Analysis
                                    </CardTitle>
                                    <CardDescription>
                                        Detailed breakdown of growth metrics
                                    </CardDescription>
                                </CardHeader>
                                <CardContent>
                                    <PerformanceMetrics
                                        columns={3}
                                        metrics={[
                                            {
                                                label: 'Revenue Growth',
                                                value: analyticsData.kpis.revenue_growth,
                                                format: 'percentage',
                                                color: analyticsData.kpis.revenue_growth > 0 ? '#22c55e' : '#ef4444',
                                            },
                                            {
                                                label: 'Profit Growth',
                                                value: analyticsData.kpis.profit_growth,
                                                format: 'percentage',
                                                color: analyticsData.kpis.profit_growth > 0 ? '#22c55e' : '#ef4444',
                                            },
                                            {
                                                label: 'Transaction Growth',
                                                value: analyticsData.kpis.transaction_growth,
                                                format: 'percentage',
                                                color: analyticsData.kpis.transaction_growth > 0 ? '#22c55e' : '#ef4444',
                                            },
                                        ]}
                                    />
                                </CardContent>
                            </Card>
                        </TabsContent>
                    </Tabs>
                )}

                {/* No Data State */}
                {!loading && !analyticsData && !error && (
                    <Card>
                        <CardContent className="flex flex-col items-center justify-center py-12">
                            <BarChart3 className="h-16 w-16 text-muted-foreground mb-4" />
                            <h3 className="text-lg font-semibold mb-2">No Analytics Data</h3>
                            <p className="text-muted-foreground text-center">
                                Start recording transactions to see analytics and trends
                            </p>
                        </CardContent>
                    </Card>
                )}
            </div>
        </AppShell>
    );
}
