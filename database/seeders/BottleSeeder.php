<?php

namespace Database\Seeders;

use App\Models\Bottle;
use Illuminate\Database\Seeder;

class BottleSeeder extends Seeder
{
    /**
     * Run the database seeds.
     */
    public function run(): void
    {
        $bottles = [
            [
                'name' => 'Jack Daniels Old No. 7',
                'type' => 'Whiskey',
                'size' => '750ml',
                'purchase_price' => 25.00,
                'selling_price' => 45.00,
                'current_stock' => 12,
                'low_stock_threshold' => 5,
            ],
            [
                'name' => 'Grey Goose Vodka',
                'type' => 'Vodka',
                'size' => '750ml',
                'purchase_price' => 35.00,
                'selling_price' => 60.00,
                'current_stock' => 8,
                'low_stock_threshold' => 5,
            ],
            [
                'name' => 'Bacardi Superior Rum',
                'type' => 'Rum',
                'size' => '750ml',
                'purchase_price' => 18.00,
                'selling_price' => 35.00,
                'current_stock' => 15,
                'low_stock_threshold' => 5,
            ],
            [
                'name' => 'Tanqueray Gin',
                'type' => 'Gin',
                'size' => '750ml',
                'purchase_price' => 22.00,
                'selling_price' => 40.00,
                'current_stock' => 3,
                'low_stock_threshold' => 5,
            ],
            [
                'name' => 'Patron Silver Tequila',
                'type' => 'Tequila',
                'size' => '750ml',
                'purchase_price' => 45.00,
                'selling_price' => 75.00,
                'current_stock' => 6,
                'low_stock_threshold' => 5,
            ],
            [
                'name' => 'Hennessy VS Cognac',
                'type' => 'Brandy',
                'size' => '750ml',
                'purchase_price' => 40.00,
                'selling_price' => 70.00,
                'current_stock' => 10,
                'low_stock_threshold' => 5,
            ],
            [
                'name' => 'Baileys Irish Cream',
                'type' => 'Liqueur',
                'size' => '750ml',
                'purchase_price' => 20.00,
                'selling_price' => 38.00,
                'current_stock' => 7,
                'low_stock_threshold' => 5,
            ],
            [
                'name' => 'Johnnie Walker Black Label',
                'type' => 'Whiskey',
                'size' => '750ml',
                'purchase_price' => 32.00,
                'selling_price' => 55.00,
                'current_stock' => 2,
                'low_stock_threshold' => 5,
            ],
            [
                'name' => 'Absolut Vodka',
                'type' => 'Vodka',
                'size' => '1L',
                'purchase_price' => 22.00,
                'selling_price' => 40.00,
                'current_stock' => 14,
                'low_stock_threshold' => 5,
            ],
            [
                'name' => 'Captain Morgan Spiced Rum',
                'type' => 'Rum',
                'size' => '750ml',
                'purchase_price' => 16.00,
                'selling_price' => 30.00,
                'current_stock' => 9,
                'low_stock_threshold' => 5,
            ],
        ];

        foreach ($bottles as $bottle) {
            Bottle::create($bottle);
        }

        $this->command->info('Created ' . count($bottles) . ' sample bottles.');
    }
}
