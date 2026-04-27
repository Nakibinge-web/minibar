import React from 'react';
import {
    BarChart,
    Bar,
    XAxis,
    YAxis,
    CartesianGrid,
    Tooltip,
    ResponsiveContainer,
    PieChart,
    Pie,
    Cell,
    Legend,
} from 'recharts';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Badge } from '@/components/ui/badge';
import { Trophy, TrendingUp } from 'lucide-react';

interface BottlePerformance {
    bottle: {
        id: number;
        name: string;
        type: string;
    };
    total_quantity_sold?: number;
    total_revenue: number;
    total_profit: number;
    transaction_count: number;
}

interface TopPerformersProps {
    topSelling: BottlePerformance[];
    mostProfitable: BottlePerformance[];
    title?: string;
    description?: string;
    limit?: number;
}

const COLORS = ['#8884d8', '#82ca9d', '#ffc658', '#ff7300', '#00ff00', '#0088fe', '#00c49f', '#ffbb28', '#ff8042', '#8dd1e1'];

export function TopPerformers({ 
    topSelling, 
    mostProfitable,
    title = "Top Performers",
    description = "Best selling and most profitable bottles",
    limit = 10
}: TopPerformersProps) {
    const formatCurrency = (value: number) => {
        return new Intl.NumberFormat('en-UG', {
            style: 'currency',
            currency: 'UGX',
            minimumFractionDigits: 0,
            maximumFractionDigits: 0,
        }).format(value);
    };

    const prepareChartData = (data: BottlePerformance[], metric: 'quantity' | 'profit') => {
        return data.slice(0, limit).map((item, index) => ({
            name: item.bottle.name.length > 15 ? item.bottle.name.substring(0, 15) + '...' : item.bottle.name,
            fullName: item.bottle.name,
            value: metric === 'quantity' ? (item.total_quantity_sold || 0) : item.total_profit,
            revenue: item.total_revenue,
            profit: item.total_profit,
            quantity: item.total_quantity_sold || 0,
            fill: COLORS[index % COLORS.length],
        }));
    };

    const renderPerformanceList = (data: BottlePerformance[], showQuantity: boolean = true) => {
        if (!data || data.length === 0) {
            return (
                <div className="text-center py-8 text-muted-foreground">
                    <Trophy className="h-12 w-12 mx-auto mb-4 opacity-50" />
                    <p>No performance data available</p>
                </div>
            );
        }

        return (
            <div className="space-y-3">
                {data.slice(0, limit).map((item, index) => (
                    <div 
                        key={item.bottle.id} 
                        className="flex items-center justify-between p-3 border rounded-lg hover:bg-muted/50 transition-colors"
                    >
                        <div className="flex items-center gap-3 flex-1">
                            <Badge 
                                variant={index < 3 ? "default" : "secondary"}
                                className="flex-shrink-0"
                            >
                                #{index + 1}
                            </Badge>
                            <div className="min-w-0 flex-1">
                                <p className="font-medium truncate">{item.bottle.name}</p>
                                <p className="text-sm text-muted-foreground">{item.bottle.type}</p>
                            </div>
                        </div>
                        <div className="text-right flex-shrink-0 ml-4">
                            {showQuantity && item.total_quantity_sold !== undefined && (
                                <p className="font-medium">{item.total_quantity_sold} sold</p>
                            )}
                            {!showQuantity && (
                                <p className="font-medium text-green-600">{formatCurrency(item.total_profit)}</p>
                            )}
                            <p className="text-sm text-muted-foreground">
                                {formatCurrency(item.total_revenue)} revenue
                            </p>
                            <p className="text-xs text-muted-foreground">
                                {item.transaction_count} transactions
                            </p>
                        </div>
                    </div>
                ))}
            </div>
        );
    };

    return (
        <Card>
            <CardHeader>
                <CardTitle className="flex items-center gap-2">
                    <Trophy className="h-5 w-5" />
                    {title}
                </CardTitle>
                <CardDescription>{description}</CardDescription>
            </CardHeader>
            <CardContent>
                <Tabs defaultValue="selling" className="w-full">
                    <TabsList className="grid w-full grid-cols-2">
                        <TabsTrigger value="selling">Top Selling</TabsTrigger>
                        <TabsTrigger value="profitable">Most Profitable</TabsTrigger>
                    </TabsList>

                    <TabsContent value="selling" className="space-y-4">
                        <div className="grid md:grid-cols-2 gap-4">
                            {/* List View */}
                            <div>
                                <h4 className="text-sm font-semibold mb-3">Rankings</h4>
                                {renderPerformanceList(topSelling, true)}
                            </div>

                            {/* Chart View */}
                            <div>
                                <h4 className="text-sm font-semibold mb-3">Quantity Comparison</h4>
                                <div className="h-80">
                                    <ResponsiveContainer width="100%" height="100%">
                                        <BarChart 
                                            data={prepareChartData(topSelling, 'quantity')} 
                                            layout="vertical"
                                            margin={{ top: 5, right: 30, left: 100, bottom: 5 }}
                                        >
                                            <CartesianGrid strokeDasharray="3 3" />
                                            <XAxis type="number" />
                                            <YAxis dataKey="name" type="category" width={90} />
                                            <Tooltip 
                                                formatter={(value, name) => {
                                                    if (name === 'value') return [value, 'Quantity Sold'];
                                                    return [value, name];
                                                }}
                                            />
                                            <Bar dataKey="value" fill="#8884d8" radius={[0, 4, 4, 0]} />
                                        </BarChart>
                                    </ResponsiveContainer>
                                </div>
                            </div>
                        </div>
                    </TabsContent>

                    <TabsContent value="profitable" className="space-y-4">
                        <div className="grid md:grid-cols-2 gap-4">
                            {/* List View */}
                            <div>
                                <h4 className="text-sm font-semibold mb-3">Rankings</h4>
                                {renderPerformanceList(mostProfitable, false)}
                            </div>

                            {/* Pie Chart View */}
                            <div>
                                <h4 className="text-sm font-semibold mb-3">Profit Distribution</h4>
                                <div className="h-80">
                                    <ResponsiveContainer width="100%" height="100%">
                                        <PieChart>
                                            <Pie
                                                data={prepareChartData(mostProfitable, 'profit')}
                                                cx="50%"
                                                cy="50%"
                                                labelLine={false}
                                                label={({ name, percent }) => `${name} ${(percent * 100).toFixed(0)}%`}
                                                outerRadius={80}
                                                fill="#8884d8"
                                                dataKey="value"
                                            >
                                                {prepareChartData(mostProfitable, 'profit').map((entry, index) => (
                                                    <Cell key={`cell-${index}`} fill={entry.fill} />
                                                ))}
                                            </Pie>
                                            <Tooltip 
                                                formatter={(value) => [formatCurrency(Number(value)), 'Profit']}
                                            />
                                            <Legend />
                                        </PieChart>
                                    </ResponsiveContainer>
                                </div>
                            </div>
                        </div>
                    </TabsContent>
                </Tabs>
            </CardContent>
        </Card>
    );
}
