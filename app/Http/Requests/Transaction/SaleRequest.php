<?php

namespace App\Http\Requests\Transaction;

use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class SaleRequest extends FormRequest
{
    /**
     * Determine if the user is authorized to make this request.
     */
    public function authorize(): bool
    {
        return true; // Authorization handled by middleware
    }

    /**
     * Get the validation rules that apply to the request.
     *
     * @return array<string, \Illuminate\Contracts\Validation\ValidationRule|array<mixed>|string>
     */
    public function rules(): array
    {
        return [
            'items' => [
                'required',
                'array',
                'min:1',
                'max:50', // Maximum 50 items per transaction
            ],
            'items.*.bottle_id' => [
                'required',
                'integer',
                'min:1',
                Rule::exists('bottles', 'id'),
            ],
            'items.*.quantity' => [
                'required',
                'integer',
                'min:1',
                'max:1000',
            ],
            'transaction_date' => [
                'nullable',
                'date',
                'before_or_equal:now',
            ],
            'discount_amount' => [
                'nullable',
                'numeric',
                'min:0',
            ],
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
            'items.required' => 'Please add at least one item to the sale.',
            'items.min' => 'Please add at least one item to the sale.',
            'items.max' => 'Cannot process more than 50 items in a single transaction.',
            'items.*.bottle_id.required' => 'Please select a bottle for each item.',
            'items.*.bottle_id.exists' => 'One or more selected bottles do not exist.',
            'items.*.quantity.required' => 'Please specify the quantity for each item.',
            'items.*.quantity.min' => 'Quantity must be at least 1.',
            'items.*.quantity.max' => 'Quantity cannot exceed 1000.',
            'transaction_date.date' => 'Please provide a valid date.',
            'transaction_date.before_or_equal' => 'Transaction date cannot be in the future.',
            'discount_amount.numeric' => 'Discount must be a number.',
            'discount_amount.min' => 'Discount cannot be negative.',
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
            'items' => 'sale items',
            'items.*.bottle_id' => 'bottle',
            'items.*.quantity' => 'quantity',
            'transaction_date' => 'transaction date',
        ];
    }
}