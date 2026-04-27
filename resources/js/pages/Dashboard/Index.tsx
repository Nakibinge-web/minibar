import React, { useState, useEffect, useCallback } from 'react';
import { Head, router } from '@inertiajs/react';
import { AppShell } from '@/components/app-shell';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Progress } from '@/components/ui/progress';
import { Skeleton } from '@/components/ui/skeleton';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { 
  BarChart3, 
  TrendingUp, 
  TrendingDown,
  Minus,
  RefreshCw,
  Settings,
  AlertTriangle,
  DollarSign,
  ShoppingCart,
  Package,
  Users,
  Calendar,
  Clock,
  Eye,
  EyeOff,
  Maximize2,
  Minimize2,
  MoreVertical,
  Bell,
  CheckCircle,
  XCircle,
  Activity
} from 'lucide-react';

interface StockMetrics {
  total_bottles: number;
  total_stock_value: number;
  total_retail_value: number;
  potential_profit: number;
  low_stock_count: number;
  out_of_stock_count: number;
  stock_health_percentage: number;
  highest_stock_bottle: any;
  lowest_stock_bottle: any;
}

interface SalesMetrics {
  period_days: number;
  total_transactions: number;
  total_revenue: number;
  total_items_sold: number;
  avg_transaction_value: number;
  transactions_per_day: number;
  revenue_per_day: number;
  today_transactions: number;
  today_revenue: number;
  today_items_sold: number;
  recent_transactions: any[];
}

interface ProfitMetrics {
  period_days: number;
  total_profit: number;
  avg_profit_per_transaction: number;
  profit_margin_percentage: number;
  profit_per_day: number;
  today_profit: number;
  most_profitable_transaction: any;
}

interface AlertMetrics {
  active_alerts_count: number;
  critical_alerts_count: number;
  high_alerts_count: number;
  unalerted_low_stock_count: number;
  active_alerts: any[];
  critical_alerts: any[];
  alert_health_status: string;
}

interface KPIMetrics {
  revenue_growth: number;
  profit_growth: number;
  transaction_growth: number;
  bottle_utilization_percentage: number;
  avg_items_per_transaction: number;
  top_selling_bottle: any;
  most_profitable_bottle: any;
}

interface TrendMetrics {
  daily_trend: any[];
  trend_direction: {
    revenue: string;
    profit: string;
    transactions: string;
  };
  peak_sales_day: any;
  sales_pattern: string;
}

interface DashboardData {
  stock_metrics: StockMetrics;
  sales_metrics: SalesMetrics;
  profit_metrics: ProfitMetrics;
  alert_metrics: AlertMetrics;
  kpi_metrics: KPIMetrics;
  trend_metrics: TrendMetrics;
  last_updated: string;
}

interface UserPreferences {
  dashboard_layout: any;
  dashboard_period: number;
  refresh_interval: number;
  chart_preferences: any;
  alert_preferences: any;
}

interface Props {
  dashboardData: DashboardData;
  userPreferences: UserPreferences;
  selectedPeriod: number;
}

export default function Dashboard({ dashboardData: initialData, userPreferences, selectedPeriod: initialPeriod }: Props) {
  const [dashboardData, setDashboardData] = useState<DashboardData>(initialData);
  const [selectedPeriod, setSelectedPeriod] = useState(initialPeriod);
  const [loading, setLoading] = useState(false);
  const [lastUpdated, setLastUpdated] = useState(new Date(initialData.last_updated));
  const [autoRefresh, setAutoRefresh] = useState(true);
  const [hiddenWidgets, setHiddenWidgets] = useState<Set<string>>(new Set());
  const [expandedWidgets, setExpandedWidgets] = useState<Set<string>>(new Set(['alerts', 'top-performers', 'recent-activity']));
  const [error, setError] = useState<string | null>(null);
  const [customizationMode, setCustomizationMode] = useState(false);
  const [widgetOrder, setWidgetOrder] = useState<string[]>([
    'stock-health', 'revenue', 'profit', 'transactions', 'top-performers', 'recent-activity', 'alerts'
  ]);
  const [notifications, setNotifications] = useState<Array<{
    id: string;
    type: 'success' | 'error' | 'warning' | 'info';
    message: string;
    timestamp: Date;
  }>>([]);

  // Load user preferences on component mount
  useEffect(() => {
    if (userPreferences.dashboard_layout?.widgets) {
      const layout = userPreferences.dashboard_layout.widgets;
      const hidden = new Set<string>();
      const expanded = new Set<string>();
      const order: string[] = [];

      Object.entries(layout).forEach(([widgetId, config]: [string, any]) => {
        if (!config.enabled) {
          hidden.add(widgetId);
        }
        if (config.expanded) {
          expanded.add(widgetId);
        }
        order[config.position - 1] = widgetId;
      });

      setHiddenWidgets(hidden);
      setExpandedWidgets(expanded);
      setWidgetOrder(order.filter(Boolean));
    }
  }, [userPreferences]);

  // Auto-refresh functionality
  useEffect(() => {
    if (!autoRefresh) return;

    const interval = setInterval(() => {
      refreshDashboard(true);
    }, (userPreferences.refresh_interval || 5) * 60 * 1000);

    return () => clearInterval(interval);
  }, [autoRefresh, userPreferences.refresh_interval, selectedPeriod]);

  // Refresh dashboard data
  const refreshDashboard = useCallback(async (silent = false) => {
    if (!silent) {
      setLoading(true);
      setError(null);
    }

    try {
      const response = await fetch(`/api/dashboard/real-time?days=${selectedPeriod}`);
      const result = await response.json();

      if (result.success) {
        // Check for new alerts
        const previousAlertCount = dashboardData.alert_metrics?.active_alerts_count || 0;
        const newAlertCount = result.data.alert_metrics?.active_alerts_count || 0;
        
        if (newAlertCount > previousAlertCount && silent) {
          addNotification('warning', `${newAlertCount - previousAlertCount} new alert(s) detected`);
        }

        setDashboardData(result.data);
        setLastUpdated(new Date(result.timestamp));
        
        if (silent) {
          addNotification('success', 'Dashboard data updated');
        }
      } else {
        setError('Failed to refresh dashboard data');
        addNotification('error', 'Failed to refresh dashboard data');
      }
    } catch (err) {
      setError('Network error occurred while refreshing');
      addNotification('error', 'Network error occurred while refreshing');
    } finally {
      if (!silent) {
        setLoading(false);
      }
    }
  }, [selectedPeriod, dashboardData.alert_metrics?.active_alerts_count]);

  // Notification management
  const addNotification = (type: 'success' | 'error' | 'warning' | 'info', message: string) => {
    const notification = {
      id: Date.now().toString(),
      type,
      message,
      timestamp: new Date(),
    };
    
    setNotifications(prev => [...prev, notification]);
    
    // Auto-remove after 5 seconds
    setTimeout(() => {
      removeNotification(notification.id);
    }, 5000);
  };

  const removeNotification = (id: string) => {
    setNotifications(prev => prev.filter(n => n.id !== id));
  };

  // Handle period change
  const handlePeriodChange = (newPeriod: string) => {
    const period = parseInt(newPeriod);
    setSelectedPeriod(period);
    router.get(window.location.pathname, { period }, { 
      preserveState: true,
      only: ['dashboardData']
    });
  };

  // Widget visibility controls
  const toggleWidget = (widgetId: string) => {
    setHiddenWidgets(prev => {
      const newSet = new Set(prev);
      if (newSet.has(widgetId)) {
        newSet.delete(widgetId);
      } else {
        newSet.add(widgetId);
      }
      
      // Save preference
      saveWidgetPreference(widgetId, { enabled: !newSet.has(widgetId) });
      
      return newSet;
    });
  };

  const toggleWidgetExpansion = (widgetId: string) => {
    setExpandedWidgets(prev => {
      const newSet = new Set(prev);
      if (newSet.has(widgetId)) {
        newSet.delete(widgetId);
      } else {
        newSet.add(widgetId);
      }
      
      // Save preference
      saveWidgetPreference(widgetId, { expanded: newSet.has(widgetId) });
      
      return newSet;
    });
  };

  // Save widget preferences
  const saveWidgetPreference = async (widgetId: string, config: any) => {
    try {
      const response = await fetch('/api/dashboard/widget', {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          'X-CSRF-TOKEN': document.querySelector('meta[name="csrf-token"]')?.getAttribute('content') || '',
        },
        body: JSON.stringify({
          widget_name: widgetId,
          widget_config: config,
        }),
      });

      if (response.ok) {
        addNotification('success', `Widget "${widgetId}" preferences saved`);
      } else {
        addNotification('error', `Failed to save widget "${widgetId}" preferences`);
      }
    } catch (error) {
      console.error('Failed to save widget preference:', error);
      addNotification('error', 'Failed to save widget preferences');
    }
  };

  // Save layout preferences
  const saveLayoutPreferences = async () => {
    const layout = {
      widgets: Object.fromEntries(
        widgetOrder.map((widgetId, index) => [
          widgetId,
          {
            enabled: !hiddenWidgets.has(widgetId),
            expanded: expandedWidgets.has(widgetId),
            position: index + 1,
          }
        ])
      ),
    };

    try {
      const response = await fetch('/api/dashboard/layout', {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          'X-CSRF-TOKEN': document.querySelector('meta[name="csrf-token"]')?.getAttribute('content') || '',
        },
        body: JSON.stringify({ layout }),
      });

      if (response.ok) {
        addNotification('success', 'Dashboard layout saved');
      } else {
        addNotification('error', 'Failed to save dashboard layout');
      }
    } catch (error) {
      console.error('Failed to save layout preferences:', error);
      addNotification('error', 'Failed to save layout preferences');
    }
  };

  // Reset to default layout
  const resetToDefaultLayout = async () => {
    try {
      const response = await fetch('/api/dashboard/preferences/reset', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-CSRF-TOKEN': document.querySelector('meta[name="csrf-token"]')?.getAttribute('content') || '',
        },
      });
      
      if (response.ok) {
        // Reset local state
        setHiddenWidgets(new Set());
        setExpandedWidgets(new Set(['alerts', 'top-performers', 'recent-activity']));
        setWidgetOrder(['stock-health', 'revenue', 'profit', 'transactions', 'top-performers', 'recent-activity', 'alerts']);
        
        // Refresh dashboard
        refreshDashboard();
        addNotification('success', 'Dashboard layout reset to default');
      } else {
        addNotification('error', 'Failed to reset dashboard layout');
      }
    } catch (error) {
      console.error('Failed to reset layout:', error);
      addNotification('error', 'Failed to reset layout');
    }
  };

  // Utility functions
  const formatCurrency = (amount: number) => {
    return new Intl.NumberFormat('en-UG', {
      style: 'currency',
      currency: 'UGX',
      minimumFractionDigits: 0,
      maximumFractionDigits: 0
    }).format(amount);
  };

  const formatDateTime = (date: Date) => {
    return date.toLocaleString('en-US', {
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    });
  };

  const getTrendIcon = (direction: string) => {
    switch (direction) {
      case 'up':
        return <TrendingUp className="h-4 w-4 text-green-500" />;
      case 'down':
        return <TrendingDown className="h-4 w-4 text-red-500" />;
      default:
        return <Minus className="h-4 w-4 text-gray-500" />;
    }
  };

  const getAlertSeverityColor = (status: string) => {
    switch (status) {
      case 'critical':
        return 'bg-red-50 border-red-200 text-red-800';
      case 'warning':
        return 'bg-yellow-50 border-yellow-200 text-yellow-800';
      case 'good':
        return 'bg-green-50 border-green-200 text-green-800';
      default:
        return 'bg-blue-50 border-blue-200 text-blue-800';
    }
  };

  const LoadingSkeleton = () => (
    <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-4">
      {Array.from({ length: 8 }).map((_, i) => (
        <Card key={i}>
          <CardHeader className="space-y-2">
            <Skeleton className="h-4 w-24" />
            <Skeleton className="h-8 w-16" />
            <Skeleton className="h-3 w-32" />
          </CardHeader>
        </Card>
      ))}
    </div>
  );

  return (
    <AppShell>
      <Head title="Dashboard" />
      
      <div className="space-y-6">
        {/* Notifications */}
        {notifications.length > 0 && (
          <div className="fixed top-4 right-4 z-50 space-y-2">
            {notifications.map((notification) => (
              <Alert 
                key={notification.id}
                variant={notification.type === 'error' ? 'destructive' : 'default'}
                className="w-80 shadow-lg"
              >
                {notification.type === 'success' && <CheckCircle className="h-4 w-4" />}
                {notification.type === 'error' && <XCircle className="h-4 w-4" />}
                {notification.type === 'warning' && <AlertTriangle className="h-4 w-4" />}
                {notification.type === 'info' && <Bell className="h-4 w-4" />}
                <AlertDescription className="flex items-center justify-between">
                  <span>{notification.message}</span>
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => removeNotification(notification.id)}
                  >
                    <XCircle className="h-3 w-3" />
                  </Button>
                </AlertDescription>
              </Alert>
            ))}
          </div>
        )}

        {/* Header with Controls */}
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-3xl font-bold tracking-tight">Bar Management Dashboard</h1>
            <p className="text-muted-foreground">
              Monitor your bar's performance and key metrics
            </p>
          </div>
          <div className="flex items-center gap-2">
            <Select value={selectedPeriod.toString()} onValueChange={handlePeriodChange}>
              <SelectTrigger className="w-32">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="1">Today</SelectItem>
                <SelectItem value="7">7 Days</SelectItem>
                <SelectItem value="30">30 Days</SelectItem>
                <SelectItem value="90">90 Days</SelectItem>
              </SelectContent>
            </Select>
            <Button
              variant="outline"
              size="sm"
              onClick={() => refreshDashboard()}
              disabled={loading}
            >
              {loading ? (
                <RefreshCw className="h-4 w-4 animate-spin" />
              ) : (
                <RefreshCw className="h-4 w-4" />
              )}
            </Button>
            <Button
              variant="outline"
              size="sm"
              onClick={() => setAutoRefresh(!autoRefresh)}
            >
              {autoRefresh ? (
                <Eye className="h-4 w-4" />
              ) : (
                <EyeOff className="h-4 w-4" />
              )}
            </Button>
            <Button
              variant={customizationMode ? "default" : "outline"}
              size="sm"
              onClick={() => {
                setCustomizationMode(!customizationMode);
                if (customizationMode) {
                  saveLayoutPreferences();
                }
              }}
            >
              <Settings className="h-4 w-4" />
            </Button>
            {customizationMode && (
              <Button
                variant="outline"
                size="sm"
                onClick={resetToDefaultLayout}
              >
                Reset Layout
              </Button>
            )}
          </div>
        </div>

        {/* Customization Mode Notice */}
        {customizationMode && (
          <Alert>
            <Settings className="h-4 w-4" />
            <AlertDescription>
              <div className="flex items-center justify-between">
                <span>
                  Customization mode is active. You can hide/show widgets and adjust their layout.
                </span>
                <Button 
                  variant="outline" 
                  size="sm"
                  onClick={() => {
                    setCustomizationMode(false);
                    saveLayoutPreferences();
                  }}
                >
                  Save & Exit
                </Button>
              </div>
            </AlertDescription>
          </Alert>
        )}

        {/* Error Display */}
        {error && (
          <Alert variant="destructive">
            <AlertTriangle className="h-4 w-4" />
            <AlertDescription>{error}</AlertDescription>
          </Alert>
        )}

        {/* Loading State */}
        {loading && <LoadingSkeleton />}

        {/* Dashboard Content */}
        {!loading && (
          <>
            {/* Critical Alerts */}
            {dashboardData.alert_metrics.active_alerts_count > 0 && (
              <Alert variant={dashboardData.alert_metrics.critical_alerts_count > 0 ? "destructive" : "default"}>
                <Bell className="h-4 w-4" />
                <AlertDescription>
                  <div className="flex items-center justify-between">
                    <span>
                      {dashboardData.alert_metrics.active_alerts_count} active alerts
                      {dashboardData.alert_metrics.critical_alerts_count > 0 && 
                        ` (${dashboardData.alert_metrics.critical_alerts_count} critical)`
                      }
                    </span>
                    <Button variant="outline" size="sm">
                      View All
                    </Button>
                  </div>
                </AlertDescription>
              </Alert>
            )}

            {/* Quick Actions Panel */}
            <div className="grid gap-4 md:grid-cols-4">
              <Card className="cursor-pointer hover:shadow-md transition-shadow" onClick={() => router.visit('/inventory')}>
                <CardContent className="flex items-center justify-between p-4">
                  <div>
                    <p className="text-sm font-medium">Manage Inventory</p>
                    <p className="text-xs text-muted-foreground">Add or update bottles</p>
                  </div>
                  <Package className="h-8 w-8 text-blue-500" />
                </CardContent>
              </Card>
              
              <Card className="cursor-pointer hover:shadow-md transition-shadow" onClick={() => router.visit('/sales')}>
                <CardContent className="flex items-center justify-between p-4">
                  <div>
                    <p className="text-sm font-medium">Record Sale</p>
                    <p className="text-xs text-muted-foreground">Process transactions</p>
                  </div>
                  <ShoppingCart className="h-8 w-8 text-green-500" />
                </CardContent>
              </Card>
              
              <Card className="cursor-pointer hover:shadow-md transition-shadow" onClick={() => router.visit('/stock')}>
                <CardContent className="flex items-center justify-between p-4">
                  <div>
                    <p className="text-sm font-medium">Stock Management</p>
                    <p className="text-xs text-muted-foreground">Restock & adjustments</p>
                  </div>
                  <Activity className="h-8 w-8 text-orange-500" />
                </CardContent>
              </Card>
              
              <Card className="cursor-pointer hover:shadow-md transition-shadow" onClick={() => router.visit('/reports')}>
                <CardContent className="flex items-center justify-between p-4">
                  <div>
                    <p className="text-sm font-medium">View Reports</p>
                    <p className="text-xs text-muted-foreground">Analytics & insights</p>
                  </div>
                  <BarChart3 className="h-8 w-8 text-purple-500" />
                </CardContent>
              </Card>
            </div>

            {/* Key Metrics Grid */}
            <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
              {/* Stock Health */}
              {!hiddenWidgets.has('stock-health') && (
                <Card>
                  <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                    <CardTitle className="text-sm font-medium">Stock Health</CardTitle>
                    <div className="flex items-center gap-1">
                      <Package className="h-4 w-4 text-muted-foreground" />
                      {customizationMode && (
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => toggleWidget('stock-health')}
                          className="text-red-500 hover:text-red-700"
                        >
                          <EyeOff className="h-3 w-3" />
                        </Button>
                      )}
                    </div>
                  </CardHeader>
                  <CardContent>
                    <div className="text-2xl font-bold">
                      {dashboardData.stock_metrics.stock_health_percentage}%
                    </div>
                    <p className="text-xs text-muted-foreground">
                      {dashboardData.stock_metrics.total_bottles} total bottles
                    </p>
                    <Progress 
                      value={dashboardData.stock_metrics.stock_health_percentage} 
                      className="mt-2" 
                    />
                    <div className="flex justify-between text-xs text-muted-foreground mt-1">
                      <span>{dashboardData.stock_metrics.low_stock_count} low</span>
                      <span>{dashboardData.stock_metrics.out_of_stock_count} out</span>
                    </div>
                  </CardContent>
                </Card>
              )}

              {/* Revenue */}
              {!hiddenWidgets.has('revenue') && (
                <Card>
                  <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                    <CardTitle className="text-sm font-medium">Revenue ({selectedPeriod}d)</CardTitle>
                    <div className="flex items-center gap-1">
                      <DollarSign className="h-4 w-4 text-muted-foreground" />
                      {getTrendIcon(dashboardData.trend_metrics.trend_direction.revenue)}
                      {customizationMode && (
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => toggleWidget('revenue')}
                          className="text-red-500 hover:text-red-700"
                        >
                          <EyeOff className="h-3 w-3" />
                        </Button>
                      )}
                    </div>
                  </CardHeader>
                  <CardContent>
                    <div className="text-2xl font-bold">
                      {formatCurrency(dashboardData.sales_metrics.total_revenue)}
                    </div>
                    <p className="text-xs text-muted-foreground">
                      {formatCurrency(dashboardData.sales_metrics.revenue_per_day)} per day avg
                    </p>
                    <div className="text-xs text-green-600 mt-1">
                      Today: {formatCurrency(dashboardData.sales_metrics.today_revenue)}
                    </div>
                  </CardContent>
                </Card>
              )}

              {/* Profit */}
              {!hiddenWidgets.has('profit') && (
                <Card>
                  <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                    <CardTitle className="text-sm font-medium">Profit ({selectedPeriod}d)</CardTitle>
                    <div className="flex items-center gap-1">
                      <TrendingUp className="h-4 w-4 text-muted-foreground" />
                      {getTrendIcon(dashboardData.trend_metrics.trend_direction.profit)}
                      {customizationMode && (
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => toggleWidget('profit')}
                          className="text-red-500 hover:text-red-700"
                        >
                          <EyeOff className="h-3 w-3" />
                        </Button>
                      )}
                    </div>
                  </CardHeader>
                  <CardContent>
                    <div className="text-2xl font-bold">
                      {formatCurrency(dashboardData.profit_metrics.total_profit)}
                    </div>
                    <p className="text-xs text-muted-foreground">
                      {dashboardData.profit_metrics.profit_margin_percentage.toFixed(1)}% margin
                    </p>
                    <div className="text-xs text-green-600 mt-1">
                      Today: {formatCurrency(dashboardData.profit_metrics.today_profit)}
                    </div>
                  </CardContent>
                </Card>
              )}

              {/* Transactions */}
              {!hiddenWidgets.has('transactions') && (
                <Card>
                  <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                    <CardTitle className="text-sm font-medium">Transactions ({selectedPeriod}d)</CardTitle>
                    <div className="flex items-center gap-1">
                      <ShoppingCart className="h-4 w-4 text-muted-foreground" />
                      {getTrendIcon(dashboardData.trend_metrics.trend_direction.transactions)}
                      {customizationMode && (
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => toggleWidget('transactions')}
                          className="text-red-500 hover:text-red-700"
                        >
                          <EyeOff className="h-3 w-3" />
                        </Button>
                      )}
                    </div>
                  </CardHeader>
                  <CardContent>
                    <div className="text-2xl font-bold">
                      {dashboardData.sales_metrics.total_transactions.toLocaleString()}
                    </div>
                    <p className="text-xs text-muted-foreground">
                      {formatCurrency(dashboardData.sales_metrics.avg_transaction_value)} avg value
                    </p>
                    <div className="text-xs text-blue-600 mt-1">
                      Today: {dashboardData.sales_metrics.today_transactions}
                    </div>
                  </CardContent>
                </Card>
              )}
            </div>

            {/* Detailed Sections */}
            <div className="grid gap-6 md:grid-cols-2">
              {/* Top Performers */}
              {!hiddenWidgets.has('top-performers') && (
                <Card>
                  <CardHeader className="flex flex-row items-center justify-between">
                    <div>
                      <CardTitle>Top Performers</CardTitle>
                      <CardDescription>Best selling and most profitable bottles</CardDescription>
                    </div>
                    <div className="flex items-center gap-1">
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => toggleWidgetExpansion('top-performers')}
                      >
                        {expandedWidgets.has('top-performers') ? (
                          <Minimize2 className="h-4 w-4" />
                        ) : (
                          <Maximize2 className="h-4 w-4" />
                        )}
                      </Button>
                      {customizationMode && (
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => toggleWidget('top-performers')}
                          className="text-red-500 hover:text-red-700"
                        >
                          <EyeOff className="h-3 w-3" />
                        </Button>
                      )}
                    </div>
                  </CardHeader>
                  {expandedWidgets.has('top-performers') && (
                    <CardContent>
                      <Tabs defaultValue="selling" className="w-full">
                        <TabsList className="grid w-full grid-cols-2">
                          <TabsTrigger value="selling">Top Selling</TabsTrigger>
                          <TabsTrigger value="profitable">Most Profitable</TabsTrigger>
                        </TabsList>
                        <TabsContent value="selling" className="space-y-2">
                          {dashboardData.kpi_metrics.top_selling_bottle ? (
                            <div className="flex items-center justify-between p-2 border rounded">
                              <div>
                                <p className="font-medium">{dashboardData.kpi_metrics.top_selling_bottle.name}</p>
                                <p className="text-sm text-muted-foreground">{dashboardData.kpi_metrics.top_selling_bottle.type}</p>
                              </div>
                              <Badge>#{1}</Badge>
                            </div>
                          ) : (
                            <p className="text-sm text-muted-foreground">No sales data available</p>
                          )}
                        </TabsContent>
                        <TabsContent value="profitable" className="space-y-2">
                          {dashboardData.kpi_metrics.most_profitable_bottle ? (
                            <div className="flex items-center justify-between p-2 border rounded">
                              <div>
                                <p className="font-medium">{dashboardData.kpi_metrics.most_profitable_bottle.name}</p>
                                <p className="text-sm text-muted-foreground">{dashboardData.kpi_metrics.most_profitable_bottle.type}</p>
                              </div>
                              <Badge>#{1}</Badge>
                            </div>
                          ) : (
                            <p className="text-sm text-muted-foreground">No profit data available</p>
                          )}
                        </TabsContent>
                      </Tabs>
                    </CardContent>
                  )}
                </Card>
              )}

              {/* Recent Activity */}
              {!hiddenWidgets.has('recent-activity') && (
                <Card>
                  <CardHeader className="flex flex-row items-center justify-between">
                    <div>
                      <CardTitle>Recent Activity</CardTitle>
                      <CardDescription>Latest transactions and stock changes</CardDescription>
                    </div>
                    <div className="flex items-center gap-1">
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => toggleWidgetExpansion('recent-activity')}
                      >
                        {expandedWidgets.has('recent-activity') ? (
                          <Minimize2 className="h-4 w-4" />
                        ) : (
                          <Maximize2 className="h-4 w-4" />
                        )}
                      </Button>
                      {customizationMode && (
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => toggleWidget('recent-activity')}
                          className="text-red-500 hover:text-red-700"
                        >
                          <EyeOff className="h-3 w-3" />
                        </Button>
                      )}
                    </div>
                  </CardHeader>
                  {expandedWidgets.has('recent-activity') && (
                    <CardContent>
                      <div className="space-y-2">
                        {dashboardData.sales_metrics.recent_transactions && dashboardData.sales_metrics.recent_transactions.length > 0 ? (
                          dashboardData.sales_metrics.recent_transactions.slice(0, 5).map((transaction: any, index: number) => (
                            <div key={index} className="flex items-center justify-between p-2 border rounded text-sm">
                              <div>
                                <p className="font-medium">{transaction.bottle?.name || 'Unknown'}</p>
                                <p className="text-muted-foreground">
                                  {formatDateTime(new Date(transaction.transaction_date))}
                                </p>
                              </div>
                              <div className="text-right">
                                <p className="font-medium">{formatCurrency(transaction.total_amount)}</p>
                                <p className="text-muted-foreground">Qty: {transaction.quantity}</p>
                              </div>
                            </div>
                          ))
                        ) : (
                          <p className="text-sm text-muted-foreground">No recent transactions</p>
                        )}
                      </div>
                    </CardContent>
                  )}
                </Card>
              )}
            </div>

            {/* Active Alerts Detail */}
            {dashboardData.alert_metrics.active_alerts_count > 0 && expandedWidgets.has('alerts') && (
              <Card>
                <CardHeader className="flex flex-row items-center justify-between">
                  <div>
                    <CardTitle>Active Alerts</CardTitle>
                    <CardDescription>
                      {dashboardData.alert_metrics.active_alerts_count} alerts requiring attention
                    </CardDescription>
                  </div>
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => toggleWidgetExpansion('alerts')}
                  >
                    <Minimize2 className="h-4 w-4" />
                  </Button>
                </CardHeader>
                <CardContent>
                  <div className="space-y-2">
                    {dashboardData.alert_metrics.active_alerts.slice(0, 5).map((alert: any, index: number) => (
                      <div key={index} className={`p-3 border rounded ${getAlertSeverityColor(alert.severity || 'warning')}`}>
                        <div className="flex items-center justify-between">
                          <div>
                            <p className="font-medium">{alert.bottle?.name || 'Unknown Bottle'}</p>
                            <p className="text-sm">Stock: {alert.current_stock} (Threshold: {alert.threshold_level})</p>
                          </div>
                          <Badge variant={alert.severity === 'critical' ? 'destructive' : 'secondary'}>
                            {alert.severity || 'Low Stock'}
                          </Badge>
                        </div>
                      </div>
                    ))}
                  </div>
                </CardContent>
              </Card>
            )}

            {/* Footer */}
            <div className="text-sm text-muted-foreground text-center">
              Last updated: {formatDateTime(lastUpdated)} • Auto-refresh: {autoRefresh ? 'On' : 'Off'}
            </div>

            {/* Widget Management Panel */}
            {customizationMode && (
              <Card className="mt-6">
                <CardHeader>
                  <CardTitle>Widget Management</CardTitle>
                  <CardDescription>
                    Customize your dashboard by showing/hiding widgets and adjusting their layout
                  </CardDescription>
                </CardHeader>
                <CardContent>
                  <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
                    {[
                      { id: 'stock-health', name: 'Stock Health', icon: Package },
                      { id: 'revenue', name: 'Revenue', icon: DollarSign },
                      { id: 'profit', name: 'Profit', icon: TrendingUp },
                      { id: 'transactions', name: 'Transactions', icon: ShoppingCart },
                      { id: 'top-performers', name: 'Top Performers', icon: BarChart3 },
                      { id: 'recent-activity', name: 'Recent Activity', icon: Activity },
                      { id: 'alerts', name: 'Active Alerts', icon: Bell },
                    ].map(({ id, name, icon: Icon }) => (
                      <div key={id} className="flex items-center justify-between p-3 border rounded">
                        <div className="flex items-center gap-2">
                          <Icon className="h-4 w-4" />
                          <span className="font-medium">{name}</span>
                        </div>
                        <div className="flex items-center gap-2">
                          <Button
                            variant={hiddenWidgets.has(id) ? "outline" : "default"}
                            size="sm"
                            onClick={() => toggleWidget(id)}
                          >
                            {hiddenWidgets.has(id) ? (
                              <>
                                <EyeOff className="h-3 w-3 mr-1" />
                                Hidden
                              </>
                            ) : (
                              <>
                                <Eye className="h-3 w-3 mr-1" />
                                Visible
                              </>
                            )}
                          </Button>
                          {['top-performers', 'recent-activity', 'alerts'].includes(id) && (
                            <Button
                              variant={expandedWidgets.has(id) ? "default" : "outline"}
                              size="sm"
                              onClick={() => toggleWidgetExpansion(id)}
                            >
                              {expandedWidgets.has(id) ? (
                                <>
                                  <Minimize2 className="h-3 w-3 mr-1" />
                                  Expanded
                                </>
                              ) : (
                                <>
                                  <Maximize2 className="h-3 w-3 mr-1" />
                                  Collapsed
                                </>
                              )}
                            </Button>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                  <div className="flex justify-between items-center mt-4 pt-4 border-t">
                    <div className="text-sm text-muted-foreground">
                      Changes are saved automatically
                    </div>
                    <div className="flex gap-2">
                      <Button variant="outline" onClick={resetToDefaultLayout}>
                        Reset to Default
                      </Button>
                      <Button 
                        onClick={() => {
                          setCustomizationMode(false);
                          saveLayoutPreferences();
                        }}
                      >
                        Done Customizing
                      </Button>
                    </div>
                  </div>
                </CardContent>
              </Card>
            )}
          </>
        )}
      </div>
    </AppShell>
  );
}