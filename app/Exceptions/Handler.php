<?php

namespace App\Exceptions;

use Illuminate\Foundation\Exceptions\Handler as ExceptionHandler;
use Illuminate\Validation\ValidationException;
use Illuminate\Database\Eloquent\ModelNotFoundException;
use Illuminate\Auth\AuthenticationException;
use Illuminate\Auth\Access\AuthorizationException;
use Symfony\Component\HttpKernel\Exception\NotFoundHttpException;
use Symfony\Component\HttpKernel\Exception\HttpException;
use Illuminate\Database\QueryException;
use Throwable;
use Illuminate\Support\Facades\Log;

class Handler extends ExceptionHandler
{
    /**
     * A list of exception types with their corresponding custom log levels.
     *
     * @var array<class-string<\Throwable>, \Psr\Log\LogLevel::*>
     */
    protected $levels = [
        //
    ];

    /**
     * A list of the exception types that are not reported.
     *
     * @var array<int, class-string<\Throwable>>
     */
    protected $dontReport = [
        ValidationException::class,
        AuthenticationException::class,
        AuthorizationException::class,
    ];

    /**
     * A list of the inputs that are never flashed to the session on validation exceptions.
     *
     * @var array<int, string>
     */
    protected $dontFlash = [
        'current_password',
        'password',
        'password_confirmation',
    ];

    /**
     * Register the exception handling callbacks for the application.
     */
    public function register(): void
    {
        $this->reportable(function (Throwable $e) {
            // Log all exceptions with context
            if ($this->shouldReport($e)) {
                Log::error($e->getMessage(), [
                    'exception' => get_class($e),
                    'file' => $e->getFile(),
                    'line' => $e->getLine(),
                    'trace' => $e->getTraceAsString(),
                    'url' => request()->fullUrl(),
                    'method' => request()->method(),
                    'ip' => request()->ip(),
                    'user_id' => auth()->id(),
                ]);
            }
        });

        // Handle custom exceptions
        $this->renderable(function (InsufficientStockException $e, $request) {
            return $e->render();
        });

        $this->renderable(function (DuplicateBottleException $e, $request) {
            return $e->render();
        });

        $this->renderable(function (InvalidPriceException $e, $request) {
            return $e->render();
        });

        $this->renderable(function (StockOperationException $e, $request) {
            return $e->render();
        });

        $this->renderable(function (TransactionException $e, $request) {
            return $e->render();
        });

        $this->renderable(function (ConcurrencyException $e, $request) {
            return $e->render();
        });

        // Handle validation exceptions
        $this->renderable(function (ValidationException $e, $request) {
            if ($request->expectsJson()) {
                return response()->json([
                    'success' => false,
                    'message' => 'Validation failed',
                    'errors' => $e->errors(),
                    'code' => 'VALIDATION_ERROR'
                ], 422);
            }
        });

        // Handle model not found exceptions
        $this->renderable(function (ModelNotFoundException $e, $request) {
            if ($request->expectsJson()) {
                $model = class_basename($e->getModel());
                return response()->json([
                    'success' => false,
                    'message' => "{$model} not found",
                    'code' => 'RESOURCE_NOT_FOUND'
                ], 404);
            }
        });

        // Handle authentication exceptions
        $this->renderable(function (AuthenticationException $e, $request) {
            if ($request->expectsJson()) {
                return response()->json([
                    'success' => false,
                    'message' => 'Unauthenticated',
                    'code' => 'UNAUTHENTICATED'
                ], 401);
            }
        });

        // Handle authorization exceptions
        $this->renderable(function (AuthorizationException $e, $request) {
            if ($request->expectsJson()) {
                return response()->json([
                    'success' => false,
                    'message' => 'Unauthorized action',
                    'code' => 'UNAUTHORIZED'
                ], 403);
            }
        });

        // Handle database query exceptions
        $this->renderable(function (QueryException $e, $request) {
            if ($request->expectsJson()) {
                Log::error('Database query error', [
                    'message' => $e->getMessage(),
                    'sql' => $e->getSql() ?? 'N/A',
                    'bindings' => $e->getBindings() ?? [],
                ]);

                // Check for specific database errors
                $errorCode = $e->errorInfo[1] ?? null;
                
                // Foreign key constraint violation
                if ($errorCode === 1451 || $errorCode === 1452) {
                    return response()->json([
                        'success' => false,
                        'message' => 'Cannot perform this operation due to related records',
                        'code' => 'CONSTRAINT_VIOLATION'
                    ], 422);
                }

                // Unique constraint violation
                if ($errorCode === 1062 || str_contains($e->getMessage(), 'UNIQUE constraint failed')) {
                    return response()->json([
                        'success' => false,
                        'message' => 'A record with this information already exists',
                        'code' => 'DUPLICATE_ENTRY'
                    ], 409);
                }

                return response()->json([
                    'success' => false,
                    'message' => 'A database error occurred',
                    'code' => 'DATABASE_ERROR'
                ], 500);
            }
        });

        // Handle generic HTTP exceptions
        $this->renderable(function (HttpException $e, $request) {
            if ($request->expectsJson()) {
                return response()->json([
                    'success' => false,
                    'message' => $e->getMessage() ?: 'An error occurred',
                    'code' => 'HTTP_ERROR'
                ], $e->getStatusCode());
            }
        });

        // Handle all other exceptions
        $this->renderable(function (Throwable $e, $request) {
            if ($request->expectsJson() && !($e instanceof HttpException)) {
                Log::error('Unhandled exception', [
                    'exception' => get_class($e),
                    'message' => $e->getMessage(),
                    'file' => $e->getFile(),
                    'line' => $e->getLine(),
                ]);

                $message = config('app.debug') 
                    ? $e->getMessage() 
                    : 'An unexpected error occurred';

                return response()->json([
                    'success' => false,
                    'message' => $message,
                    'code' => 'INTERNAL_ERROR'
                ], 500);
            }
        });
    }
}
