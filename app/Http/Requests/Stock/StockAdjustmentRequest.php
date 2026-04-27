<?php

namespace App\Http\Requests\Stock;

use Illuminate\Foundation\Http\FormRequest;

class StockAdjustmentRequest extends FormRequest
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
     */
    public function rules(): array
    {
        return [
            'bottle_id' => 'required|exists:bottles,id',
            'quantity_change' => 'required|integer|not_in:0',
            'notes' => 'nullable|string|max:1000'
        ];
    }

    /**
     * Get custom messages for validator errors.
     */
    public function messages(): array
    {
        return [
            'bottle_id.required' => 'Please select a bottle.',
            'bottle_id.exists' => 'The selected bottle does not exist.',
            'quantity_change.required' => 'Please specify the quantity change.',
            'quantity_change.integer' => 'Quantity change must be a whole number.',
            'quantity_change.not_in' => 'Quantity change cannot be zero.',
            'notes.max' => 'Notes cannot exceed 1000 characters.'
        ];
    }
}