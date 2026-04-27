<?php

namespace App\Http\Requests\Alert;

use Illuminate\Foundation\Http\FormRequest;

class ThresholdUpdateRequest extends FormRequest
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
            'threshold' => [
                'required',
                'integer',
                'min:0',
                'max:1000',
            ],
        ];
    }

    /**
     * Get custom messages for validator errors.
     */
    public function messages(): array
    {
        return [
            'threshold.required' => 'The threshold value is required.',
            'threshold.integer' => 'The threshold must be a whole number.',
            'threshold.min' => 'The threshold cannot be negative.',
            'threshold.max' => 'The threshold cannot exceed 1000 units.',
        ];
    }

    /**
     * Get custom attributes for validator errors.
     */
    public function attributes(): array
    {
        return [
            'threshold' => 'low stock threshold',
        ];
    }
}