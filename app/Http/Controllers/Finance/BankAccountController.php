<?php

namespace App\Http\Controllers\Finance;

use App\Http\Controllers\Controller;
use App\Models\BankAccount;
use App\Models\CashRegister;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Redirect;
use Illuminate\Validation\Rule;
use Inertia\Inertia;

class BankAccountController extends Controller
{
    public function index()
    {
        $accounts = BankAccount::with('cashRegisters:id,name,devise,bank_account_id')
            ->orderBy('label')
            ->get()
            ->map(fn (BankAccount $a) => [
                'id' => (string) $a->id,
                'label' => $a->label,
                'bank_name' => $a->bank_name,
                'account_number' => $a->account_number,
                'currency' => $a->currency,
                'code' => $a->code,
                'swift_code' => $a->swift_code,
                'is_active' => (bool) $a->is_active,
                'cash_registers' => $a->cashRegisters->map(fn ($c) => [
                    'id' => (string) $c->id,
                    'name' => $c->name,
                    'devise' => $c->devise,
                ])->values()->all(),
            ])
            ->values()
            ->all();

        $cashRegisters = CashRegister::with('bankAccount:id,label,account_number')
            ->orderBy('name')
            ->get()
            ->map(fn (CashRegister $c) => [
                'id' => (string) $c->id,
                'name' => $c->name,
                'code' => $c->code,
                'devise' => $c->devise,
                'bank_account_id' => $c->bank_account_id ? (string) $c->bank_account_id : null,
                'bank_account_label' => $c->bankAccount?->label,
                'is_active' => (bool) $c->is_active,
            ])
            ->values()
            ->all();

        return Inertia::render('Finance/BankAccounts/Index', [
            'bankAccounts' => $accounts,
            'cashRegisters' => $cashRegisters,
        ]);
    }

    public function store(Request $request)
    {
        $validated = $request->validate([
            'label' => ['required', 'string', 'max:255'],
            'bank_name' => ['required', 'string', 'max:255'],
            'account_number' => ['required', 'string', 'max:255', 'unique:bank_accounts,account_number'],
            'currency' => ['required', 'in:USD,FC,EUR'],
            'code' => ['nullable', 'string', 'max:30'],
            'swift_code' => ['nullable', 'string', 'max:50'],
            'is_active' => ['sometimes', 'boolean'],
        ]);

        BankAccount::create([
            'label' => trim($validated['label']),
            'bank_name' => trim($validated['bank_name']),
            'account_number' => trim($validated['account_number']),
            'currency' => $validated['currency'],
            'code' => $validated['code'] ?? null,
            'swift_code' => $validated['swift_code'] ?? null,
            'is_active' => $request->boolean('is_active', true),
        ]);

        return Redirect::back()->with('success', 'Compte bancaire enregistré avec succès.');
    }

    public function update(Request $request, BankAccount $bankAccount)
    {
        $validated = $request->validate([
            'label' => ['required', 'string', 'max:255'],
            'bank_name' => ['required', 'string', 'max:255'],
            'account_number' => [
                'required',
                'string',
                'max:255',
                Rule::unique('bank_accounts', 'account_number')->ignore($bankAccount->id),
            ],
            'currency' => ['required', 'in:USD,FC,EUR'],
            'code' => ['nullable', 'string', 'max:30'],
            'swift_code' => ['nullable', 'string', 'max:50'],
            'is_active' => ['sometimes', 'boolean'],
        ]);

        $bankAccount->update([
            'label' => trim($validated['label']),
            'bank_name' => trim($validated['bank_name']),
            'account_number' => trim($validated['account_number']),
            'currency' => $validated['currency'],
            'code' => $validated['code'] ?? null,
            'swift_code' => $validated['swift_code'] ?? null,
            'is_active' => $request->boolean('is_active', true),
        ]);

        return Redirect::back()->with('success', 'Compte bancaire mis à jour avec succès.');
    }

    public function destroy(BankAccount $bankAccount)
    {
        $bankAccount->delete();

        return Redirect::back()->with('success', 'Compte bancaire supprimé avec succès.');
    }

    public function linkCashRegister(Request $request, CashRegister $cashRegister)
    {
        $validated = $request->validate([
            'bank_account_id' => ['nullable', 'exists:bank_accounts,id'],
        ]);

        if (! empty($validated['bank_account_id'])) {
            $account = BankAccount::findOrFail($validated['bank_account_id']);
            if ($account->currency !== $cashRegister->devise) {
                return Redirect::back()->withErrors([
                    'bank_account_id' => "Incohérence de devise : la caisse {$cashRegister->name} est en {$cashRegister->devise} alors que le compte est en {$account->currency}.",
                ]);
            }
        }

        $cashRegister->update([
            'bank_account_id' => $validated['bank_account_id'] ?? null,
        ]);

        return Redirect::back()->with('success', "Liaison caisse / compte bancaire mise à jour pour {$cashRegister->name}.");
    }
}