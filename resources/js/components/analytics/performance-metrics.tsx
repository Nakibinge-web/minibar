import React from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Progress } from '@/components/ui/progress';
import { Badge } from '@/components/ui/badge';
import { 
    TrendingUp, 
    TrendingDown, 
    Minus,
    DollarSign,
    ShoppingCart,
    Package,
    Target,
    Activity,
    Percent
} from 'lucide-react';

interface MetricData {
    label: string;
    value: number | string;
    change?: number;
    changeLabel?: string;
    target?: number;
    format?: 'currency' | 'number' | 'percentage';
    icon?: React.ReactNode;
    color?: string;
}

interface PerformanceMetricsProps {
    metrics: MetricData[];
    title?: string;
    description?: string;
    columns?: 2 | 3 | 4;
}

export function PerformanceMetrics({ 
    metrics,
    title = "Performance Metrics",
    description = "Key performance indicators and trends",
    columns = 4
}: PerformanceMetricsProps) {
    const formatValue = (value: number | string, format?: 'currency' | 'number' | 'percentage') => {
        if (typeof value === 'string') return value;
        
        switch (format) {
            case 'currency':
                return new Intl.NumberFormat('en-UG', {
                    style: 'currency',
                    currency: 'UGX',
                    minimumFractionDigits: 0,
                    maximumFractionDigits: 0,
                }).format(value);
            case 'percentage':
                return `${value.toFixed(1)}%`;
            case 'number':
            default:
                return value.toLocaleString();
        }
    };

    const getTrendIcon = (change?: number) => {
        if (change === undefined) return null;
        
        if (change > 0) {
            return <TrendingUp className="h-4 w-4 text-green-500" />;
        } else if (change < 0) {
            return <TrendingDown className="h-4 w-4 text-red-500" />;
        }
        return <Minus className="h-4 w-4 text-gray-500" />;
    };

    const getTrendColor = (change?: number) => {
        if (change === undefined) return 'text-muted-foreground';
        if (change > 0) return 'text-green-600';
        if (change < 0) return 'text-red-600';
        return 'text-muted-foreground';
    };

    const getDefaultIcon = (label: string) => {
        const lowerLabel = label.toLowerCase();
        if (lowerLabel.includes('revenue') || lowerLabel.includes('profit')) {
            return <DollarSign className="h-4 w-4 text-muted-foreground" />;
        }
        if (lowerLabel.includes('transaction')) {
            return <ShoppingCart className="h-4 w-4 text-muted-foreground" />;
        }
        if (lowerLabel.includes('stock') || lowerLabel.includes('inventory')) {
            return <Package className="h-4 w-4 text-muted-foreground" />;
        }
        if (lowerLabel.includes('margin') || lowerLabel.includes('percentage')) {
            return <Percent className="h-4 w-4 text-muted-foreground" />;
        }
        if (lowerLabel.includes('target') || lowerLabel.includes('goal')) {
            return <Target className="h-4 w-4 text-muted-foreground" />;
        }
        return <Activity className="h-4 w-4 text-muted-foreground" />;
    };

    const gridCols = {
        2: 'md:grid-cols-2',
        3: 'md:grid-cols-3',
        4: 'md:grid-cols-2 lg:grid-cols-4',
    };

    return (
        <div className="space-y-4">
            {title && (
                <div>
                    <h3 className="text-lg font-semibold">{title}</h3>
                    {description && (
                        <p className="text-sm text-muted-foreground">{description}</p>
                    )}
                </div>
            )}
            
            <div className={`grid gap-4 ${gridCols[columns]}`}>
                {metrics.map((metric, index) => {
                    const progressValue = metric.target 
                        ? Math.min((Number(metric.value) / metric.target) * 100, 100)
                        : undefined;

                    return (
                        <Card key={index}>
                            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                                <CardTitle className="text-sm font-medium">
                                    {metric.label}
                                </CardTitle>
                                <div className="flex items-center gap-1">
                                    {metric.icon || getDefaultIcon(metric.label)}
                                    {getTrendIcon(metric.change)}
                                </div>
                            </CardHeader>
                            <CardContent>
                                <div className="text-2xl font-bold" style={{ color: metric.color }}>
                                    {formatValue(metric.value, metric.format)}
                                </div>
                                
                                {metric.change !== undefined && (
                                    <p className={`text-xs ${getTrendColor(metric.change)} flex items-center gap-1 mt-1`}>
                                        {metric.change > 0 ? '+' : ''}{metric.change.toFixed(1)}%
                                        {metric.changeLabel && ` ${metric.changeLabel}`}
                                    </p>
                                )}

                                {metric.target !== undefined && (
                                    <div className="mt-2 space-y-1">
                                        <div className="flex justify-between text-xs text-muted-foreground">
                                            <span>Target: {formatValue(metric.target, metric.format)}</span>
                                            <span>{progressValue?.toFixed(0)}%</span>
                                        </div>
                                        <Progress value={progressValue} className="h-2" />
                                    </div>
                                )}
                            </CardContent>
                        </Card>
                    );
                })}
            </div>
        </div>
    );
}

interface ComparisonMetric {
    label: string;
    current: number;
    previous: number;
    format?: 'currency' | 'number' | 'percentage';
}

interface MetricComparisonProps {
    metrics: ComparisonMetric[];
    title?: string;
    currentPeriod?: string;
    previousPeriod?: string;
}

export function MetricComparison({
    metrics,
    title = "Period Comparison",
    currentPeriod = "Current Period",
    previousPeriod = "Previous Period"
}: MetricComparisonProps) {
    const formatValue = (value: number, format?: 'currency' | 'number' | 'percentage') => {
        switch (format) {
            case 'currency':
                return new Intl.NumberFormat('en-UG', {
                    style: 'currency',
                    currency: 'UGX',
                    minimumFractionDigits: 0,
                    maximumFractionDigits: 0,
                }).format(value);
            case 'percentage':
                return `${value.toFixed(1)}%`;
            case 'number':
            default:
                return value.toLocaleString();
        }
    };

    const calculateChange = (current: number, previous: number) => {
        if (previous === 0) return current > 0 ? 100 : 0;
        return ((current - previous) / previous) * 100;
    };

    return (
        <Card>
            <CardHeader>
                <CardTitle>{title}</CardTitle>
                <CardDescription>
                    Comparing {currentPeriod} vs {previousPeriod}
                </CardDescription>
            </CardHeader>
            <CardContent>
                <div className="space-y-4">
                    {metrics.map((metric, index) => {
                        const change = calculateChange(metric.current, metric.previous);
                        const isPositive = change > 0;
                        const isNegative = change < 0;

                        return (
                            <div key={index} className="space-y-2">
                                <div className="flex items-center justify-between">
                                    <span className="text-sm font-medium">{metric.label}</span>
                                    <Badge 
                                        variant={isPositive ? "default" : isNegative ? "destructive" : "secondary"}
                                    >
                                        {isPositive ? '+' : ''}{change.toFixed(1)}%
                                    </Badge>
                                </div>
                                <div className="grid grid-cols-2 gap-4 text-sm">
                                    <div>
                                        <p className="text-muted-foreground">{currentPeriod}</p>
                                        <p className="font-semibold">{formatValue(metric.current, metric.format)}</p>
                                    </div>
                                    <div>
                                        <p className="text-muted-foreground">{previousPeriod}</p>
                                        <p className="font-semibold">{formatValue(metric.previous, metric.format)}</p>
                                    </div>
                                </div>
                                {index < metrics.length - 1 && <div className="border-b" />}
                            </div>
                        );
                    })}
                </div>
            </CardContent>
        </Card>
    );
}
