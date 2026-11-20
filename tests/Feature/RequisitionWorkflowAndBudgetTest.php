<?php

namespace Tests\Feature;

use App\Models\BudgetLine;
use App\Models\CashRegister;
use App\Models\DailyExchangeRate;
use App\Models\Project;
use App\Models\Requisition;
use App\Models\SpecialSubmissionSession;
use App\Models\User;
use App\Notifications\RequisitionReadyForPaymentRequest;
use Carbon\Carbon;
use Illuminate\Foundation\Http\Middleware\ValidateCsrfToken;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Notification;
use Spatie\Permission\Models\Role;
use Spatie\Permission\PermissionRegistrar;
use Tests\TestCase;

class RequisitionWorkflowAndBudgetTest extends TestCase
{
    use RefreshDatabase;

    private Project $habima;
    private Project $mahuwa;
    private CashRegister $caisseEur;

    protected function setUp(): void
    {
        parent::setUp();

        $this->withoutMiddleware(ValidateCsrfToken::class);
        $this->app->make(PermissionRegistrar::class)->forgetCachedPermissions();

        foreach ([
            'admin', 'beneficiary', 'coordinator', 'dso',
            'project_manager', 'admin_manager', 'finance', 'director', 'purchaser',
        ] as $role) {
            Role::firstOrCreate(['name' => $role, 'guard_name' => 'web']);
        }

        $this->habima = Project::create(['name' => 'HABIMA', 'full_name' => 'Habima']);
        $this->mahuwa = Project::create(['name' => 'MAHUWA', 'full_name' => 'Mahuwa']);

        $this->caisseEur = CashRegister::create([
            'name' => 'Caisse Principale EUR',
            'code' => 'CP-EUR',
            'devise' => 'EUR',
            'is_active' => true,
        ]);

        DailyExchangeRate::create([
            'date_taux' => now()->toDateString(),
            'taux_eur_usd' => 1.0,
            'taux_eur_cdf' => 2800.0,
        ]);
    }

    protected function tearDown(): void
    {
        Carbon::setTestNow();
        parent::tearDown();
    }

    private function makeUser(string $role, ?Project $project = null): User
    {
        $user = User::factory()->create([
            'role' => $role,
            'status' => 'active',
            'project_id' => $project?->id,
            'signature_pin' => '1234',
        ]);
        $user->assignRole($role);

        return $user;
    }

    public function test_dso_can_submit_only_on_authorized_projects_within_window(): void
    {
        Carbon::setTestNow(Carbon::create(2026, 11, 21, 10, 0));

        $dso = $this->makeUser('dso', $this->habima);
        $dso->authorizedProjects()->sync([$this->habima->id, $this->mahuwa->id]);

        $autreProjet = Project::create(['name' => 'USUMADA', 'full_name' => 'Usumada']);

        $responseOk = $this->actingAs($dso)->post(route('requisitions.store'), [
            'nature_requisition' => 'Service',
            'projet' => $this->mahuwa->name,
            'target_month' => '2026-12',
            'caisse_decaissement' => $this->caisseEur->name,
            'devise' => 'EUR',
            'montant_total' => 500,
            'lignes' => [[
                'activite' => 'Aide sociale MAHUWA',
                'duree' => 1,
                'frais_unitaire' => 500,
                'total_ligne' => 500,
            ]],
        ]);
        $responseOk->assertRedirect(route('dashboard'));
        $this->assertDatabaseHas('requisitions', [
            'projet' => 'MAHUWA',
            'target_month' => '2026-12',
            'user_id' => $dso->id,
        ]);

        $responseForbidden = $this->actingAs($dso)->post(route('requisitions.store'), [
            'nature_requisition' => 'Service',
            'projet' => $autreProjet->name,
            'target_month' => '2026-12',
            'caisse_decaissement' => $this->caisseEur->name,
            'devise' => 'EUR',
            'montant_total' => 200,
            'lignes' => [[
                'activite' => 'Test interdit',
                'duree' => 1,
                'frais_unitaire' => 200,
                'total_ligne' => 200,
            ]],
        ]);
        $responseForbidden->assertStatus(403);
    }

    public function test_outside_window_blocked_until_director_approves_and_finance_opens_special_session(): void
    {
        Carbon::setTestNow(Carbon::create(2026, 11, 5, 9, 0));

        $staff = $this->makeUser('beneficiary', $this->habima);
        $pm = $this->makeUser('project_manager', $this->habima);
        $director = $this->makeUser('director');
        $finance = $this->makeUser('finance');

        $blocked = $this->actingAs($staff)->post(route('requisitions.store'), [
            'nature_requisition' => 'Achat',
            'projet' => $this->habima->name,
            'target_month' => '2026-11',
            'caisse_decaissement' => $this->caisseEur->name,
            'devise' => 'EUR',
            'montant_total' => 100,
            'lignes' => [['activite' => 'Papeterie', 'quantite' => 1, 'frais_unitaire' => 100, 'total_ligne' => 100]],
        ]);
        $blocked->assertSessionHasErrors('projet');

        $this->actingAs($pm)->post(route('special-sessions.request'), [
            'reason' => 'Activité urgente de début de mois',
            'allowed_target_month' => '2026-11',
        ]);
        $session = SpecialSubmissionSession::firstOrFail();

        $this->actingAs($director)->patch(route('special-sessions.director-decision', $session), [
            'decision' => 'approve',
        ]);

        $this->actingAs($finance)->post(route('special-sessions.open'), [
            'session_id' => $session->id,
            'duration_hours' => 24,
        ]);

        $allowed = $this->actingAs($staff)->post(route('requisitions.store'), [
            'nature_requisition' => 'Achat',
            'projet' => $this->habima->name,
            'target_month' => '2026-11',
            'caisse_decaissement' => $this->caisseEur->name,
            'devise' => 'EUR',
            'montant_total' => 100,
            'lignes' => [['activite' => 'Papeterie', 'quantite' => 1, 'frais_unitaire' => 100, 'total_ligne' => 100]],
        ]);
        $allowed->assertRedirect(route('dashboard'));
    }

    public function test_budget_is_engaged_at_mp_approval_and_blocks_concurrent_overrun(): void
    {
        Carbon::setTestNow(Carbon::create(2026, 11, 22, 10, 0));

        $budgetLine = BudgetLine::create([
            'project_id' => $this->habima->id,
            'code' => '5.1.24.a',
            'libelle' => 'Internet',
            'devise' => 'EUR',
            'budget_initial' => 100000,
            'montant_engage' => 0,
            'montant_decaisse' => 0,
            'solde' => 100000,
        ]);

        $staff = $this->makeUser('beneficiary', $this->habima);
        $pm = $this->makeUser('project_manager', $this->habima);

        $this->actingAs($staff)->post(route('requisitions.store'), [
            'nature_requisition' => 'Service',
            'projet' => $this->habima->name,
            'caisse_decaissement' => $this->caisseEur->name,
            'devise' => 'EUR',
            'montant_total' => 10000,
            'lignes' => [['activite' => 'Connexion', 'duree' => 1, 'frais_unitaire' => 10000, 'total_ligne' => 10000]],
        ]);
        $req1 = Requisition::with('demandes')->firstOrFail();

        $this->actingAs($pm)->patch(route('requisitions.manager-decision', $req1), [
            'decision' => 'approve',
            'pin' => '1234',
            'articles' => [[
                'id' => $req1->demandes->first()->id,
                'activite' => 'Connexion',
                'quantiteOuDuree' => 1,
                'prixUnitaire' => 10000,
                'code_allocation' => '5.1.24.a',
            ]],
        ]);

        $budgetLine->refresh();
        $this->assertEquals(10000.0, (float) $budgetLine->montant_engage);
        $this->assertEquals(0.0, (float) $budgetLine->montant_decaisse);
        $this->assertEquals(90000.0, (float) $budgetLine->solde);

        $this->actingAs($staff)->post(route('requisitions.store'), [
            'nature_requisition' => 'Service',
            'projet' => $this->habima->name,
            'caisse_decaissement' => $this->caisseEur->name,
            'devise' => 'EUR',
            'montant_total' => 95000,
            'lignes' => [['activite' => 'Fibre', 'duree' => 1, 'frais_unitaire' => 95000, 'total_ligne' => 95000]],
        ]);
        $req2 = Requisition::with('demandes')->where('id', '!=', $req1->id)->firstOrFail();

        $overrun = $this->actingAs($pm)->patch(route('requisitions.manager-decision', $req2), [
            'decision' => 'approve',
            'pin' => '1234',
            'articles' => [[
                'id' => $req2->demandes->first()->id,
                'activite' => 'Fibre',
                'quantiteOuDuree' => 1,
                'prixUnitaire' => 95000,
                'code_allocation' => '5.1.24.a',
            ]],
        ]);
        $overrun->assertSessionHasErrors('pin');
        $this->assertEquals('draft', $req2->fresh()->status);
    }

    public function test_director_approval_routes_service_requisition_to_project_manager_only(): void
    {
        Notification::fake();
        Carbon::setTestNow(Carbon::create(2026, 11, 22, 10, 0));

        $pm = $this->makeUser('project_manager', $this->habima);
        $purchaser = $this->makeUser('purchaser');
        $director = $this->makeUser('director');
        $staff = $this->makeUser('beneficiary', $this->habima);

        $reqService = Requisition::create([
            'user_id' => $staff->id,
            'project_id' => $this->habima->id,
            'numero_requisition' => 'HA/11/001',
            'target_month' => '2026-12',
            'nature_requisition' => 'Service',
            'projet' => $this->habima->name,
            'caisse_decaissement' => $this->caisseEur->name,
            'devise' => 'EUR',
            'montant_total' => 300,
            'status' => 'visa_admin',
        ]);

        $this->actingAs($director)->patch(route('requisitions.director-decision', $reqService), [
            'decision' => 'approve',
            'pin' => '1234',
        ]);

        $this->assertEquals('ready_for_payment_request', $reqService->fresh()->status);
        Notification::assertSentTo($pm, RequisitionReadyForPaymentRequest::class);
        Notification::assertNotSentTo($purchaser, RequisitionReadyForPaymentRequest::class);
    }

    public function test_director_approval_routes_achat_requisition_to_purchaser_only(): void
    {
        Notification::fake();
        Carbon::setTestNow(Carbon::create(2026, 11, 22, 10, 0));

        $pm = $this->makeUser('project_manager', $this->habima);
        $purchaser = $this->makeUser('purchaser');
        $director = $this->makeUser('director');
        $staff = $this->makeUser('beneficiary', $this->habima);

        $reqAchat = Requisition::create([
            'user_id' => $staff->id,
            'project_id' => $this->habima->id,
            'numero_requisition' => 'HA/11/002',
            'target_month' => '2026-12',
            'nature_requisition' => 'Achat',
            'projet' => $this->habima->name,
            'caisse_decaissement' => $this->caisseEur->name,
            'devise' => 'EUR',
            'montant_total' => 500,
            'status' => 'visa_admin',
        ]);

        $this->actingAs($director)->patch(route('requisitions.director-decision', $reqAchat), [
            'decision' => 'approve',
            'pin' => '1234',
        ]);

        $this->assertEquals('ready_for_payment_request', $reqAchat->fresh()->status);
        Notification::assertSentTo($purchaser, RequisitionReadyForPaymentRequest::class);
        Notification::assertNotSentTo($pm, RequisitionReadyForPaymentRequest::class);
    }

    public function test_expired_month_unprocessed_requisition_is_archived_and_releases_engaged_budget(): void
    {
        Carbon::setTestNow(Carbon::create(2026, 11, 22, 10, 0));

        $budgetLine = BudgetLine::create([
            'project_id' => $this->habima->id,
            'code' => '5.1.24.a',
            'libelle' => 'Internet',
            'devise' => 'EUR',
            'budget_initial' => 50000,
            'montant_engage' => 0,
            'montant_decaisse' => 0,
            'solde' => 50000,
        ]);

        $staff = $this->makeUser('beneficiary', $this->habima);
        $pm = $this->makeUser('project_manager', $this->habima);

        $this->actingAs($staff)->post(route('requisitions.store'), [
            'nature_requisition' => 'Service',
            'projet' => $this->habima->name,
            'target_month' => '2026-11',
            'caisse_decaissement' => $this->caisseEur->name,
            'devise' => 'EUR',
            'montant_total' => 10000,
            'lignes' => [['activite' => 'Prestation Nov', 'duree' => 1, 'frais_unitaire' => 10000, 'total_ligne' => 10000]],
        ]);
        $req = Requisition::with('demandes')->firstOrFail();

        $this->actingAs($pm)->patch(route('requisitions.manager-decision', $req), [
            'decision' => 'approve',
            'pin' => '1234',
            'articles' => [[
                'id' => $req->demandes->first()->id,
                'activite' => 'Prestation Nov',
                'quantiteOuDuree' => 1,
                'prixUnitaire' => 10000,
                'code_allocation' => '5.1.24.a',
            ]],
        ]);

        $this->assertEquals(40000.0, (float) $budgetLine->fresh()->solde);

        Carbon::setTestNow(Carbon::create(2026, 12, 1, 0, 10));
        $this->artisan('requisitions:archive-expired')->assertSuccessful();

        $req->refresh();
        $budgetLine->refresh();

        $this->assertTrue($req->is_archived);
        $this->assertEquals('archived_unprocessed', $req->status);
        $this->assertEquals(0.0, (float) $budgetLine->montant_engage);
        $this->assertEquals(50000.0, (float) $budgetLine->solde);
    }
}