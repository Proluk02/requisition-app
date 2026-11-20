<?php

namespace App\Http\Controllers\Finance;

use App\Http\Controllers\Controller;
use App\Models\BankAccount;
use App\Models\CashRegister;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Redirect;
use Illuminate\Validation\Rule;
use Inertia\Inertia;

class CashRegisterController extends Controller
{
    public function index()
    {
        $cashRegisters = CashRegister::with('bankAccount:id,label,bank_name,account_number,currency')
            ->orderBy('name')
            ->get()
            ->map(fn (CashRegister $c) => [
                'id' => (string) $c->id,
                'name' => $c->name,
                'code' => $c->code,
                'devise' => $c->devise,
                'bank_account_id' => $c->bank_account_id ? (string) $c->bank_account_id : null,
                'bank_account_label' => $c->bankAccount?->label,
                'bank_account_number' => $c->bankAccount?->account_number,
                'is_active' => (bool) $c->is_active,
            ])
            ->values()
            ->all();

        $bankAccounts = BankAccount::where('is_active', true)
            ->orderBy('label')
            ->get(['id', 'label', 'bank_name', 'account_number', 'currency']);

        return Inertia::render('Finance/CashRegisters/Index', [
            'cashRegisters' => $cashRegisters,
            'bankAccounts' => $bankAccounts,
        ]);
    }

    public function store(Request $request)
    {
        $validated = $request->validate([
            'name' => ['required', 'string', 'max:255', 'unique:cash_registers,name'],
            'code' => ['required', 'string', 'max:50', 'unique:cash_registers,code'],
            'devise' => ['required', 'in:USD,FC,EUR'],
            'bank_account_id' => ['nullable', 'exists:bank_accounts,id'],
            'is_active' => ['sometimes', 'boolean'],
        ]);

        if (! empty($validated['bank_account_id'])) {
            $account = BankAccount::findOrFail($validated['bank_account_id']);
            if ($account->currency !== $validated['devise']) {
                return Redirect::back()->withErrors([
                    'bank_account_id' => "La devise du compte bancaire ({$account->currency}) doit correspondre à celle de la caisse ({$validated['devise']}).",
                ]);
            }
        }

        CashRegister::create([
            'name' => trim($validated['name']),
            'code' => strtoupper(trim($validated['code'])),
            'devise' => $validated['devise'],
            'bank_account_id' => $validated['bank_account_id'] ?? null,
            'is_active' => $request->boolean('is_active', true),
        ]);

        return Redirect::back()->with('success', 'Caisse créée avec succès (sans gestion de solde).');
    }

    public function update(Request $request, CashRegister $cashRegister)
    {
        $validated = $request->validate([
            'name' => ['required', 'string', 'max:255', Rule::unique('cash_registers', 'name')->ignore($cashRegister->id)],
            'code' => ['required', 'string', 'max:50', Rule::unique('cash_registers', 'code')->ignore($cashRegister->id)],
            'devise' => ['required', 'in:USD,FC,EUR'],
            'bank_account_id' => ['nullable', 'exists:bank_accounts,id'],
            'is_active' => ['sometimes', 'boolean'],
        ]);

        if (! empty($validated['bank_account_id'])) {
            $account = BankAccount::findOrFail($validated['bank_account_id']);
            if ($account->currency !== $validated['devise']) {
                return Redirect::back()->withErrors([
                    'bank_account_id' => "La devise du compte bancaire ({$account->currency}) doit correspondre à celle de la caisse ({$validated['devise']}).",
                ]);
            }
        }

        $cashRegister->update([
            'name' => trim($validated['name']),
            'code' => strtoupper(trim($validated['code'])),
            'devise' => $validated['devise'],
            'bank_account_id' => $validated['bank_account_id'] ?? null,
            'is_active' => $request->boolean('is_active', true),
        ]);

        return Redirect::back()->with('success', 'Caisse mise à jour avec succès.');
    }

    public function destroy(CashRegister $cashRegister)
    {
        $cashRegister->delete();

        return Redirect::back()->with('success', 'Caisse supprimée avec succès.');
    }
}