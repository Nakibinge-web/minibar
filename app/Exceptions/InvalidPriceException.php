<?php

namespace App\Exceptions;

use Exception;

class InvalidPriceException extends Exception
{
    protected $field;
    protected $value;

    public function __construct(string $field, $value)
    {
        $this->field = $field;
        $this->value = $value;

        parent::__construct(
            "Invalid price for {$field}: {$value}. Prices must be positive numbers."
        );
    }

    public function getField(): string
    {
        return $this->field;
    }

    public function getValue()
    {
        return $this->value;
    }

    public function render()
    {
        return response()->json([
            'success' => false,
            'message' => 'Invalid price provided',
            'errors' => [
                $this->field => [
                    "Price must be a positive number, got: {$this->value}"
                ]
            ],
            'code' => 'INVALID_PRICE'
        ], 422);
    }
}
