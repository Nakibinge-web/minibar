<?php

namespace App\Http\Requests\Alert;

use Illuminate\Foundation\Http\FormRequest;

class BulkThresholdUpdateRequest extends FormRequest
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
            'thresholds' => [
                'required',
                'array',
                'min:1',
                'max:100', // Limit bulk updates to prevent performance issues
            ],
            'thresholds.*.bottle_id' => [
                'required',
                'integer',
                'exists:bottles,id',
            ],
            'thresholds.*.threshold' => [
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
            'thresholds.required' => 'At least one threshold update is required.',
            'thresholds.array' => 'Thresholds must be provided as an array.',
            'thresholds.min' => 'At least one threshold update is required.',
            'thresholds.max' => 'Cannot update more than 100 thresholds at once.',
            'thresholds.*.bottle_id.required' => 'Each threshold update must include a bottle ID.',
            'thresholds.*.bottle_id.exists' => 'One or more bottle IDs do not exist.',
            'thresholds.*.threshold.required' => 'Each threshold update must include a threshold value.',
            'thresholds.*.threshold.integer' => 'Threshold values must be whole numbers.',
            'thresholds.*.threshold.min' => 'Threshold values cannot be negative.',
            'thresholds.*.threshold.max' => 'Threshold values cannot exceed 1000 units.',
        ];
    }

    /**
     * Get custom attributes for validator errors.
     */
    public function attributes(): array
    {
        return [
            'thresholds' => 'threshold updates',
            'thresholds.*.bottle_id' => 'bottle ID',
            'thresholds.*.threshold' => 'threshold value',
        ];
    }
}