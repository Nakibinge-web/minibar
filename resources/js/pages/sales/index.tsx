import React, { useState, useEffect, useRef } from 'react';
import { Head, router } from '@inertiajs/react';
import AppSidebarLayout from '@/layouts/app/app-sidebar-layout';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Skeleton } from '@/components/ui/skeleton';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { 
    ShoppingCart, 
    Plus, 
    Search,
    Filter,
    DollarSign,
    TrendingUp,
    Package,
    Clock,
    User,
    AlertCircle,
    CheckCircle,
    Loader2,
    RefreshCw,
    Eye,
    Calendar,
    Trash2,
    Minus,
    Edit,
    Printer,
    Receipt
} from 'lucide-react';

interface Bottle {
    id: number;
    name: string;
    type: string;
    size: string;
    selling_price: number;
    current_stock: number;
}

interface CartItem {
    bottle: Bottle;
    quantity: number;
}

interface Transaction {
    id: number;
    bottle_id: number;
    user_id: number;
    quantity: number;
    unit_price: number;
    total_amount: number;
    discount_amount: number;
    profit_amount: number;
    transaction_date: string;
    profit_per_unit: number;
    profit_margin_percentage: number;
    bottle: Bottle;
    user: {
        id: number;
        name: string;
        email: string;
    };
}

interface Props {
    bottles: Bottle[];
    allBottles: { id: number; name: string }[];
    users: { id: number; name: string }[];
}

interface ReceiptData {
    items: { bottle: Bottle; quantity: number; unit_price: number }[];
    subtotal: number;
    discount: number;
    total: number;
    date: string;
    receiptNumber: string;
}

export default function SalesIndex({ bottles, allBottles, users }: Props) {
    const [cart, setCart] = useState<CartItem[]>([]);
    const [selectedBottle, setSelectedBottle] = useState<Bottle | null>(null);
    const [quantity, setQuantity] = useState(1);
    const [discount, setDiscount] = useState(0);
    const [loading, setLoading] = useState(false);
    const [errors, setErrors] = useState<Record<string, string[]>>({});
    const [success, setSuccess] = useState<string | null>(null);
    const [searchTerm, setSearchTerm] = useState('');
    const [selectedType, setSelectedType] = useState('all');
    const [transactions, setTransactions] = useState<Transaction[]>([]);
    const [transactionsLoading, setTransactionsLoading] = useState(false);
    const [showTransactionHistory, setShowTransactionHistory] = useState(false);
    const [filterBottleId, setFilterBottleId] = useState('');
    const [filterUserId, setFilterUserId] = useState('');
    const [filterStartDate, setFilterStartDate] = useState('');
    const [filterEndDate, setFilterEndDate] = useState('');
    const [editingTransaction, setEditingTransaction] = useState<Transaction | null>(null);
    const [editForm, setEditForm] = useState({ quantity: 1, discount_amount: 0 });
    const [editLoading, setEditLoading] = useState(false);
    const [editError, setEditError] = useState<string | null>(null);
    const [deleteConfirm, setDeleteConfirm] = useState<Transaction | null>(null);
    const [deleteLoading, setDeleteLoading] = useState(false);
    const [receipt, setReceipt] = useState<ReceiptData | null>(null);
    const [allReceiptsOpen, setAllReceiptsOpen] = useState(false);
    const receiptRef = useRef<HTMLDivElement>(null);

    // Get unique bottle types for filtering
    const bottleTypes = Array.from(new Set(bottles.map(bottle => bottle.type))).sort();

    // Filter bottles based on search and type
    const filteredBottles = bottles.filter(bottle => {
        const matchesSearch = !searchTerm || 
            bottle.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
            bottle.type.toLowerCase().includes(searchTerm.toLowerCase());
        const matchesType = selectedType === 'all' || bottle.type === selectedType;
        return matchesSearch && matchesType;
    });

    // Calculate cart totals
    const cartTotal = cart.reduce((sum, item) => sum + (item.bottle.selling_price * item.quantity), 0);
    const finalTotal = Math.max(0, cartTotal - discount);
    const cartItemCount = cart.reduce((sum, item) => sum + item.quantity, 0);

    const addToCart = () => {
        if (!selectedBottle || quantity <= 0) return;

        // Check if bottle already in cart
        const existingItemIndex = cart.findIndex(item => item.bottle.id === selectedBottle.id);
        
        if (existingItemIndex >= 0) {
            // Update quantity
            const newCart = [...cart];
            const newQuantity = newCart[existingItemIndex].quantity + quantity;
            
            if (newQuantity > selectedBottle.current_stock) {
                setErrors({ quantity: [`Only ${selectedBottle.current_stock} units available`] });
                return;
            }
            
            newCart[existingItemIndex].quantity = newQuantity;
            setCart(newCart);
        } else {
            // Add new item
            if (quantity > selectedBottle.current_stock) {
                setErrors({ quantity: [`Only ${selectedBottle.current_stock} units available`] });
                return;
            }
            
            setCart([...cart, { bottle: selectedBottle, quantity }]);
        }

        // Reset selection
        setSelectedBottle(null);
        setQuantity(1);
        setErrors({});
        setSuccess(null);
    };

    const removeFromCart = (bottleId: number) => {
        setCart(cart.filter(item => item.bottle.id !== bottleId));
    };

    const updateCartItemQuantity = (bottleId: number, newQuantity: number) => {
        if (newQuantity <= 0) {
            removeFromCart(bottleId);
            return;
        }

        const item = cart.find(item => item.bottle.id === bottleId);
        if (!item) return;

        if (newQuantity > item.bottle.current_stock) {
            setErrors({ [`cart_${bottleId}`]: [`Only ${item.bottle.current_stock} units available`] });
            return;
        }

        setCart(cart.map(item => 
            item.bottle.id === bottleId 
                ? { ...item, quantity: newQuantity }
                : item
        ));
        setErrors({});
    };

    const clearCart = () => {
        setCart([]);
        setDiscount(0);
        setErrors({});
        setSuccess(null);
    };

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        
        if (cart.length === 0) {
            setErrors({ cart: ['Please add at least one item to the cart'] });
            return;
        }

        if (discount < 0) {
            setErrors({ discount: ['Discount cannot be negative'] });
            return;
        }

        if (discount > cartTotal) {
            setErrors({ discount: ['Discount cannot exceed the cart total'] });
            return;
        }

        setLoading(true);
        setErrors({});
        setSuccess(null);

        try {
            const response = await fetch('/api/sales', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    'X-CSRF-TOKEN': document.querySelector('meta[name="csrf-token"]')?.getAttribute('content') || '',
                    'Accept': 'application/json',
                },
                body: JSON.stringify({
                    items: cart.map(item => ({
                        bottle_id: item.bottle.id,
                        quantity: item.quantity,
                    })),
                    discount_amount: discount,
                }),
            });

            const result = await response.json();

            if (result.success) {
                // Capture receipt data before clearing cart
                const receiptData: ReceiptData = {
                    items: cart.map(item => ({ bottle: item.bottle, quantity: item.quantity, unit_price: item.bottle.selling_price })),
                    subtotal: cartTotal,
                    discount: discount,
                    total: finalTotal,
                    date: new Date().toISOString(),
                    receiptNumber: `RCP-${Date.now()}`,
                };
                // Clear cart first (without resetting success)
                setCart([]);
                setDiscount(0);
                setErrors({});
                setSuccess(result.message);
                setTimeout(() => setSuccess(null), 5000);
                setReceipt(receiptData);
                // Refresh bottles data
                router.reload({ only: ['bottles'] });
                // Refresh transaction history if visible
                if (showTransactionHistory) {
                    loadTransactionHistory();
                }
            } else {
                if (result.errors) {
                    setErrors(result.errors);
                } else {
                    setErrors({ general: [result.message || 'Failed to record sale'] });
                }
            }
        } catch (error) {
            setErrors({ general: ['An error occurred while recording the sale'] });
        } finally {
            setLoading(false);
        }
    };

    const loadTransactionHistory = async (overrides?: { bottleId?: string; userId?: string; startDate?: string; endDate?: string }) => {
        setTransactionsLoading(true);
        try {
            const params = new URLSearchParams({ limit: '100' });
            const bottleId = overrides?.bottleId ?? filterBottleId;
            const userId = overrides?.userId ?? filterUserId;
            const startDate = overrides?.startDate ?? filterStartDate;
            const endDate = overrides?.endDate ?? filterEndDate;
            if (bottleId) params.set('bottle_id', bottleId);
            if (userId) params.set('user_id', userId);
            if (startDate) params.set('start_date', startDate);
            if (endDate) params.set('end_date', endDate);

            const response = await fetch(`/api/sales/history?${params.toString()}`, {
                headers: { 'Accept': 'application/json' },
            });
            const result = await response.json();
            if (result.success) {
                setTransactions(result.data);
            }
        } catch (error) {
            console.error('Failed to load transaction history:', error);
        } finally {
            setTransactionsLoading(false);
        }
    };

    useEffect(() => {
        if (showTransactionHistory && transactions.length === 0) {
            loadTransactionHistory();
        }
    }, [showTransactionHistory]);

    const openEdit = (t: Transaction) => {
        setEditingTransaction(t);
        setEditForm({
            quantity: t.quantity,
            discount_amount: t.discount_amount ?? 0,
        });
        setEditError(null);
    };

    const handleEditSubmit = async () => {
        if (!editingTransaction) return;
        setEditLoading(true);
        setEditError(null);
        try {
            const res = await fetch(`/api/sales/${editingTransaction.id}`, {
                method: 'PUT',
                headers: {
                    'Content-Type': 'application/json',
                    'X-CSRF-TOKEN': document.querySelector('meta[name="csrf-token"]')?.getAttribute('content') || '',
                    'Accept': 'application/json',
                },
                body: JSON.stringify(editForm),
            });
            const result = await res.json();
            if (result.success) {
                setTransactions(prev => prev.map(t => t.id === result.data.id ? result.data : t));
                setEditingTransaction(null);
                setSuccess('Transaction updated successfully.');
                setTimeout(() => setSuccess(null), 5000);
            } else {
                setEditError(result.message || 'Failed to update transaction.');
            }
        } catch {
            setEditError('An error occurred while updating.');
        } finally {
            setEditLoading(false);
        }
    };

    const handleDelete = async () => {
        if (!deleteConfirm) return;
        setDeleteLoading(true);
        try {
            const res = await fetch(`/api/sales/${deleteConfirm.id}`, {
                method: 'DELETE',
                headers: {
                    'X-CSRF-TOKEN': document.querySelector('meta[name="csrf-token"]')?.getAttribute('content') || '',
                    'Accept': 'application/json',
                },
            });
            const result = await res.json();
            if (result.success) {
                setTransactions(prev => prev.filter(t => t.id !== deleteConfirm.id));
                setDeleteConfirm(null);
                router.reload({ only: ['bottles'] });
                setSuccess('Transaction deleted successfully.');
                setTimeout(() => setSuccess(null), 5000);
            } else {
                setDeleteConfirm(null);
            }
        } catch {
            setDeleteConfirm(null);
        } finally {
            setDeleteLoading(false);
        }
    };

    const formatCurrency = (amount: number) => {
        const safe = isNaN(amount) ? 0 : amount;
        return new Intl.NumberFormat('en-UG', {
            style: 'currency',
            currency: 'UGX',
            minimumFractionDigits: 0,
            maximumFractionDigits: 0
        }).format(safe);
    };

    // Group transactions into sales by transaction_date (same minute = same sale)
    const groupedSales = React.useMemo(() => {
        const groups: Record<string, Transaction[]> = {};
        transactions.forEach(t => {
            const key = t.transaction_date.slice(0, 19); // "YYYY-MM-DDTHH:MM:SS"
            if (!groups[key]) groups[key] = [];
            groups[key].push(t);
        });
        return Object.entries(groups).sort((a, b) => b[0].localeCompare(a[0]));
    }, [transactions]);

    const buildReceiptFromGroup = (group: Transaction[]): ReceiptData => {
        const subtotal = group.reduce((s, t) => s + (Number(t.unit_price) * Number(t.quantity)), 0);
        const discount = group.reduce((s, t) => s + Number(t.discount_amount ?? 0), 0);
        const total = group.reduce((s, t) => s + Number(t.total_amount), 0);
        return {
            items: group.map(t => ({ bottle: t.bottle, quantity: Number(t.quantity), unit_price: Number(t.unit_price) })),
            subtotal,
            discount,
            total,
            date: group[0].transaction_date,
            receiptNumber: `RCP-${group[0].id}`,
        };
    };

    const handlePrintReceipt = () => {
        if (!receiptRef.current) return;
        const printWindow = window.open('', '_blank');
        if (!printWindow) return;
        printWindow.document.write(`
            <html>
            <head>
                <title>Receipt</title>
                <style>
                    body { font-family: monospace; font-size: 13px; margin: 20px; }
                    .center { text-align: center; }
                    .divider { border-top: 1px dashed #000; margin: 8px 0; }
                    .row { display: flex; justify-content: space-between; }
                    .bold { font-weight: bold; }
                    .total { font-size: 15px; }
                </style>
            </head>
            <body>${receiptRef.current.innerHTML}</body>
            </html>
        `);
        printWindow.document.close();
        printWindow.focus();
        printWindow.print();
        printWindow.close();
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

    return (
        <AppSidebarLayout breadcrumbs={[
            { title: 'Dashboard', href: '/dashboard' },
            { title: 'Sales', href: '/sales' },
        ]}>
            <Head title="Sales Management" />
            
            <div className="space-y-6">
                {/* Header */}
                <div className="flex items-center justify-between">
                    <div>
                        <h1 className="text-3xl font-bold tracking-tight">Sales Management</h1>
                        <p className="text-muted-foreground">
                            Record sales transactions and view sales history
                        </p>
                    </div>
                </div>

                {/* Success Message */}
                {success && (
                    <Alert className="border-green-200 bg-green-50 text-green-800">
                        <CheckCircle className="h-4 w-4 text-green-600" />
                        <AlertDescription className="text-green-800">{success}</AlertDescription>
                    </Alert>
                )}

                {/* General Error */}
                {(errors.general || errors.cart) && (
                    <Alert variant="destructive">
                        <AlertCircle className="h-4 w-4" />
                        <AlertDescription>{errors.general?.[0] || errors.cart?.[0]}</AlertDescription>
                    </Alert>
                )}

                <Tabs defaultValue="record-sale" className="space-y-4">
                    <TabsList className="grid w-full grid-cols-2">
                        <TabsTrigger value="record-sale">Record Sale</TabsTrigger>
                        <TabsTrigger 
                            value="transaction-history" 
                            onClick={() => setShowTransactionHistory(true)}
                        >
                            Transaction History
                        </TabsTrigger>
                    </TabsList>

                    <TabsContent value="record-sale" className="space-y-6">
                        {/* Quick Stats */}
                        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
                            <Card>
                                <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                                    <CardTitle className="text-sm font-medium">Available Bottles</CardTitle>
                                    <Package className="h-4 w-4 text-muted-foreground" />
                                </CardHeader>
                                <CardContent>
                                    <div className="text-2xl font-bold">{bottles.length}</div>
                                    <p className="text-xs text-muted-foreground">
                                        In stock and ready for sale
                                    </p>
                                </CardContent>
                            </Card>
                            
                            <Card>
                                <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                                    <CardTitle className="text-sm font-medium">Cart Items</CardTitle>
                                    <ShoppingCart className="h-4 w-4 text-muted-foreground" />
                                </CardHeader>
                                <CardContent>
                                    <div className="text-2xl font-bold">{cart.length}</div>
                                    <p className="text-xs text-muted-foreground">
                                        {cartItemCount} total units
                                    </p>
                                </CardContent>
                            </Card>

                            <Card>
                                <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                                    <CardTitle className="text-sm font-medium">Cart Total</CardTitle>
                                    <DollarSign className="h-4 w-4 text-muted-foreground" />
                                </CardHeader>
                                <CardContent>
                                    <div className="text-2xl font-bold">{formatCurrency(finalTotal)}</div>
                                    <p className="text-xs text-muted-foreground">
                                        {discount > 0 ? `After ${formatCurrency(discount)} discount` : 'Current sale value'}
                                    </p>
                                </CardContent>
                            </Card>

                            <Card>
                                <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                                    <CardTitle className="text-sm font-medium">Bottle Types</CardTitle>
                                    <Filter className="h-4 w-4 text-muted-foreground" />
                                </CardHeader>
                                <CardContent>
                                    <div className="text-2xl font-bold">{bottleTypes.length}</div>
                                    <p className="text-xs text-muted-foreground">
                                        Different categories
                                    </p>
                                </CardContent>
                            </Card>
                        </div>

                        <div className="grid gap-6 md:grid-cols-2">
                            {/* Bottle Selection */}
                            <Card>
                                <CardHeader>
                                    <CardTitle>Select Bottles</CardTitle>
                                    <CardDescription>
                                        Choose bottles from your inventory to add to cart
                                    </CardDescription>
                                </CardHeader>
                                <CardContent className="space-y-4">
                                    {/* Search and Filter */}
                                    <div className="grid gap-4 md:grid-cols-2">
                                        <div className="space-y-2">
                                            <Label htmlFor="search">Search Bottles</Label>
                                            <div className="relative">
                                                <Search className="absolute left-3 top-3 h-4 w-4 text-muted-foreground" />
                                                <Input
                                                    id="search"
                                                    placeholder="Search by name or type..."
                                                    value={searchTerm}
                                                    onChange={(e) => setSearchTerm(e.target.value)}
                                                    className="pl-10"
                                                />
                                            </div>
                                        </div>

                                        <div className="space-y-2">
                                            <Label htmlFor="type-filter">Filter by Type</Label>
                                            <Select value={selectedType} onValueChange={setSelectedType}>
                                                <SelectTrigger>
                                                    <SelectValue placeholder="All types" />
                                                </SelectTrigger>
                                                <SelectContent>
                                                    <SelectItem value="all">All types</SelectItem>
                                                    {bottleTypes.map((type) => (
                                                        <SelectItem key={type} value={type}>
                                                            {type}
                                                        </SelectItem>
                                                    ))}
                                                </SelectContent>
                                            </Select>
                                        </div>
                                    </div>

                                    {/* Add to Cart Controls */}
                                    {selectedBottle && (
                                        <div className="p-4 bg-primary/5 border border-primary rounded-lg space-y-3">
                                            <div className="flex items-center justify-between">
                                                <div>
                                                    <p className="font-medium">{selectedBottle.name}</p>
                                                    <p className="text-sm text-muted-foreground">
                                                        {selectedBottle.type} - {selectedBottle.size}
                                                    </p>
                                                </div>
                                                <p className="font-medium">{formatCurrency(selectedBottle.selling_price)}</p>
                                            </div>
                                            <div className="flex gap-2">
                                                <Input
                                                    type="number"
                                                    min="1"
                                                    max={selectedBottle.current_stock}
                                                    value={quantity}
                                                    onChange={(e) => setQuantity(parseInt(e.target.value) || 1)}
                                                    className="w-24"
                                                />
                                                <Button onClick={addToCart} className="flex-1">
                                                    <Plus className="mr-2 h-4 w-4" />
                                                    Add to Cart
                                                </Button>
                                            </div>
                                            {errors.quantity && (
                                                <p className="text-sm text-red-500">{errors.quantity[0]}</p>
                                            )}
                                        </div>
                                    )}

                                    {/* Bottle List */}
                                    <div className="space-y-2 max-h-96 overflow-y-auto">
                                        {filteredBottles.length === 0 ? (
                                            <div className="text-center py-8 text-muted-foreground">
                                                <Package className="h-12 w-12 mx-auto mb-4 opacity-50" />
                                                <p>No bottles available for sale</p>
                                                {searchTerm || selectedType !== 'all' ? (
                                                    <p className="text-sm">Try adjusting your search criteria</p>
                                                ) : null}
                                            </div>
                                        ) : (
                                            filteredBottles.map((bottle) => (
                                                <div
                                                    key={bottle.id}
                                                    className={`p-3 border rounded-lg cursor-pointer transition-colors hover:bg-muted/50 ${
                                                        selectedBottle?.id === bottle.id ? 'border-primary bg-primary/5' : ''
                                                    }`}
                                                    onClick={() => {
                                                        setSelectedBottle(bottle);
                                                        setQuantity(1);
                                                    }}
                                                >
                                                    <div className="flex items-center justify-between">
                                                        <div>
                                                            <p className="font-medium">{bottle.name}</p>
                                                            <p className="text-sm text-muted-foreground">
                                                                {bottle.type} - {bottle.size}
                                                            </p>
                                                        </div>
                                                        <div className="text-right">
                                                            <p className="font-medium">{formatCurrency(bottle.selling_price)}</p>
                                                            <p className="text-sm text-muted-foreground">
                                                                {bottle.current_stock} in stock
                                                            </p>
                                                        </div>
                                                    </div>
                                                </div>
                                            ))
                                        )}
                                    </div>
                                </CardContent>
                            </Card>

                            {/* Shopping Cart */}
                            <Card>
                                <CardHeader>
                                    <div className="flex items-center justify-between">
                                        <div>
                                            <CardTitle>Shopping Cart</CardTitle>
                                            <CardDescription>
                                                Review and complete your sale
                                            </CardDescription>
                                        </div>
                                        {cart.length > 0 && (
                                            <Button variant="ghost" size="sm" onClick={clearCart}>
                                                <Trash2 className="h-4 w-4 mr-2" />
                                                Clear
                                            </Button>
                                        )}
                                    </div>
                                </CardHeader>
                                <CardContent className="space-y-4">
                                    {cart.length === 0 ? (
                                        <div className="text-center py-12 text-muted-foreground">
                                            <ShoppingCart className="h-16 w-16 mx-auto mb-4 opacity-50" />
                                            <p className="text-lg font-medium">Your cart is empty</p>
                                            <p className="text-sm">Select bottles to add them to your cart</p>
                                        </div>
                                    ) : (
                                        <>
                                            {/* Cart Items */}
                                            <div className="space-y-3 max-h-64 overflow-y-auto">
                                                {cart.map((item) => (
                                                    <div key={item.bottle.id} className="p-3 border rounded-lg">
                                                        <div className="flex items-start justify-between mb-2">
                                                            <div className="flex-1">
                                                                <p className="font-medium">{item.bottle.name}</p>
                                                                <p className="text-sm text-muted-foreground">
                                                                    {formatCurrency(item.bottle.selling_price)} × {item.quantity}
                                                                </p>
                                                            </div>
                                                            <div className="text-right">
                                                                <p className="font-medium">
                                                                    {formatCurrency(item.bottle.selling_price * item.quantity)}
                                                                </p>
                                                            </div>
                                                        </div>
                                                        <div className="flex items-center gap-2">
                                                            <Button
                                                                variant="outline"
                                                                size="sm"
                                                                onClick={() => updateCartItemQuantity(item.bottle.id, item.quantity - 1)}
                                                            >
                                                                <Minus className="h-3 w-3" />
                                                            </Button>
                                                            <Input
                                                                type="number"
                                                                min="1"
                                                                max={item.bottle.current_stock}
                                                                value={item.quantity}
                                                                onChange={(e) => updateCartItemQuantity(item.bottle.id, parseInt(e.target.value) || 1)}
                                                                className="w-20 text-center"
                                                            />
                                                            <Button
                                                                variant="outline"
                                                                size="sm"
                                                                onClick={() => updateCartItemQuantity(item.bottle.id, item.quantity + 1)}
                                                                disabled={item.quantity >= item.bottle.current_stock}
                                                            >
                                                                <Plus className="h-3 w-3" />
                                                            </Button>
                                                            <Button
                                                                variant="ghost"
                                                                size="sm"
                                                                onClick={() => removeFromCart(item.bottle.id)}
                                                                className="ml-auto"
                                                            >
                                                                <Trash2 className="h-4 w-4" />
                                                            </Button>
                                                        </div>
                                                        {errors[`cart_${item.bottle.id}`] && (
                                                            <p className="text-sm text-red-500 mt-1">
                                                                {errors[`cart_${item.bottle.id}`][0]}
                                                            </p>
                                                        )}
                                                    </div>
                                                ))}
                                            </div>

                                            {/* Cart Summary */}
                                            <div className="p-4 bg-muted rounded-lg space-y-2">
                                                <div className="flex justify-between text-sm">
                                                    <span>Total Items:</span>
                                                    <span className="font-medium">{cart.length} ({cartItemCount} units)</span>
                                                </div>
                                                <div className="flex justify-between text-sm">
                                                    <span>Subtotal:</span>
                                                    <span className="font-medium">{formatCurrency(cartTotal)}</span>
                                                </div>
                                                {discount > 0 && (
                                                    <div className="flex justify-between text-sm text-green-600">
                                                        <span>Discount:</span>
                                                        <span className="font-medium">- {formatCurrency(discount)}</span>
                                                    </div>
                                                )}
                                                <div className="flex justify-between text-lg font-bold pt-2 border-t">
                                                    <span>Total Amount:</span>
                                                    <span>{formatCurrency(finalTotal)}</span>
                                                </div>
                                            </div>

                                            {/* Discount Field */}
                                            <div className="space-y-2">
                                                <Label htmlFor="discount">Discount (UGX)</Label>
                                                <div className="relative">
                                                    <span className="absolute left-3 top-3 text-muted-foreground text-xs font-medium">UGX</span>
                                                    <Input
                                                        id="discount"
                                                        type="number"
                                                        min="0"
                                                        max={cartTotal}
                                                        step="1"
                                                        value={discount || ''}
                                                        onChange={(e) => setDiscount(parseFloat(e.target.value) || 0)}
                                                        placeholder="0"
                                                        className="pl-12"
                                                    />
                                                </div>
                                                {errors.discount && (
                                                    <p className="text-sm text-red-500">{errors.discount[0]}</p>
                                                )}
                                            </div>

                                            {/* Submit Button */}
                                            <Button 
                                                onClick={handleSubmit} 
                                                className="w-full" 
                                                disabled={loading || cart.length === 0}
                                            >
                                                {loading ? (
                                                    <>
                                                        <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                                                        Recording Sale...
                                                    </>
                                                ) : (
                                                    <>
                                                        <ShoppingCart className="mr-2 h-4 w-4" />
                                                        Complete Sale
                                                    </>
                                                )}
                                            </Button>
                                        </>
                                    )}
                                </CardContent>
                            </Card>
                        </div>
                    </TabsContent>

                    <TabsContent value="transaction-history" className="space-y-4">
                        <Card>
                            <CardHeader className="flex flex-row items-center justify-between">
                                <div>
                                    <CardTitle>Recent Transactions</CardTitle>
                                    <CardDescription>
                                        Latest sales transactions recorded in the system
                                    </CardDescription>
                                </div>
                                <div className="flex gap-2">
                                    <Button variant="outline" onClick={() => { setAllReceiptsOpen(true); if (transactions.length === 0) loadTransactionHistory(); }} >
                                        <Receipt className="mr-2 h-4 w-4" />
                                        View All Receipts
                                    </Button>
                                    <Button variant="outline" onClick={() => loadTransactionHistory()} disabled={transactionsLoading}>
                                        <RefreshCw className="mr-2 h-4 w-4" />
                                        Refresh
                                    </Button>
                                </div>
                            </CardHeader>
                            <CardContent>
                                {/* Filters */}
                                <div className="grid gap-3 md:grid-cols-4 mb-4">
                                    <div className="space-y-1">
                                        <Label className="text-xs">Bottle</Label>
                                        <Select value={filterBottleId || 'all'} onValueChange={v => setFilterBottleId(v === 'all' ? '' : v)}>
                                            <SelectTrigger>
                                                <SelectValue placeholder="All bottles" />
                                            </SelectTrigger>
                                            <SelectContent>
                                                <SelectItem value="all">All bottles</SelectItem>
                                                {allBottles.map(b => (
                                                    <SelectItem key={b.id} value={String(b.id)}>{b.name}</SelectItem>
                                                ))}
                                            </SelectContent>
                                        </Select>
                                    </div>
                                    <div className="space-y-1">
                                        <Label className="text-xs">Recorded by</Label>
                                        <Select value={filterUserId || 'all'} onValueChange={v => setFilterUserId(v === 'all' ? '' : v)}>
                                            <SelectTrigger>
                                                <SelectValue placeholder="All users" />
                                            </SelectTrigger>
                                            <SelectContent>
                                                <SelectItem value="all">All users</SelectItem>
                                                {users.map(u => (
                                                    <SelectItem key={u.id} value={String(u.id)}>{u.name}</SelectItem>
                                                ))}
                                            </SelectContent>
                                        </Select>
                                    </div>
                                    <div className="space-y-1">
                                        <Label className="text-xs">From date</Label>
                                        <Input type="date" value={filterStartDate} onChange={e => setFilterStartDate(e.target.value)} />
                                    </div>
                                    <div className="space-y-1">
                                        <Label className="text-xs">To date</Label>
                                        <Input type="date" value={filterEndDate} onChange={e => setFilterEndDate(e.target.value)} />
                                    </div>
                                </div>
                                <div className="flex gap-2 mb-4">
                                    <Button size="sm" onClick={loadTransactionHistory} disabled={transactionsLoading}>
                                        <Search className="mr-2 h-4 w-4" />
                                        Apply Filters
                                    </Button>
                                    <Button size="sm" variant="outline" onClick={() => {
                                        setFilterBottleId('');
                                        setFilterUserId('');
                                        setFilterStartDate('');
                                        setFilterEndDate('');
                                        loadTransactionHistory({ bottleId: '', userId: '', startDate: '', endDate: '' });
                                    }}>
                                        Clear
                                    </Button>
                                </div>

                                {transactionsLoading ? (
                                    <div className="space-y-4">
                                        {Array.from({ length: 5 }).map((_, i) => (
                                            <div key={i} className="flex items-center justify-between p-4 border rounded-lg">
                                                <div className="space-y-2">
                                                    <Skeleton className="h-5 w-48" />
                                                    <Skeleton className="h-4 w-32" />
                                                </div>
                                                <div className="space-y-2">
                                                    <Skeleton className="h-5 w-20" />
                                                    <Skeleton className="h-4 w-16" />
                                                </div>
                                            </div>
                                        ))}
                                    </div>
                                ) : transactions.length === 0 ? (
                                    <div className="text-center py-8 text-muted-foreground">
                                        <Clock className="h-12 w-12 mx-auto mb-4 opacity-50" />
                                        <p>No transactions recorded yet</p>
                                        <p className="text-sm">Start by recording your first sale</p>
                                    </div>
                                ) : (
                                    <div className="space-y-4">
                                        {transactions.map((transaction) => (
                                            <div key={transaction.id} className="flex items-center justify-between p-4 border rounded-lg hover:bg-muted/50 transition-colors">
                                                <div className="flex items-center gap-3">
                                                    <div className="w-10 h-10 bg-blue-100 rounded-full flex items-center justify-center">
                                                        <ShoppingCart className="h-5 w-5 text-blue-600" />
                                                    </div>
                                                    <div>
                                                        <p className="font-medium">
                                                            {transaction.bottle.name}
                                                        </p>
                                                        <p className="text-sm text-muted-foreground">
                                                            {transaction.quantity} × {formatCurrency(transaction.unit_price)} • 
                                                            By {transaction.user.name}
                                                        </p>
                                                        <p className="text-sm text-muted-foreground">
                                                            {formatDate(transaction.transaction_date)}
                                                        </p>
                                                    </div>
                                                </div>
                                                <div className="flex items-center gap-4">
                                                    <div className="text-right">
                                                        <p className="font-medium">{formatCurrency(transaction.total_amount)}</p>
                                                        {transaction.discount_amount > 0 && (
                                                            <p className="text-xs text-muted-foreground">
                                                                -{formatCurrency(transaction.discount_amount)} discount
                                                            </p>
                                                        )}
                                                        <p className="text-sm text-green-600">
                                                            +{formatCurrency(transaction.profit_amount)} profit
                                                        </p>
                                                        <p className="text-xs text-muted-foreground">
                                                            {transaction.profit_margin_percentage ? transaction.profit_margin_percentage.toFixed(1) : '0.0'}% margin
                                                        </p>
                                                    </div>
                                                    <div className="flex gap-1">
                                                        <Button variant="ghost" size="sm" onClick={() => {
                                                            // Find all transactions in the same sale group
                                                            const key = transaction.transaction_date.slice(0, 19);
                                                            const group = transactions.filter(t => t.transaction_date.slice(0, 19) === key);
                                                            setReceipt(buildReceiptFromGroup(group));
                                                        }}>
                                                            <Receipt className="h-4 w-4" />
                                                        </Button>
                                                        <Button variant="ghost" size="sm" onClick={() => openEdit(transaction)}>
                                                            <Edit className="h-4 w-4" />
                                                        </Button>
                                                        <Button variant="ghost" size="sm" onClick={() => setDeleteConfirm(transaction)}>
                                                            <Trash2 className="h-4 w-4 text-red-500" />
                                                        </Button>
                                                    </div>
                                                </div>
                                            </div>
                                        ))}
                                    </div>
                                )}
                            </CardContent>
                        </Card>
                    </TabsContent>
                </Tabs>
            </div>

            {/* Edit Transaction Dialog */}
            {editingTransaction && (
                <Dialog open={!!editingTransaction} onOpenChange={() => setEditingTransaction(null)}>
                    <DialogContent>
                        <DialogHeader>
                            <DialogTitle>Edit Transaction</DialogTitle>
                            <DialogDescription>
                                Update the quantity, discount, or date for {editingTransaction.bottle.name}.
                            </DialogDescription>
                        </DialogHeader>
                        <div className="space-y-4">
                            {editError && (
                                <Alert variant="destructive">
                                    <AlertCircle className="h-4 w-4" />
                                    <AlertDescription>{editError}</AlertDescription>
                                </Alert>
                            )}
                            <div className="space-y-2">
                                <Label htmlFor="edit-quantity">Quantity</Label>
                                <Input
                                    id="edit-quantity"
                                    type="number"
                                    min="1"
                                    value={editForm.quantity}
                                    onChange={(e) => setEditForm(f => ({ ...f, quantity: parseInt(e.target.value) || 1 }))}
                                />
                            </div>
                            <div className="space-y-2">
                                <Label htmlFor="edit-discount">Discount (UGX)</Label>
                                <div className="relative">
                                    <span className="absolute left-3 top-3 text-muted-foreground text-xs font-medium">UGX</span>
                                    <Input
                                        id="edit-discount"
                                        type="number"
                                        min="0"
                                        step="1"
                                        value={editForm.discount_amount || ''}
                                        onChange={(e) => setEditForm(f => ({ ...f, discount_amount: parseFloat(e.target.value) || 0 }))}
                                        placeholder="0"
                                        className="pl-12"
                                    />
                                </div>
                            </div>
                        </div>
                        <div className="flex justify-end gap-2 pt-2">
                            <Button variant="outline" onClick={() => setEditingTransaction(null)} disabled={editLoading}>
                                Cancel
                            </Button>
                            <Button onClick={handleEditSubmit} disabled={editLoading}>
                                {editLoading && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                                Save Changes
                            </Button>
                        </div>
                    </DialogContent>
                </Dialog>
            )}

            {/* Delete Confirmation Dialog */}
            {deleteConfirm && (
                <Dialog open={!!deleteConfirm} onOpenChange={() => setDeleteConfirm(null)}>
                    <DialogContent>
                        <DialogHeader>
                            <DialogTitle>Delete Transaction?</DialogTitle>
                            <DialogDescription>
                                This will permanently delete the transaction for <strong>{deleteConfirm.bottle.name}</strong> and restore {deleteConfirm.quantity} unit(s) back to stock. This cannot be undone.
                            </DialogDescription>
                        </DialogHeader>
                        <div className="flex justify-end gap-2 pt-2">
                            <Button variant="outline" onClick={() => setDeleteConfirm(null)} disabled={deleteLoading}>
                                Cancel
                            </Button>
                            <Button variant="destructive" onClick={handleDelete} disabled={deleteLoading}>
                                {deleteLoading && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                                Delete
                            </Button>
                        </div>
                    </DialogContent>
                </Dialog>
            )}
            {/* All Receipts Modal */}
            {allReceiptsOpen && (
                <Dialog open={allReceiptsOpen} onOpenChange={setAllReceiptsOpen}>
                    <DialogContent className="max-w-2xl max-h-[80vh] overflow-y-auto">
                        <DialogHeader>
                            <DialogTitle className="flex items-center gap-2">
                                <Receipt className="h-5 w-5" />
                                All Receipts
                            </DialogTitle>
                            <DialogDescription>
                                Every sale recorded in the system, grouped by transaction.
                            </DialogDescription>
                        </DialogHeader>

                        {transactionsLoading ? (
                            <div className="space-y-3">
                                {Array.from({ length: 4 }).map((_, i) => (
                                    <div key={i} className="p-4 border rounded-lg space-y-2">
                                        <Skeleton className="h-4 w-32" />
                                        <Skeleton className="h-4 w-48" />
                                    </div>
                                ))}
                            </div>
                        ) : groupedSales.length === 0 ? (
                            <div className="text-center py-10 text-muted-foreground">
                                <Receipt className="h-12 w-12 mx-auto mb-3 opacity-40" />
                                <p>No receipts found</p>
                            </div>
                        ) : (
                            <div className="space-y-3">
                                {groupedSales.map(([key, group]) => {
                                    const subtotal = group.reduce((s, t) => s + (t.unit_price * t.quantity), 0);
                                    const discount = group.reduce((s, t) => s + (t.discount_amount ?? 0), 0);
                                    const total = group.reduce((s, t) => s + t.total_amount, 0);
                                    return (
                                        <div key={key} className="flex items-center justify-between p-4 border rounded-lg hover:bg-muted/50 transition-colors">
                                            <div>
                                                <p className="font-medium">RCP-{group[0].id}</p>
                                                <p className="text-sm text-muted-foreground">
                                                    {formatDate(group[0].transaction_date)}
                                                </p>
                                                <p className="text-xs text-muted-foreground">
                                                    {group.length} item{group.length > 1 ? 's' : ''} • By {group[0].user.name}
                                                </p>
                                            </div>
                                            <div className="flex items-center gap-4">
                                                <div className="text-right">
                                                    <p className="font-medium">{formatCurrency(total)}</p>
                                                    {discount > 0 && (
                                                        <p className="text-xs text-green-600">-{formatCurrency(discount)} discount</p>
                                                    )}
                                                </div>
                                                <Button size="sm" variant="outline" onClick={() => {
                                                    setReceipt(buildReceiptFromGroup(group));
                                                    setAllReceiptsOpen(false);
                                                }}>
                                                    <Eye className="mr-2 h-4 w-4" />
                                                    View
                                                </Button>
                                            </div>
                                        </div>
                                    );
                                })}
                            </div>
                        )}
                    </DialogContent>
                </Dialog>
            )}

            {/* Receipt Modal */}
            {receipt && (
                <Dialog open={!!receipt} onOpenChange={() => setReceipt(null)}>
                    <DialogContent className="max-w-sm">
                        <DialogHeader>
                            <DialogTitle className="flex items-center gap-2">
                                <Receipt className="h-5 w-5" />
                                Sale Receipt
                            </DialogTitle>
                        </DialogHeader>

                        {/* Printable receipt area */}
                        <div ref={receiptRef} className="font-mono text-sm space-y-2 p-2">
                            <div className="text-center space-y-1">
                                <p className="font-bold text-base">Mini Bar</p>
                                <p className="text-xs text-muted-foreground">Receipt #{receipt.receiptNumber}</p>
                                <p className="text-xs text-muted-foreground">
                                    {new Date(receipt.date).toLocaleDateString('en-US', { year: 'numeric', month: 'short', day: 'numeric' })}
                                </p>
                            </div>

                            <div className="border-t border-dashed pt-2 space-y-1">
                                {receipt.items.map((item) => (
                                    <div key={item.bottle.id} className="flex justify-between text-xs">
                                        <span className="flex-1 truncate pr-2">
                                            {item.bottle.name}
                                            <span className="text-muted-foreground"> ×{item.quantity}</span>
                                        </span>
                                        <span>{formatCurrency(item.unit_price * item.quantity)}</span>
                                    </div>
                                ))}
                            </div>

                            <div className="border-t border-dashed pt-2 space-y-1">
                                <div className="flex justify-between text-xs">
                                    <span>Subtotal</span>
                                    <span>{formatCurrency(receipt.subtotal)}</span>
                                </div>
                                {receipt.discount > 0 && (
                                    <div className="flex justify-between text-xs text-green-600">
                                        <span>Discount</span>
                                        <span>- {formatCurrency(receipt.discount)}</span>
                                    </div>
                                )}
                                <div className="flex justify-between font-bold text-sm border-t border-dashed pt-1">
                                    <span>Total</span>
                                    <span>{formatCurrency(receipt.total)}</span>
                                </div>
                            </div>

                            <p className="text-center text-xs text-muted-foreground pt-1">Thank you for your purchase!</p>
                        </div>

                        <div className="flex gap-2 pt-2">
                            <Button variant="outline" className="flex-1" onClick={() => setReceipt(null)}>
                                Close
                            </Button>
                            <Button className="flex-1" onClick={handlePrintReceipt}>
                                <Printer className="mr-2 h-4 w-4" />
                                Print
                            </Button>
                        </div>
                    </DialogContent>
                </Dialog>
            )}
        </AppSidebarLayout>
    );
}
