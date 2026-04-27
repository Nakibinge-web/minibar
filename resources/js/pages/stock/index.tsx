import React, { useState, useEffect } from 'react';
import { Head, router } from '@inertiajs/react';
import { AppShell } from '@/components/app-shell';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Skeleton } from '@/components/ui/skeleton';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { 
    Package, 
    Plus, 
    Minus,
    Search,
    Filter,
    AlertTriangle,
    TrendingUp,
    TrendingDown,
    RefreshCw,
    History,
    Settings,
    CheckCircle,
    XCircle,
    Clock,
    User,
    Calendar,
    ArrowUpDown,
    Loader2
} from 'lucide-react';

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
    stock_movements?: StockMovement[];
}

interface StockMovement {
    id: number;
    bottle_id: number;
    user_id: number;
    movement_type: 'sale' | 'restock' | 'adjustment';
    quantity_change: number;
    previous_stock: number;
    new_stock: number;
    reference_id?: number;
    notes?: string;
    created_at: string;
    bottle?: Bottle;
    user?: {
        id: number;
        name: string;
        email: string;
    };
}

interface LowStockAlert {
    id: number;
    bottle_id: number;
    threshold_level: number;
    current_stock: number;
    alert_status: 'active' | 'resolved';
    created_at: string;
    resolved_at?: string;
    bottle: Bottle;
    severity: 'low' | 'medium' | 'high' | 'critical';
}

interface PaginatedBottles {
    data: Bottle[];
    current_page: number;
    last_page: number;
    per_page: number;
    total: number;
    from: number;
    to: number;
}

interface Props {
    bottles: PaginatedBottles;
    filters: {
        search?: string;
        low_stock_only?: boolean;
    };
}

export default function StockIndex({ bottles, filters }: Props) {
    const [loading, setLoading] = useState(false);
    const [searchTerm, setSearchTerm] = useState(filters.search || '');
    const [lowStockOnly, setLowStockOnly] = useState(filters.low_stock_only || false);
    const [selectedBottle, setSelectedBottle] = useState<Bottle | null>(null);
    const [showRestockDialog, setShowRestockDialog] = useState(false);
    const [showAdjustDialog, setShowAdjustDialog] = useState(false);
    const [showHistoryDialog, setShowHistoryDialog] = useState(false);
    const [activeAlerts, setActiveAlerts] = useState<LowStockAlert[]>([]);
    const [stockHistory, setStockHistory] = useState<StockMovement[]>([]);
    const [historyLoading, setHistoryLoading] = useState(false);
    
    // Form states
    const [restockQuantity, setRestockQuantity] = useState('');
    const [restockNotes, setRestockNotes] = useState('');
    const [adjustQuantity, setAdjustQuantity] = useState('');
    const [adjustNotes, setAdjustNotes] = useState('');
    const [submitting, setSubmitting] = useState(false);

    // Load active alerts on component mount
    useEffect(() => {
        loadActiveAlerts();
    }, []);

    // Debounced search
    useEffect(() => {
        const timer = setTimeout(() => {
            applyFilters();
        }, 300);

        return () => clearTimeout(timer);
    }, [searchTerm]);

    const loadActiveAlerts = async () => {
        try {
            const response = await fetch('/api/alerts/active');
            const result = await response.json();
            if (result.success) {
                setActiveAlerts(result.data);
            }
        } catch (error) {
            console.error('Failed to load alerts:', error);
        }
    };

    const applyFilters = () => {
        setLoading(true);
        
        const params = new URLSearchParams();
        if (searchTerm) params.set('search', searchTerm);
        if (lowStockOnly) params.set('low_stock_only', '1');

        router.get('/stock', Object.fromEntries(params), {
            preserveState: true,
            preserveScroll: true,
            onFinish: () => setLoading(false),
        });
    };

    const clearFilters = () => {
        setSearchTerm('');
        setLowStockOnly(false);
        
        router.get('/stock', {}, {
            preserveState: true,
            preserveScroll: true,
        });
    };

    const handleRestock = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!selectedBottle || !restockQuantity) return;

        setSubmitting(true);
        try {
            const response = await fetch('/stock/restock', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    'X-CSRF-TOKEN': document.querySelector('meta[name="csrf-token"]')?.getAttribute('content') || '',
                },
                body: JSON.stringify({
                    bottle_id: selectedBottle.id,
                    quantity: parseInt(restockQuantity),
                    notes: restockNotes,
                }),
            });

            const result = await response.json();
            if (result.success) {
                setShowRestockDialog(false);
                setRestockQuantity('');
                setRestockNotes('');
                setSelectedBottle(null);
                router.reload({ only: ['bottles'] });
                loadActiveAlerts(); // Refresh alerts
            } else {
                alert(result.message || 'Failed to restock');
            }
        } catch (error) {
            alert('An error occurred while restocking');
        } finally {
            setSubmitting(false);
        }
    };

    const handleAdjustment = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!selectedBottle || !adjustQuantity) return;

        setSubmitting(true);
        try {
            const response = await fetch('/stock/adjust', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    'X-CSRF-TOKEN': document.querySelector('meta[name="csrf-token"]')?.getAttribute('content') || '',
                },
                body: JSON.stringify({
                    bottle_id: selectedBottle.id,
                    quantity_change: parseInt(adjustQuantity),
                    notes: adjustNotes,
                }),
            });

            const result = await response.json();
            if (result.success) {
                setShowAdjustDialog(false);
                setAdjustQuantity('');
                setAdjustNotes('');
                setSelectedBottle(null);
                router.reload({ only: ['bottles'] });
                loadActiveAlerts(); // Refresh alerts
            } else {
                alert(result.message || 'Failed to adjust stock');
            }
        } catch (error) {
            alert('An error occurred while adjusting stock');
        } finally {
            setSubmitting(false);
        }
    };

    const loadStockHistory = async (bottleId: number) => {
        setHistoryLoading(true);
        try {
            const response = await fetch(`/api/stock/history?bottle_id=${bottleId}&limit=50`);
            const result = await response.json();
            if (result.success) {
                setStockHistory(result.data);
            }
        } catch (error) {
            console.error('Failed to load stock history:', error);
        } finally {
            setHistoryLoading(false);
        }
    };

    const openRestockDialog = (bottle: Bottle) => {
        setSelectedBottle(bottle);
        setShowRestockDialog(true);
    };

    const openAdjustDialog = (bottle: Bottle) => {
        setSelectedBottle(bottle);
        setShowAdjustDialog(true);
    };

    const openHistoryDialog = (bottle: Bottle) => {
        setSelectedBottle(bottle);
        setShowHistoryDialog(true);
        loadStockHistory(bottle.id);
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

    const getMovementIcon = (type: string) => {
        switch (type) {
            case 'restock':
                return <TrendingUp className="h-4 w-4 text-green-600" />;
            case 'sale':
                return <TrendingDown className="h-4 w-4 text-red-600" />;
            case 'adjustment':
                return <ArrowUpDown className="h-4 w-4 text-blue-600" />;
            default:
                return <Package className="h-4 w-4" />;
        }
    };

    const getAlertSeverityColor = (severity: string) => {
        switch (severity) {
            case 'critical':
                return 'bg-red-100 text-red-800 border-red-200';
            case 'high':
                return 'bg-orange-100 text-orange-800 border-orange-200';
            case 'medium':
                return 'bg-yellow-100 text-yellow-800 border-yellow-200';
            case 'low':
                return 'bg-blue-100 text-blue-800 border-blue-200';
            default:
                return 'bg-gray-100 text-gray-800 border-gray-200';
        }
    };

    const LoadingSkeleton = () => (
        <div className="space-y-4">
            {Array.from({ length: 5 }).map((_, i) => (
                <Card key={i}>
                    <CardContent className="p-6">
                        <div className="flex items-center justify-between">
                            <div className="space-y-2">
                                <Skeleton className="h-5 w-48" />
                                <Skeleton className="h-4 w-32" />
                                <Skeleton className="h-4 w-24" />
                            </div>
                            <div className="space-y-2">
                                <Skeleton className="h-8 w-20" />
                                <Skeleton className="h-6 w-16" />
                            </div>
                        </div>
                    </CardContent>
                </Card>
            ))}
        </div>
    );

    return (
        <AppShell>
            <Head title="Stock Management" />
            
            <div className="space-y-6">
                {/* Header */}
                <div className="flex items-center justify-between">
                    <div>
                        <h1 className="text-3xl font-bold tracking-tight">Stock Management</h1>
                        <p className="text-muted-foreground">
                            Manage stock levels, track movements, and handle alerts
                        </p>
                    </div>
                    <Button onClick={loadActiveAlerts} variant="outline">
                        <RefreshCw className="mr-2 h-4 w-4" />
                        Refresh Alerts
                    </Button>
                </div>

                {/* Active Alerts */}
                {activeAlerts.length > 0 && (
                    <Card className="border-orange-200 bg-orange-50">
                        <CardHeader>
                            <CardTitle className="flex items-center gap-2 text-orange-800">
                                <AlertTriangle className="h-5 w-5" />
                                Low Stock Alerts ({activeAlerts.length})
                            </CardTitle>
                            <CardDescription className="text-orange-700">
                                The following items need restocking
                            </CardDescription>
                        </CardHeader>
                        <CardContent>
                            <div className="grid gap-3 md:grid-cols-2 lg:grid-cols-3">
                                {activeAlerts.map((alert) => (
                                    <div
                                        key={alert.id}
                                        className={`p-3 rounded-lg border ${getAlertSeverityColor(alert.severity)}`}
                                    >
                                        <div className="flex items-center justify-between">
                                            <div>
                                                <p className="font-medium">{alert.bottle.name}</p>
                                                <p className="text-sm opacity-75">
                                                    Stock: {alert.current_stock} / Threshold: {alert.threshold_level}
                                                </p>
                                            </div>
                                            <Badge variant="outline" className="capitalize">
                                                {alert.severity}
                                            </Badge>
                                        </div>
                                    </div>
                                ))}
                            </div>
                        </CardContent>
                    </Card>
                )}

                {/* Quick Stats */}
                <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
                    <Card>
                        <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                            <CardTitle className="text-sm font-medium">Total Items</CardTitle>
                            <Package className="h-4 w-4 text-muted-foreground" />
                        </CardHeader>
                        <CardContent>
                            <div className="text-2xl font-bold">{bottles.total}</div>
                            <p className="text-xs text-muted-foreground">
                                In inventory
                            </p>
                        </CardContent>
                    </Card>
                    
                    <Card>
                        <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                            <CardTitle className="text-sm font-medium">Low Stock</CardTitle>
                            <AlertTriangle className="h-4 w-4 text-muted-foreground" />
                        </CardHeader>
                        <CardContent>
                            <div className="text-2xl font-bold text-orange-600">
                                {bottles.data.filter(bottle => bottle.is_low_stock).length}
                            </div>
                            <p className="text-xs text-muted-foreground">
                                Need attention
                            </p>
                        </CardContent>
                    </Card>

                    <Card>
                        <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                            <CardTitle className="text-sm font-medium">Out of Stock</CardTitle>
                            <XCircle className="h-4 w-4 text-muted-foreground" />
                        </CardHeader>
                        <CardContent>
                            <div className="text-2xl font-bold text-red-600">
                                {bottles.data.filter(bottle => bottle.current_stock === 0).length}
                            </div>
                            <p className="text-xs text-muted-foreground">
                                Urgent restocking
                            </p>
                        </CardContent>
                    </Card>

                    <Card>
                        <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                            <CardTitle className="text-sm font-medium">Well Stocked</CardTitle>
                            <CheckCircle className="h-4 w-4 text-muted-foreground" />
                        </CardHeader>
                        <CardContent>
                            <div className="text-2xl font-bold text-green-600">
                                {bottles.data.filter(bottle => !bottle.is_low_stock && bottle.current_stock > 0).length}
                            </div>
                            <p className="text-xs text-muted-foreground">
                                Good levels
                            </p>
                        </CardContent>
                    </Card>
                </div>

                {/* Filters */}
                <Card>
                    <CardHeader>
                        <CardTitle>Search & Filter</CardTitle>
                        <CardDescription>
                            Find bottles by name or filter by stock status
                        </CardDescription>
                    </CardHeader>
                    <CardContent className="space-y-4">
                        <div className="grid gap-4 md:grid-cols-3">
                            <div className="space-y-2">
                                <Label htmlFor="search">Search</Label>
                                <div className="relative">
                                    <Search className="absolute left-3 top-3 h-4 w-4 text-muted-foreground" />
                                    <Input
                                        id="search"
                                        placeholder="Search bottles..."
                                        value={searchTerm}
                                        onChange={(e) => setSearchTerm(e.target.value)}
                                        className="pl-10"
                                    />
                                </div>
                            </div>

                            <div className="space-y-2">
                                <Label htmlFor="stock-filter">Stock Status</Label>
                                <Select value={lowStockOnly ? 'low' : 'all'} onValueChange={(value) => {
                                    setLowStockOnly(value === 'low');
                                    setTimeout(applyFilters, 100);
                                }}>
                                    <SelectTrigger>
                                        <SelectValue />
                                    </SelectTrigger>
                                    <SelectContent>
                                        <SelectItem value="all">All bottles</SelectItem>
                                        <SelectItem value="low">Low stock only</SelectItem>
                                    </SelectContent>
                                </Select>
                            </div>

                            <div className="space-y-2">
                                <Label>Actions</Label>
                                <div className="flex gap-2">
                                    <Button variant="outline" onClick={clearFilters} size="sm">
                                        Clear Filters
                                    </Button>
                                    <Button variant="outline" onClick={applyFilters} size="sm">
                                        <RefreshCw className="mr-2 h-4 w-4" />
                                        Refresh
                                    </Button>
                                </div>
                            </div>
                        </div>
                    </CardContent>
                </Card>

                {/* Stock List */}
                {loading ? (
                    <LoadingSkeleton />
                ) : bottles.data.length === 0 ? (
                    <Card>
                        <CardContent className="py-12">
                            <div className="text-center">
                                <Package className="h-12 w-12 mx-auto mb-4 text-muted-foreground" />
                                <h3 className="text-lg font-semibold mb-2">No bottles found</h3>
                                <p className="text-muted-foreground mb-4">
                                    {filters.search || filters.low_stock_only
                                        ? 'Try adjusting your search criteria'
                                        : 'No bottles available for stock management'
                                    }
                                </p>
                            </div>
                        </CardContent>
                    </Card>
                ) : (
                    <div className="space-y-4">
                        {bottles.data.map((bottle) => (
                            <Card key={bottle.id} className={bottle.is_low_stock ? 'border-orange-200' : ''}>
                                <CardContent className="p-6">
                                    <div className="flex items-center justify-between">
                                        <div className="flex-1">
                                            <div className="flex items-center gap-3 mb-2">
                                                <div>
                                                    <h3 className="font-semibold text-lg">{bottle.name}</h3>
                                                    <p className="text-muted-foreground">{bottle.type} - {bottle.size}</p>
                                                </div>
                                                {bottle.is_low_stock && (
                                                    <Badge variant="destructive">
                                                        <AlertTriangle className="mr-1 h-3 w-3" />
                                                        Low Stock
                                                    </Badge>
                                                )}
                                                {bottle.current_stock === 0 && (
                                                    <Badge variant="destructive">
                                                        <XCircle className="mr-1 h-3 w-3" />
                                                        Out of Stock
                                                    </Badge>
                                                )}
                                            </div>
                                            
                                            <div className="grid grid-cols-2 md:grid-cols-4 gap-4 text-sm">
                                                <div>
                                                    <p className="text-muted-foreground">Current Stock</p>
                                                    <p className="font-medium text-lg">{bottle.current_stock}</p>
                                                </div>
                                                <div>
                                                    <p className="text-muted-foreground">Threshold</p>
                                                    <p className="font-medium">{bottle.low_stock_threshold}</p>
                                                </div>
                                                <div>
                                                    <p className="text-muted-foreground">Purchase Price</p>
                                                    <p className="font-medium">{formatCurrency(bottle.purchase_price)}</p>
                                                </div>
                                                <div>
                                                    <p className="text-muted-foreground">Selling Price</p>
                                                    <p className="font-medium">{formatCurrency(bottle.selling_price)}</p>
                                                </div>
                                            </div>
                                        </div>
                                        
                                        <div className="flex flex-col gap-2 ml-6">
                                            <Button
                                                onClick={() => openRestockDialog(bottle)}
                                                size="sm"
                                                className="w-full"
                                            >
                                                <Plus className="mr-2 h-4 w-4" />
                                                Restock
                                            </Button>
                                            <Button
                                                onClick={() => openAdjustDialog(bottle)}
                                                variant="outline"
                                                size="sm"
                                                className="w-full"
                                            >
                                                <ArrowUpDown className="mr-2 h-4 w-4" />
                                                Adjust
                                            </Button>
                                            <Button
                                                onClick={() => openHistoryDialog(bottle)}
                                                variant="outline"
                                                size="sm"
                                                className="w-full"
                                            >
                                                <History className="mr-2 h-4 w-4" />
                                                History
                                            </Button>
                                        </div>
                                    </div>
                                </CardContent>
                            </Card>
                        ))}

                        {/* Pagination */}
                        {bottles.last_page > 1 && (
                            <Card>
                                <CardContent className="p-4">
                                    <div className="flex items-center justify-between">
                                        <p className="text-sm text-muted-foreground">
                                            Showing {bottles.from} to {bottles.to} of {bottles.total} bottles
                                        </p>
                                        <div className="flex gap-2">
                                            {bottles.current_page > 1 && (
                                                <Button
                                                    variant="outline"
                                                    size="sm"
                                                    onClick={() => router.get('/stock', {
                                                        ...filters,
                                                        page: bottles.current_page - 1
                                                    })}
                                                >
                                                    Previous
                                                </Button>
                                            )}
                                            {bottles.current_page < bottles.last_page && (
                                                <Button
                                                    variant="outline"
                                                    size="sm"
                                                    onClick={() => router.get('/stock', {
                                                        ...filters,
                                                        page: bottles.current_page + 1
                                                    })}
                                                >
                                                    Next
                                                </Button>
                                            )}
                                        </div>
                                    </div>
                                </CardContent>
                            </Card>
                        )}
                    </div>
                )}
            </div>

            {/* Restock Dialog */}
            <Dialog open={showRestockDialog} onOpenChange={setShowRestockDialog}>
                <DialogContent>
                    <DialogHeader>
                        <DialogTitle>Restock {selectedBottle?.name}</DialogTitle>
                        <DialogDescription>
                            Add inventory to increase stock levels. Current stock: {selectedBottle?.current_stock}
                        </DialogDescription>
                    </DialogHeader>
                    <form onSubmit={handleRestock} className="space-y-4">
                        <div className="space-y-2">
                            <Label htmlFor="restock-quantity">Quantity to Add</Label>
                            <Input
                                id="restock-quantity"
                                type="number"
                                min="1"
                                value={restockQuantity}
                                onChange={(e) => setRestockQuantity(e.target.value)}
                                placeholder="Enter quantity"
                                required
                            />
                        </div>
                        <div className="space-y-2">
                            <Label htmlFor="restock-notes">Notes (Optional)</Label>
                            <Input
                                id="restock-notes"
                                value={restockNotes}
                                onChange={(e) => setRestockNotes(e.target.value)}
                                placeholder="Add notes about this restock"
                            />
                        </div>
                        {restockQuantity && selectedBottle && (
                            <div className="p-3 bg-green-50 rounded-lg border border-green-200">
                                <p className="text-sm text-green-800">
                                    New stock level will be: <strong>{selectedBottle.current_stock + parseInt(restockQuantity || '0')}</strong>
                                </p>
                            </div>
                        )}
                        <div className="flex justify-end gap-2">
                            <Button type="button" variant="outline" onClick={() => setShowRestockDialog(false)}>
                                Cancel
                            </Button>
                            <Button type="submit" disabled={submitting || !restockQuantity}>
                                {submitting && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                                Restock
                            </Button>
                        </div>
                    </form>
                </DialogContent>
            </Dialog>

            {/* Adjustment Dialog */}
            <Dialog open={showAdjustDialog} onOpenChange={setShowAdjustDialog}>
                <DialogContent>
                    <DialogHeader>
                        <DialogTitle>Adjust Stock for {selectedBottle?.name}</DialogTitle>
                        <DialogDescription>
                            Make positive or negative adjustments to stock levels. Current stock: {selectedBottle?.current_stock}
                        </DialogDescription>
                    </DialogHeader>
                    <form onSubmit={handleAdjustment} className="space-y-4">
                        <div className="space-y-2">
                            <Label htmlFor="adjust-quantity">Quantity Change</Label>
                            <Input
                                id="adjust-quantity"
                                type="number"
                                value={adjustQuantity}
                                onChange={(e) => setAdjustQuantity(e.target.value)}
                                placeholder="Enter positive or negative number"
                                required
                            />
                            <p className="text-xs text-muted-foreground">
                                Use positive numbers to increase stock, negative to decrease
                            </p>
                        </div>
                        <div className="space-y-2">
                            <Label htmlFor="adjust-notes">Notes (Optional)</Label>
                            <Input
                                id="adjust-notes"
                                value={adjustNotes}
                                onChange={(e) => setAdjustNotes(e.target.value)}
                                placeholder="Reason for adjustment"
                            />
                        </div>
                        {adjustQuantity && selectedBottle && (
                            <div className={`p-3 rounded-lg border ${
                                parseInt(adjustQuantity) >= 0 
                                    ? 'bg-green-50 border-green-200' 
                                    : 'bg-red-50 border-red-200'
                            }`}>
                                <p className={`text-sm ${
                                    parseInt(adjustQuantity) >= 0 ? 'text-green-800' : 'text-red-800'
                                }`}>
                                    New stock level will be: <strong>{selectedBottle.current_stock + parseInt(adjustQuantity || '0')}</strong>
                                </p>
                            </div>
                        )}
                        <div className="flex justify-end gap-2">
                            <Button type="button" variant="outline" onClick={() => setShowAdjustDialog(false)}>
                                Cancel
                            </Button>
                            <Button type="submit" disabled={submitting || !adjustQuantity}>
                                {submitting && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                                Adjust Stock
                            </Button>
                        </div>
                    </form>
                </DialogContent>
            </Dialog>

            {/* Stock History Dialog */}
            <Dialog open={showHistoryDialog} onOpenChange={setShowHistoryDialog}>
                <DialogContent className="max-w-4xl max-h-[80vh] overflow-y-auto">
                    <DialogHeader>
                        <DialogTitle>Stock History - {selectedBottle?.name}</DialogTitle>
                        <DialogDescription>
                            Recent stock movements and changes
                        </DialogDescription>
                    </DialogHeader>
                    
                    {historyLoading ? (
                        <div className="space-y-4">
                            {Array.from({ length: 5 }).map((_, i) => (
                                <div key={i} className="flex items-center space-x-4">
                                    <Skeleton className="h-10 w-10 rounded-full" />
                                    <div className="space-y-2 flex-1">
                                        <Skeleton className="h-4 w-full" />
                                        <Skeleton className="h-3 w-2/3" />
                                    </div>
                                </div>
                            ))}
                        </div>
                    ) : stockHistory.length === 0 ? (
                        <div className="text-center py-8">
                            <History className="h-12 w-12 mx-auto mb-4 text-muted-foreground" />
                            <p className="text-muted-foreground">No stock movements found</p>
                        </div>
                    ) : (
                        <div className="space-y-4">
                            {stockHistory.map((movement) => (
                                <div key={movement.id} className="flex items-start space-x-4 p-4 border rounded-lg">
                                    <div className="flex-shrink-0">
                                        {getMovementIcon(movement.movement_type)}
                                    </div>
                                    <div className="flex-1 min-w-0">
                                        <div className="flex items-center justify-between">
                                            <p className="font-medium capitalize">
                                                {movement.movement_type}
                                                {movement.quantity_change > 0 ? ' +' : ' '}
                                                {movement.quantity_change}
                                            </p>
                                            <p className="text-sm text-muted-foreground">
                                                {formatDate(movement.created_at)}
                                            </p>
                                        </div>
                                        <p className="text-sm text-muted-foreground">
                                            Stock: {movement.previous_stock} → {movement.new_stock}
                                        </p>
                                        {movement.notes && (
                                            <p className="text-sm text-muted-foreground mt-1">
                                                Note: {movement.notes}
                                            </p>
                                        )}
                                        {movement.user && (
                                            <p className="text-xs text-muted-foreground mt-1 flex items-center">
                                                <User className="h-3 w-3 mr-1" />
                                                {movement.user.name}
                                            </p>
                                        )}
                                    </div>
                                </div>
                            ))}
                        </div>
                    )}
                </DialogContent>
            </Dialog>
        </AppShell>
    );
}