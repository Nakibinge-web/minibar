# Multi-Bottle Sales Feature

## Overview
The sales system now supports recording multiple bottles in a single transaction. Users can add multiple bottles to a cart and complete the sale all at once.

## Changes Made

### Backend Changes

#### 1. Request Validation (`app/Http/Requests/Transaction/SaleRequest.php`)
- Changed from single bottle validation to array-based validation
- Now accepts `items` array with multiple `bottle_id` and `quantity` pairs
- Maximum 50 items per transaction
- Each item validated independently

**Request Format:**
```json
{
  "items": [
    {
      "bottle_id": 1,
      "quantity": 2
    },
    {
      "bottle_id": 5,
      "quantity": 1
    },
    {
      "bottle_id": 8,
      "quantity": 3
    }
  ],
  "transaction_date": "2026-02-28"
}
```

#### 2. Service Layer (`app/Services/TransactionService.php`)
- Added `recordBulkSale()` method to handle multiple bottles
- Validates all bottles and stock availability before processing
- Uses database transactions to ensure atomicity
- Creates individual transaction records for each bottle
- Records stock movements for each item

#### 3. Controller (`app/Http/Controllers/SalesController.php`)
- Updated `store()` method to use `recordBulkSale()`
- Returns appropriate success message based on number of items
- Maintains backward compatibility with error handling

### Frontend Changes

#### Sales Page (`resources/js/pages/sales/index.tsx`)
Complete redesign with shopping cart functionality:

**New Features:**
1. **Shopping Cart System**
   - Add multiple bottles to cart before checkout
   - Adjust quantities for each item
   - Remove items from cart
   - Clear entire cart
   - Real-time cart total calculation

2. **Enhanced UI Components**
   - Cart summary showing total items and amount
   - Individual item quantity controls (+ / - buttons)
   - Visual feedback for selected bottles
   - Cart item count in stats

3. **Improved User Experience**
   - Select bottle → Set quantity → Add to cart
   - Review all items before completing sale
   - Edit quantities in cart
   - Single transaction for all items

## Usage Example

### Recording a Multi-Bottle Sale

1. **Select First Bottle**
   - Click on "Bell" from the bottle list
   - Set quantity to 2
   - Click "Add to Cart"

2. **Select Second Bottle**
   - Click on "Hennessy" from the bottle list
   - Set quantity to 1
   - Click "Add to Cart"

3. **Select Third Bottle**
   - Click on "Bacardi" from the bottle list
   - Set quantity to 3
   - Click "Add to Cart"

4. **Review Cart**
   - See all 3 items in the cart
   - Adjust quantities if needed
   - View total amount

5. **Complete Sale**
   - Set transaction date (optional)
   - Click "Complete Sale"
   - All 3 transactions recorded atomically

## API Response

**Success Response:**
```json
{
  "success": true,
  "message": "3 sales recorded successfully",
  "data": [
    {
      "id": 101,
      "bottle_id": 1,
      "quantity": 2,
      "total_amount": 50.00,
      "profit_amount": 10.00,
      "bottle": { ... },
      "user": { ... }
    },
    {
      "id": 102,
      "bottle_id": 5,
      "quantity": 1,
      "total_amount": 75.00,
      "profit_amount": 15.00,
      "bottle": { ... },
      "user": { ... }
    },
    {
      "id": 103,
      "bottle_id": 8,
      "quantity": 3,
      "total_amount": 120.00,
      "profit_amount": 30.00,
      "bottle": { ... },
      "user": { ... }
    }
  ]
}
```

## Benefits

1. **Efficiency**: Record multiple sales at once instead of one-by-one
2. **Accuracy**: All items processed in a single database transaction
3. **User Experience**: Natural shopping cart workflow
4. **Data Integrity**: Atomic operations ensure consistency
5. **Flexibility**: Can still record single-bottle sales

## Technical Details

### Database Transactions
All items in a cart are processed within a single database transaction. If any item fails (e.g., insufficient stock), the entire transaction is rolled back.

### Stock Validation
Stock availability is validated for all items before processing. This prevents partial sales where some items succeed and others fail.

### Error Handling
- Insufficient stock errors show which bottle caused the issue
- Validation errors are specific to each item
- General errors provide clear feedback

## Backward Compatibility

The system maintains backward compatibility:
- Single-item sales still work (just add one item to cart)
- All existing API endpoints remain functional
- Transaction history displays correctly for both single and multi-item sales
