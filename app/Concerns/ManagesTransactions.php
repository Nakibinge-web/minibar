<?php

namespace App\Concerns;

use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Log;
use Throwable;

trait ManagesTransactions
{
    /**
     * Execute a callback within a database transaction with retry logic
     *
     * @param callable $callback
     * @param int $maxRetries
     * @return mixed
     * @throws Throwable
     */
    protected function executeInTransaction(callable $callback, int $maxRetries = 3)
    {
        $attempts = 0;
        $lastException = null;

        while ($attempts < $maxRetries) {
            try {
                return DB::transaction($callback);
            } catch (Throwable $e) {
                $attempts++;
                $lastException = $e;

                // Check if this is a deadlock or lock timeout error
                if ($this->isDeadlockException($e) && $attempts < $maxRetries) {
                    // Log the retry attempt
                    Log::warning("Transaction deadlock detected, retrying (attempt {$attempts}/{$maxRetries})", [
                        'exception' => get_class($e),
                        'message' => $e->getMessage(),
                    ]);

                    // Wait before retrying (exponential backoff)
                    usleep(100000 * $attempts); // 100ms, 200ms, 300ms
                    continue;
                }

                // If it's not a deadlock or we've exhausted retries, throw the exception
                throw $e;
            }
        }

        // This should never be reached, but just in case
        throw $lastException;
    }

    /**
     * Check if an exception is a deadlock or lock timeout
     *
     * @param Throwable $e
     * @return bool
     */
    protected function isDeadlockException(Throwable $e): bool
    {
        $message = $e->getMessage();
        
        // MySQL deadlock error codes
        if (str_contains($message, 'Deadlock found') || 
            str_contains($message, '1213') ||
            str_contains($message, 'Lock wait timeout') ||
            str_contains($message, '1205')) {
            return true;
        }

        // SQLite busy/locked errors
        if (str_contains($message, 'database is locked') ||
            str_contains($message, 'SQLITE_BUSY')) {
            return true;
        }

        return false;
    }

    /**
     * Execute a callback with a pessimistic lock on a model
     *
     * @param string $modelClass
     * @param mixed $id
     * @param callable $callback
     * @return mixed
     * @throws Throwable
     */
    protected function executeWithLock(string $modelClass, $id, callable $callback)
    {
        return DB::transaction(function () use ($modelClass, $id, $callback) {
            // Lock the record for update
            $model = $modelClass::lockForUpdate()->findOrFail($id);
            
            // Execute the callback with the locked model
            return $callback($model);
        });
    }

    /**
     * Execute multiple operations in a single transaction
     *
     * @param array $operations Array of callables
     * @return array Results from each operation
     * @throws Throwable
     */
    protected function executeBatch(array $operations): array
    {
        return DB::transaction(function () use ($operations) {
            $results = [];
            
            foreach ($operations as $key => $operation) {
                if (!is_callable($operation)) {
                    throw new \InvalidArgumentException("Operation at index {$key} is not callable");
                }
                
                $results[$key] = $operation();
            }
            
            return $results;
        });
    }
}
