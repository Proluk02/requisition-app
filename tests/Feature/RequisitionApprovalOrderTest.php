<?php

use App\Models\CashRegister;
use App\Models\Project;
use App\Models\Requisition;
use App\Models\User;
use Spatie\Permission\Models\Role;

it('sends an urgent requisition through PM, finance, PAM, and director in order', function () {
    expect(\Illuminate\Support\Facades\Route::has('requisitions.urgent-director'))->toBeFalse();

    foreach (['project_manager', 'finance', 'admin_manager', 'director', 'purchaser'] as $roleName) {
        Role::firstOrCreate(['name' => $roleName, 'guard_name' => 'web']);
    }

    $project = Project::create([
        'name' => 'USIMAMIZI BORA',
        'full_name' => 'USIMAMIZI BORA',
    ]);
    $staff = User::factory()->create(['status' => 'active']);
    $projectManager = User::factory()->create(['status' => 'active', 'project_id' => $project->id]);
    $projectManager->assignRole('project_manager');
    $finance = User::factory()->create(['status' => 'active']);
    $finance->assignRole('finance');
    $pam = User::factory()->create(['status' => 'active']);
    $pam->assignRole('admin_manager');
    $director = User::factory()->create(['status' => 'active']);
    $director->assignRole('director');

    CashRegister::create([
        'name' => 'Caisse principale',
        'code' => 'CP',
        'devise' => 'USD',
        'solde_actuel' => 0,
        'is_active' => true,
    ]);

    $requisition = Requisition::create([
        'user_id' => $staff->id,
        'project_id' => $project->id,
        'numero_requisition' => 'UB/11/101',
        'nature_requisition' => 'Achat',
        'projet' => $project->name,
        'caisse_decaissement' => 'Caisse principale',
        'devise' => 'USD',
        'montant_total' => 250,
        'is_urgent' => true,
        'status' => 'draft',
    ]);

    $this->actingAs($finance)
        ->patch(route('requisitions.finance-decision', $requisition), ['decision' => 'approve'])
        ->assertForbidden();

    $this->actingAs($projectManager)
        ->patch(route('requisitions.manager-decision', $requisition), [
            'decision' => 'approve',
            'password' => 'password',
        ])
        ->assertRedirect();
    expect($requisition->fresh()->status)->toBe('visa_mp');

    $this->actingAs($pam)
        ->patch(route('requisitions.admin-decision', $requisition), ['decision' => 'reject'])
        ->assertForbidden();

    $this->actingAs($finance)
        ->patch(route('requisitions.finance-decision', $requisition), [
            'decision' => 'approve',
            'password' => 'password',
        ])
        ->assertRedirect();

    expect($requisition->fresh()->status)->toBe('visa_pam');

    $this->actingAs($finance)
        ->patch(route('requisitions.finance-decision', $requisition), ['decision' => 'reject'])
        ->assertForbidden();

    $this->actingAs($director)
        ->patch(route('requisitions.director-decision', $requisition), ['decision' => 'approve'])
        ->assertForbidden();

    $this->actingAs($pam)
        ->patch(route('requisitions.admin-decision', $requisition), [
            'decision' => 'approve',
            'password' => 'password',
        ])
        ->assertRedirect();

    expect($requisition->fresh()->status)->toBe('visa_admin');

    $this->actingAs($director)
        ->patch(route('requisitions.director-decision', $requisition), [
            'decision' => 'approve',
            'password' => 'password',
        ])
        ->assertRedirect();

    expect($requisition->fresh()->status)->toBe('ready_for_payment_request');
});

it('returns rejected requisitions from every approval level to the project manager', function () {
    foreach (['project_manager', 'finance', 'admin_manager', 'director'] as $roleName) {
        Role::firstOrCreate(['name' => $roleName, 'guard_name' => 'web']);
    }

    $project = Project::create([
        'name' => 'USIMAMIZI BORA',
        'full_name' => 'USIMAMIZI BORA',
    ]);
    $staff = User::factory()->create(['status' => 'active']);
    $manager = User::factory()->create(['status' => 'active', 'project_id' => $project->id]);
    $manager->assignRole('project_manager');
    $finance = User::factory()->create(['status' => 'active']);
    $finance->assignRole('finance');
    $pam = User::factory()->create(['status' => 'active']);
    $pam->assignRole('admin_manager');
    $director = User::factory()->create(['status' => 'active']);
    $director->assignRole('director');

    $requisition = Requisition::create([
        'user_id' => $staff->id,
        'project_id' => $project->id,
        'numero_requisition' => 'UB/11/102',
        'nature_requisition' => 'Achat',
        'projet' => $project->name,
        'devise' => 'USD',
        'montant_total' => 250,
        'status' => 'draft',
    ]);

    $this->actingAs($manager)
        ->patch(route('requisitions.manager-decision', $requisition), [
            'decision' => 'reject',
            'motif_rejet' => 'Modification PM',
        ])
        ->assertRedirect();
    expect($requisition->fresh()->status)->toBe('returned_to_project_manager');

    $requisition->forceFill(['status' => 'visa_mp'])->save();
    $this->actingAs($finance)
        ->patch(route('requisitions.finance-decision', $requisition), [
            'decision' => 'reject',
            'motif_rejet' => 'Modification Finance',
        ])
        ->assertRedirect();
    expect($requisition->fresh()->status)->toBe('returned_to_project_manager');

    $requisition->forceFill(['status' => 'visa_pam'])->save();
    $this->actingAs($pam)
        ->patch(route('requisitions.admin-decision', $requisition), [
            'decision' => 'reject',
            'motif_rejet' => 'Modification PAM',
        ])
        ->assertRedirect();
    expect($requisition->fresh()->status)->toBe('returned_to_project_manager');

    $requisition->forceFill(['status' => 'visa_admin'])->save();
    $this->actingAs($director)
        ->patch(route('requisitions.director-decision', $requisition), [
            'decision' => 'reject',
            'motif_rejet' => 'Modification Direction',
        ])
        ->assertRedirect();
    expect($requisition->fresh()->status)->toBe('returned_to_project_manager');
});

it('routes legacy urgent-director statuses back through the project manager', function () {
    foreach (['project_manager', 'director', 'finance'] as $roleName) {
        Role::firstOrCreate(['name' => $roleName, 'guard_name' => 'web']);
    }

    $project = Project::create([
        'name' => 'USIMAMIZI BORA',
        'full_name' => 'USIMAMIZI BORA',
    ]);
    $staff = User::factory()->create(['status' => 'active']);
    $manager = User::factory()->create(['status' => 'active', 'project_id' => $project->id]);
    $manager->assignRole('project_manager');
    $director = User::factory()->create(['status' => 'active']);
    $director->assignRole('director');

    CashRegister::create([
        'name' => 'Caisse principale',
        'code' => 'CP',
        'devise' => 'USD',
        'solde_actuel' => 0,
        'is_active' => true,
    ]);

    $requisition = Requisition::create([
        'user_id' => $staff->id,
        'project_id' => $project->id,
        'numero_requisition' => 'UB/11/103',
        'nature_requisition' => 'Achat',
        'projet' => $project->name,
        'caisse_decaissement' => 'Caisse principale',
        'devise' => 'USD',
        'montant_total' => 250,
        'is_urgent' => true,
        'status' => 'urgent_direction',
    ]);

    $this->actingAs($director)
        ->patch(route('requisitions.director-decision', $requisition), [
            'decision' => 'approve',
            'password' => 'password',
        ])
        ->assertForbidden();

    $this->actingAs($manager)
        ->patch(route('requisitions.manager-decision', $requisition), [
            'decision' => 'approve',
            'password' => 'password',
        ])
        ->assertRedirect();

    expect($requisition->fresh()->status)->toBe('visa_mp');
});
