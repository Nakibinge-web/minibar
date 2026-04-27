import React, { useState, useEffect } from 'react';
import { Head } from '@inertiajs/react';
import { AppShell } from '@/components/app-shell';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Progress } from '@/components/ui/progress';
import { Skeleton } from '@/components/ui/skeleton';
import { 
    BarChart3, 
    TrendingUp, 
    Download,
    FileText,
    FileSpreadsheet,
    FileImage,
    Loader2,
    AlertCircle,
    DollarSign,
    ShoppingCart,
    Package,
    RefreshCw,
    ChevronDown,
    ChevronUp,
    Info,
    LineChart,
    PieChart,
    Activity
} from 'lucide-react';
import {
    BarChart,
    Bar,
    XAxis,
    YAxis,
    CartesianGrid,
    Tooltip,
    Legend,
    ResponsiveContainer,
    LineChart as RechartsLineChart,
    Line,
    PieChart as RechartsPieChart,
    Cell,
    Pie,
    Area,
    AreaChart
} from 'recharts';

interface ReportData {
    report_type: string;
    period: {
        start_date: string;
        end_date: string;
        days_covered: number;
    };
    summary: {
        total_transactions: number;
        total_revenue: number;
        total_profit: number;
        total_items_sold: number;
        average_transaction_value: number;
        profit_margin_percentage: number;
    };
    top_selling_bottles: Array<{
        bottle: {
            id: number;
            name: string;
            type: string;
        };
        total_quantity_sold: number;
        total_revenue: number;
        total_profit: number;
        transaction_count: number;
    }>;
    most_profitable_bottles: Array<{
        bottle: {
            id: number;
            name: string;
            type: string;
        };
        total_profit: number;
        total_revenue: number;
        total_quantity_sold: number;
        transaction_count: number;
    }>;
    daily_breakdown: Array<{
        date: string;
        transaction_count: number;
        revenue: number;
        profit: number;
        items_sold: number;
        average_transaction_value: number;
    }>;
}

export default function ReportsIndex() {
    const [reportData, setReportData] = useState<ReportData | null>(null);
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const [reportType, setReportType] = useState('daily');
    const [selectedDate, setSelectedDate] = useState(new Date().toISOString().split('T')[0]);
    const [selectedYear, setSelectedYear] = useState(new Date().getFullYear().toString());
    const [startDate, setStartDate] = useState(new Date(Date.now() - 7 * 24 * 60 * 60 * 1000).toISOString().split('T')[0]);
    const [endDate, setEndDate] = useState(new Date().toISOString().split('T')[0]);
    const [exporting, setExporting] = useState<string | null>(null);
    const [lastGenerated, setLastGenerated] = useState<Date | null>(null);
    const [expandedSections, setExpandedSections] = useState<Record<string, boolean>>({
        'top-selling': true,
        'most-profitable': true,
        'daily-breakdown': false,
        'charts': true
    });
    const [chartType, setChartType] = useState<'bar' | 'line' | 'area'>('bar');
    const [showAdvancedFilters, setShowAdvancedFilters] = useState(false);
    const [filterBottleType, setFilterBottleType] = useState('all');
    const [minAmount, setMinAmount] = useState('');
    const [maxAmount, setMaxAmount] = useState('');

    // Chart colors for consistent theming
    const CHART_COLORS = ['#8884d8', '#82ca9d', '#ffc658', '#ff7300', '#00ff00', '#0088fe', '#00c49f', '#ffbb28', '#ff8042', '#8dd1e1'];

    // Auto-refresh functionality
    useEffect(() => {
        const interval = setInterval(() => {
            if (reportData && !loading) {
                generateReport(true); // Silent refresh
            }
        }, 5 * 60 * 1000); // Refresh every 5 minutes

        return () => clearInterval(interval);
    }, [reportData, loading]);

    const toggleSection = (section: string) => {
        setExpandedSections(prev => ({
            ...prev,
            [section]: !prev[section]
        }));
    };

    const generateReport = async (silent = false) => {
        if (!silent) {
            setLoading(true);
            setError(null);
        }

        try {
            let url = '';
            let params: Record<string, string> = {};

            switch (reportType) {
                case 'daily':
                    url = '/api/reports/daily';
                    params = { date: selectedDate };
                    break;
                case 'weekly':
                    url = '/api/reports/weekly';
                    params = { date: selectedDate };
                    break;
                case 'monthly':
                    url = '/api/reports/monthly';
                    params = { date: selectedDate };
                    break;
                case 'yearly':
                    url = '/api/reports/yearly';
                    params = { year: selectedYear };
                    break;
                case 'custom':
                    url = '/api/reports/custom-range';
                    params = { start_date: startDate, end_date: endDate };
                    break;
            }

            // Add advanced filters
            if (filterBottleType !== 'all') {
                params.bottle_type = filterBottleType;
            }
            if (minAmount) {
                params.min_amount = minAmount;
            }
            if (maxAmount) {
                params.max_amount = maxAmount;
            }

            const response = await fetch(`${url}?${new URLSearchParams(params)}`);
            const result = await response.json();

            if (result.success) {
                setReportData(result.data);
                setLastGenerated(new Date());
                if (!silent) {
                    // Show success message briefly
                    setTimeout(() => setError(null), 3000);
                }
            } else {
                setError(result.message || 'Failed to generate report');
            }
        } catch (err) {
            setError('An error occurred while generating the report');
        } finally {
            if (!silent) {
                setLoading(false);
            }
        }
    };

    const exportReport = async (format: 'csv' | 'excel' | 'pdf') => {
        setExporting(format);

        try {
            let params: Record<string, string> = { report_type: reportType };

            switch (reportType) {
                case 'daily':
                case 'weekly':
                case 'monthly':
                    params.date = selectedDate;
                    break;
                case 'yearly':
                    params.year = selectedYear;
                    break;
                case 'custom':
                    params.start_date = startDate;
                    params.end_date = endDate;
                    break;
            }

            const url = format === 'csv' ? '/api/reports/export/csv' : 
                       format === 'excel' ? '/api/reports/export/excel' : 
                       '/api/reports/export/pdf';

            window.open(`${url}?${new URLSearchParams(params)}`, '_blank');
        } catch (err) {
            setError('Failed to export report');
        } finally {
            setExporting(null);
        }
    };

    const formatCurrency = (amount: number) => {
        return new Intl.NumberFormat('en-UG', {
            style: 'currency',
            currency: 'UGX',
            minimumFractionDigits: 0,
            maximumFractionDigits: 0
        }).format(amount);
    };

    const formatDate = (dateString: string) => {
        return new Date(dateString).toLocaleDateString('en-US', {
            year: 'numeric',
            month: 'short',
            day: 'numeric'
        });
    };

    const formatDateTime = (date: Date) => {
        return date.toLocaleString('en-US', {
            year: 'numeric',
            month: 'short',
            day: 'numeric',
            hour: '2-digit',
            minute: '2-digit'
        });
    };

    const prepareChartData = () => {
        if (!reportData?.daily_breakdown) return [];
        
        return reportData.daily_breakdown.map(day => ({
            date: formatDate(day.date),
            revenue: day.revenue,
            profit: day.profit,
            transactions: day.transaction_count,
            items: day.items_sold
        }));
    };

    const prepareTopSellingChartData = () => {
        if (!reportData?.top_selling_bottles) return [];
        
        return reportData.top_selling_bottles.slice(0, 10).map((bottle, index) => ({
            name: bottle.bottle.name.length > 15 ? bottle.bottle.name.substring(0, 15) + '...' : bottle.bottle.name,
            quantity: bottle.total_quantity_sold,
            revenue: bottle.total_revenue,
            profit: bottle.total_profit,
            fill: CHART_COLORS[index % CHART_COLORS.length]
        }));
    };

    const prepareProfitChartData = () => {
        if (!reportData?.most_profitable_bottles) return [];
        
        return reportData.most_profitable_bottles.slice(0, 8).map((bottle, index) => ({
            name: bottle.bottle.name.length > 12 ? bottle.bottle.name.substring(0, 12) + '...' : bottle.bottle.name,
            profit: bottle.total_profit,
            revenue: bottle.total_revenue,
            fill: CHART_COLORS[index % CHART_COLORS.length]
        }));
    };

    const getReportTypeDescription = () => {
        switch (reportType) {
            case 'daily':
                return `Daily report for ${formatDate(selectedDate)}`;
            case 'weekly':
                return `Weekly report for week containing ${formatDate(selectedDate)}`;
            case 'monthly':
                return `Monthly report for ${new Date(selectedDate).toLocaleDateString('en-US', { year: 'numeric', month: 'long' })}`;
            case 'yearly':
                return `Yearly report for ${selectedYear}`;
            case 'custom':
                return `Custom report from ${formatDate(startDate)} to ${formatDate(endDate)}`;
            default:
                return 'Sales report';
        }
    };

    const validateDateRange = () => {
        if (reportType === 'custom') {
            const start = new Date(startDate);
            const end = new Date(endDate);
            const diffDays = Math.ceil((end.getTime() - start.getTime()) / (1000 * 60 * 60 * 24));
            
            if (start > end) {
                return 'Start date must be before end date';
            }
            if (diffDays > 365) {
                return 'Date range cannot exceed 365 days';
            }
        }
        return null;
    };

    const LoadingSkeleton = () => (
        <div className="space-y-6">
            <Card>
                <CardHeader>
                    <Skeleton className="h-6 w-48" />
                    <Skeleton className="h-4 w-64" />
                </CardHeader>
            </Card>
            <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
                {Array.from({ length: 4 }).map((_, i) => (
                    <Card key={i}>
                        <CardHeader className="space-y-2">
                            <Skeleton className="h-4 w-24" />
                            <Skeleton className="h-8 w-16" />
                            <Skeleton className="h-3 w-32" />
                        </CardHeader>
                    </Card>
                ))}
            </div>
        </div>
    );

    return (
        <AppShell>
            <Head title="Reports & Analytics" />
            
            <div className="space-y-6">
                {/* Header */}
                <div className="flex items-center justify-between">
                    <div>
                        <h1 className="text-3xl font-bold tracking-tight">Reports & Analytics</h1>
                        <p className="text-muted-foreground">
                            Generate comprehensive sales reports and analyze business performance
                        </p>
                    </div>
                </div>

                {/* Quick Stats Cards */}
                <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
                    <Card>
                        <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                            <CardTitle className="text-sm font-medium">
                                Available Reports
                            </CardTitle>
                            <FileText className="h-4 w-4 text-muted-foreground" />
                        </CardHeader>
                        <CardContent>
                            <div className="text-2xl font-bold">5</div>
                            <p className="text-xs text-muted-foreground">
                                Report types available
                            </p>
                        </CardContent>
                    </Card>
                    
                    <Card>
                        <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                            <CardTitle className="text-sm font-medium">
                                Export Formats
                            </CardTitle>
                            <Download className="h-4 w-4 text-muted-foreground" />
                        </CardHeader>
                        <CardContent>
                            <div className="text-2xl font-bold">3</div>
                            <p className="text-xs text-muted-foreground">
                                CSV, Excel, PDF
                            </p>
                        </CardContent>
                    </Card>

                    <Card>
                        <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                            <CardTitle className="text-sm font-medium">
                                Analytics
                            </CardTitle>
                            <BarChart3 className="h-4 w-4 text-muted-foreground" />
                        </CardHeader>
                        <CardContent>
                            <div className="text-2xl font-bold">∞</div>
                            <p className="text-xs text-muted-foreground">
                                Real-time insights
                            </p>
                        </CardContent>
                    </Card>

                    <Card>
                        <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                            <CardTitle className="text-sm font-medium">
                                Trends
                            </CardTitle>
                            <TrendingUp className="h-4 w-4 text-muted-foreground" />
                        </CardHeader>
                        <CardContent>
                            <div className="text-2xl font-bold">📈</div>
                            <p className="text-xs text-muted-foreground">
                                Performance tracking
                            </p>
                        </CardContent>
                    </Card>
                </div>

                {/* Report Generation */}
                <Card>
                    <CardHeader>
                        <CardTitle>Generate Report</CardTitle>
                        <CardDescription>
                            Select report type and parameters to generate detailed sales analytics
                        </CardDescription>
                    </CardHeader>
                    <CardContent className="space-y-4">
                        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
                            <div className="space-y-2">
                                <Label htmlFor="report-type">Report Type</Label>
                                <Select value={reportType} onValueChange={setReportType}>
                                    <SelectTrigger>
                                        <SelectValue placeholder="Select report type" />
                                    </SelectTrigger>
                                    <SelectContent>
                                        <SelectItem value="daily">Daily Report</SelectItem>
                                        <SelectItem value="weekly">Weekly Report</SelectItem>
                                        <SelectItem value="monthly">Monthly Report</SelectItem>
                                        <SelectItem value="yearly">Yearly Report</SelectItem>
                                        <SelectItem value="custom">Custom Range</SelectItem>
                                    </SelectContent>
                                </Select>
                            </div>

                            {(reportType === 'daily' || reportType === 'weekly' || reportType === 'monthly') && (
                                <div className="space-y-2">
                                    <Label htmlFor="date">Date</Label>
                                    <Input
                                        id="date"
                                        type="date"
                                        value={selectedDate}
                                        onChange={(e) => setSelectedDate(e.target.value)}
                                    />
                                </div>
                            )}

                            {reportType === 'yearly' && (
                                <div className="space-y-2">
                                    <Label htmlFor="year">Year</Label>
                                    <Select value={selectedYear} onValueChange={setSelectedYear}>
                                        <SelectTrigger>
                                            <SelectValue placeholder="Select year" />
                                        </SelectTrigger>
                                        <SelectContent>
                                            {Array.from({ length: 5 }, (_, i) => {
                                                const year = new Date().getFullYear() - i;
                                                return (
                                                    <SelectItem key={year} value={year.toString()}>
                                                        {year}
                                                    </SelectItem>
                                                );
                                            })}
                                        </SelectContent>
                                    </Select>
                                </div>
                            )}

                            {reportType === 'custom' && (
                                <>
                                    <div className="space-y-2">
                                        <Label htmlFor="start-date">Start Date</Label>
                                        <Input
                                            id="start-date"
                                            type="date"
                                            value={startDate}
                                            onChange={(e) => setStartDate(e.target.value)}
                                        />
                                    </div>
                                    <div className="space-y-2">
                                        <Label htmlFor="end-date">End Date</Label>
                                        <Input
                                            id="end-date"
                                            type="date"
                                            value={endDate}
                                            onChange={(e) => setEndDate(e.target.value)}
                                        />
                                    </div>
                                </>
                            )}
                        </div>

                        <div className="flex gap-2">
                            <Button onClick={() => generateReport()} disabled={loading || !!validateDateRange()}>
                                {loading ? (
                                    <>
                                        <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                                        Generating...
                                    </>
                                ) : (
                                    <>
                                        <BarChart3 className="mr-2 h-4 w-4" />
                                        Generate Report
                                    </>
                                )}
                            </Button>

                            <Button
                                variant="outline"
                                onClick={() => setShowAdvancedFilters(!showAdvancedFilters)}
                                size="sm"
                            >
                                Advanced Filters
                                {showAdvancedFilters ? (
                                    <ChevronUp className="ml-2 h-4 w-4" />
                                ) : (
                                    <ChevronDown className="ml-2 h-4 w-4" />
                                )}
                            </Button>

                            {reportData && (
                                <Button
                                    variant="outline"
                                    onClick={() => generateReport()}
                                    disabled={loading}
                                    size="sm"
                                >
                                    <RefreshCw className="mr-2 h-4 w-4" />
                                    Refresh
                                </Button>
                            )}
                        </div>

                        {/* Advanced Filters */}
                        {showAdvancedFilters && (
                            <Card className="mt-4">
                                <CardHeader>
                                    <CardTitle className="text-lg">Advanced Filters</CardTitle>
                                    <CardDescription>
                                        Apply additional filters to refine your report data
                                    </CardDescription>
                                </CardHeader>
                                <CardContent className="space-y-4">
                                    <div className="grid gap-4 md:grid-cols-3">
                                        <div className="space-y-2">
                                            <Label htmlFor="bottle-type">Bottle Type</Label>
                                            <Select value={filterBottleType} onValueChange={setFilterBottleType}>
                                                <SelectTrigger>
                                                    <SelectValue placeholder="All types" />
                                                </SelectTrigger>
                                                <SelectContent>
                                                    <SelectItem value="all">All Types</SelectItem>
                                                    <SelectItem value="whiskey">Whiskey</SelectItem>
                                                    <SelectItem value="vodka">Vodka</SelectItem>
                                                    <SelectItem value="rum">Rum</SelectItem>
                                                    <SelectItem value="gin">Gin</SelectItem>
                                                    <SelectItem value="tequila">Tequila</SelectItem>
                                                    <SelectItem value="beer">Beer</SelectItem>
                                                    <SelectItem value="wine">Wine</SelectItem>
                                                    <SelectItem value="liqueur">Liqueur</SelectItem>
                                                </SelectContent>
                                            </Select>
                                        </div>
                                        <div className="space-y-2">
                                            <Label htmlFor="min-amount">Min Transaction Amount</Label>
                                            <Input
                                                id="min-amount"
                                                type="number"
                                                placeholder="0.00"
                                                value={minAmount}
                                                onChange={(e) => setMinAmount(e.target.value)}
                                                step="0.01"
                                            />
                                        </div>
                                        <div className="space-y-2">
                                            <Label htmlFor="max-amount">Max Transaction Amount</Label>
                                            <Input
                                                id="max-amount"
                                                type="number"
                                                placeholder="1000.00"
                                                value={maxAmount}
                                                onChange={(e) => setMaxAmount(e.target.value)}
                                                step="0.01"
                                            />
                                        </div>
                                    </div>
                                    <div className="flex gap-2">
                                        <Button
                                            variant="outline"
                                            onClick={() => {
                                                setFilterBottleType('all');
                                                setMinAmount('');
                                                setMaxAmount('');
                                            }}
                                            size="sm"
                                        >
                                            Clear Filters
                                        </Button>
                                        <Button onClick={() => generateReport()} size="sm">
                                            Apply Filters
                                        </Button>
                                    </div>
                                </CardContent>
                            </Card>
                        )}

                        {/* Export Options */}
                        {reportData && (
                            <Card className="mt-4">
                                <CardHeader>
                                    <CardTitle className="text-lg">Export Options</CardTitle>
                                    <CardDescription>
                                        Download your report in various formats
                                    </CardDescription>
                                </CardHeader>
                                <CardContent>
                                    <div className="flex gap-2 flex-wrap">
                                        <Button
                                            variant="outline"
                                            onClick={() => exportReport('csv')}
                                            disabled={exporting === 'csv'}
                                            size="sm"
                                        >
                                            {exporting === 'csv' ? (
                                                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                                            ) : (
                                                <FileSpreadsheet className="mr-2 h-4 w-4" />
                                            )}
                                            Export CSV
                                        </Button>
                                        <Button
                                            variant="outline"
                                            onClick={() => exportReport('excel')}
                                            disabled={exporting === 'excel'}
                                            size="sm"
                                        >
                                            {exporting === 'excel' ? (
                                                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                                            ) : (
                                                <FileSpreadsheet className="mr-2 h-4 w-4" />
                                            )}
                                            Export Excel
                                        </Button>
                                        <Button
                                            variant="outline"
                                            onClick={() => exportReport('pdf')}
                                            disabled={exporting === 'pdf'}
                                            size="sm"
                                        >
                                            {exporting === 'pdf' ? (
                                                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                                            ) : (
                                                <FileImage className="mr-2 h-4 w-4" />
                                            )}
                                            Export PDF
                                        </Button>
                                    </div>
                                </CardContent>
                            </Card>
                        )}

                        {/* Validation Error */}
                        {validateDateRange() && (
                            <Alert variant="destructive">
                                <AlertCircle className="h-4 w-4" />
                                <AlertDescription>
                                    {validateDateRange()}
                                </AlertDescription>
                            </Alert>
                        )}

                        {/* Report Info */}
                        {reportData && lastGenerated && (
                            <Alert>
                                <Info className="h-4 w-4" />
                                <AlertDescription>
                                    {getReportTypeDescription()} • Last updated: {formatDateTime(lastGenerated)}
                                </AlertDescription>
                            </Alert>
                        )}
                    </CardContent>
                </Card>

                {/* Error Display */}
                {error && (
                    <Card className="border-destructive">
                        <CardContent className="pt-6">
                            <div className="flex items-center gap-2 text-destructive">
                                <AlertCircle className="h-4 w-4" />
                                <span>{error}</span>
                            </div>
                        </CardContent>
                    </Card>
                )}

                {/* Loading State */}
                {loading && <LoadingSkeleton />}

                {/* Report Results */}
                {reportData && !loading && (
                    <div className="space-y-6">
                        {/* Report Header */}
                        <Card>
                            <CardHeader>
                                <CardTitle className="flex items-center gap-2">
                                    <FileText className="h-5 w-5" />
                                    {reportData.report_type.charAt(0).toUpperCase() + reportData.report_type.slice(1)} Sales Report
                                </CardTitle>
                                <CardDescription>
                                    Period: {formatDate(reportData.period.start_date)} - {formatDate(reportData.period.end_date)} 
                                    ({reportData.period.days_covered} days)
                                </CardDescription>
                            </CardHeader>
                        </Card>

                        {/* Summary Cards */}
                        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
                            <Card>
                                <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                                    <CardTitle className="text-sm font-medium">Total Revenue</CardTitle>
                                    <DollarSign className="h-4 w-4 text-muted-foreground" />
                                </CardHeader>
                                <CardContent>
                                    <div className="text-2xl font-bold">
                                        {formatCurrency(reportData.summary.total_revenue)}
                                    </div>
                                    <p className="text-xs text-muted-foreground">
                                        Avg: {formatCurrency(reportData.summary.average_transaction_value)} per transaction
                                    </p>
                                    <div className="mt-2">
                                        <Progress 
                                            value={Math.min((reportData.summary.total_revenue / 10000) * 100, 100)} 
                                            className="h-2" 
                                        />
                                    </div>
                                </CardContent>
                            </Card>

                            <Card>
                                <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                                    <CardTitle className="text-sm font-medium">Total Profit</CardTitle>
                                    <TrendingUp className="h-4 w-4 text-muted-foreground" />
                                </CardHeader>
                                <CardContent>
                                    <div className="text-2xl font-bold">
                                        {formatCurrency(reportData.summary.total_profit)}
                                    </div>
                                    <p className="text-xs text-muted-foreground">
                                        Margin: {reportData.summary.profit_margin_percentage.toFixed(1)}%
                                    </p>
                                    <div className="mt-2">
                                        <Progress 
                                            value={reportData.summary.profit_margin_percentage} 
                                            className="h-2" 
                                        />
                                    </div>
                                </CardContent>
                            </Card>

                            <Card>
                                <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                                    <CardTitle className="text-sm font-medium">Transactions</CardTitle>
                                    <ShoppingCart className="h-4 w-4 text-muted-foreground" />
                                </CardHeader>
                                <CardContent>
                                    <div className="text-2xl font-bold">
                                        {reportData.summary.total_transactions.toLocaleString()}
                                    </div>
                                    <p className="text-xs text-muted-foreground">
                                        {(reportData.summary.total_transactions / reportData.period.days_covered).toFixed(1)} per day
                                    </p>
                                    <div className="mt-2">
                                        <Progress 
                                            value={Math.min((reportData.summary.total_transactions / 100) * 100, 100)} 
                                            className="h-2" 
                                        />
                                    </div>
                                </CardContent>
                            </Card>

                            <Card>
                                <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                                    <CardTitle className="text-sm font-medium">Items Sold</CardTitle>
                                    <Package className="h-4 w-4 text-muted-foreground" />
                                </CardHeader>
                                <CardContent>
                                    <div className="text-2xl font-bold">
                                        {reportData.summary.total_items_sold.toLocaleString()}
                                    </div>
                                    <p className="text-xs text-muted-foreground">
                                        {(reportData.summary.total_items_sold / reportData.summary.total_transactions).toFixed(1)} per transaction
                                    </p>
                                    <div className="mt-2">
                                        <Progress 
                                            value={Math.min((reportData.summary.total_items_sold / 500) * 100, 100)} 
                                            className="h-2" 
                                        />
                                    </div>
                                </CardContent>
                            </Card>
                        </div>

                        {/* Detailed Analysis */}
                        <Tabs defaultValue="charts" className="space-y-4">
                            <TabsList className="grid w-full grid-cols-4">
                                <TabsTrigger value="charts">Charts & Graphs</TabsTrigger>
                                <TabsTrigger value="top-selling">Top Selling</TabsTrigger>
                                <TabsTrigger value="most-profitable">Most Profitable</TabsTrigger>
                                {reportData.daily_breakdown && reportData.daily_breakdown.length > 0 && (
                                    <TabsTrigger value="daily-breakdown">Daily Breakdown</TabsTrigger>
                                )}
                            </TabsList>

                            <TabsContent value="charts" className="space-y-4">
                                <Card>
                                    <CardHeader className="flex flex-row items-center justify-between">
                                        <div>
                                            <CardTitle>Visual Analytics</CardTitle>
                                            <CardDescription>
                                                Interactive charts and graphs for better insights
                                            </CardDescription>
                                        </div>
                                        <div className="flex gap-2">
                                            <Select value={chartType} onValueChange={(value: 'bar' | 'line' | 'area') => setChartType(value)}>
                                                <SelectTrigger className="w-32">
                                                    <SelectValue />
                                                </SelectTrigger>
                                                <SelectContent>
                                                    <SelectItem value="bar">
                                                        <div className="flex items-center gap-2">
                                                            <BarChart3 className="h-4 w-4" />
                                                            Bar Chart
                                                        </div>
                                                    </SelectItem>
                                                    <SelectItem value="line">
                                                        <div className="flex items-center gap-2">
                                                            <LineChart className="h-4 w-4" />
                                                            Line Chart
                                                        </div>
                                                    </SelectItem>
                                                    <SelectItem value="area">
                                                        <div className="flex items-center gap-2">
                                                            <Activity className="h-4 w-4" />
                                                            Area Chart
                                                        </div>
                                                    </SelectItem>
                                                </SelectContent>
                                            </Select>
                                        </div>
                                    </CardHeader>
                                    <CardContent>
                                        <div className="space-y-6">
                                            {/* Revenue and Profit Trend */}
                                            {reportData.daily_breakdown && reportData.daily_breakdown.length > 1 && (
                                                <div>
                                                    <h4 className="text-lg font-semibold mb-4">Revenue & Profit Trend</h4>
                                                    <div className="h-80">
                                                        <ResponsiveContainer width="100%" height="100%">
                                                            {chartType === 'bar' && (
                                                                <BarChart data={prepareChartData()}>
                                                                    <CartesianGrid strokeDasharray="3 3" />
                                                                    <XAxis dataKey="date" />
                                                                    <YAxis />
                                                                    <Tooltip formatter={(value, name) => [formatCurrency(Number(value)), name]} />
                                                                    <Legend />
                                                                    <Bar dataKey="revenue" fill="#8884d8" name="Revenue" />
                                                                    <Bar dataKey="profit" fill="#82ca9d" name="Profit" />
                                                                </BarChart>
                                                            )}
                                                            {chartType === 'line' && (
                                                                <RechartsLineChart data={prepareChartData()}>
                                                                    <CartesianGrid strokeDasharray="3 3" />
                                                                    <XAxis dataKey="date" />
                                                                    <YAxis />
                                                                    <Tooltip formatter={(value, name) => [formatCurrency(Number(value)), name]} />
                                                                    <Legend />
                                                                    <Line type="monotone" dataKey="revenue" stroke="#8884d8" strokeWidth={2} name="Revenue" />
                                                                    <Line type="monotone" dataKey="profit" stroke="#82ca9d" strokeWidth={2} name="Profit" />
                                                                </RechartsLineChart>
                                                            )}
                                                            {chartType === 'area' && (
                                                                <AreaChart data={prepareChartData()}>
                                                                    <CartesianGrid strokeDasharray="3 3" />
                                                                    <XAxis dataKey="date" />
                                                                    <YAxis />
                                                                    <Tooltip formatter={(value, name) => [formatCurrency(Number(value)), name]} />
                                                                    <Legend />
                                                                    <Area type="monotone" dataKey="revenue" stackId="1" stroke="#8884d8" fill="#8884d8" name="Revenue" />
                                                                    <Area type="monotone" dataKey="profit" stackId="1" stroke="#82ca9d" fill="#82ca9d" name="Profit" />
                                                                </AreaChart>
                                                            )}
                                                        </ResponsiveContainer>
                                                    </div>
                                                </div>
                                            )}

                                            {/* Top Selling Bottles Chart */}
                                            {reportData.top_selling_bottles && reportData.top_selling_bottles.length > 0 && (
                                                <div className="grid md:grid-cols-2 gap-6">
                                                    <div>
                                                        <h4 className="text-lg font-semibold mb-4">Top Selling Bottles</h4>
                                                        <div className="h-80">
                                                            <ResponsiveContainer width="100%" height="100%">
                                                                <BarChart data={prepareTopSellingChartData()} layout="horizontal">
                                                                    <CartesianGrid strokeDasharray="3 3" />
                                                                    <XAxis type="number" />
                                                                    <YAxis dataKey="name" type="category" width={100} />
                                                                    <Tooltip formatter={(value) => [value, 'Quantity Sold']} />
                                                                    <Bar dataKey="quantity" fill="#8884d8" />
                                                                </BarChart>
                                                            </ResponsiveContainer>
                                                        </div>
                                                    </div>

                                                    <div>
                                                        <h4 className="text-lg font-semibold mb-4">Profit Distribution</h4>
                                                        <div className="h-80">
                                                            <ResponsiveContainer width="100%" height="100%">
                                                                <RechartsPieChart>
                                                                    <Pie
                                                                        data={prepareProfitChartData()}
                                                                        cx="50%"
                                                                        cy="50%"
                                                                        labelLine={false}
                                                                        label={({ name, percent }) => `${name} ${(percent * 100).toFixed(0)}%`}
                                                                        outerRadius={80}
                                                                        fill="#8884d8"
                                                                        dataKey="profit"
                                                                    >
                                                                        {prepareProfitChartData().map((entry, index) => (
                                                                            <Cell key={`cell-${index}`} fill={entry.fill} />
                                                                        ))}
                                                                    </Pie>
                                                                    <Tooltip formatter={(value) => [formatCurrency(Number(value)), 'Profit']} />
                                                                </RechartsPieChart>
                                                            </ResponsiveContainer>
                                                        </div>
                                                    </div>
                                                </div>
                                            )}

                                            {/* Transaction Volume Chart */}
                                            {reportData.daily_breakdown && reportData.daily_breakdown.length > 1 && (
                                                <div>
                                                    <h4 className="text-lg font-semibold mb-4">Transaction Volume</h4>
                                                    <div className="h-64">
                                                        <ResponsiveContainer width="100%" height="100%">
                                                            <AreaChart data={prepareChartData()}>
                                                                <CartesianGrid strokeDasharray="3 3" />
                                                                <XAxis dataKey="date" />
                                                                <YAxis />
                                                                <Tooltip />
                                                                <Area type="monotone" dataKey="transactions" stroke="#ffc658" fill="#ffc658" name="Transactions" />
                                                            </AreaChart>
                                                        </ResponsiveContainer>
                                                    </div>
                                                </div>
                                            )}

                                            {/* No data state */}
                                            {(!reportData.daily_breakdown || reportData.daily_breakdown.length === 0) && 
                                             (!reportData.top_selling_bottles || reportData.top_selling_bottles.length === 0) && (
                                                <div className="text-center py-12 text-muted-foreground">
                                                    <BarChart3 className="h-16 w-16 mx-auto mb-4 opacity-50" />
                                                    <p className="text-lg font-medium">No Chart Data Available</p>
                                                    <p>Generate a report with data to see visual analytics</p>
                                                </div>
                                            )}
                                        </div>
                                    </CardContent>
                                </Card>
                            </TabsContent>

                            <TabsContent value="top-selling" className="space-y-4">
                                <Card>
                                    <CardHeader className="flex flex-row items-center justify-between">
                                        <div>
                                            <CardTitle>Top Selling Bottles</CardTitle>
                                            <CardDescription>
                                                Bottles ranked by total quantity sold
                                            </CardDescription>
                                        </div>
                                        <Button
                                            variant="ghost"
                                            size="sm"
                                            onClick={() => toggleSection('top-selling')}
                                        >
                                            {expandedSections['top-selling'] ? (
                                                <ChevronUp className="h-4 w-4" />
                                            ) : (
                                                <ChevronDown className="h-4 w-4" />
                                            )}
                                        </Button>
                                    </CardHeader>
                                    {expandedSections['top-selling'] && (
                                        <CardContent>
                                            <div className="space-y-4">
                                                {reportData.top_selling_bottles.length > 0 ? (
                                                    reportData.top_selling_bottles.map((bottle, index) => (
                                                        <div key={bottle.bottle.id} className="flex items-center justify-between p-4 border rounded-lg hover:bg-muted/50 transition-colors">
                                                            <div className="flex items-center gap-3">
                                                                <Badge variant={index < 3 ? "default" : "secondary"}>
                                                                    #{index + 1}
                                                                </Badge>
                                                                <div>
                                                                    <p className="font-medium">{bottle.bottle.name}</p>
                                                                    <p className="text-sm text-muted-foreground">{bottle.bottle.type}</p>
                                                                </div>
                                                            </div>
                                                            <div className="text-right">
                                                                <p className="font-medium">{bottle.total_quantity_sold} sold</p>
                                                                <p className="text-sm text-muted-foreground">
                                                                    {formatCurrency(bottle.total_revenue)} revenue
                                                                </p>
                                                                <p className="text-xs text-muted-foreground">
                                                                    {bottle.transaction_count} transactions
                                                                </p>
                                                            </div>
                                                        </div>
                                                    ))
                                                ) : (
                                                    <div className="text-center py-8 text-muted-foreground">
                                                        <Package className="h-12 w-12 mx-auto mb-4 opacity-50" />
                                                        <p>No sales data available for this period</p>
                                                    </div>
                                                )}
                                            </div>
                                        </CardContent>
                                    )}
                                </Card>
                            </TabsContent>

                            <TabsContent value="most-profitable" className="space-y-4">
                                <Card>
                                    <CardHeader className="flex flex-row items-center justify-between">
                                        <div>
                                            <CardTitle>Most Profitable Bottles</CardTitle>
                                            <CardDescription>
                                                Bottles ranked by total profit generated
                                            </CardDescription>
                                        </div>
                                        <Button
                                            variant="ghost"
                                            size="sm"
                                            onClick={() => toggleSection('most-profitable')}
                                        >
                                            {expandedSections['most-profitable'] ? (
                                                <ChevronUp className="h-4 w-4" />
                                            ) : (
                                                <ChevronDown className="h-4 w-4" />
                                            )}
                                        </Button>
                                    </CardHeader>
                                    {expandedSections['most-profitable'] && (
                                        <CardContent>
                                            <div className="space-y-4">
                                                {reportData.most_profitable_bottles.length > 0 ? (
                                                    reportData.most_profitable_bottles.map((bottle, index) => (
                                                        <div key={bottle.bottle.id} className="flex items-center justify-between p-4 border rounded-lg hover:bg-muted/50 transition-colors">
                                                            <div className="flex items-center gap-3">
                                                                <Badge variant={index < 3 ? "default" : "secondary"}>
                                                                    #{index + 1}
                                                                </Badge>
                                                                <div>
                                                                    <p className="font-medium">{bottle.bottle.name}</p>
                                                                    <p className="text-sm text-muted-foreground">{bottle.bottle.type}</p>
                                                                </div>
                                                            </div>
                                                            <div className="text-right">
                                                                <p className="font-medium">{formatCurrency(bottle.total_profit)} profit</p>
                                                                <p className="text-sm text-muted-foreground">
                                                                    {bottle.total_quantity_sold} sold
                                                                </p>
                                                                <p className="text-xs text-muted-foreground">
                                                                    {formatCurrency(bottle.total_revenue)} revenue
                                                                </p>
                                                            </div>
                                                        </div>
                                                    ))
                                                ) : (
                                                    <div className="text-center py-8 text-muted-foreground">
                                                        <DollarSign className="h-12 w-12 mx-auto mb-4 opacity-50" />
                                                        <p>No profit data available for this period</p>
                                                    </div>
                                                )}
                                            </div>
                                        </CardContent>
                                    )}
                                </Card>
                            </TabsContent>

                            {reportData.daily_breakdown && reportData.daily_breakdown.length > 0 && (
                                <TabsContent value="daily-breakdown" className="space-y-4">
                                    <Card>
                                        <CardHeader className="flex flex-row items-center justify-between">
                                            <div>
                                                <CardTitle>Daily Breakdown</CardTitle>
                                                <CardDescription>
                                                    Day-by-day performance analysis
                                                </CardDescription>
                                            </div>
                                            <Button
                                                variant="ghost"
                                                size="sm"
                                                onClick={() => toggleSection('daily-breakdown')}
                                            >
                                                {expandedSections['daily-breakdown'] ? (
                                                    <ChevronUp className="h-4 w-4" />
                                                ) : (
                                                    <ChevronDown className="h-4 w-4" />
                                                )}
                                            </Button>
                                        </CardHeader>
                                        {expandedSections['daily-breakdown'] && (
                                            <CardContent>
                                                <div className="space-y-2">
                                                    <div className="grid grid-cols-6 gap-4 text-sm font-medium text-muted-foreground border-b pb-2">
                                                        <div>Date</div>
                                                        <div>Transactions</div>
                                                        <div>Revenue</div>
                                                        <div>Profit</div>
                                                        <div>Items</div>
                                                        <div>Avg Value</div>
                                                    </div>
                                                    {reportData.daily_breakdown.map((day, index) => (
                                                        <div key={day.date} className={`grid grid-cols-6 gap-4 text-sm py-2 border-b hover:bg-muted/50 transition-colors ${index % 2 === 0 ? 'bg-muted/25' : ''}`}>
                                                            <div className="font-medium">{formatDate(day.date)}</div>
                                                            <div>{day.transaction_count}</div>
                                                            <div className="font-medium">{formatCurrency(day.revenue)}</div>
                                                            <div className="text-green-600">{formatCurrency(day.profit)}</div>
                                                            <div>{day.items_sold}</div>
                                                            <div>{formatCurrency(day.average_transaction_value)}</div>
                                                        </div>
                                                    ))}
                                                    
                                                    {/* Summary Row */}
                                                    <div className="grid grid-cols-6 gap-4 text-sm py-2 border-t-2 font-semibold bg-muted/50">
                                                        <div>Total</div>
                                                        <div>{reportData.summary.total_transactions}</div>
                                                        <div>{formatCurrency(reportData.summary.total_revenue)}</div>
                                                        <div className="text-green-600">{formatCurrency(reportData.summary.total_profit)}</div>
                                                        <div>{reportData.summary.total_items_sold}</div>
                                                        <div>{formatCurrency(reportData.summary.average_transaction_value)}</div>
                                                    </div>
                                                </div>
                                            </CardContent>
                                        )}
                                    </Card>
                                </TabsContent>
                            )}
                        </Tabs>
                    </div>
                )}
            </div>
        </AppShell>
    );
}