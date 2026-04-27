# Concurrency Protection and Data Integrity

This document describes the concurrency protection mechanisms implemented in the Bar Management System to ensure data integrity under concurrent access.

## Overview

The system implements multiple layers of concurrency protection:

1. **Optimistic Locking** - Version-based conflict detection for bottle updates
2. **Pessimistic Locking** - Row-level locks for critical stock operations
3. **Database Transactions** - ACID guarantees for multi-step operations
4. **Retry Logic** - Automatic retry for transient failures like deadlocks

## Optimistic Locking

### How It Works

Optimistic locking uses a `version` column to detect concurrent modifications. When a record is updated:

1. The current version is checked against the expected version
2. If they match, the update proceeds and version is incremented
3. If they don't match, a `ConcurrencyException` is thrown

### Usage Example

```php
// Load bottle with current version
$bottle = Bottle::find($id);
$currentVersion = $bottle->version;

// Update with version check
try {
    $bottle->updateWithLock([
        'name' => 'New Name',
        'selling_price' => 45.00
    ], $currentVersion);
} catch (ConcurrencyException $e) {
    // Handle conflict - refresh and retry or notify user
    return response()->json([
        'error' => 'Record was modified by another user',
        'expected_version' => $e->getExpectedVersion(),
        'actual_version' => $e->getActualVersion()
    ], 409);
}
```

### API Integration

When updating bottles via API, include the `version` field:

```json
PUT /api/inventory/{id}
{
  "name": "Updated Name",
  "version": 5
}
```

If the version doesn't match, you'll receive a 409 Conflict response:

```json
{
  "success": false,
  "message": "The bottle has been modified by another user. Please refresh and try again.",
  "code": "CONCURRENCY_CONFLICT",
  "data": {
    "expected_version": 5,
    "actual_version": 7
  }
}
```

## Pessimistic Locking

### How It Works

Pessimistic locking uses database row locks (`SELECT ... FOR UPDATE`) to prevent concurrent access to critical data during transactions.

### Usage in Stock Operations

Stock movements use pessimistic locking to ensure atomic updates:

```php
DB::transaction(function () use ($bottleId, $quantity) {
    // Lock the bottle row for update
    $bottle = Bottle::lockForUpdate()->findOrFail($bottleId);
    
    // Perform stock calculation
    $newStock = $bottle->current_stock - $quantity;
    
    // Update stock
    $bottle->update(['current_stock' => $newStock]);
    
    // Record movement
    StockMovement::create([...]);
});
```

This ensures that:
- No other transaction can read or modify the bottle until this transaction completes
- Stock calculations are based on the most current data
- Race conditions are prevented

## Database Transactions

### Transaction Management Trait

The `ManagesTransactions` trait provides helper methods for transaction management:

```php
use ManagesTransactions;

// Execute with automatic retry on deadlock
$result = $this->executeInTransaction(function () {
    // Your transactional code here
}, $maxRetries = 3);

// Execute with pessimistic lock
$result = $this->executeWithLock(Bottle::class, $id, function ($bottle) {
    // Your code with locked model
});

// Execute multiple operations atomically
$results = $this->executeBatch([
    fn() => $this->operation1(),
    fn() => $this->operation2(),
    fn() => $this->operation3(),
]);
```

### Automatic Rollback

All database operations are wrapped in transactions that automatically rollback on failure:

```php
try {
    $transaction = $transactionService->recordSale($bottleId, $userId, $quantity);
} catch (InsufficientStockException $e) {
    // Transaction was rolled back automatically
    // No partial updates were committed
}
```

## Retry Logic

### Deadlock Handling

The system automatically retries operations that fail due to deadlocks:

```php
protected function executeInTransaction(callable $callback, int $maxRetries = 3)
{
    $attempts = 0;
    
    while ($attempts < $maxRetries) {
        try {
            return DB::transaction($callback);
        } catch (Throwable $e) {
            if ($this->isDeadlockException($e) && $attempts < $maxRetries) {
                // Wait with exponential backoff
                usleep(100000 * $attempts);
                $attempts++;
                continue;
            }
            throw $e;
        }
    }
}
```

### Supported Database Errors

The retry logic handles:
- MySQL deadlocks (error 1213)
- MySQL lock timeouts (error 1205)
- SQLite busy/locked errors

## Conflict Resolution Strategies

### For API Clients

When a concurrency conflict occurs:

1. **Refresh and Retry**: Fetch the latest version and retry the operation
2. **Merge Changes**: If possible, merge user changes with latest data
3. **User Decision**: Present both versions and let user choose

Example client-side handling:

```javascript
async function updateBottle(id, data) {
  try {
    const response = await api.put(`/inventory/${id}`, data);
    return response.data;
  } catch (error) {
    if (error.response?.status === 409) {
      // Conflict detected
      const latest = await api.get(`/inventory/${id}`);
      
      // Option 1: Retry with latest version
      return updateBottle(id, { ...data, version: latest.data.version });
      
      // Option 2: Show conflict resolution UI
      // showConflictDialog(data, latest.data);
    }
    throw error;
  }
}
```

### For Background Jobs

Background jobs should:
1. Always fetch fresh data before operations
2. Use optimistic locking when updating
3. Implement retry logic with exponential backoff
4. Log conflicts for monitoring

## Best Practices

### DO

✅ Always include version when updating bottles via API
✅ Use database transactions for multi-step operations
✅ Handle `ConcurrencyException` gracefully
✅ Refresh data after conflict resolution
✅ Use pessimistic locking for critical stock operations
✅ Log concurrency conflicts for monitoring

### DON'T

❌ Don't bypass version checks for "quick" updates
❌ Don't ignore concurrency exceptions
❌ Don't perform stock operations outside transactions
❌ Don't assume data hasn't changed since last read
❌ Don't use long-running transactions (increases deadlock risk)

## Monitoring

### Metrics to Track

- Concurrency exception frequency
- Deadlock retry attempts
- Transaction rollback rate
- Average transaction duration

### Logging

Concurrency events are logged automatically:

```php
// Deadlock retries
Log::warning("Transaction deadlock detected, retrying", [
    'attempt' => $attempts,
    'max_retries' => $maxRetries
]);

// Concurrency conflicts
Log::info("Concurrency conflict detected", [
    'model' => $modelClass,
    'id' => $modelId,
    'expected_version' => $expectedVersion,
    'actual_version' => $actualVersion
]);
```

## Testing

### Running Concurrency Tests

```bash
php artisan test --filter=ConcurrencyProtectionTest
```

### Test Coverage

The test suite includes:
- Optimistic locking conflict detection
- Version increment verification
- Pessimistic locking behavior
- Transaction rollback scenarios
- Concurrent operation handling
- API-level conflict responses
- Retry logic verification

## Performance Considerations

### Optimistic vs Pessimistic Locking

**Optimistic Locking** (Bottles):
- ✅ Better performance under low contention
- ✅ No lock waiting
- ❌ Requires conflict resolution
- **Use for**: User-facing updates, infrequent modifications

**Pessimistic Locking** (Stock Operations):
- ✅ Guarantees consistency
- ✅ No conflict resolution needed
- ❌ Can cause lock waiting
- **Use for**: Critical operations, high contention scenarios

### Reducing Deadlocks

1. **Keep transactions short** - Minimize time holding locks
2. **Consistent lock order** - Always lock resources in same order
3. **Use appropriate isolation level** - Default READ COMMITTED is usually sufficient
4. **Batch operations** - Group related updates to reduce transaction count

## Troubleshooting

### Common Issues

**Issue**: Frequent concurrency conflicts
- **Cause**: High concurrent access to same records
- **Solution**: Consider pessimistic locking or queue-based updates

**Issue**: Deadlocks occurring frequently
- **Cause**: Long transactions or inconsistent lock ordering
- **Solution**: Reduce transaction scope, ensure consistent lock order

**Issue**: Version mismatches in API
- **Cause**: Client not sending version or using stale data
- **Solution**: Ensure client refreshes data before updates

## References

- Laravel Database Transactions: https://laravel.com/docs/database#database-transactions
- Optimistic Locking Pattern: https://martinfowler.com/eaaCatalog/optimisticOfflineLock.html
- Pessimistic Locking Pattern: https://martinfowler.com/eaaCatalog/pessimisticOfflineLock.html
