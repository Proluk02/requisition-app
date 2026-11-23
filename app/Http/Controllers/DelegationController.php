<?php

namespace App\Http\Controllers;

use App\Models\User;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Redirect;
use Illuminate\Support\Str;

class DelegationController extends Controller
{
    public function delegate(Request $request)
    {
        $user = $request->user();

        abort_unless(
            $user && $user->isTitulaire() && User::roleSupportsDelegation($user->role),
            403,
            'Seul un titulaire habilité peut déléguer son pouvoir de validation.'
        );

        $validated = $request->validate([
            'delegate_id' => ['required', 'string', 'exists:users,id'],
            'note' => ['nullable', 'string', 'max:500'],
        ], [
            'delegate_id.required' => 'Veuillez sélectionner un adjoint délégataire.',
        ]);

        $delegate = $user->availableDelegates()->firstWhere('id', $validated['delegate_id']);

        abort_unless(
            $delegate !== null,
            422,
            'L’utilisateur sélectionné n’est pas un adjoint actif autorisé pour votre fonction.'
        );

        $user->update([
            'delegated_to_user_id' => $delegate->id,
            'delegated_at' => now(),
            'delegation_note' => $validated['note'] ?? null,
        ]);

        DB::table('notifications')->insert([
            'id' => (string) Str::uuid(),
            'type' => 'App\\Notifications\\RequisitionWorkflowNotification',
            'notifiable_type' => 'App\\Models\\User',
            'notifiable_id' => $delegate->id,
            'data' => json_encode([
                'titre' => 'Délégation de signature accordée',
                'message' => "{$user->name} vous a délégué son pouvoir de validation des réquisitions"
                    .(! empty($validated['note']) ? " ({$validated['note']})." : '.'),
                'urgent' => true,
                'date' => now()->format('d/m/Y H:i'),
            ]),
            'read_at' => null,
            'created_at' => now(),
            'updated_at' => now(),
        ]);

        return Redirect::back()->with('success', "Pouvoir de validation délégué avec succès à {$delegate->name}.");
    }

    public function revoke(Request $request)
    {
        $user = $request->user();

        abort_unless(
            $user && $user->isTitulaire(),
            403,
            'Action réservée au titulaire.'
        );

        $previousDelegateId = $user->delegated_to_user_id;

        $user->update([
            'delegated_to_user_id' => null,
            'delegated_at' => null,
            'delegation_note' => null,
        ]);

        if (! empty($previousDelegateId)) {
            DB::table('notifications')->insert([
                'id' => (string) Str::uuid(),
                'type' => 'App\\Notifications\\RequisitionWorkflowNotification',
                'notifiable_type' => 'App\\Models\\User',
                'notifiable_id' => $previousDelegateId,
                'data' => json_encode([
                    'titre' => 'Fin de délégation de signature',
                    'message' => "{$user->name} a révoqué la délégation et repris ses droits de validation.",
                    'urgent' => false,
                    'date' => now()->format('d/m/Y H:i'),
                ]),
                'read_at' => null,
                'created_at' => now(),
                'updated_at' => now(),
            ]);
        }

        return Redirect::back()->with('success', 'Délégation révoquée. Vous avez repris vos droits de validation.');
    }
}