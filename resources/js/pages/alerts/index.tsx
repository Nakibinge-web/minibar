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
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { 
    AlertTriangle, 
    CheckCircle,
    XCircle,
    Settings,
    RefreshCw,
    Search,
    Filter,
    Clock,
    Package,
    TrendingUp,
    Loader2,
    Bell,
    BellOff
} from 'lucide-react';

interface Bottle {
    id: number;
    name: string;
    type: string;
    size: string;
    current_stock: number;
    low_stock_threshold: number;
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
    days_active: number;
}

interface AlertStatistics {
    total_alerts: number;
    active_alerts: number;
    resolved_today: number;
    critical_alerts: number;
    avg_resolution_time: number;
}

interface PaginatedAlerts {
    data: LowStockAlert[];
    current_page: number;
    last_page: number;
    per_page: number;
    total: number;
    from: number;
    to: number;
}

interface Props {
    alerts: PaginatedAlerts;
    statistics: AlertStatistics;
    filters: {
        status?: string;
        severity?: string;
        search?: string;
    };
}

export default function AlertsIndex({ alerts, statistics, filters }: Props) {
    const [loading, setLoading] = useState(false);
    const [searchTerm, setSearchTerm] = useState(filters.search || '');
    const [statusFilter, setStatusFilter] = useState(filters.status || 'active');
    const [severityFilter, setSeverityFilter] = useState(filters.severity || '');
    const [showThresholdDialog, setShowThresholdDialog] = useState(false);
    const [selectedAlert, setSelectedAlert] = useState<LowStockAlert | null>(null);
    const [resolving, setResolving] = useState<number | null>(null);
    const [thresholdValue, setThresholdValue] = useState('');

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
        if (statusFilter) params.set('status', statusFilter);
        if (severityFilter) params.set('severity', severityFilter);

        router.get(route('alerts.index'), Object.fromEntries(params), {
            preserveState: true,
            preserveScroll: true,
            onFinish: () => setLoading(false),
        });
    };

    const clearFilters = () => {
        setSearchTerm('');
        setStatusFilter('active');
        setSeverityFilter('');
        
        router.get(route('alerts.index'), {}, {
            preserveState: true,
            preserveScroll: true,
        });
    };

    const handleResolveAlert = async (alertId: number) => {
        setResolving(alertId);
        try {
            const response = await fetch(route('alerts.resolve-single', alertId), {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    'X-CSRF-TOKEN': document.querySelector('meta[name="csrf-token"]')?.getAttribute('content') || '',
                    'Accept': 'application/json',
                },
            });

            const result = await response.json();
            if (result.success) {
                router.reload({ only: ['alerts', 'statistics'] });
            } else {
                alert(result.message || 'Failed to resolve alert');
            }
        } catch (error) {
            alert('An error occurred while resolving the alert');
        } finally {
            setResolving(null);
        }
    };

    const handleUpdateThreshold = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!selectedAlert || !thresholdValue) return;

        try {
            const response = await fetch(route('bottles.threshold.update', selectedAlert.bottle_id), {
                method: 'PUT',
                headers: {
                    'Content-Type': 'application/json',
                    'X-CSRF-TOKEN': document.querySelector('meta[name="csrf-token"]')?.getAttribute('content') || '',
                    'Accept': 'application/json',
                },
                body: JSON.stringify({
                    low_stock_threshold: parseInt(thresholdValue),
                }),
            });

            const result = await response.json();
            if (result.success) {
                setShowThresholdDialog(false);
                setSelectedAlert(null);
                setThresholdValue('');
                router.reload({ only: ['alerts', 'statistics'] });
            } else {
                alert(result.message || 'Failed to update threshold');
            }
        } catch (error) {
            alert('An error occurred while updating the threshold');
        }
    };

    const openThresholdDialog = (alert: LowStockAlert) => {
        setSelectedAlert(alert);
        setThresholdValue(alert.threshold_level.toString());
        setShowThresholdDialog(true);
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

    const getSeverityColor = (severity: string) => {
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

    const getSeverityBadgeVariant = (severity: string): "default" | "destructive" | "outline" | "secondary" => {
        switch (severity) {
            case 'critical':
            case 'high':
                return 'destructive';
            case 'medium':
                return 'default';
            default:
                return 'secondary';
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
            <Head title="Low Stock Alerts" />
            
            <div className="space-y-6">
                {/* Header */}
                <div className="flex items-center justify-between">
                    <div>
                        <h1 className="text-3xl font-bold tracking-tight">Low Stock Alerts</h1>
                        <p className="text-muted-foreground">
                            Monitor and manage inventory alerts
                        </p>
                    </div>
                    <Button onClick={() => router.reload()} variant="outline">
                        <RefreshCw className="mr-2 h-4 w-4" />
                        Refresh
                    </Button>
                </div>

                {/* Statistics */}
                <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-5">
                    <Card>
                        <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                            <CardTitle className="text-sm font-medium">Total Alerts</CardTitle>
                            <Bell className="h-4 w-4 text-muted-foreground" />
                        </CardHeader>
                        <CardContent>
                            <div className="text-2xl font-bold">{statistics.total_alerts}</div>
                            <p className="text-xs text-muted-foreground">
                                All time
                            </p>
                        </CardContent>
                    </Card>
                    
                    <Card>
                        <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                            <CardTitle className="text-sm font-medium">Active Alerts</CardTitle>
                            <AlertTriangle className="h-4 w-4 text-muted-foreground" />
                        </CardHeader>
                        <CardContent>
                            <div className="text-2xl font-bold text-orange-600">
                                {statistics.active_alerts}
                            </div>
                            <p className="text-xs text-muted-foreground">
                                Need attention
                            </p>
                        </CardContent>
                    </Card>

                    <Card>
                        <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                            <CardTitle className="text-sm font-medium">Critical</CardTitle>
                            <XCircle className="h-4 w-4 text-muted-foreground" />
                        </CardHeader>
                        <CardContent>
                            <div className="text-2xl font-bold text-red-600">
                                {statistics.critical_alerts}
                            </div>
                            <p className="text-xs text-muted-foreground">
                                Urgent action
                            </p>
                        </CardContent>
                    </Card>

                    <Card>
                        <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                            <CardTitle className="text-sm font-medium">Resolved Today</CardTitle>
                            <CheckCircle className="h-4 w-4 text-muted-foreground" />
                        </CardHeader>
                        <CardContent>
                            <div className="text-2xl font-bold text-green-600">
                                {statistics.resolved_today}
                            </div>
                            <p className="text-xs text-muted-foreground">
                                Completed
                            </p>
                        </CardContent>
                    </Card>

                    <Card>
                        <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                            <CardTitle className="text-sm font-medium">Avg Resolution</CardTitle>
                            <Clock className="h-4 w-4 text-muted-foreground" />
                        </CardHeader>
                        <CardContent>
                            <div className="text-2xl font-bold">
                                {statistics.avg_resolution_time.toFixed(1)}h
                            </div>
                            <p className="text-xs text-muted-foreground">
                                Time to resolve
                            </p>
                        </CardContent>
                    </Card>
                </div>

                {/* Filters */}
                <Card>
                    <CardHeader>
                        <CardTitle>Search & Filter</CardTitle>
                        <CardDescription>
                            Find alerts by bottle name or filter by status and severity
                        </CardDescription>
                    </CardHeader>
                    <CardContent className="space-y-4">
                        <div className="grid gap-4 md:grid-cols-4">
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
                                <Label htmlFor="status">Status</Label>
                                <Select value={statusFilter} onValueChange={(value) => {
                                    setStatusFilter(value);
                                    setTimeout(applyFilters, 100);
                                }}>
                                    <SelectTrigger>
                                        <SelectValue placeholder="All statuses" />
                                    </SelectTrigger>
                                    <SelectContent>
                                        <SelectItem value="">All statuses</SelectItem>
                                        <SelectItem value="active">Active</SelectItem>
                                        <SelectItem value="resolved">Resolved</SelectItem>
                                    </SelectContent>
                                </Select>
                            </div>

                            <div className="space-y-2">
                                <Label htmlFor="severity">Severity</Label>
                                <Select value={severityFilter} onValueChange={(value) => {
                                    setSeverityFilter(value);
                                    setTimeout(applyFilters, 100);
                                }}>
                                    <SelectTrigger>
                                        <SelectValue placeholder="All severities" />
                                    </SelectTrigger>
                                    <SelectContent>
                                        <SelectItem value="">All severities</SelectItem>
                                        <SelectItem value="critical">Critical</SelectItem>
                                        <SelectItem value="high">High</SelectItem>
                                        <SelectItem value="medium">Medium</SelectItem>
                                        <SelectItem value="low">Low</SelectItem>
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

                {/* Alerts List */}
                {loading ? (
                    <LoadingSkeleton />
                ) : alerts.data.length === 0 ? (
                    <Card>
                        <CardContent className="py-12">
                            <div className="text-center">
                                <BellOff className="h-12 w-12 mx-auto mb-4 text-muted-foreground" />
                                <h3 className="text-lg font-semibold mb-2">No alerts found</h3>
                                <p className="text-muted-foreground mb-4">
                                    {filters.search || filters.status || filters.severity
                                        ? 'Try adjusting your search criteria'
                                        : 'All stock levels are healthy'
                                    }
                                </p>
                            </div>
                        </CardContent>
                    </Card>
                ) : (
                    <div className="space-y-4">
                        {alerts.data.map((alert) => (
                            <Card key={alert.id} className={`border-l-4 ${
                                alert.severity === 'critical' ? 'border-l-red-500' :
                                alert.severity === 'high' ? 'border-l-orange-500' :
                                alert.severity === 'medium' ? 'border-l-yellow-500' :
                                'border-l-blue-500'
                            }`}>
                                <CardContent className="p-6">
                                    <div className="flex items-center justify-between">
                                        <div className="flex-1">
                                            <div className="flex items-center gap-3 mb-2">
                                                <div>
                                                    <h3 className="font-semibold text-lg">{alert.bottle.name}</h3>
                                                    <p className="text-muted-foreground">
                                                        {alert.bottle.type} - {alert.bottle.size}
                                                    </p>
                                                </div>
                                                <Badge variant={getSeverityBadgeVariant(alert.severity)} className="capitalize">
                                                    {alert.severity}
                                                </Badge>
                                                <Badge variant={alert.alert_status === 'active' ? 'default' : 'secondary'}>
                                                    {alert.alert_status === 'active' ? (
                                                        <>
                                                            <AlertTriangle className="mr-1 h-3 w-3" />
                                                            Active
                                                        </>
                                                    ) : (
                                                        <>
                                                            <CheckCircle className="mr-1 h-3 w-3" />
                                                            Resolved
                                                        </>
                                                    )}
                                                </Badge>
                                            </div>
                                            
                                            <div className="grid grid-cols-2 md:grid-cols-4 gap-4 text-sm">
                                                <div>
                                                    <p className="text-muted-foreground">Current Stock</p>
                                                    <p className="font-medium text-lg">{alert.current_stock}</p>
                                                </div>
                                                <div>
                                                    <p className="text-muted-foreground">Threshold</p>
                                                    <p className="font-medium">{alert.threshold_level}</p>
                                                </div>
                                                <div>
                                                    <p className="text-muted-foreground">Created</p>
                                                    <p className="font-medium">{formatDate(alert.created_at)}</p>
                                                </div>
                                                <div>
                                                    <p className="text-muted-foreground">Days Active</p>
                                                    <p className="font-medium">{alert.days_active} days</p>
                                                </div>
                                            </div>
                                        </div>
                                        
                                        <div className="flex flex-col gap-2 ml-6">
                                            {alert.alert_status === 'active' && (
                                                <>
                                                    <Button
                                                        onClick={() => router.get(route('stock.show', alert.bottle_id))}
                                                        size="sm"
                                                        className="w-full"
                                                    >
                                                        <Package className="mr-2 h-4 w-4" />
                                                        Restock
                                                    </Button>
                                                    <Button
                                                        onClick={() => openThresholdDialog(alert)}
                                                        variant="outline"
                                                        size="sm"
                                                        className="w-full"
                                                    >
                                                        <Settings className="mr-2 h-4 w-4" />
                                                        Adjust Threshold
                                                    </Button>
                                                    <Button
                                                        onClick={() => handleResolveAlert(alert.id)}
                                                        variant="outline"
                                                        size="sm"
                                                        className="w-full"
                                                        disabled={resolving === alert.id}
                                                    >
                                                        {resolving === alert.id ? (
                                                            <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                                                        ) : (
                                                            <CheckCircle className="mr-2 h-4 w-4" />
                                                        )}
                                                        Resolve
                                                    </Button>
                                                </>
                                            )}
                                            {alert.alert_status === 'resolved' && alert.resolved_at && (
                                                <div className="text-sm text-muted-foreground">
                                                    <p>Resolved:</p>
                                                    <p className="font-medium">{formatDate(alert.resolved_at)}</p>
                                                </div>
                                            )}
                                        </div>
                                    </div>
                                </CardContent>
                            </Card>
                        ))}

                        {/* Pagination */}
                        {alerts.last_page > 1 && (
                            <Card>
                                <CardContent className="p-4">
                                    <div className="flex items-center justify-between">
                                        <p className="text-sm text-muted-foreground">
                                            Showing {alerts.from} to {alerts.to} of {alerts.total} alerts
                                        </p>
                                        <div className="flex gap-2">
                                            {alerts.current_page > 1 && (
                                                <Button
                                                    variant="outline"
                                                    size="sm"
                                                    onClick={() => router.get(route('alerts.index'), {
                                                        ...filters,
                                                        page: alerts.current_page - 1
                                                    })}
                                                >
                                                    Previous
                                                </Button>
                                            )}
                                            {alerts.current_page < alerts.last_page && (
                                                <Button
                                                    variant="outline"
                                                    size="sm"
                                                    onClick={() => router.get(route('alerts.index'), {
                                                        ...filters,
                                                        page: alerts.current_page + 1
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

            {/* Threshold Update Dialog */}
            <Dialog open={showThresholdDialog} onOpenChange={setShowThresholdDialog}>
                <DialogContent>
                    <DialogHeader>
                        <DialogTitle>Update Stock Threshold</DialogTitle>
                        <DialogDescription>
                            Adjust the low stock threshold for {selectedAlert?.bottle.name}
                        </DialogDescription>
                    </DialogHeader>
                    <form onSubmit={handleUpdateThreshold} className="space-y-4">
                        <div className="space-y-2">
                            <Label htmlFor="threshold">New Threshold</Label>
                            <Input
                                id="threshold"
                                type="number"
                                min="0"
                                value={thresholdValue}
                                onChange={(e) => setThresholdValue(e.target.value)}
                                placeholder="Enter new threshold"
                            />
                            <p className="text-sm text-muted-foreground">
                                Current stock: {selectedAlert?.current_stock}
                            </p>
                        </div>
                        <div className="flex justify-end gap-2">
                            <Button type="button" variant="outline" onClick={() => setShowThresholdDialog(false)}>
                                Cancel
                            </Button>
                            <Button type="submit">
                                Update Threshold
                            </Button>
                        </div>
                    </form>
                </DialogContent>
            </Dialog>
        </AppShell>
    );
}
