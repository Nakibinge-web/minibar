import React, { useState, useEffect } from 'react';
import { Head, router } from '@inertiajs/react';
import { AppShell } from '@/components/app-shell';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { 
    Package, 
    Plus, 
    ArrowUpDown,
    AlertTriangle,
    TrendingUp,
    TrendingDown,
    History,
    ArrowLeft,
    User,
    Calendar,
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
    user?: {
        id: number;
        name: string;
        email: string;
    };
}

interface PaginatedMovements {
    data: StockMovement[];
    current_page: number;
    last_page: number;
    per_page: number;
    total: number;
    from: number;
    to: number;
}

interface Props {
    bottle: Bottle;
    movements: PaginatedMovements;
    filters: {
        movement_type?: string;
        limit?: number;
    };
}

export default function StockShow({ bottle, movements, filters }: Props) {
    const [showRestockDialog, setShowRestockDialog] = useState(false);
    const [showAdjustDialog, setShowAdjustDialog] = useState(false);
    const [restockQuantity, setRestockQuantity] = useState('');
    const [restockNotes, setRestockNotes] = useState('');
    const [adjustQuantity, setAdjustQuantity] = useState('');
    const [adjustNotes, setAdjustNotes] = useState('');
    const [submitting, setSubmitting] = useState(false);

    const handleRestock = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!restockQuantity) return;

        setSubmitting(true);
        try {
            const response = await fetch('/stock/restock', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    'X-CSRF-TOKEN': document.querySelector('meta[name="csrf-token"]')?.getAttribute('content') || '',
                },
                body: JSON.stringify({
                    bottle_id: bottle.id,
                    quantity: parseInt(restockQuantity),
                    notes: restockNotes,
                }),
            });

            const result = await response.json();
            if (result.success) {
                setShowRestockDialog(false);
                setRestockQuantity('');
                setRestockNotes('');
                router.reload();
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
        if (!adjustQuantity) return;

        setSubmitting(true);
        try {
            const response = await fetch('/stock/adjust', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    'X-CSRF-TOKEN': document.querySelector('meta[name="csrf-token"]')?.getAttribute('content') || '',
                },
                body: JSON.stringify({
                    bottle_id: bottle.id,
                    quantity_change: parseInt(adjustQuantity),
                    notes: adjustNotes,
                }),
            });

            const result = await response.json();
            if (result.success) {
                setShowAdjustDialog(false);
                setAdjustQuantity('');
                setAdjustNotes('');
                router.reload();
            } else {
                alert(result.message || 'Failed to adjust stock');
            }
        } catch (error) {
            alert('An error occurred while adjusting stock');
        } finally {
            setSubmitting(false);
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

    const getMovementColor = (type: string) => {
        switch (type) {
            case 'restock':
                return 'text-green-600';
            case 'sale':
                return 'text-red-600';
            case 'adjustment':
                return 'text-blue-600';
            default:
                return 'text-gray-600';
        }
    };

    return (
        <AppShell>
            <Head title={`Stock Management - ${bottle.name}`} />
            
            <div className="space-y-6">
                {/* Header */}
                <div className="flex items-center justify-between">
                    <div className="flex items-center gap-4">
                        <Button
                            variant="outline"
                            size="sm"
                            onClick={() => router.get('/stock')}
                        >
                            <ArrowLeft className="mr-2 h-4 w-4" />
                            Back to Stock Management
                        </Button>
                        <div>
                            <h1 className="text-3xl font-bold tracking-tight">{bottle.name}</h1>
                            <p className="text-muted-foreground">
                                {bottle.type} - {bottle.size}
                            </p>
                        </div>
                    </div>
                    <div className="flex gap-2">
                        <Button onClick={() => setShowRestockDialog(true)}>
                            <Plus className="mr-2 h-4 w-4" />
                            Restock
                        </Button>
                        <Button variant="outline" onClick={() => setShowAdjustDialog(true)}>
                            <ArrowUpDown className="mr-2 h-4 w-4" />
                            Adjust
                        </Button>
                    </div>
                </div>

                {/* Stock Status Alert */}
                {bottle.is_low_stock && (
                    <Card className="border-orange-200 bg-orange-50">
                        <CardContent className="p-4">
                            <div className="flex items-center gap-2 text-orange-800">
                                <AlertTriangle className="h-5 w-5" />
                                <span className="font-medium">Low Stock Alert</span>
                            </div>
                            <p className="text-sm text-orange-700 mt-1">
                                Current stock ({bottle.current_stock}) is at or below the threshold ({bottle.low_stock_threshold})
                            </p>
                        </CardContent>
                    </Card>
                )}

                {/* Stock Information */}
                <div className="grid gap-6 md:grid-cols-2">
                    <Card>
                        <CardHeader>
                            <CardTitle>Current Stock Status</CardTitle>
                            <CardDescription>
                                Real-time inventory levels and thresholds
                            </CardDescription>
                        </CardHeader>
                        <CardContent className="space-y-4">
                            <div className="grid grid-cols-2 gap-4">
                                <div>
                                    <p className="text-sm text-muted-foreground">Current Stock</p>
                                    <p className="text-2xl font-bold">{bottle.current_stock}</p>
                                </div>
                                <div>
                                    <p className="text-sm text-muted-foreground">Low Stock Threshold</p>
                                    <p className="text-2xl font-bold">{bottle.low_stock_threshold}</p>
                                </div>
                            </div>
                            <div className="pt-4 border-t">
                                <div className="flex items-center justify-between">
                                    <span className="text-sm text-muted-foreground">Stock Status</span>
                                    {bottle.current_stock === 0 ? (
                                        <Badge variant="destructive">Out of Stock</Badge>
                                    ) : bottle.is_low_stock ? (
                                        <Badge variant="destructive">Low Stock</Badge>
                                    ) : (
                                        <Badge variant="default" className="bg-green-100 text-green-800">Well Stocked</Badge>
                                    )}
                                </div>
                            </div>
                        </CardContent>
                    </Card>

                    <Card>
                        <CardHeader>
                            <CardTitle>Pricing Information</CardTitle>
                            <CardDescription>
                                Purchase and selling prices with profit margins
                            </CardDescription>
                        </CardHeader>
                        <CardContent className="space-y-4">
                            <div className="grid grid-cols-2 gap-4">
                                <div>
                                    <p className="text-sm text-muted-foreground">Purchase Price</p>
                                    <p className="text-lg font-semibold">{formatCurrency(bottle.purchase_price)}</p>
                                </div>
                                <div>
                                    <p className="text-sm text-muted-foreground">Selling Price</p>
                                    <p className="text-lg font-semibold">{formatCurrency(bottle.selling_price)}</p>
                                </div>
                            </div>
                            <div className="pt-4 border-t">
                                <div className="flex items-center justify-between">
                                    <span className="text-sm text-muted-foreground">Profit Margin</span>
                                    <div className="text-right">
                                        <p className="font-semibold text-green-600">{formatCurrency(bottle.profit_margin)}</p>
                                        <p className="text-xs text-muted-foreground">
                                            {((bottle.profit_margin / bottle.selling_price) * 100).toFixed(1)}%
                                        </p>
                                    </div>
                                </div>
                            </div>
                        </CardContent>
                    </Card>
                </div>

                {/* Stock Movement History */}
                <Card>
                    <CardHeader>
                        <CardTitle className="flex items-center gap-2">
                            <History className="h-5 w-5" />
                            Stock Movement History
                        </CardTitle>
                        <CardDescription>
                            Recent changes to stock levels for this bottle
                        </CardDescription>
                    </CardHeader>
                    <CardContent>
                        {movements.data.length === 0 ? (
                            <div className="text-center py-8">
                                <History className="h-12 w-12 mx-auto mb-4 text-muted-foreground" />
                                <p className="text-muted-foreground">No stock movements found</p>
                            </div>
                        ) : (
                            <div className="space-y-4">
                                {movements.data.map((movement) => (
                                    <div key={movement.id} className="flex items-start space-x-4 p-4 border rounded-lg">
                                        <div className="flex-shrink-0 mt-1">
                                            {getMovementIcon(movement.movement_type)}
                                        </div>
                                        <div className="flex-1 min-w-0">
                                            <div className="flex items-center justify-between">
                                                <div>
                                                    <p className="font-medium capitalize">
                                                        {movement.movement_type}
                                                        <span className={`ml-2 ${getMovementColor(movement.movement_type)}`}>
                                                            {movement.quantity_change > 0 ? '+' : ''}
                                                            {movement.quantity_change}
                                                        </span>
                                                    </p>
                                                    <p className="text-sm text-muted-foreground">
                                                        Stock: {movement.previous_stock} → {movement.new_stock}
                                                    </p>
                                                </div>
                                                <div className="text-right">
                                                    <p className="text-sm text-muted-foreground">
                                                        {formatDate(movement.created_at)}
                                                    </p>
                                                    {movement.user && (
                                                        <p className="text-xs text-muted-foreground flex items-center justify-end">
                                                            <User className="h-3 w-3 mr-1" />
                                                            {movement.user.name}
                                                        </p>
                                                    )}
                                                </div>
                                            </div>
                                            {movement.notes && (
                                                <p className="text-sm text-muted-foreground mt-2 italic">
                                                    "{movement.notes}"
                                                </p>
                                            )}
                                        </div>
                                    </div>
                                ))}

                                {/* Pagination */}
                                {movements.last_page > 1 && (
                                    <div className="flex items-center justify-between pt-4 border-t">
                                        <p className="text-sm text-muted-foreground">
                                            Showing {movements.from} to {movements.to} of {movements.total} movements
                                        </p>
                                        <div className="flex gap-2">
                                            {movements.current_page > 1 && (
                                                <Button
                                                    variant="outline"
                                                    size="sm"
                                                    onClick={() => router.get(`/stock/${bottle.id}`, {
                                                        ...filters,
                                                        page: movements.current_page - 1
                                                    })}
                                                >
                                                    Previous
                                                </Button>
                                            )}
                                            {movements.current_page < movements.last_page && (
                                                <Button
                                                    variant="outline"
                                                    size="sm"
                                                    onClick={() => router.get(`/stock/${bottle.id}`, {
                                                        ...filters,
                                                        page: movements.current_page + 1
                                                    })}
                                                >
                                                    Next
                                                </Button>
                                            )}
                                        </div>
                                    </div>
                                )}
                            </div>
                        )}
                    </CardContent>
                </Card>
            </div>

            {/* Restock Dialog */}
            <Dialog open={showRestockDialog} onOpenChange={setShowRestockDialog}>
                <DialogContent>
                    <DialogHeader>
                        <DialogTitle>Restock {bottle.name}</DialogTitle>
                        <DialogDescription>
                            Add inventory to increase stock levels. Current stock: {bottle.current_stock}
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
                        {restockQuantity && (
                            <div className="p-3 bg-green-50 rounded-lg border border-green-200">
                                <p className="text-sm text-green-800">
                                    New stock level will be: <strong>{bottle.current_stock + parseInt(restockQuantity || '0')}</strong>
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
                        <DialogTitle>Adjust Stock for {bottle.name}</DialogTitle>
                        <DialogDescription>
                            Make positive or negative adjustments to stock levels. Current stock: {bottle.current_stock}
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
                        {adjustQuantity && (
                            <div className={`p-3 rounded-lg border ${
                                parseInt(adjustQuantity) >= 0 
                                    ? 'bg-green-50 border-green-200' 
                                    : 'bg-red-50 border-red-200'
                            }`}>
                                <p className={`text-sm ${
                                    parseInt(adjustQuantity) >= 0 ? 'text-green-800' : 'text-red-800'
                                }`}>
                                    New stock level will be: <strong>{bottle.current_stock + parseInt(adjustQuantity || '0')}</strong>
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
        </AppShell>
    );
}