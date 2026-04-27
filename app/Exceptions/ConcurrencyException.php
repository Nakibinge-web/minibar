<?php

namespace App\Exceptions;

use Exception;

class ConcurrencyException extends Exception
{
    protected $modelClass;
    protected $modelId;
    protected $expectedVersion;
    protected $actualVersion;

    public function __construct(string $modelClass, $modelId, int $expectedVersion, int $actualVersion)
    {
        $this->modelClass = $modelClass;
        $this->modelId = $modelId;
        $this->expectedVersion = $expectedVersion;
        $this->actualVersion = $actualVersion;

        $modelName = class_basename($modelClass);
        parent::__construct(
            "Concurrent modification detected for {$modelName} #{$modelId}. Expected version {$expectedVersion}, but found {$actualVersion}"
        );
    }

    public function getModelClass(): string
    {
        return $this->modelClass;
    }

    public function getModelId()
    {
        return $this->modelId;
    }

    public function getExpectedVersion(): int
    {
        return $this->expectedVersion;
    }

    public function getActualVersion(): int
    {
        return $this->actualVersion;
    }

    public function render()
    {
        return response()->json([
            'success' => false,
            'message' => 'The record has been modified by another user. Please refresh and try again.',
            'code' => 'CONCURRENCY_CONFLICT',
            'data' => [
                'model' => class_basename($this->modelClass),
                'id' => $this->modelId,
                'expected_version' => $this->expectedVersion,
                'actual_version' => $this->actualVersion,
            ]
        ], 409);
    }
}
