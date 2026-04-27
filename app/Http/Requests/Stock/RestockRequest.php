<?php

namespace App\Http\Requests\Stock;

use Illuminate\Foundation\Http\FormRequest;

class RestockRequest extends FormRequest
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
            'quantity' => 'required|integer|min:1',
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
            'quantity.required' => 'Please specify the restock quantity.',
            'quantity.integer' => 'Quantity must be a whole number.',
            'quantity.min' => 'Restock quantity must be at least 1.',
            'notes.max' => 'Notes cannot exceed 1000 characters.'
        ];
    }
}