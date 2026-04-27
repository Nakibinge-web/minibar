<?php

namespace App\Http\Requests\Inventory;

use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Contracts\Validation\ValidationRule;

class BottleUpdateRequest extends FormRequest
{
    /**
     * Determine if the user is authorized to make this request.
     */
    public function authorize(): bool
    {
        return true; // Authorization will be handled by middleware
    }

    /**
     * Get the validation rules that apply to the request.
     *
     * @return array<string, ValidationRule|array<mixed>|string>
     */
    public function rules(): array
    {
        return [
            'name' => ['sometimes', 'required', 'string', 'max:255'],
            'type' => ['sometimes', 'required', 'string', 'max:100'],
            'size' => ['sometimes', 'required', 'string', 'max:50'],
            'purchase_price' => ['sometimes', 'required', 'numeric', 'min:0', 'decimal:0,2'],
            'selling_price' => ['sometimes', 'required', 'numeric', 'min:0', 'decimal:0,2'],
            'current_stock' => ['sometimes', 'required', 'integer', 'min:0'],
            'low_stock_threshold' => ['sometimes', 'required', 'integer', 'min:0'],
        ];
    }

    /**
     * Get custom messages for validator errors.
     *
     * @return array<string, string>
     */
    public function messages(): array
    {
        return [
            'name.required' => 'The bottle name is required.',
            'name.max' => 'The bottle name may not be greater than 255 characters.',
            'type.required' => 'The bottle type is required.',
            'type.max' => 'The bottle type may not be greater than 100 characters.',
            'size.required' => 'The bottle size is required.',
            'size.max' => 'The bottle size may not be greater than 50 characters.',
            'purchase_price.required' => 'The purchase price is required.',
            'purchase_price.numeric' => 'The purchase price must be a valid number.',
            'purchase_price.min' => 'The purchase price must be at least 0.',
            'purchase_price.decimal' => 'The purchase price must have at most 2 decimal places.',
            'selling_price.required' => 'The selling price is required.',
            'selling_price.numeric' => 'The selling price must be a valid number.',
            'selling_price.min' => 'The selling price must be at least 0.',
            'selling_price.decimal' => 'The selling price must have at most 2 decimal places.',
            'current_stock.required' => 'The current stock is required.',
            'current_stock.integer' => 'The current stock must be at least 0.',
            'current_stock.min' => 'The current stock must be at least 0.',
            'low_stock_threshold.required' => 'The low stock threshold is required.',
            'low_stock_threshold.integer' => 'The low stock threshold must be a whole number.',
            'low_stock_threshold.min' => 'The low stock threshold must be at least 0.',
        ];
    }

    /**
     * Get custom attributes for validator errors.
     *
     * @return array<string, string>
     */
    public function attributes(): array
    {
        return [
            'name' => 'bottle name',
            'type' => 'bottle type',
            'size' => 'bottle size',
            'purchase_price' => 'purchase price',
            'selling_price' => 'selling price',
            'current_stock' => 'current stock',
            'low_stock_threshold' => 'low stock threshold',
        ];
    }
}