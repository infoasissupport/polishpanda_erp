<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class StaffSalaryRecord extends Model
{
    protected $guarded = [];

    protected $casts = [
        'user_id' => 'integer',
        'staff_id' => 'integer',
        'base_salary' => 'integer',
        'opening_balance' => 'integer',
        'advance_paid' => 'integer',
        'salary_paid' => 'integer',
        'total_paid' => 'integer',
        'closing_balance' => 'integer',
    ];
}
