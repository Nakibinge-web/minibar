import React from 'react';
import { Head } from '@inertiajs/react';
import AppSidebarLayout from '@/layouts/app/app-sidebar-layout';

interface Bottle {
    id: number;
    name: string;
    type: string;
    size: string;
    purchase_price: number;
    selling_price: number;
    current_stock: number;
    low_stock_threshold: number;
}

interface PaginatedBottles {
    data: Bottle[];
    current_page: number;
    last_page: number;
    per_page: number;
    total: number;
}

interface Props {
    bottles?: PaginatedBottles;
    types?: string[];
    filters?: any;
}

export default function InventoryIndex({ bottles, types, filters }: Props) {
    console.log('Props received:', { bottles, types, filters });

    return (
        <AppSidebarLayout breadcrumbs={[
            { title: 'Dashboard', href: '/dashboard' },
            { title: 'Inventory', href: '/inventory' },
        ]}>
            <Head title="Inventory Management" />
            
            <div className="space-y-6">
                <h1 className="text-3xl font-bold">Inventory Management</h1>
                
                <div className="bg-white p-6 rounded-lg shadow">
                    <h2 className="text-xl font-semibold mb-4">Debug Information</h2>
                    <pre className="bg-gray-100 p-4 rounded overflow-auto">
                        {JSON.stringify({ bottles, types, filters }, null, 2)}
                    </pre>
                </div>

                {bottles && bottles.data && bottles.data.length > 0 ? (
                    <div className="bg-white p-6 rounded-lg shadow">
                        <h2 className="text-xl font-semibold mb-4">Bottles ({bottles.total})</h2>
                        <div className="space-y-2">
                            {bottles.data.map((bottle) => (
                                <div key={bottle.id} className="border p-4 rounded">
                                    <h3 className="font-semibold">{bottle.name}</h3>
                                    <p className="text-sm text-gray-600">
                                        {bottle.type} - {bottle.size} - Stock: {bottle.current_stock}
                                    </p>
                                </div>
                            ))}
                        </div>
                    </div>
                ) : (
                    <div className="bg-white p-6 rounded-lg shadow">
                        <p>No bottles found or data not loaded properly.</p>
                    </div>
                )}
            </div>
        </AppSidebarLayout>
    );
}
