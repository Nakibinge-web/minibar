import React, { useState, useEffect } from 'react';
import { Head, router, usePage } from '@inertiajs/react';
import AppFullscreenLayout from '@/layouts/app/app-fullscreen-layout';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Skeleton } from '@/components/ui/skeleton';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import BottleForm from '@/components/bottle-form';
import { 
    Package, 
    Plus, 
    Search,
    Filter,
    Edit,
    Trash2,
    AlertTriangle,
    DollarSign,
    TrendingUp,
    Eye,
    RefreshCw,
    SortAsc,
    SortDesc,
    Loader2,
    CheckCircle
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
    bottles?: PaginatedBottles;
    types?: string[];
    filters?: {
        search?: string;
        type?: string;
        low_stock_only?: boolean;
        sort?: string;
        direction?: string;
    };
}

export default function InventoryIndex({ bottles = { data: [], current_page: 1, last_page: 1, per_page: 15, total: 0, from: 0, to: 0 }, types = [], filters = {} }: Props) {
    // Normalize filters to always be an object
    const normalizedFilters = Array.isArray(filters) ? {} : filters;

    const { flash } = usePage<{ flash: { success?: string; error?: string } }>().props;
    
    const [loading, setLoading] = useState(false);
    const [searchTerm, setSearchTerm] = useState(normalizedFilters?.search || '');
    const [selectedType, setSelectedType] = useState(normalizedFilters?.type || '');
    const [lowStockOnly, setLowStockOnly] = useState(normalizedFilters?.low_stock_only || false);
    const [sortField, setSortField] = useState(normalizedFilters?.sort || 'name');
    const [sortDirection, setSortDirection] = useState(normalizedFilters?.direction || 'asc');
    const [showCreateDialog, setShowCreateDialog] = useState(false);
    const [showEditDialog, setShowEditDialog] = useState(false);
    const [selectedBottle, setSelectedBottle] = useState<Bottle | null>(null);
    const [deleteConfirm, setDeleteConfirm] = useState<Bottle | null>(null);
    const [deleteError, setDeleteError] = useState<string | null>(null);
    const [deleting, setDeleting] = useState(false);
    const [localSuccess, setLocalSuccess] = useState<string | null>(null);
    const [localError, setLocalError] = useState<string | null>(null);

    // Debounced search
    useEffect(() => {
        const timer = setTimeout(() => {
            applyFilters();
        }, 300);

        return () => clearTimeout(timer);
    }, [searchTerm]);

    const applyFilters = () => {
        setLoading(true);
        
        const params = new URLSearchParams();
        if (searchTerm) params.set('search', searchTerm);
        if (selectedType) params.set('type', selectedType);
        if (lowStockOnly) params.set('low_stock_only', '1');
        if (sortField) params.set('sort', sortField);
        if (sortDirection) params.set('direction', sortDirection);

        router.get('/inventory', Object.fromEntries(params), {
            preserveState: true,
            preserveScroll: true,
            onFinish: () => setLoading(false),
        });
    };

    const handleSort = (field: string) => {
        const newDirection = sortField === field && sortDirection === 'asc' ? 'desc' : 'asc';
        setSortField(field);
        setSortDirection(newDirection);
        
        const params = {
            ...filters,
            search: searchTerm,
            type: selectedType,
            low_stock_only: lowStockOnly,
            sort: field,
            direction: newDirection,
        };

        router.get('/inventory', params, {
            preserveState: true,
            preserveScroll: true,
        });
    };

    const clearFilters = () => {
        setSearchTerm('');
        setSelectedType('');
        setLowStockOnly(false);
        setSortField('name');
        setSortDirection('asc');
        
        router.get('/inventory', {}, {
            preserveState: true,
            preserveScroll: true,
        });
    };

    const handleDelete = async (bottleId: number) => {
        setDeleting(true);
        setDeleteError(null);

        router.delete(`/inventory/${bottleId}`, {
            preserveScroll: true,
            onSuccess: () => {
                setDeleteConfirm(null);
                setDeleting(false);
            },
            onError: (errors) => {
                setDeleteError(errors.delete || Object.values(errors)[0] as string || 'Failed to delete bottle');
                setDeleting(false);
            },
            onFinish: () => setDeleting(false),
        });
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

    const getSortIcon = (field: string) => {
        if (sortField !== field) return null;
        return sortDirection === 'asc' ? <SortAsc className="h-4 w-4" /> : <SortDesc className="h-4 w-4" />;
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
        <AppFullscreenLayout breadcrumbs={[
            { title: 'Dashboard', href: '/dashboard' },
            { title: 'Inventory', href: '/inventory' },
        ]}>
            <Head title="Inventory Management" />
            
            <div className="space-y-6">
                {/* Header */}
                <div className="flex items-center justify-between">
                    <div>
                        <h1 className="text-3xl font-bold tracking-tight">Inventory Management</h1>
                        <p className="text-muted-foreground">
                            Manage your bottle catalog and track stock levels
                        </p>
                    </div>
                    <Button onClick={() => setShowCreateDialog(true)}>
                        <Plus className="mr-2 h-4 w-4" />
                        Add Bottle
                    </Button>
                </div>

                {/* Flash Message */}
                {(flash?.success || localSuccess) && (
                    <Alert className="border-green-200 bg-green-50 text-green-800">
                        <CheckCircle className="h-4 w-4 text-green-600" />
                        <AlertDescription className="text-green-800">{flash?.success || localSuccess}</AlertDescription>
                    </Alert>
                )}
                {(flash?.error || localError) && (
                    <Alert variant="destructive">
                        <AlertDescription>{flash?.error || localError}</AlertDescription>
                    </Alert>
                )}

                {/* Quick Stats */}
                <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
                    <Card>
                        <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                            <CardTitle className="text-sm font-medium">Total Bottles</CardTitle>
                            <Package className="h-4 w-4 text-muted-foreground" />
                        </CardHeader>
                        <CardContent>
                            <div className="text-2xl font-bold">{bottles.total}</div>
                            <p className="text-xs text-muted-foreground">
                                {bottles.total > 0 ? `${bottles.from}-${bottles.to} of ${bottles.total}` : 'No bottles'}
                            </p>
                        </CardContent>
                    </Card>
                    
                    <Card>
                        <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                            <CardTitle className="text-sm font-medium">Low Stock Items</CardTitle>
                            <AlertTriangle className="h-4 w-4 text-muted-foreground" />
                        </CardHeader>
                        <CardContent>
                            <div className="text-2xl font-bold text-orange-600">
                                {bottles.data.filter(bottle => bottle.is_low_stock).length}
                            </div>
                            <p className="text-xs text-muted-foreground">
                                Need restocking
                            </p>
                        </CardContent>
                    </Card>

                    <Card>
                        <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                            <CardTitle className="text-sm font-medium">Bottle Types</CardTitle>
                            <Filter className="h-4 w-4 text-muted-foreground" />
                        </CardHeader>
                        <CardContent>
                            <div className="text-2xl font-bold">{types.length}</div>
                            <p className="text-xs text-muted-foreground">
                                Different categories
                            </p>
                        </CardContent>
                    </Card>

                    <Card>
                        <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                            <CardTitle className="text-sm font-medium">Avg Profit Margin</CardTitle>
                            <TrendingUp className="h-4 w-4 text-muted-foreground" />
                        </CardHeader>
                        <CardContent>
                            <div className="text-2xl font-bold text-green-600">
                                {bottles.data.length > 0 
                                    ? formatCurrency(bottles.data.reduce((sum, bottle) => sum + bottle.profit_margin, 0) / bottles.data.length)
                                    : 'UGX 0'
                                }
                            </div>
                            <p className="text-xs text-muted-foreground">
                                Per bottle
                            </p>
                        </CardContent>
                    </Card>
                </div>

                {/* Filters */}
                <Card>
                    <CardHeader>
                        <CardTitle>Search & Filter</CardTitle>
                        <CardDescription>
                            Find bottles by name, type, or stock status
                        </CardDescription>
                    </CardHeader>
                    <CardContent className="space-y-4">
                        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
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
                                <Label htmlFor="type">Type</Label>
                                <Select value={selectedType || 'all'} onValueChange={(value) => {
                                    setSelectedType(value === 'all' ? '' : value);
                                    setTimeout(applyFilters, 100);
                                }}>
                                    <SelectTrigger>
                                        <SelectValue placeholder="All types" />
                                    </SelectTrigger>
                                    <SelectContent>
                                        <SelectItem value="all">All types</SelectItem>
                                        {types.map((type) => (
                                            <SelectItem key={type} value={type}>
                                                {type}
                                            </SelectItem>
                                        ))}
                                    </SelectContent>
                                </Select>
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

                {/* Bottles List */}
                {loading ? (
                    <LoadingSkeleton />
                ) : bottles.data.length === 0 ? (
                    <Card>
                        <CardContent className="py-12">
                            <div className="text-center">
                                <Package className="h-12 w-12 mx-auto mb-4 text-muted-foreground" />
                                <h3 className="text-lg font-semibold mb-2">No bottles found</h3>
                                <p className="text-muted-foreground mb-4">
                                    {filters.search || filters.type || filters.low_stock_only
                                        ? 'Try adjusting your search criteria'
                                        : 'Get started by adding your first bottle to the inventory'
                                    }
                                </p>
                                <Button onClick={() => setShowCreateDialog(true)}>
                                    <Plus className="mr-2 h-4 w-4" />
                                    Add First Bottle
                                </Button>
                            </div>
                        </CardContent>
                    </Card>
                ) : (
                    <div className="space-y-4">
                        {/* Table Header */}
                        <Card>
                            <CardContent className="p-0">
                                <div className="grid grid-cols-12 gap-4 p-4 border-b font-medium text-sm text-muted-foreground">
                                    <div className="col-span-3 flex items-center gap-2 cursor-pointer" onClick={() => handleSort('name')}>
                                        Bottle Details
                                        {getSortIcon('name')}
                                    </div>
                                    <div className="col-span-2 flex items-center gap-2 cursor-pointer" onClick={() => handleSort('current_stock')}>
                                        Stock
                                        {getSortIcon('current_stock')}
                                    </div>
                                    <div className="col-span-2 flex items-center gap-2 cursor-pointer" onClick={() => handleSort('purchase_price')}>
                                        Purchase Price
                                        {getSortIcon('purchase_price')}
                                    </div>
                                    <div className="col-span-2 flex items-center gap-2 cursor-pointer" onClick={() => handleSort('selling_price')}>
                                        Selling Price
                                        {getSortIcon('selling_price')}
                                    </div>
                                    <div className="col-span-2">Profit Margin</div>
                                    <div className="col-span-1">Actions</div>
                                </div>

                                {/* Table Rows */}
                                {bottles.data.map((bottle) => (
                                    <div key={bottle.id} className="grid grid-cols-12 gap-4 p-4 border-b hover:bg-muted/50 transition-colors">
                                        <div className="col-span-3">
                                            <div className="flex items-center gap-3">
                                                <div>
                                                    <p className="font-medium">{bottle.name}</p>
                                                    <p className="text-sm text-muted-foreground">{bottle.type} - {bottle.size}</p>
                                                    {bottle.is_low_stock && (
                                                        <Badge variant="destructive" className="mt-1">
                                                            <AlertTriangle className="mr-1 h-3 w-3" />
                                                            Low Stock
                                                        </Badge>
                                                    )}
                                                </div>
                                            </div>
                                        </div>
                                        <div className="col-span-2">
                                            <p className="font-medium">{bottle.current_stock}</p>
                                            <p className="text-sm text-muted-foreground">
                                                Threshold: {bottle.low_stock_threshold}
                                            </p>
                                        </div>
                                        <div className="col-span-2">
                                            <p className="font-medium">{formatCurrency(bottle.purchase_price)}</p>
                                        </div>
                                        <div className="col-span-2">
                                            <p className="font-medium">{formatCurrency(bottle.selling_price)}</p>
                                        </div>
                                        <div className="col-span-2">
                                            <p className="font-medium text-green-600">
                                                {formatCurrency(bottle.profit_margin)}
                                            </p>
                                            <p className="text-sm text-muted-foreground">
                                                {((bottle.profit_margin / bottle.selling_price) * 100).toFixed(1)}%
                                            </p>
                                        </div>
                                        <div className="col-span-1">
                                            <div className="flex gap-1">
                                                <Button
                                                    variant="ghost"
                                                    size="sm"
                                                    onClick={() => router.get(`/inventory/${bottle.id}`)}
                                                >
                                                    <Eye className="h-4 w-4" />
                                                </Button>
                                                <Button
                                                    variant="ghost"
                                                    size="sm"
                                                    onClick={() => {
                                                        setSelectedBottle(bottle);
                                                        setShowEditDialog(true);
                                                    }}
                                                >
                                                    <Edit className="h-4 w-4" />
                                                </Button>
                                                <Button
                                                    variant="ghost"
                                                    size="sm"
                                                    onClick={() => setDeleteConfirm(bottle)}
                                                >
                                                    <Trash2 className="h-4 w-4" />
                                                </Button>
                                            </div>
                                        </div>
                                    </div>
                                ))}
                            </CardContent>
                        </Card>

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
                                                    onClick={() => router.get('/inventory', {
                                                        ...normalizedFilters,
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
                                                    onClick={() => router.get('/inventory', {
                                                        ...normalizedFilters,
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

                {/* Delete Confirmation Dialog */}
                {deleteConfirm && (
                    <Dialog open={!!deleteConfirm} onOpenChange={() => { setDeleteConfirm(null); setDeleteError(null); }}>
                        <DialogContent>
                            <DialogHeader>
                                <DialogTitle>Delete "{deleteConfirm.name}"?</DialogTitle>
                                <DialogDescription>
                                    This will permanently remove <strong>{deleteConfirm.name}</strong> ({deleteConfirm.type} - {deleteConfirm.size}) from the inventory. This action cannot be undone.
                                </DialogDescription>
                            </DialogHeader>
                            {deleteError && (
                                <Alert variant="destructive">
                                    <AlertDescription>{deleteError}</AlertDescription>
                                </Alert>
                            )}
                            <div className="flex justify-end gap-2">
                                <Button variant="outline" onClick={() => { setDeleteConfirm(null); setDeleteError(null); }} disabled={deleting}>
                                    Cancel
                                </Button>
                                <Button variant="destructive" onClick={() => handleDelete(deleteConfirm.id)} disabled={deleting}>
                                    {deleting && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                                    Delete
                                </Button>
                            </div>
                        </DialogContent>
                    </Dialog>
                )}
            </div>

            {/* Create/Edit Bottle Dialogs */}
            <BottleForm
                isOpen={showCreateDialog}
                onClose={() => setShowCreateDialog(false)}
                onSuccess={(bottleName) => {
                    setLocalSuccess(`${bottleName} was added successfully`);
                    setLocalError(null);
                }}
                onError={(message) => {
                    setLocalError(message);
                    setLocalSuccess(null);
                }}
            />
            
            <BottleForm
                bottle={selectedBottle || undefined}
                isOpen={showEditDialog}
                onClose={() => {
                    setShowEditDialog(false);
                    setSelectedBottle(null);
                }}
            />
        </AppFullscreenLayout>
    );
}