import React, { useState, useEffect } from 'react';
import { router } from '@inertiajs/react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Loader2, AlertCircle } from 'lucide-react';

interface Bottle {
    id?: number;
    name: string;
    type: string;
    size: string;
    purchase_price: number;
    selling_price: number;
    current_stock: number;
    low_stock_threshold: number;
}

interface BottleFormProps {
    bottle?: Bottle;
    isOpen: boolean;
    onClose: () => void;
    onSuccess?: (bottleName: string) => void;
    onError?: (message: string) => void;
}

const BOTTLE_TYPES = [
    'Whiskey',
    'Vodka',
    'Rum',
    'Gin',
    'Tequila',
    'Brandy',
    'Liqueur',
    'Wine',
    'Beer',
    'Champagne',
    'Other'
];

const BOTTLE_SIZES = [
    '50ml',
    '200ml',
    '375ml',
    '500ml',
    '750ml',
    '1L',
    '1.5L',
    '3L'
];

export default function BottleForm({ bottle, isOpen, onClose, onSuccess, onError }: BottleFormProps) {
    const [formData, setFormData] = useState<Bottle>({
        name: bottle?.name || '',
        type: bottle?.type || '',
        size: bottle?.size || '',
        purchase_price: bottle?.purchase_price || 0,
        selling_price: bottle?.selling_price || 0,
        current_stock: bottle?.current_stock || 0,
        low_stock_threshold: bottle?.low_stock_threshold || 5,
    });

    const [errors, setErrors] = useState<Record<string, string[]>>({});
    const [loading, setLoading] = useState(false);

    // Re-populate form whenever the dialog opens or the bottle changes
    useEffect(() => {
        if (isOpen) {
            setFormData({
                name: bottle?.name || '',
                type: bottle?.type || '',
                size: bottle?.size || '',
                purchase_price: bottle?.purchase_price || 0,
                selling_price: bottle?.selling_price || 0,
                current_stock: bottle?.current_stock || 0,
                low_stock_threshold: bottle?.low_stock_threshold || 5,
            });
            setErrors({});
        }
    }, [isOpen, bottle]);

    const handleInputChange = (field: keyof Bottle, value: string | number) => {
        setFormData(prev => ({
            ...prev,
            [field]: value
        }));

        // Clear error for this field when user starts typing
        if (errors[field]) {
            setErrors(prev => ({
                ...prev,
                [field]: []
            }));
        }
    };

    const validateForm = (): boolean => {
        const newErrors: Record<string, string[]> = {};

        // Required field validation
        if (!formData.name.trim()) {
            newErrors.name = ['Bottle name is required'];
        }

        if (!formData.type) {
            newErrors.type = ['Bottle type is required'];
        }

        if (!formData.size) {
            newErrors.size = ['Bottle size is required'];
        }

        // Price validation
        if (formData.purchase_price <= 0) {
            newErrors.purchase_price = ['Purchase price must be greater than 0'];
        }

        if (formData.selling_price <= 0) {
            newErrors.selling_price = ['Selling price must be greater than 0'];
        }

        if (formData.selling_price <= formData.purchase_price) {
            newErrors.selling_price = ['Selling price must be greater than purchase price'];
        }

        // Stock validation
        if (formData.current_stock < 0) {
            newErrors.current_stock = ['Current stock cannot be negative'];
        }

        if (formData.low_stock_threshold < 0) {
            newErrors.low_stock_threshold = ['Low stock threshold cannot be negative'];
        }

        setErrors(newErrors);
        return Object.keys(newErrors).length === 0;
    };

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();

        if (!validateForm()) {
            return;
        }

        setLoading(true);
        setErrors({});

        try {
            const url = bottle 
                ? `/inventory/${bottle.id}`
                : '/inventory';
            
            const method = bottle ? 'PUT' : 'POST';

            const response = await fetch(url, {
                method,
                headers: {
                    'Content-Type': 'application/json',
                    'X-CSRF-TOKEN': document.querySelector('meta[name="csrf-token"]')?.getAttribute('content') || '',
                    'Accept': 'application/json',
                },
                body: JSON.stringify(formData),
            });

            const result = await response.json();

            if (result.success) {
                onClose();
                if (onSuccess) {
                    onSuccess(result.data?.name || formData.name);
                }
                router.reload({ only: ['bottles'] });
            } else {
                const errorMessage = result.message || 'An error occurred';
                if (result.errors) {
                    setErrors(result.errors);
                } else {
                    setErrors({ general: [errorMessage] });
                }
                if (onError) {
                    onError(errorMessage);
                }
            }
        } catch (error) {
            const errorMessage = 'An error occurred while saving the bottle';
            setErrors({ general: [errorMessage] });
            if (onError) {
                onError(errorMessage);
            }
        } finally {
            setLoading(false);
        }
    };

    const profitMargin = formData.selling_price - formData.purchase_price;
    const profitMarginPercentage = formData.selling_price > 0 
        ? ((profitMargin / formData.selling_price) * 100).toFixed(1)
        : '0.0';

    return (
        <Dialog open={isOpen} onOpenChange={onClose}>
            <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
                <DialogHeader>
                    <DialogTitle>
                        {bottle ? 'Edit Bottle' : 'Add New Bottle'}
                    </DialogTitle>
                    <DialogDescription>
                        {bottle 
                            ? 'Update the bottle information below'
                            : 'Enter the details for the new bottle'
                        }
                    </DialogDescription>
                </DialogHeader>

                <form onSubmit={handleSubmit} className="space-y-6">
                    {/* General Error */}
                    {errors.general && (
                        <Alert variant="destructive">
                            <AlertCircle className="h-4 w-4" />
                            <AlertDescription>
                                {errors.general[0]}
                            </AlertDescription>
                        </Alert>
                    )}

                    {/* Basic Information */}
                    <div className="space-y-4">
                        <h3 className="text-lg font-medium">Basic Information</h3>
                        
                        <div className="grid gap-4 md:grid-cols-2">
                            <div className="space-y-2">
                                <Label htmlFor="name">Bottle Name *</Label>
                                <Input
                                    id="name"
                                    value={formData.name}
                                    onChange={(e) => handleInputChange('name', e.target.value)}
                                    placeholder="e.g., Jack Daniel's Old No. 7"
                                    className={errors.name ? 'border-red-500' : ''}
                                />
                                {errors.name && (
                                    <p className="text-sm text-red-500">{errors.name[0]}</p>
                                )}
                            </div>

                            <div className="space-y-2">
                                <Label htmlFor="type">Type *</Label>
                                <Select value={formData.type} onValueChange={(value) => handleInputChange('type', value)}>
                                    <SelectTrigger className={errors.type ? 'border-red-500' : ''}>
                                        <SelectValue placeholder="Select bottle type" />
                                    </SelectTrigger>
                                    <SelectContent>
                                        {BOTTLE_TYPES.map((type) => (
                                            <SelectItem key={type} value={type}>
                                                {type}
                                            </SelectItem>
                                        ))}
                                    </SelectContent>
                                </Select>
                                {errors.type && (
                                    <p className="text-sm text-red-500">{errors.type[0]}</p>
                                )}
                            </div>

                            <div className="space-y-2">
                                <Label htmlFor="size">Size *</Label>
                                <Select value={formData.size} onValueChange={(value) => handleInputChange('size', value)}>
                                    <SelectTrigger className={errors.size ? 'border-red-500' : ''}>
                                        <SelectValue placeholder="Select bottle size" />
                                    </SelectTrigger>
                                    <SelectContent>
                                        {BOTTLE_SIZES.map((size) => (
                                            <SelectItem key={size} value={size}>
                                                {size}
                                            </SelectItem>
                                        ))}
                                    </SelectContent>
                                </Select>
                                {errors.size && (
                                    <p className="text-sm text-red-500">{errors.size[0]}</p>
                                )}
                            </div>
                        </div>
                    </div>

                    {/* Pricing Information */}
                    <div className="space-y-4">
                        <h3 className="text-lg font-medium">Pricing Information</h3>
                        
                        <div className="grid gap-4 md:grid-cols-2">
                            <div className="space-y-2">
                                <Label htmlFor="purchase_price">Purchase Price *</Label>
                                <div className="relative">
                                    <span className="absolute left-3 top-3 text-muted-foreground text-xs font-medium">UGX</span>
                                    <Input
                                        id="purchase_price"
                                        type="number"
                                        step="1"
                                        min="0"
                                        value={formData.purchase_price}
                                        onChange={(e) => handleInputChange('purchase_price', parseFloat(e.target.value) || 0)}
                                        placeholder="0"
                                        className={`pl-12 ${errors.purchase_price ? 'border-red-500' : ''}`}
                                    />
                                </div>
                                {errors.purchase_price && (
                                    <p className="text-sm text-red-500">{errors.purchase_price[0]}</p>
                                )}
                            </div>

                            <div className="space-y-2">
                                <Label htmlFor="selling_price">Selling Price *</Label>
                                <div className="relative">
                                    <span className="absolute left-3 top-3 text-muted-foreground text-xs font-medium">UGX</span>
                                    <Input
                                        id="selling_price"
                                        type="number"
                                        step="1"
                                        min="0"
                                        value={formData.selling_price}
                                        onChange={(e) => handleInputChange('selling_price', parseFloat(e.target.value) || 0)}
                                        placeholder="0"
                                        className={`pl-12 ${errors.selling_price ? 'border-red-500' : ''}`}
                                    />
                                </div>
                                {errors.selling_price && (
                                    <p className="text-sm text-red-500">{errors.selling_price[0]}</p>
                                )}
                            </div>
                        </div>

                        {/* Profit Margin Display */}
                        {formData.purchase_price > 0 && formData.selling_price > 0 && (
                            <div className="p-4 bg-muted rounded-lg">
                                <div className="flex justify-between items-center">
                                    <span className="text-sm font-medium">Profit Margin:</span>
                                    <div className="text-right">
                                        <span className="text-lg font-bold text-green-600">
                                            UGX {Math.round(profitMargin).toLocaleString()}
                                        </span>
                                        <span className="text-sm text-muted-foreground ml-2">
                                            ({profitMarginPercentage}%)
                                        </span>
                                    </div>
                                </div>
                            </div>
                        )}
                    </div>

                    {/* Stock Information */}
                    <div className="space-y-4">
                        <h3 className="text-lg font-medium">Stock Information</h3>
                        
                        <div className="grid gap-4 md:grid-cols-2">
                            <div className="space-y-2">
                                <Label htmlFor="current_stock">Current Stock</Label>
                                <Input
                                    id="current_stock"
                                    type="number"
                                    min="0"
                                    value={formData.current_stock}
                                    onChange={(e) => handleInputChange('current_stock', parseInt(e.target.value) || 0)}
                                    placeholder="0"
                                    className={errors.current_stock ? 'border-red-500' : ''}
                                />
                                {errors.current_stock && (
                                    <p className="text-sm text-red-500">{errors.current_stock[0]}</p>
                                )}
                            </div>

                            <div className="space-y-2">
                                <Label htmlFor="low_stock_threshold">Low Stock Threshold</Label>
                                <Input
                                    id="low_stock_threshold"
                                    type="number"
                                    min="0"
                                    value={formData.low_stock_threshold}
                                    onChange={(e) => handleInputChange('low_stock_threshold', parseInt(e.target.value) || 0)}
                                    placeholder="5"
                                    className={errors.low_stock_threshold ? 'border-red-500' : ''}
                                />
                                {errors.low_stock_threshold && (
                                    <p className="text-sm text-red-500">{errors.low_stock_threshold[0]}</p>
                                )}
                                <p className="text-xs text-muted-foreground">
                                    Alert when stock falls to or below this level
                                </p>
                            </div>
                        </div>

                        {/* Stock Status */}
                        {formData.current_stock <= formData.low_stock_threshold && formData.low_stock_threshold > 0 && (
                            <Alert variant="destructive">
                                <AlertCircle className="h-4 w-4" />
                                <AlertDescription>
                                    This bottle will be marked as low stock with the current settings.
                                </AlertDescription>
                            </Alert>
                        )}
                    </div>

                    {/* Form Actions */}
                    <div className="flex justify-end gap-2 pt-4 border-t">
                        <Button type="button" variant="outline" onClick={onClose} disabled={loading}>
                            Cancel
                        </Button>
                        <Button type="submit" disabled={loading}>
                            {loading ? (
                                <>
                                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                                    {bottle ? 'Updating...' : 'Creating...'}
                                </>
                            ) : (
                                bottle ? 'Update Bottle' : 'Create Bottle'
                            )}
                        </Button>
                    </div>
                </form>
            </DialogContent>
        </Dialog>
    );
}