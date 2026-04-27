<?php

namespace App\Concerns;

use Illuminate\Database\Eloquent\Model;
use App\Exceptions\ConcurrencyException;

trait HasOptimisticLocking
{
    /**
     * Boot the optimistic locking trait for a model.
     */
    public static function bootHasOptimisticLocking(): void
    {
        static::updating(function (Model $model) {
            if (!$model->isDirty('version')) {
                $model->incrementVersion();
            }
        });
    }

    /**
     * Initialize the optimistic locking trait for an instance.
     */
    public function initializeHasOptimisticLocking(): void
    {
        if (!isset($this->casts['version'])) {
            $this->casts['version'] = 'integer';
        }
    }

    /**
     * Increment the version number
     */
    protected function incrementVersion(): void
    {
        $this->version = ($this->version ?? 0) + 1;
    }

    /**
     * Update the model with optimistic locking
     *
     * @param array $attributes
     * @param int $expectedVersion
     * @return bool
     * @throws ConcurrencyException
     */
    public function updateWithLock(array $attributes, int $expectedVersion): bool
    {
        // Refresh to get the latest version from database
        $this->refresh();
        
        // Get current version, defaulting to 0 if null
        $currentVersion = $this->version ?? 0;
        
        // Check if the current version matches the expected version
        if ($currentVersion !== $expectedVersion) {
            throw new ConcurrencyException(
                get_class($this),
                $this->getKey(),
                $expectedVersion,
                $currentVersion
            );
        }

        // Update attributes
        $this->fill($attributes);
        
        // Save with version check
        return $this->saveWithVersionCheck($expectedVersion);
    }

    /**
     * Save the model with version check
     *
     * @param int $expectedVersion
     * @return bool
     * @throws ConcurrencyException
     */
    protected function saveWithVersionCheck(int $expectedVersion): bool
    {
        $query = $this->newQueryWithoutScopes()
            ->where($this->getKeyName(), $this->getKey())
            ->where('version', $expectedVersion);

        // Increment version
        $this->incrementVersion();

        // Attempt to update with version check
        $updated = $query->update($this->getDirty());

        if ($updated === 0) {
            // Refresh to get current version
            $this->refresh();
            
            // Get current version, defaulting to 0 if null
            $currentVersion = $this->version ?? 0;
            
            throw new ConcurrencyException(
                get_class($this),
                $this->getKey(),
                $expectedVersion,
                $currentVersion
            );
        }

        // Sync the original attributes
        $this->syncOriginal();

        return true;
    }
}
