# Design Document: Bar Management System

## Overview

The Bar Management System is a comprehensive inventory and sales tracking solution built on Laravel with a React frontend using Inertia.js. The system follows modular architecture principles with clear separation of concerns between inventory management, sales tracking, and reporting modules. The design emphasizes scalability, performance, and maintainability while integrating seamlessly with existing authentication and user management systems.

## Architecture

### High-Level Architecture

The system follows a layered architecture pattern with the following components:

```mermaid
graph TB
    subgraph "Frontend Layer"
        A[React Components]
        B[Inertia.js Pages]
        C[Dashboard]
    end
    
    subgraph "Backend Layer"
        D[Controllers]
        E[Services]
        F[Repositories]
    end
    
    subgraph "Data Layer"
        G[Eloquent Models]
        H[Database Migrations]
        I[SQLite Database]
    end
    
    A --> B
    B --> D
    D --> E
    E --> F
    F --> G
    G --> I
```

### Modular Design

The system is organized into three core modules:

1. **Inventory Module**: Manages bottle catalog, stock levels, and low-stock alerts
2. **Sales Module**: Handles transaction recording, profit calculations, and sales tracking
3. **Reporting Module**: Generates analytics, reports, and dashboard metrics

Each module maintains clear boundaries and communicates through well-defined interfaces, following the Single Responsibility Principle and enabling independent development and testing.

## Components and Interfaces

### Backend Components

#### Controllers
- `InventoryController`: Handles bottle catalog CRUD operations and stock management
- `SalesController`: Manages transaction recording and sales operations
- `ReportController`: Generates reports and analytics data
- `DashboardController`: Provides dashboard metrics and real-time data

#### Services
- `InventoryService`: Business logic for inventory management and stock calculations
- `SalesService`: Transaction processing and profit calculation logic
- `ReportService`: Data aggregation and report generation logic
- `AlertService`: Low-stock alert generation and notification logic

#### Repositories
- `BottleRepository`: Data access layer for bottle catalog operations
- `TransactionRepository`: Data access layer for sales transaction operations
- `StockMovementRepository`: Data access layer for stock change tracking

### Frontend Components

#### React Components
- `BottleCatalog`: Displays and manages bottle inventory
- `SalesForm`: Records new sales transactions
- `Dashboard`: Shows key metrics and alerts
- `ReportViewer`: Displays various reports and analytics
- `StockAlerts`: Shows low-stock notifications

#### Inertia.js Pages
- `Inventory/Index`: Main inventory management page
- `Sales/Index`: Sales recording and history page
- `Reports/Index`: Reports and analytics page
- `Dashboard/Index`: Main dashboard page

## Data Models

### Database Schema

#### Bottles Table
```sql
CREATE TABLE bottles (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name VARCHAR(255) NOT NULL,
    type VARCHAR(100) NOT NULL,
    size VARCHAR(50) NOT NULL,
    purchase_price DECIMAL(8,2) NOT NULL,
    selling_price DECIMAL(8,2) NOT NULL,
    current_stock INTEGER DEFAULT 0,
    low_stock_threshold INTEGER DEFAULT 5,
    created_at TIMESTAMP,
    updated_at TIMESTAMP
);
```

#### Transactions Table
```sql
CREATE TABLE transactions (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    bottle_id INTEGER NOT NULL,
    user_id INTEGER NOT NULL,
    quantity INTEGER NOT NULL,
    unit_price DECIMAL(8,2) NOT NULL,
    total_amount DECIMAL(10,2) NOT NULL,
    profit_amount DECIMAL(10,2) NOT NULL,
    transaction_date TIMESTAMP NOT NULL,
    created_at TIMESTAMP,
    updated_at TIMESTAMP,
    FOREIGN KEY (bottle_id) REFERENCES bottles(id),
    FOREIGN KEY (user_id) REFERENCES users(id)
);
```

#### Stock Movements Table
```sql
CREATE TABLE stock_movements (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    bottle_id INTEGER NOT NULL,
    user_id INTEGER NOT NULL,
    movement_type ENUM('sale', 'restock', 'adjustment') NOT NULL,
    quantity_change INTEGER NOT NULL,
    previous_stock INTEGER NOT NULL,
    new_stock INTEGER NOT NULL,
    reference_id INTEGER NULL,
    notes TEXT NULL,
    created_at TIMESTAMP,
    FOREIGN KEY (bottle_id) REFERENCES bottles(id),
    FOREIGN KEY (user_id) REFERENCES users(id)
);
```

#### Low Stock Alerts Table
```sql
CREATE TABLE low_stock_alerts (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    bottle_id INTEGER NOT NULL,
    threshold_level INTEGER NOT NULL,
    current_stock INTEGER NOT NULL,
    alert_status ENUM('active', 'resolved') DEFAULT 'active',
    created_at TIMESTAMP,
    resolved_at TIMESTAMP NULL,
    FOREIGN KEY (bottle_id) REFERENCES bottles(id)
);
```

### Eloquent Models

#### Bottle Model
```php
class Bottle extends Model
{
    protected $fillable = [
        'name', 'type', 'size', 'purchase_price', 
        'selling_price', 'current_stock', 'low_stock_threshold'
    ];
    
    protected $casts = [
        'purchase_price' => 'decimal:2',
        'selling_price' => 'decimal:2',
        'current_stock' => 'integer',
        'low_stock_threshold' => 'integer'
    ];
    
    public function transactions()
    {
        return $this->hasMany(Transaction::class);
    }
    
    public function stockMovements()
    {
        return $this->hasMany(StockMovement::class);
    }
    
    public function lowStockAlerts()
    {
        return $this->hasMany(LowStockAlert::class);
    }
    
    public function getProfitMarginAttribute()
    {
        return $this->selling_price - $this->purchase_price;
    }
    
    public function isLowStock()
    {
        return $this->current_stock <= $this->low_stock_threshold;
    }
}
```

#### Transaction Model
```php
class Transaction extends Model
{
    protected $fillable = [
        'bottle_id', 'user_id', 'quantity', 'unit_price',
        'total_amount', 'profit_amount', 'transaction_date'
    ];
    
    protected $casts = [
        'quantity' => 'integer',
        'unit_price' => 'decimal:2',
        'total_amount' => 'decimal:2',
        'profit_amount' => 'decimal:2',
        'transaction_date' => 'datetime'
    ];
    
    public function bottle()
    {
        return $this->belongsTo(Bottle::class);
    }
    
    public function user()
    {
        return $this->belongsTo(User::class);
    }
}
```

#### StockMovement Model
```php
class StockMovement extends Model
{
    protected $fillable = [
        'bottle_id', 'user_id', 'movement_type', 'quantity_change',
        'previous_stock', 'new_stock', 'reference_id', 'notes'
    ];
    
    protected $casts = [
        'quantity_change' => 'integer',
        'previous_stock' => 'integer',
        'new_stock' => 'integer'
    ];
    
    public function bottle()
    {
        return $this->belongsTo(Bottle::class);
    }
    
    public function user()
    {
        return $this->belongsTo(User::class);
    }
}
```

## Error Handling

### Validation Strategy

The system implements comprehensive validation at multiple layers:

1. **Frontend Validation**: React form validation for immediate user feedback
2. **Backend Validation**: Laravel Form Requests for server-side validation
3. **Database Constraints**: Foreign key constraints and data integrity rules

### Error Response Format

All API responses follow a consistent error format:

```php
{
    "success": false,
    "message": "Validation failed",
    "errors": {
        "field_name": ["Error message"]
    },
    "code": "VALIDATION_ERROR"
}
```

### Exception Handling

Custom exception classes handle specific business logic errors:

- `InsufficientStockException`: Thrown when attempting to sell more than available stock
- `InvalidPriceException`: Thrown when prices are negative or invalid
- `DuplicateBottleException`: Thrown when attempting to create duplicate bottles

## Testing Strategy

### Dual Testing Approach

The system employs both unit testing and property-based testing for comprehensive coverage:

**Unit Tests**:
- Test specific examples and edge cases
- Validate error conditions and exception handling
- Test integration points between components
- Focus on concrete scenarios and business rules

**Property-Based Tests**:
- Verify universal properties across all inputs
- Test invariants and mathematical relationships
- Validate data consistency and integrity
- Run minimum 100 iterations per property test

### Testing Configuration

Property-based tests will use the appropriate testing library for PHP (such as Eris or similar) and will be tagged with references to design properties:

```php
/**
 * Feature: bar-management-system, Property 1: Stock consistency after transactions
 */
public function testStockConsistencyAfterTransactions()
{
    // Property-based test implementation
}
```

### Test Categories

1. **Model Tests**: Validate Eloquent model behavior and relationships
2. **Service Tests**: Test business logic and calculations
3. **Controller Tests**: Validate HTTP request/response handling
4. **Integration Tests**: Test complete workflows and data flow
5. **Feature Tests**: Test end-to-end user scenarios through Inertia.js

## Correctness Properties

*A property is a characteristic or behavior that should hold true across all valid executions of a system—essentially, a formal statement about what the system should do. Properties serve as the bridge between human-readable specifications and machine-verifiable correctness guarantees.*

### Property 1: Bottle Data Persistence
*For any* valid bottle with complete information (name, type, size, purchase price, selling price), storing it in the catalog should result in all fields being retrievable with identical values.
**Validates: Requirements 1.1, 1.2, 1.3**

### Property 2: Profit Margin Calculation
*For any* bottle with valid purchase and selling prices, the profit margin should always equal selling price minus purchase price.
**Validates: Requirements 1.5**

### Property 3: Input Validation Consistency
*For any* invalid bottle data (missing required fields, negative prices, empty names), the system should reject the input and return appropriate validation errors.
**Validates: Requirements 1.4, 8.1, 8.5**

### Property 4: Stock Movement Consistency
*For any* stock operation (sale, restock, adjustment), the new stock level should equal the previous stock level plus or minus the exact quantity changed.
**Validates: Requirements 2.2, 2.3**

### Property 5: Stock Audit Trail Completeness
*For any* stock level change, there should exist a corresponding stock movement record with accurate before/after quantities and timestamps.
**Validates: Requirements 2.4**

### Property 6: Stock Non-Negativity Constraint
*For any* attempted stock operation, the resulting stock level should never be negative, and operations that would cause negative stock should be rejected.
**Validates: Requirements 2.5**

### Property 7: Low Stock Alert Generation
*For any* bottle whose stock level falls at or below its configured threshold, an active low-stock alert should exist in the system.
**Validates: Requirements 3.1, 3.2**

### Property 8: Alert Resolution Consistency
*For any* bottle with an active low-stock alert, when stock is replenished above the threshold, the alert should be automatically resolved.
**Validates: Requirements 3.4**

### Property 9: Custom Threshold Persistence
*For any* bottle with a custom threshold setting, all future low-stock evaluations should use that custom threshold rather than the default.
**Validates: Requirements 3.3, 3.5**

### Property 10: Transaction Data Completeness
*For any* recorded sale transaction, it should contain all required fields (bottle ID, user ID, quantity, prices, timestamp) and calculated values (total amount, profit) should be mathematically correct.
**Validates: Requirements 4.1, 4.3, 5.1**

### Property 11: Stock Availability Validation
*For any* attempted sale transaction, it should only be permitted if sufficient stock exists, and should be rejected otherwise.
**Validates: Requirements 4.2**

### Property 12: Transaction Immutability
*For any* completed transaction, attempts to modify its data should be rejected, maintaining the integrity of historical records.
**Validates: Requirements 4.5**

### Property 13: Transaction Chronological Ordering
*For any* set of transactions, when retrieved for display, they should be ordered by transaction date in chronological sequence.
**Validates: Requirements 4.4**

### Property 14: Report Aggregation Accuracy
*For any* time period and set of transactions, the aggregated totals in reports (revenue, profit, transaction count) should equal the sum of individual transaction values within that period.
**Validates: Requirements 5.3, 6.1, 6.2, 6.3**

### Property 15: Historical Price Accuracy
*For any* transaction, the prices used in calculations should match the bottle's prices at the time of the transaction, not current prices.
**Validates: Requirements 5.5**

### Property 16: Date Range Filtering Precision
*For any* report filtered by date range, all included transactions should have transaction dates within the specified range, and no transactions within the range should be excluded.
**Validates: Requirements 6.3**

### Property 17: Top-Selling Analysis Accuracy
*For any* sales data set, the identified top-selling drinks should be those with the highest total quantities sold or revenue generated.
**Validates: Requirements 6.4**

### Property 18: Export Data Consistency
*For any* report exported to external formats (PDF, CSV, Excel), the exported data should match the original report data exactly.
**Validates: Requirements 6.5**

### Property 19: Dashboard Data Completeness
*For any* dashboard request, the response should include current stock levels, recent sales data, and profit summaries with accurate calculations.
**Validates: Requirements 7.1, 7.3**

### Property 20: Analytics Calculation Accuracy
*For any* trend analysis or performance metrics, the calculated values should accurately reflect the underlying transaction and stock data.
**Validates: Requirements 7.2**

### Property 21: User Preference Persistence
*For any* dashboard customization or layout preference, the settings should be saved and consistently applied in future sessions.
**Validates: Requirements 7.5**

### Property 22: Error Handling Consistency
*For any* system error or exception, appropriate error messages should be generated and errors should be logged without compromising data integrity.
**Validates: Requirements 8.2, 8.3**

### Property 23: Concurrency Safety
*For any* concurrent operations on the same data, the system should handle conflicts without data corruption or inconsistent states.
**Validates: Requirements 8.4**

### Property 24: Role-Based Access Control
*For any* user with a specific role (staff/manager), access to system features should be restricted according to their permission level, with unauthorized attempts being denied and logged.
**Validates: Requirements 9.1, 9.2, 9.3**

### Property 25: Permission Update Immediacy
*For any* user whose role is modified, the new permissions should take effect immediately for all subsequent operations.
**Validates: Requirements 9.4**

### Property 26: Authentication Integration Compatibility
*For any* authentication operation, the system should seamlessly integrate with existing user management systems without requiring separate login processes.
**Validates: Requirements 9.5**