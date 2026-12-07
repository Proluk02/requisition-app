<?php

namespace App\Http\Controllers;

use App\Models\Project;
use App\Models\SpecialSubmissionSession;
use App\Models\User;
use App\Notifications\SpecialSessionRequested;
use Carbon\Carbon;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Facades\Redirect;
use Illuminate\Support\Str;

class SpecialSubmissionSessionController extends Controller
{
    /**
     * Le Manager de Projet (ou le PAM gérant le projet) demande à la Directrice l'ouverture d'une session spéciale hors délai.
     */
    public function request(Request $request)
    {
        $user = $request->user();
        abort_unless($user !== null, 403);

        $projectId = $user->managedPamProjectId();

        if ($projectId === null && ($user->hasRole('project_manager') || $user->role === 'project_manager')) {
            $projectId = $user->project_id ? (string) $user->project_id : null;
        }

        if ($projectId === null) {
            $pmSource = $user->delegationSourceForRole('project_manager');
            if ($pmSource && ! empty($pmSource->project_id)) {
                $projectId = (string) $pmSource->project_id;
            }
        }

        abort_unless(
            $projectId !== null && $user->canActAsRole('project_manager', $projectId),
            403,
            'Action réservée au Manager de Projet actif (ou au PAM gérant ce projet).'
        );

        $validated = $request->validate([
            'reason' => ['required', 'string', 'min:5', 'max:2000'],
            'allowed_target_month' => ['nullable', 'regex:/^\d{4}-\d{2}$/'],
        ]);

        $project = Project::findOrFail($projectId);

        $existingPendingOrActive = SpecialSubmissionSession::query()
            ->where('project_id', $project->id)
            ->where(function ($q) {
                $q->whereIn('status', ['pending_director', 'director_approved'])
                    ->orWhere(function ($active) {
                        $active->where('status', 'active')
                            ->where('ends_at', '>=', now());
                    });
            })
            ->first();

        if ($existingPendingOrActive) {
            return Redirect::back()->withErrors([
                'reason' => 'Une demande est déjà en cours ou une session spéciale est déjà active pour ce projet.',
            ]);
        }

        $session = SpecialSubmissionSession::create([
            'project_id' => $project->id,
            'requested_by' => $user->id,
            'status' => 'pending_director',
            'reason' => trim($validated['reason']),
            'allowed_target_month' => $validated['allowed_target_month'] ?? now()->format('Y-m'),
        ]);

        // Notifications in-app à la Directrice (titulaire / déléguée + PAM en intérim)
        $directors = User::activeValidatorsFor('director');
        $interims = User::role('admin_manager')
            ->where('status', 'active')
            ->where('is_director_interim', true)
            ->get();
        $recipients = $directors->merge($interims)->unique('id');

        foreach ($recipients as $recipient) {
            $this->notifyInApp(
                $recipient->id,
                "Demande de session spéciale — {$project->name}",
                "{$user->name} demande l'ouverture d'une session spéciale hors délai : {$session->reason}",
                true
            );
        }

        try {
            dispatch(function () use ($session, $recipients) {
                try {
                    foreach ($recipients as $recipient) {
                        $recipient->notify(new SpecialSessionRequested($session));
                    }
                } catch (\Throwable $e) {
                    Log::error('Erreur envoi mail SpecialSessionRequested : '.$e->getMessage());
                }
            })->afterResponse();
        } catch (\Throwable $e) {
            Log::error('Erreur préparation mail SpecialSessionRequested : '.$e->getMessage());
        }

        return Redirect::back()->with('success', "Demande d'ouverture de session spéciale transmise à la Directrice pour le projet {$project->name}.");
    }

    /**
     * La Directrice autorise ou refuse la demande de session spéciale.
     * Une fois autorisée, la Finance peut définir la durée et ouvrir la session.
     */
    public function directorDecision(Request $request, SpecialSubmissionSession $session)
    {
        $user = $request->user();
        abort_unless($user?->canApproveAsDirector(), 403, 'Action réservée à la Direction Générale (ou intérim officiel).');
        abort_unless($session->status === 'pending_director', 403, 'Cette demande a déjà été traitée.');

        $validated = $request->validate([
            'decision' => ['required', 'in:approve,reject'],
            'director_comment' => ['nullable', 'string', 'max:2000'],
        ]);

        $session->loadMissing(['project', 'requester']);

        if ($validated['decision'] === 'approve') {
            $session->update([
                'status' => 'director_approved',
                'approved_by_director' => $user->id,
                'director_decided_at' => now(),
                'director_comment' => $validated['director_comment'] ?? null,
            ]);

            foreach (User::activeValidatorsFor('finance') as $financeUser) {
                $this->notifyInApp(
                    $financeUser->id,
                    "Session spéciale autorisée par la Directrice — {$session->project?->name}",
                    "La Directrice a autorisé l'ouverture d'une session spéciale pour {$session->project?->name}. Vous pouvez maintenant définir la durée et l'ouvrir.",
                    true
                );
            }

            if ($session->requested_by) {
                $this->notifyInApp(
                    $session->requested_by,
                    'Session spéciale autorisée par la Directrice',
                    "Votre demande pour {$session->project?->name} a été autorisée par la Directrice. Les Finances vont ouvrir la session."
                );
            }

            return Redirect::back()->with('success', 'Demande autorisée. Le service Finance a été notifié pour définir la durée et ouvrir la session.');
        }

        $session->update([
            'status' => 'rejected',
            'approved_by_director' => $user->id,
            'director_decided_at' => now(),
            'director_comment' => $validated['director_comment'] ?? 'Refusée par la Direction.',
        ]);

        if ($session->requested_by) {
            $this->notifyInApp(
                $session->requested_by,
                'Demande de session spéciale refusée',
                "Votre demande pour {$session->project?->name} a été refusée par la Direction."
            );
        }

        return Redirect::back()->with('error', 'Demande de session spéciale refusée.');
    }

    /**
     * La Finance ouvre la session spéciale (suite à l'accord de la Directrice, écrit ou verbal)
     * pour une durée définie (en heures ou jusqu'à une date/heure précise).
     */
    public function openByFinance(Request $request)
    {
        $user = $request->user();
        abort_unless($user?->canActAsRole('finance'), 403, 'Action réservée au Département des Finances.');

        $validated = $request->validate([
            'session_id' => ['nullable', 'exists:special_submission_sessions,id'],
            'project_id' => ['required_without:session_id', 'nullable', 'exists:projects,id'],
            'duration_hours' => ['nullable', 'integer', 'min:1', 'max:720'],
            'ends_at' => ['nullable', 'date', 'after:now'],
            'allowed_target_month' => ['nullable', 'regex:/^\d{4}-\d{2}$/'],
            'reason' => ['nullable', 'string', 'max:2000'],
            'finance_comment' => ['nullable', 'string', 'max:2000'],
        ]);

        if (empty($validated['duration_hours']) && empty($validated['ends_at'])) {
            return Redirect::back()->withErrors([
                'duration_hours' => 'Veuillez définir une durée (en heures) ou une date/heure de fin.',
            ]);
        }

        $startsAt = now();
        $endsAt = ! empty($validated['ends_at'])
            ? Carbon::parse($validated['ends_at'])
            : $startsAt->copy()->addHours((int) $validated['duration_hours']);

        $session = DB::transaction(function () use ($validated, $user, $startsAt, $endsAt) {
            if (! empty($validated['session_id'])) {
                $existing = SpecialSubmissionSession::query()
                    ->whereKey($validated['session_id'])
                    ->lockForUpdate()
                    ->firstOrFail();

                $existing->update([
                    'status' => 'active',
                    'opened_by_finance' => $user->id,
                    'starts_at' => $startsAt,
                    'ends_at' => $endsAt,
                    'allowed_target_month' => $validated['allowed_target_month'] ?? $existing->allowed_target_month ?? now()->format('Y-m'),
                    'finance_comment' => $validated['finance_comment'] ?? null,
                ]);

                return $existing->fresh('project');
            }

            // Clôture propre d'une ancienne session active sur ce même projet si elle existe
            SpecialSubmissionSession::query()
                ->where('project_id', $validated['project_id'])
                ->where('status', 'active')
                ->update(['status' => 'closed', 'ends_at' => now()]);

            $created = SpecialSubmissionSession::create([
                'project_id' => $validated['project_id'],
                'requested_by' => null,
                'approved_by_director' => null,
                'opened_by_finance' => $user->id,
                'status' => 'active',
                'reason' => $validated['reason'] ?: 'Ouverture directe sur autorisation de la Directrice.',
                'finance_comment' => $validated['finance_comment'] ?? null,
                'allowed_target_month' => $validated['allowed_target_month'] ?? now()->format('Y-m'),
                'starts_at' => $startsAt,
                'ends_at' => $endsAt,
            ]);

            return $created->fresh('project');
        });

        $project = $session->project;
        if ($project) {
            $projectMembers = User::query()
                ->where('project_id', $project->id)
                ->orWhereHas('authorizedProjects', fn ($q) => $q->where('projects.id', $project->id))
                ->orWhereHas('site.projects', fn ($q) => $q->where('projects.id', $project->id))
                ->get()
                ->unique('id');

            foreach ($projectMembers as $member) {
                $this->notifyInApp(
                    $member->id,
                    "Session spéciale ouverte — {$project->name}",
                    "Une session spéciale de soumission est ouverte pour {$project->name} jusqu'au {$endsAt->format('d/m/Y à H:i')}.",
                    true
                );
            }
        }

        return Redirect::back()->with(
            'success',
            "Session spéciale ouverte pour {$project?->name} jusqu'au {$endsAt->format('d/m/Y à H:i')}."
        );
    }

    public function close(Request $request, SpecialSubmissionSession $session)
    {
        $user = $request->user();
        abort_unless($user?->canActAsRole('finance'), 403, 'Action réservée au Département des Finances.');

        $session->update([
            'status' => 'closed',
            'ends_at' => now(),
        ]);

        return Redirect::back()->with('success', 'Session spéciale clôturée.');
    }

    private function notifyInApp(string $userId, string $titre, string $message, bool $urgent = false): void
    {
        DB::table('notifications')->insert([
            'id' => (string) Str::uuid(),
            'type' => 'App\\Notifications\\RequisitionWorkflowNotification',
            'notifiable_type' => 'App\\Models\\User',
            'notifiable_id' => $userId,
            'data' => json_encode([
                'titre' => $titre,
                'message' => $message,
                'urgent' => $urgent,
                'date' => now()->format('d/m/Y H:i'),
            ]),
            'read_at' => null,
            'created_at' => now(),
            'updated_at' => now(),
        ]);
    }
}