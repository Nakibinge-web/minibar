<?php

namespace App\Exceptions;

use Exception;

class DuplicateBottleException extends Exception
{
    protected $bottleName;
    protected $bottleType;
    protected $bottleSize;

    public function __construct(string $bottleName, string $bottleType, string $bottleSize)
    {
        $this->bottleName = $bottleName;
        $this->bottleType = $bottleType;
        $this->bottleSize = $bottleSize;

        parent::__construct(
            "A bottle with name '{$bottleName}', type '{$bottleType}', and size '{$bottleSize}' already exists"
        );
    }

    public function render()
    {
        return response()->json([
            'success' => false,
            'message' => 'Duplicate bottle entry',
            'errors' => [
                'name' => [
                    "A bottle with this name, type, and size combination already exists"
                ]
            ],
            'code' => 'DUPLICATE_BOTTLE',
            'data' => [
                'name' => $this->bottleName,
                'type' => $this->bottleType,
                'size' => $this->bottleSize,
            ]
        ], 409);
    }
}
