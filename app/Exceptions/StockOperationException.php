<?php

namespace App\Exceptions;

use Exception;

class StockOperationException extends Exception
{
    protected $operation;
    protected $bottleId;
    protected $details;

    public function __construct(string $operation, int $bottleId, string $message, array $details = [])
    {
        $this->operation = $operation;
        $this->bottleId = $bottleId;
        $this->details = $details;

        parent::__construct($message);
    }

    public function render()
    {
        return response()->json([
            'success' => false,
            'message' => $this->getMessage(),
            'code' => 'STOCK_OPERATION_FAILED',
            'data' => [
                'operation' => $this->operation,
                'bottle_id' => $this->bottleId,
                'details' => $this->details,
            ]
        ], 422);
    }
}
