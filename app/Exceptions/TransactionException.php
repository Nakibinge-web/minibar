<?php

namespace App\Exceptions;

use Exception;

class TransactionException extends Exception
{
    protected $transactionData;
    protected $errorCode;

    public function __construct(string $message, array $transactionData = [], string $errorCode = 'TRANSACTION_FAILED')
    {
        $this->transactionData = $transactionData;
        $this->errorCode = $errorCode;

        parent::__construct($message);
    }

    public function render()
    {
        return response()->json([
            'success' => false,
            'message' => $this->getMessage(),
            'code' => $this->errorCode,
            'data' => $this->transactionData
        ], 422);
    }
}
