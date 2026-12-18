<?php

namespace App\Support;

use App\Models\Expense;
use App\Models\Staff;
use App\Models\StaffSalaryRecord;
use Carbon\Carbon;
use Illuminate\Support\Collection;

/**
 * Month-by-month salary ledger with balance carry forward.
 *
 *   closing balance = opening balance (last month's closing) + month's base salary - month's total paid
 *
 * Positive closing = salary still owed to the employee; negative = paid in excess, which is
 * taken off the next month automatically. Paid amounts always come from the "staff_salary"
 * expenses (ref_id = staff id), counted in the month of their expense date, so each payment is
 * counted exactly once. A month's base salary is frozen once that month is over, so a later
 * salary change never rewrites earlier months.
 */
class SalaryLedger
{
    // Expense names the Expenses screen writes for advance and daily payouts
    private const ADVANCE_PREFIXES = ['advance salary', 'daily salary'];

    /**
     * Build the ledger for each staff member, from their first salary month up to the current
     * month (or the latest month that has a payment, if one is dated later).
     *
     * @param  int|null  $excludeExpenseId  leave one payment out (used while that payment is being edited)
     * @param  bool  $persist  store the months in staff_salary_records; off for what-if calculations
     * @return array<int, array<int, array>> staff id => months, oldest first
     */
    public static function build(int $userId, Collection $staffList, ?int $excludeExpenseId = null, bool $persist = true): array
    {
        $staffIds = $staffList->pluck('id')->all();
        if (empty($staffIds)) {
            return [];
        }

        // paid[staffId][period] = ['advance' => x, 'salary' => y]
        $paid = [];
        Expense::where('user_id', $userId)
            ->where('category', 'staff_salary')
            ->whereIn('ref_id', $staffIds)
            ->when($excludeExpenseId, fn ($q) => $q->where('id', '!=', $excludeExpenseId))
            ->get(['id', 'ref_id', 'amount', 'expense_date', 'name'])
            ->each(function ($expense) use (&$paid) {
                $period = Carbon::parse($expense->expense_date)->format('Y-m');
                $type = self::isAdvance($expense->name) ? 'advance' : 'salary';
                $paid[$expense->ref_id][$period][$type] = ($paid[$expense->ref_id][$period][$type] ?? 0) + (int) $expense->amount;
            });

        $stored = StaffSalaryRecord::where('user_id', $userId)
            ->whereIn('staff_id', $staffIds)
            ->get()
            ->groupBy('staff_id')
            ->map(fn ($rows) => $rows->keyBy('period'));

        $currentPeriod = now()->format('Y-m');
        $ledgers = [];

        foreach ($staffList as $staff) {
            $staffPaid = $paid[$staff->id] ?? [];
            $staffStored = $stored[$staff->id] ?? collect();

            $start = self::startPeriod($staff, array_keys($staffPaid), $staffStored->keys()->all(), $currentPeriod);
            $end = max(array_merge([$currentPeriod], array_keys($staffPaid)));

            $rows = [];
            $balance = 0;
            if ($start !== null) {
                for ($period = $start; $period <= $end; $period = self::nextPeriod($period)) {
                    $record = $staffStored[$period] ?? null;
                    // Past months keep the base salary they were recorded with
                    $base = ($record && $period < $currentPeriod) ? (int) $record->base_salary : (int) ($staff->base_salary ?? 0);
                    $advance = $staffPaid[$period]['advance'] ?? 0;
                    $salary = $staffPaid[$period]['salary'] ?? 0;
                    $total = $advance + $salary;
                    $opening = $balance;
                    $balance = $opening + $base - $total;

                    $rows[] = [
                        'period' => $period,
                        'label' => Carbon::createFromFormat('Y-m-d', $period . '-01')->format('M Y'),
                        'base_salary' => $base,
                        'opening_balance' => $opening,
                        'advance_paid' => $advance,
                        'salary_paid' => $salary,
                        'total_paid' => $total,
                        'closing_balance' => $balance,
                    ];
                }
            }

            if ($persist) {
                self::store($userId, $staff->id, $rows, $staffStored);
            }

            $ledgers[$staff->id] = $rows;
        }

        return $ledgers;
    }

    /**
     * The individual salary payments of one employee, grouped by month ("YYYY-MM"), oldest first:
     * date given, type (Advance / Daily / Salary), purpose (the expense notes, else its name), amount.
     *
     * @return array<string, array<int, array>>
     */
    public static function payments(int $userId, int $staffId, ?int $excludeExpenseId = null): array
    {
        return Expense::where('user_id', $userId)
            ->where('category', 'staff_salary')
            ->where('ref_id', $staffId)
            ->when($excludeExpenseId, fn ($q) => $q->where('id', '!=', $excludeExpenseId))
            ->orderBy('expense_date')
            ->orderBy('id')
            ->get(['id', 'name', 'amount', 'expense_date', 'notes'])
            ->groupBy(fn ($e) => Carbon::parse($e->expense_date)->format('Y-m'))
            ->map(fn ($list) => $list->map(function ($e) {
                $name = strtolower(trim((string) $e->name));
                $type = str_starts_with($name, 'advance salary') ? 'Advance'
                    : (str_starts_with($name, 'daily salary') ? 'Daily' : 'Salary');
                $notes = trim((string) $e->notes);

                return [
                    'id' => $e->id,
                    'date' => Carbon::parse($e->expense_date)->format('Y-m-d'),
                    'type' => $type,
                    'purpose' => $notes !== '' ? $notes : (string) $e->name,
                    'amount' => (int) $e->amount,
                ];
            })->values()->all())
            ->all();
    }

    /** One month of a ledger built by build(), or null if the employee had no salary that month. */
    public static function month(array $rows, string $period): ?array
    {
        foreach ($rows as $row) {
            if ($row['period'] === $period) {
                return $row;
            }
        }

        return null;
    }

    public static function isAdvance(?string $expenseName): bool
    {
        $name = strtolower(trim((string) $expenseName));
        foreach (self::ADVANCE_PREFIXES as $prefix) {
            if (str_starts_with($name, $prefix)) {
                return true;
            }
        }

        return false;
    }

    /**
     * First month of the ledger: the later of the joining month and the month the employee was
     * added (so years before the system was used don't pile up as unpaid salary), moved earlier
     * if a payment or an existing record is dated before it.
     */
    private static function startPeriod(Staff $staff, array $paidPeriods, array $storedPeriods, string $currentPeriod): ?string
    {
        $created = $staff->created_at ? Carbon::parse($staff->created_at)->format('Y-m') : $currentPeriod;
        $joined = $staff->joined_at ? Carbon::parse($staff->joined_at)->format('Y-m') : null;
        $start = ($joined && $joined > $created) ? $joined : $created;

        $start = min(array_merge([$start], $paidPeriods, $storedPeriods));

        // Joining in a later month with nothing paid yet: no salary is due so far
        return $start > $currentPeriod ? null : $start;
    }

    private static function nextPeriod(string $period): string
    {
        return Carbon::createFromFormat('Y-m-d', $period . '-01')->addMonthNoOverflow()->format('Y-m');
    }

    /** Write the months that are new or whose figures changed; nothing is ever deleted. */
    private static function store(int $userId, int $staffId, array $rows, Collection $staffStored): void
    {
        $fields = ['base_salary', 'opening_balance', 'advance_paid', 'salary_paid', 'total_paid', 'closing_balance'];
        $now = now();
        $changed = [];

        foreach ($rows as $row) {
            $record = $staffStored[$row['period']] ?? null;
            $same = $record !== null;
            foreach ($fields as $field) {
                if ($same && (int) $record->{$field} !== $row[$field]) {
                    $same = false;
                }
            }
            if ($same) {
                continue;
            }

            $changed[] = array_merge(
                ['user_id' => $userId, 'staff_id' => $staffId, 'period' => $row['period'], 'created_at' => $now, 'updated_at' => $now],
                array_intersect_key($row, array_flip($fields))
            );
        }

        if ($changed) {
            StaffSalaryRecord::upsert($changed, ['staff_id', 'period'], array_merge($fields, ['updated_at']));
        }
    }
}
