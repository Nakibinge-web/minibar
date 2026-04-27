import React, { useState } from 'react';
import { Head, router } from '@inertiajs/react';
import { AppShell } from '@/components/app-shell';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Alert, AlertDescription } from '@/components/ui/alert';
import BottleForm from '@/components/bottle-form';
import { 
    ArrowLeft,
    Edit,
    Trash2,
    AlertTriangle,
    DollarSign,
    TrendingUp,
    Package,
    Clock,
    User,
    Activity,
    BarChart3
} from 'lucide-react';

interface User {
    id: number;
    name: string;
    email: string;
}

interface Transaction {
    id: number;
    quantity: number;
    unit_price: number;
    total_amount: number;
    profit_amount: number;
    transaction_date: string;
    user: User;
}

interface StockMovement {
    id: number;
    movement_type: 'sale' | 'restock' | 'adjustment';
    quantity_change: number;
    previous_stock: number;
    new_stock: number;
    notes?: string;
    created_at: string;
    user: User;
}

interface LowStockAlert {
    id: number;
    threshold_level: number;
    current_stock: number;
    alert_status: 'active' | 'resolved';
    created_at: string;
    resolved_at?: string;
}

interface Bottle {
    id: number;
    name: string;
    type: string;
    size: string;
    purchase_price: number;
    selling_price: number;
    current_stock: number;
    low_stock_threshold: number;
    profit_margin: number;
    is_low_stock: boolean;
    created_at: string;
    updated_at: string;
    transactions: Transaction[];
    stock_movements: StockMovement[];
    low_stock_alerts: LowStockAlert[];
}

interface Props {
    bottle: Bottle;
}

export default function InventoryShow({ bottle }: Props) {
    const [showEditDialog, setShowEditDialog] = useState(false);
    const [deleteConfirm, setDeleteConfirm] = useState(false);

    const handleDelete = async () => {
        try {
            const response = await fetch(`/inventory/${bottle.id}`, {
                method: 'DELETE',
                headers: {
                    'X-CSRF-TOKEN': document.querySelector('meta[name="csrf-token"]')?.getAttribute('content') || '',
                    'Accept': 'application/json',
                },
            });

            const result = await response.json();

            if (result.success) {
                router.get('/inventory');
            } else {
                alert(result.message || 'Failed to delete bottle');
            }
        } catch (error) {
            alert('An error occurred while deleting the bottle');
        } finally {
            setDeleteConfirm(false);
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
            day: 'numeric',
            hour: '2-digit',
            minute: '2-digit'
        });
    };

    const getMovementTypeColor = (type: string) => {
        switch (type) {
            case 'sale':
                return 'text-red-600';
            case 'restock':
                return 'text-green-600';
            case 'adjustment':
                return 'text-blue-600';
            default:
                return 'text-gray-600';
        }
    };

    const getMovementTypeIcon = (type: string) => {
        switch (type) {
            case 'sale':
                return '↓';
            case 'restock':
                return '↑';
            case 'adjustment':
                return '~';
            default:
                return '?';
        }
    };

    // Calculate statistics
    const totalRevenue = bottle.transactions.reduce((sum, t) => sum + t.total_amount, 0);
    const totalProfit = bottle.transactions.reduce((sum, t) => sum + t.profit_amount, 0);
    const totalSold = bottle.transactions.reduce((sum, t) => sum + t.quantity, 0);
    const activeAlerts = bottle.low_stock_alerts.filter(alert => alert.alert_status === 'active');

    return (
        <AppShell>
            <Head title={`${bottle.name} - Inventory`} />
            
            <div className="space-y-6">
                {/* Header */}
                <div className="flex items-center justify-between">
                    <div className="flex items-center gap-4">
                        <Button variant="outline" onClick={() => router.get('/inventory')}>
                            <ArrowLeft className="mr-2 h-4 w-4" />
                            Back to Inventory
                        </Button>
                        <div>
                            <h1 className="text-3xl font-bold tracking-tight">{bottle.name}</h1>
                            <p className="text-muted-foreground">
                                {bottle.type} - {bottle.size}
                            </p>
                        </div>
                    </div>
                    <div className="flex gap-2">
                        <Button onClick={() => setShowEditDialog(true)}>
                            <Edit className="mr-2 h-4 w-4" />
                            Edit
                        </Button>
                        <Button variant="destructive" onClick={() => setDeleteConfirm(true)}>
                            <Trash2 className="mr-2 h-4 w-4" />
                            Delete
                        </Button>
                    </div>
                </div>

                {/* Status Alerts */}
                {bottle.is_low_stock && (
                    <Alert variant="destructive">
                        <AlertTriangle className="h-4 w-4" />
                        <AlertDescription>
                            This bottle is currently low on stock ({bottle.current_stock} remaining, threshold: {bottle.low_stock_threshold})
                        </AlertDescription>
                    </Alert>
                )}

                {/* Quick Stats */}
                <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
                    <Card>
                        <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                            <CardTitle className="text-sm font-medium">Current Stock</CardTitle>
                            <Package className="h-4 w-4 text-muted-foreground" />
                        </CardHeader>
                        <CardContent>
                            <div className="text-2xl font-bold">{bottle.current_stock}</div>
                            <p className="text-xs text-muted-foreground">
                                Threshold: {bottle.low_stock_threshold}
                            </p>
                        </CardContent>
                    </Card>
                    
                    <Card>
                        <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                            <CardTitle className="text-sm font-medium">Profit Margin</CardTitle>
                            <TrendingUp className="h-4 w-4 text-muted-foreground" />
                        </CardHeader>
                        <CardContent>
                            <div className="text-2xl font-bold text-green-600">
                                {formatCurrency(bottle.profit_margin)}
                            </div>
                            <p className="text-xs text-muted-foreground">
                                {((bottle.profit_margin / bottle.selling_price) * 100).toFixed(1)}% margin
                            </p>
                        </CardContent>
                    </Card>

                    <Card>
                        <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                            <CardTitle className="text-sm font-medium">Total Revenue</CardTitle>
                            <DollarSign className="h-4 w-4 text-muted-foreground" />
                        </CardHeader>
                        <CardContent>
                            <div className="text-2xl font-bold">
                                {formatCurrency(totalRevenue)}
                            </div>
                            <p className="text-xs text-muted-foreground">
                                From {bottle.transactions.length} transactions
                            </p>
                        </CardContent>
                    </Card>

                    <Card>
                        <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                            <CardTitle className="text-sm font-medium">Total Sold</CardTitle>
                            <BarChart3 className="h-4 w-4 text-muted-foreground" />
                        </CardHeader>
                        <CardContent>
                            <div className="text-2xl font-bold">{totalSold}</div>
                            <p className="text-xs text-muted-foreground">
                                Units sold to date
                            </p>
                        </CardContent>
                    </Card>
                </div>

                {/* Detailed Information */}
                <div className="grid gap-6 md:grid-cols-2">
                    {/* Pricing Information */}
                    <Card>
                        <CardHeader>
                            <CardTitle>Pricing Information</CardTitle>
                        </CardHeader>
                        <CardContent className="space-y-4">
                            <div className="flex justify-between">
                                <span className="text-muted-foreground">Purchase Price:</span>
                                <span className="font-medium">{formatCurrency(bottle.purchase_price)}</span>
                            </div>
                            <div className="flex justify-between">
                                <span className="text-muted-foreground">Selling Price:</span>
                                <span className="font-medium">{formatCurrency(bottle.selling_price)}</span>
                            </div>
                            <div className="flex justify-between border-t pt-2">
                                <span className="text-muted-foreground">Profit per Unit:</span>
                                <span className="font-medium text-green-600">{formatCurrency(bottle.profit_margin)}</span>
                            </div>
                            <div className="flex justify-between">
                                <span className="text-muted-foreground">Profit Margin:</span>
                                <span className="font-medium text-green-600">
                                    {((bottle.profit_margin / bottle.selling_price) * 100).toFixed(1)}%
                                </span>
                            </div>
                        </CardContent>
                    </Card>

                    {/* Stock Information */}
                    <Card>
                        <CardHeader>
                            <CardTitle>Stock Information</CardTitle>
                        </CardHeader>
                        <CardContent className="space-y-4">
                            <div className="flex justify-between">
                                <span className="text-muted-foreground">Current Stock:</span>
                                <span className="font-medium">{bottle.current_stock} units</span>
                            </div>
                            <div className="flex justify-between">
                                <span className="text-muted-foreground">Low Stock Threshold:</span>
                                <span className="font-medium">{bottle.low_stock_threshold} units</span>
                            </div>
                            <div className="flex justify-between">
                                <span className="text-muted-foreground">Stock Status:</span>
                                <Badge variant={bottle.is_low_stock ? "destructive" : "default"}>
                                    {bottle.is_low_stock ? "Low Stock" : "In Stock"}
                                </Badge>
                            </div>
                            <div className="flex justify-between border-t pt-2">
                                <span className="text-muted-foreground">Active Alerts:</span>
                                <span className="font-medium">{activeAlerts.length}</span>
                            </div>
                        </CardContent>
                    </Card>
                </div>

                {/* Activity Tabs */}
                <Tabs defaultValue="transactions" className="space-y-4">
                    <TabsList className="grid w-full grid-cols-3">
                        <TabsTrigger value="transactions">Recent Transactions</TabsTrigger>
                        <TabsTrigger value="movements">Stock Movements</TabsTrigger>
                        <TabsTrigger value="alerts">Alerts History</TabsTrigger>
                    </TabsList>

                    <TabsContent value="transactions" className="space-y-4">
                        <Card>
                            <CardHeader>
                                <CardTitle>Recent Transactions</CardTitle>
                                <CardDescription>
                                    Latest sales transactions for this bottle
                                </CardDescription>
                            </CardHeader>
                            <CardContent>
                                {bottle.transactions.length === 0 ? (
                                    <div className="text-center py-8 text-muted-foreground">
                                        <Activity className="h-12 w-12 mx-auto mb-4 opacity-50" />
                                        <p>No transactions recorded yet</p>
                                    </div>
                                ) : (
                                    <div className="space-y-4">
                                        {bottle.transactions.map((transaction) => (
                                            <div key={transaction.id} className="flex items-center justify-between p-4 border rounded-lg">
                                                <div className="flex items-center gap-3">
                                                    <div className="w-10 h-10 bg-blue-100 rounded-full flex items-center justify-center">
                                                        <DollarSign className="h-5 w-5 text-blue-600" />
                                                    </div>
                                                    <div>
                                                        <p className="font-medium">
                                                            Sold {transaction.quantity} units
                                                        </p>
                                                        <p className="text-sm text-muted-foreground">
                                                            By {transaction.user.name} • {formatDate(transaction.transaction_date)}
                                                        </p>
                                                    </div>
                                                </div>
                                                <div className="text-right">
                                                    <p className="font-medium">{formatCurrency(transaction.total_amount)}</p>
                                                    <p className="text-sm text-green-600">
                                                        +{formatCurrency(transaction.profit_amount)} profit
                                                    </p>
                                                </div>
                                            </div>
                                        ))}
                                    </div>
                                )}
                            </CardContent>
                        </Card>
                    </TabsContent>

                    <TabsContent value="movements" className="space-y-4">
                        <Card>
                            <CardHeader>
                                <CardTitle>Stock Movements</CardTitle>
                                <CardDescription>
                                    History of stock level changes
                                </CardDescription>
                            </CardHeader>
                            <CardContent>
                                {bottle.stock_movements.length === 0 ? (
                                    <div className="text-center py-8 text-muted-foreground">
                                        <Package className="h-12 w-12 mx-auto mb-4 opacity-50" />
                                        <p>No stock movements recorded yet</p>
                                    </div>
                                ) : (
                                    <div className="space-y-4">
                                        {bottle.stock_movements.map((movement) => (
                                            <div key={movement.id} className="flex items-center justify-between p-4 border rounded-lg">
                                                <div className="flex items-center gap-3">
                                                    <div className={`w-10 h-10 bg-gray-100 rounded-full flex items-center justify-center text-lg font-bold ${getMovementTypeColor(movement.movement_type)}`}>
                                                        {getMovementTypeIcon(movement.movement_type)}
                                                    </div>
                                                    <div>
                                                        <p className="font-medium capitalize">
                                                            {movement.movement_type}
                                                            {movement.quantity_change > 0 ? ' +' : ' '}
                                                            {movement.quantity_change} units
                                                        </p>
                                                        <p className="text-sm text-muted-foreground">
                                                            By {movement.user.name} • {formatDate(movement.created_at)}
                                                        </p>
                                                        {movement.notes && (
                                                            <p className="text-sm text-muted-foreground italic">
                                                                "{movement.notes}"
                                                            </p>
                                                        )}
                                                    </div>
                                                </div>
                                                <div className="text-right">
                                                    <p className="font-medium">
                                                        {movement.previous_stock} → {movement.new_stock}
                                                    </p>
                                                    <p className="text-sm text-muted-foreground">
                                                        Stock level
                                                    </p>
                                                </div>
                                            </div>
                                        ))}
                                    </div>
                                )}
                            </CardContent>
                        </Card>
                    </TabsContent>

                    <TabsContent value="alerts" className="space-y-4">
                        <Card>
                            <CardHeader>
                                <CardTitle>Alert History</CardTitle>
                                <CardDescription>
                                    Low stock alerts for this bottle
                                </CardDescription>
                            </CardHeader>
                            <CardContent>
                                {bottle.low_stock_alerts.length === 0 ? (
                                    <div className="text-center py-8 text-muted-foreground">
                                        <AlertTriangle className="h-12 w-12 mx-auto mb-4 opacity-50" />
                                        <p>No alerts generated yet</p>
                                    </div>
                                ) : (
                                    <div className="space-y-4">
                                        {bottle.low_stock_alerts.map((alert) => (
                                            <div key={alert.id} className="flex items-center justify-between p-4 border rounded-lg">
                                                <div className="flex items-center gap-3">
                                                    <div className={`w-10 h-10 rounded-full flex items-center justify-center ${
                                                        alert.alert_status === 'active' 
                                                            ? 'bg-red-100 text-red-600' 
                                                            : 'bg-green-100 text-green-600'
                                                    }`}>
                                                        <AlertTriangle className="h-5 w-5" />
                                                    </div>
                                                    <div>
                                                        <p className="font-medium">
                                                            Low Stock Alert
                                                        </p>
                                                        <p className="text-sm text-muted-foreground">
                                                            Stock: {alert.current_stock}, Threshold: {alert.threshold_level}
                                                        </p>
                                                        <p className="text-sm text-muted-foreground">
                                                            Created: {formatDate(alert.created_at)}
                                                        </p>
                                                    </div>
                                                </div>
                                                <div className="text-right">
                                                    <Badge variant={alert.alert_status === 'active' ? "destructive" : "default"}>
                                                        {alert.alert_status}
                                                    </Badge>
                                                    {alert.resolved_at && (
                                                        <p className="text-sm text-muted-foreground mt-1">
                                                            Resolved: {formatDate(alert.resolved_at)}
                                                        </p>
                                                    )}
                                                </div>
                                            </div>
                                        ))}
                                    </div>
                                )}
                            </CardContent>
                        </Card>
                    </TabsContent>
                </Tabs>

                {/* Edit Dialog */}
                <BottleForm
                    bottle={bottle}
                    isOpen={showEditDialog}
                    onClose={() => setShowEditDialog(false)}
                />

                {/* Delete Confirmation */}
                {deleteConfirm && (
                    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
                        <Card className="w-full max-w-md">
                            <CardHeader>
                                <CardTitle>Confirm Deletion</CardTitle>
                                <CardDescription>
                                    Are you sure you want to delete "{bottle.name}"? This action cannot be undone.
                                </CardDescription>
                            </CardHeader>
                            <CardContent>
                                <div className="flex justify-end gap-2">
                                    <Button variant="outline" onClick={() => setDeleteConfirm(false)}>
                                        Cancel
                                    </Button>
                                    <Button variant="destructive" onClick={handleDelete}>
                                        Delete
                                    </Button>
                                </div>
                            </CardContent>
                        </Card>
                    </div>
                )}
            </div>
        </AppShell>
    );
}