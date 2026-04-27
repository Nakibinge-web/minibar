<?php

namespace App\Exceptions;

use Exception;

class InsufficientStockException extends Exception
{
    protected $bottleId;
    protected $requestedQuantity;
    protected $availableStock;

    public function __construct(int $bottleId, int $requestedQuantity, int $availableStock)
    {
        $this->bottleId = $bottleId;
        $this->requestedQuantity = $requestedQuantity;
        $this->availableStock = $availableStock;

        parent::__construct(
            "Insufficient stock for bottle ID {$bottleId}. Requested: {$requestedQuantity}, Available: {$availableStock}"
        );
    }

    public function getBottleId(): int
    {
        return $this->bottleId;
    }

    public function getRequestedQuantity(): int
    {
        return $this->requestedQuantity;
    }

    public function getAvailableStock(): int
    {
        return $this->availableStock;
    }

    public function render()
    {
        return response()->json([
            'success' => false,
            'message' => 'Insufficient stock available',
            'errors' => [
                'quantity' => [
                    "Only {$this->availableStock} units available, but {$this->requestedQuantity} requested"
                ]
            ],
            'code' => 'INSUFFICIENT_STOCK',
            'data' => [
                'bottle_id' => $this->bottleId,
                'requested' => $this->requestedQuantity,
                'available' => $this->availableStock,
            ]
        ], 422);
    }
}
