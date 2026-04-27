<?php

namespace Database\Factories;

use Illuminate\Database\Eloquent\Factories\Factory;

/**
 * @extends \Illuminate\Database\Eloquent\Factories\Factory<\App\Models\Bottle>
 */
class BottleFactory extends Factory
{
    /**
     * Define the model's default state.
     *
     * @return array<string, mixed>
     */
    public function definition(): array
    {
        $purchasePrice = fake()->randomFloat(2, 10, 50);
        $sellingPrice = $purchasePrice * fake()->randomFloat(2, 1.5, 3);

        return [
            'name' => fake()->words(2, true) . ' ' . fake()->randomElement(['Whiskey', 'Vodka', 'Rum', 'Gin', 'Tequila']),
            'type' => fake()->randomElement(['Whiskey', 'Vodka', 'Rum', 'Gin', 'Tequila', 'Beer', 'Wine']),
            'size' => fake()->randomElement(['750ml', '1L', '500ml', '330ml']),
            'purchase_price' => $purchasePrice,
            'selling_price' => round($sellingPrice, 2),
            'current_stock' => fake()->numberBetween(0, 50),
            'low_stock_threshold' => fake()->numberBetween(3, 10),
        ];
    }
}
