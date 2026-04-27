<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * Run the migrations.
     */
    public function up(): void
    {
        Schema::create('user_preferences', function (Blueprint $table) {
            $table->id();
            $table->foreignId('user_id')->constrained()->onDelete('cascade');
            $table->string('preference_key');
            $table->json('preference_value');
            $table->string('preference_type')->default('dashboard'); // dashboard, report, etc.
            $table->timestamps();
            
            // Ensure unique preference keys per user and type
            $table->unique(['user_id', 'preference_key', 'preference_type']);
            $table->index(['user_id', 'preference_type']);
        });
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::dropIfExists('user_preferences');
    }
};
