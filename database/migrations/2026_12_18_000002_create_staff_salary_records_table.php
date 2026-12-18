<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    // One row per employee per month: the month's base salary (frozen once the month is over),
    // the balance carried in from the month before, what was paid, and the closing balance.
    // Paid amounts are always recomputed from the staff_salary expenses, never typed in here.
    public function up(): void
    {
        Schema::create('staff_salary_records', function (Blueprint $table) {
            $table->id();
            $table->unsignedBigInteger('user_id')->index();
            $table->unsignedBigInteger('staff_id');
            $table->string('period', 7); // "YYYY-MM"
            $table->integer('base_salary')->default(0);
            $table->integer('opening_balance')->default(0);
            $table->integer('advance_paid')->default(0);
            $table->integer('salary_paid')->default(0);
            $table->integer('total_paid')->default(0);
            $table->integer('closing_balance')->default(0);
            $table->timestamps();

            $table->unique(['staff_id', 'period']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('staff_salary_records');
    }
};
