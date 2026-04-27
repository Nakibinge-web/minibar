# Currency Change: USD to UGX

## Overview
All currency formatting across the application has been changed from USD (United States Dollar) to UGX (Ugandan Shilling).

## Changes Made

### Currency Format Settings
- **Locale**: Changed from `en-US` to `en-UG`
- **Currency Code**: Changed from `USD` to `UGX`
- **Decimal Places**: Set to 0 (UGX typically doesn't use decimal places)
- **Format**: `minimumFractionDigits: 0, maximumFractionDigits: 0`

### Files Updated

#### Frontend Pages
1. **resources/js/pages/Dashboard/Index.tsx**
   - Updated `formatCurrency` function

2. **resources/js/pages/inventory/index.tsx**
   - Updated `formatCurrency` function
   - Changed fallback from `$0.00` to `UGX 0`

3. **resources/js/pages/inventory/show.tsx**
   - Updated `formatCurrency` function

4. **resources/js/pages/sales/index.tsx**
   - Updated `formatCurrency` function

5. **resources/js/pages/stock/index.tsx**
   - Updated `formatCurrency` function

6. **resources/js/pages/stock/show.tsx**
   - Updated `formatCurrency` function

7. **resources/js/pages/reports/index.tsx**
   - Updated `formatCurrency` function

#### Frontend Components
8. **resources/js/components/analytics/performance-metrics.tsx**
   - Updated both `formatValue` functions (2 occurrences)

9. **resources/js/components/analytics/trend-chart.tsx**
   - Updated currency formatter in chart configuration

10. **resources/js/components/analytics/top-performers.tsx**
    - Updated currency formatter

## Currency Display Examples

### Before (USD)
- $1,234.56
- $0.00
- $50.00

### After (UGX)
- UGX 1,235 (rounded, no decimals)
- UGX 0
- UGX 50

## Technical Details

### Format Function
```typescript
const formatCurrency = (amount: number) => {
    return new Intl.NumberFormat('en-UG', {
        style: 'currency',
        currency: 'UGX',
        minimumFractionDigits: 0,
        maximumFractionDigits: 0
    }).format(amount);
};
```

### Why No Decimals?
Ugandan Shillings are typically displayed without decimal places as the smallest denomination in common use is 1 UGX. This makes the display cleaner and more appropriate for the local context.

## Testing Recommendations

1. **Dashboard**: Check all revenue, profit, and transaction value displays
2. **Inventory**: Verify purchase prices and selling prices
3. **Sales**: Confirm cart totals and transaction amounts
4. **Reports**: Review all financial charts and summaries
5. **Stock Management**: Check stock value calculations
6. **Analytics**: Verify trend charts and performance metrics

## Notes

- All currency values in the database remain as decimal numbers
- Only the display format has changed
- Calculations and data integrity are unaffected
- The change is purely cosmetic/localization
