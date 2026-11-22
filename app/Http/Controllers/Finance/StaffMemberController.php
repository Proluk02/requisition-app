<?php

namespace App\Http\Controllers\Finance;

use App\Http\Controllers\Controller;
use App\Models\StaffMember;
use App\Models\User;
use App\Services\StaffImportService;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Redirect;
use Illuminate\Validation\Rule;
use Inertia\Inertia;

class StaffMemberController extends Controller
{
    public function index()
    {
        $staff = StaffMember::with('user:id,name,email')
            ->orderBy('matricule')
            ->get()
            ->map(fn (StaffMember $s) => [
                'id' => (string) $s->id,
                'matricule' => $s->matricule,
                'full_name' => $s->full_name,
                'position' => $s->position,
                'phone' => $s->phone,
                'email' => $s->email,
                'address' => $s->address,
                'bank_account_number' => $s->bank_account_number,
                'user_id' => $s->user_id ? (string) $s->user_id : null,
                'user_email' => $s->user?->email,
                'is_active' => (bool) $s->is_active,
            ])
            ->values()
            ->all();

        $users = User::orderBy('name')->get(['id', 'name', 'email']);

        return Inertia::render('Finance/StaffMembers/Index', [
            'staffMembers' => $staff,
            'users' => $users,
        ]);
    }

    public function store(Request $request)
    {
        $request->merge([
            'phone' => $this->cleanPhone($request->input('phone')),
        ]);

        $validated = $request->validate([
            'matricule' => ['required', 'string', 'max:30', 'unique:staff_members,matricule'],
            'full_name' => ['required', 'string', 'max:255'],
            'position' => ['nullable', 'string', 'max:255'],
            'phone' => ['nullable', 'regex:/^(\+?[1-9]\d{7,14}|0[1-9]\d{8})$/'],
            'email' => ['nullable', 'email', 'max:255'],
            'address' => ['nullable', 'string', 'max:255'],
            'bank_account_number' => ['nullable', 'string', 'max:255'],
            'user_id' => ['nullable', 'exists:users,id'],
            'is_active' => ['sometimes', 'boolean'],
        ], [
            'phone.regex' => 'Format de téléphone invalide (ex: 0992028194 ou +243992028194).',
        ]);

        StaffMember::create([
            'matricule' => strtoupper(trim($validated['matricule'])),
            'full_name' => trim($validated['full_name']),
            'position' => $validated['position'] ?? null,
            'phone' => $validated['phone'] ?? null,
            'email' => $validated['email'] ?? null,
            'address' => $validated['address'] ?? null,
            'bank_account_number' => $validated['bank_account_number'] ?? null,
            'user_id' => $validated['user_id'] ?? null,
            'is_active' => $request->boolean('is_active', true),
        ]);

        return Redirect::back()->with('success', 'Membre du staff enregistré avec succès.');
    }

    public function update(Request $request, StaffMember $staffMember)
    {
        $request->merge([
            'phone' => $this->cleanPhone($request->input('phone')),
        ]);

        $validated = $request->validate([
            'matricule' => [
                'required',
                'string',
                'max:30',
                Rule::unique('staff_members', 'matricule')->ignore($staffMember->id),
            ],
            'full_name' => ['required', 'string', 'max:255'],
            'position' => ['nullable', 'string', 'max:255'],
            'phone' => ['nullable', 'regex:/^(\+?[1-9]\d{7,14}|0[1-9]\d{8})$/'],
            'email' => ['nullable', 'email', 'max:255'],
            'address' => ['nullable', 'string', 'max:255'],
            'bank_account_number' => ['nullable', 'string', 'max:255'],
            'user_id' => ['nullable', 'exists:users,id'],
            'is_active' => ['sometimes', 'boolean'],
        ], [
            'phone.regex' => 'Format de téléphone invalide (ex: 0992028194 ou +243992028194).',
        ]);

        $staffMember->update([
            'matricule' => strtoupper(trim($validated['matricule'])),
            'full_name' => trim($validated['full_name']),
            'position' => $validated['position'] ?? null,
            'phone' => $validated['phone'] ?? null,
            'email' => $validated['email'] ?? null,
            'address' => $validated['address'] ?? null,
            'bank_account_number' => $validated['bank_account_number'] ?? null,
            'user_id' => $validated['user_id'] ?? null,
            'is_active' => $request->boolean('is_active', true),
        ]);

        return Redirect::back()->with('success', 'Fiche staff mise à jour avec succès.');
    }

    public function destroy(StaffMember $staffMember)
    {
        $staffMember->delete();

        return Redirect::back()->with('success', 'Fiche staff supprimée avec succès.');
    }

    public function import(Request $request, StaffImportService $importService)
    {
        $request->validate([
            'file' => ['required', 'file', 'mimes:xlsx,xls,csv', 'max:5120'],
        ]);

        $report = $importService->import($request->file('file'));

        $message = "Import staff terminé : {$report['created']} créé(s), {$report['updated']} mis à jour.";
        if (! empty($report['errors'])) {
            $message .= ' Alertes : '.implode(' | ', array_slice($report['errors'], 0, 3));
        }

        return Redirect::back()->with('success', $message);
    }

    public function template(StaffImportService $importService)
    {
        $path = $importService->generateTemplateFile();

        return response()->download($path, 'modele_import_staff.xlsx')->deleteFileAfterSend(true);
    }

    private function cleanPhone(mixed $raw): ?string
    {
        $clean = preg_replace('/[\s.\-]/', '', trim((string) ($raw ?? '')));
        return $clean === '' ? null : $clean;
    }
}