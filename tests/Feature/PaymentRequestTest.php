<?php

namespace Tests\Feature;

use App\Models\BankAccount;
use App\Models\BudgetLine;
use App\Models\CashRegister;
use App\Models\DailyExchangeRate;
use App\Models\Donor;
use App\Models\ExpenditureType;
use App\Models\PaymentRequest;
use App\Models\Project;
use App\Models\Requisition;
use App\Models\StaffMember;
use App\Models\Supplier;
use App\Models\User;
use Carbon\Carbon;
use Illuminate\Foundation\Http\Middleware\ValidateCsrfToken;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Spatie\Permission\Models\Role;
use Spatie\Permission\PermissionRegistrar;
use setasign\Fpdi\Fpdi;
use setasign\Fpdi\PdfParser\StreamReader;
use Tests\TestCase;

class PaymentRequestTest extends TestCase
{
    use RefreshDatabase;

    private Project $habima;
    private BankAccount $bankUsd;
    private CashRegister $caisseUsd;
    private BudgetLine $budgetLine;
    private Supplier $supplier;
    private StaffMember $staffMember;

    protected function setUp(): void
    {
        parent::setUp();

        $this->withoutMiddleware(ValidateCsrfToken::class);
        $this->app->make(PermissionRegistrar::class)->forgetCachedPermissions();

        foreach ([
            'admin', 'beneficiary', 'project_manager', 'admin_manager',
            'finance', 'director', 'purchaser', 'coordinator', 'dso',
        ] as $role) {
            Role::firstOrCreate(['name' => $role, 'guard_name' => 'web']);
        }

        Carbon::setTestNow(Carbon::create(2026, 11, 22, 10, 0));

        $this->habima = Project::create(['name' => 'HABIMA', 'full_name' => 'Habima']);
        $donor = Donor::create(['name' => 'MERCEDES 2026', 'code' => 'MRD001']);

        $this->bankUsd = BankAccount::create([
            'label' => 'Compte Principal',
            'bank_name' => 'Rawbank',
            'account_number' => '00017255001000701642864USD',
            'currency' => 'USD',
            'code' => 'OC3',
            'is_active' => true,
        ]);

        $this->caisseUsd = CashRegister::create([
            'name' => 'Compte Principal',
            'code' => 'CP-USD',
            'devise' => 'USD',
            'bank_account_id' => $this->bankUsd->id,
            'is_active' => true,
        ]);

        DailyExchangeRate::create([
            'date_taux' => now()->toDateString(),
            'taux_eur_usd' => 1.0,
            'taux_eur_cdf' => 2800.0,
        ]);

        $this->budgetLine = BudgetLine::create([
            'project_id' => $this->habima->id,
            'donor_id' => $donor->id,
            'code' => '5.1.24.a',
            'libelle' => 'Internet',
            'devise' => 'EUR',
            'budget_initial' => 100000,
            'montant_engage' => 0,
            'montant_decaisse' => 0,
            'solde' => 100000,
        ]);

        $this->supplier = Supplier::create([
            'code_fournisseur' => 'FRN-2026-001',
            'raison_sociale' => 'Ets ADONAI',
            'forme_juridique' => 'Etablissement',
            'num_impot' => 'A2600001X',
            'adresse_physique' => '862 AV LDKabila C/Dilala',
            'ville' => 'Kolwezi',
            'province' => 'Lualaba',
            'telephone_principal' => '0992028194',
            'email' => 'contact@adonai.cd',
            'nom_banque' => 'Rawbank',
            'numero_compte_bancaire' => '1083607771018 USD',
            'devise_principale' => 'USD',
            'statut' => 'Actif',
        ]);

        $this->staffMember = StaffMember::create([
            'matricule' => 'BP036',
            'full_name' => 'SANGU MUSANJI Fabrice',
            'position' => 'Procurement',
            'phone' => '0850000036',
            'is_active' => true,
        ]);

        ExpenditureType::create(['name' => 'Internet', 'is_active' => true]);
        ExpenditureType::create(['name' => 'Advance', 'is_active' => true]);
    }

    protected function tearDown(): void
    {
        Carbon::setTestNow();
        parent::tearDown();
    }

    private function makeUser(string $role, string $name, ?Project $project = null): User
    {
        $user = User::factory()->create([
            'name' => $name,
            'role' => $role,
            'status' => 'active',
            'project_id' => $project?->id,
            'signature_pin' => '1234',
        ]);
        $user->assignRole($role);

        return $user;
    }

    private function approveFullRequisition(string $nature, float $amount): array
    {
        $staff = $this->makeUser('beneficiary', 'Initiateur Test', $this->habima);
        $pm = $this->makeUser('project_manager', 'Chef Projet Test', $this->habima);
        $pam = $this->makeUser('admin_manager', 'PAM Test');
        $finance = $this->makeUser('finance', 'Philippe Kayembe');
        $director = $this->makeUser('director', 'Bernadette MUINDI');
        $purchaser = $this->makeUser('purchaser', 'Fabrice Sangu');

        $this->actingAs($staff)->post(route('requisitions.store'), [
            'nature_requisition' => $nature,
            'projet' => $this->habima->name,
            'target_month' => '2026-12',
            'caisse_decaissement' => $this->caisseUsd->name,
            'devise' => 'USD',
            'montant_total' => $amount,
            'lignes' => [[
                'activite' => 'Connexion Internet Mahuwa',
                'quantite' => 1,
                'duree' => 1,
                'frais_unitaire' => $amount,
                'total_ligne' => $amount,
            ]],
        ])->assertRedirect(route('dashboard'));

        $req = Requisition::with('demandes')->firstOrFail();

        // 1. Visa PM (engage le montant en somme flottante)
        $this->actingAs($pm)->patch(route('requisitions.manager-decision', $req), [
            'decision' => 'approve',
            'pin' => '1234',
            'articles' => [[
                'id' => $req->demandes->first()->id,
                'activite' => 'Connexion Internet Mahuwa',
                'quantiteOuDuree' => 1,
                'prixUnitaire' => $amount,
                'code_allocation' => '5.1.24.a',
            ]],
        ])->assertSessionHasNoErrors();

        // 2. Visa Finance
        $this->actingAs($finance)->patch(route('requisitions.finance-decision', $req), [
            'decision' => 'approve',
            'pin' => '1234',
        ])->assertSessionHasNoErrors();

        // 3. Visa PAM
        $this->actingAs($pam)->patch(route('requisitions.admin-decision', $req), [
            'decision' => 'approve',
            'pin' => '1234',
        ])->assertSessionHasNoErrors();

        // 4. Approbation Directrice -> ready_for_payment_request
        $this->actingAs($director)->patch(route('requisitions.director-decision', $req), [
            'decision' => 'approve',
            'pin' => '1234',
        ])->assertSessionHasNoErrors();

        return [$req->fresh(), $pm, $purchaser, $finance, $director];
    }

    public function test_achat_payment_request_draft_finalization_confirms_budget_locks_forever_and_generates_pdf(): void
    {
        [$req, $pm, $purchaser] = $this->approveFullRequisition('Achat', 10000.0);

        // Vérifie que le montant est encore flottant (engagé = 10000, décaissé = 0, solde = 90000)
        $this->budgetLine->refresh();
        $this->assertEquals(10000.0, (float) $this->budgetLine->montant_engage);
        $this->assertEquals(0.0, (float) $this->budgetLine->montant_decaisse);
        $this->assertEquals(90000.0, (float) $this->budgetLine->solde);

        // Sécurité : le PM ne peut pas créer le PR d'une réquisition Achat
        $this->actingAs($pm)
            ->get(route('payment-requests.create-from-requisition', $req))
            ->assertStatus(403);

        // Le Purchaser accède au formulaire pré-rempli
        $this->actingAs($purchaser)
            ->get(route('payment-requests.create-from-requisition', $req))
            ->assertStatus(200);

        // 1. Enregistrement en BROUILLON -> budget toujours flottant (non confirmé)
        $this->actingAs($purchaser)->post(route('payment-requests.store-or-update', $req), [
            'finalize' => false,
            'voucher_type' => 'Check Request Voucher',
            'caisse_label' => 'Compte Principal',
            'payee_type' => 'supplier',
            'supplier_id' => $this->supplier->id,
            'payable_to_name' => $this->supplier->raison_sociale,
            'request_date' => '2026-11-22',
            'bank_account_id' => $this->bankUsd->id,
            'items' => [[
                'description' => 'Connexion Internet Mahuwa',
                'charge_name' => 'BP-KLZ',
                'donor_code' => 'MRD001',
                'project_code' => 'OC3',
                'logfram_code' => '5.1.24.a',
                'expenditure_type' => 'Internet',
                'amount' => 10000.0,
            ]],
        ])->assertSessionHasNoErrors();

        $pr = PaymentRequest::firstOrFail();
        $this->assertEquals('draft', $pr->status);
        $this->assertFalse($pr->is_locked);
        $this->assertEquals('pr_draft', $req->fresh()->status);
        $this->assertEquals(10000.0, (float) $this->budgetLine->fresh()->montant_engage);
        $this->assertEquals(0.0, (float) $this->budgetLine->fresh()->montant_decaisse);

        // 2. VALIDATION DÉFINITIVE -> verrouille à vie et confirme la déduction budgétaire !
        $this->actingAs($purchaser)->post(route('payment-requests.store-or-update', $req), [
            'finalize' => true,
            'voucher_type' => 'Check Request Voucher',
            'caisse_label' => 'Compte Principal',
            'payee_type' => 'supplier',
            'supplier_id' => $this->supplier->id,
            'payable_to_name' => $this->supplier->raison_sociale,
            'invoice_number' => '456',
            'invoice_date' => '2026-11-20',
            'request_date' => '2026-11-22',
            'bank_account_id' => $this->bankUsd->id,
            'items' => [[
                'description' => 'Connexion Internet Mahuwa',
                'charge_name' => 'BP-KLZ',
                'donor_code' => 'MRD001',
                'project_code' => 'OC3',
                'logfram_code' => '5.1.24.a',
                'expenditure_type' => 'Internet',
                'amount' => 10000.0,
            ]],
        ])->assertRedirect(route('payment-requests.show', $pr->id));

        $pr->refresh();
        $this->budgetLine->refresh();

        $this->assertEquals('validated', $pr->status);
        $this->assertTrue($pr->is_locked);
        $this->assertEquals('completed', $req->fresh()->status);

        // Vérification exacte du passage Engagé -> Décaissé confirmé
        $this->assertEquals(0.0, (float) $this->budgetLine->montant_engage);
        $this->assertEquals(10000.0, (float) $this->budgetLine->montant_decaisse);
        $this->assertEquals(90000.0, (float) $this->budgetLine->solde);

        // Vérification des 3 signataires pour ACHAT
        $this->assertEquals('Fabrice Sangu', $pr->prepared_by_name);
        $this->assertEquals('Procurement', $pr->prepared_by_position);
        $this->assertEquals('Philippe Kayembe', $pr->reviewed_by_name);
        $this->assertEquals('Finance Manager', $pr->reviewed_by_position);
        $this->assertEquals('Bernadette MUINDI', $pr->approved_by_name);
        $this->assertEquals('BP Director', $pr->approved_by_position);

        // Immuabilité : toute tentative de modification après verrouillage échoue (403)
        $this->actingAs($purchaser)->post(route('payment-requests.store-or-update', $req), [
            'finalize' => true,
            'voucher_type' => 'Check Request Voucher',
            'payee_type' => 'supplier',
            'supplier_id' => $this->supplier->id,
            'payable_to_name' => 'Tentative fraude',
            'request_date' => '2026-11-22',
            'bank_account_id' => $this->bankUsd->id,
            'items' => [[
                'description' => 'Modif',
                'expenditure_type' => 'Internet',
                'amount' => 10000.0,
            ]],
        ])->assertStatus(403);

        // Téléchargement PDF officiel
        $pdfResponse = $this->actingAs($purchaser)->get(route('payment-requests.pdf', $pr));
        $pdfResponse->assertStatus(200);
        $this->assertStringContainsString('application/pdf', (string) $pdfResponse->headers->get('content-type'));

        $combinedPdf = new Fpdi;
        $pageCount = $combinedPdf->setSourceFile(StreamReader::createByString($pdfResponse->getContent()));
        $this->assertGreaterThan(1, $pageCount);

        $firstPage = $combinedPdf->getTemplateSize($combinedPdf->importPage(1));
        $lastPage = $combinedPdf->getTemplateSize($combinedPdf->importPage($pageCount));
        $this->assertGreaterThan($firstPage['height'], $firstPage['width']);
        $this->assertGreaterThan($lastPage['width'], $lastPage['height']);
    }

    public function test_service_payment_request_for_staff_advance_assigns_pm_as_preparer(): void
    {
        [$req, $pm, $purchaser] = $this->approveFullRequisition('Service', 500.0);

        // Sécurité : le Purchaser ne peut pas créer le PR d'une réquisition Service
        $this->actingAs($purchaser)
            ->get(route('payment-requests.create-from-requisition', $req))
            ->assertStatus(403);

        $this->actingAs($pm)->post(route('payment-requests.store-or-update', $req), [
            'finalize' => true,
            'voucher_type' => 'Check Request Voucher',
            'payee_type' => 'staff',
            'staff_member_id' => $this->staffMember->id,
            'payable_to_name' => $this->staffMember->full_name,
            'payable_to_matricule' => $this->staffMember->matricule,
            'request_date' => '2026-11-22',
            'bank_account_id' => $this->bankUsd->id,
            'items' => [[
                'description' => 'Avance mission terrain',
                'charge_name' => 'BP-KLZ',
                'donor_code' => 'MRD001',
                'project_code' => 'OC3',
                'logfram_code' => '5.1.24.a',
                'expenditure_type' => 'Advance',
                'amount' => 500.0,
            ]],
        ])->assertSessionHasNoErrors();

        $pr = PaymentRequest::firstOrFail();
        $this->assertEquals('staff', $pr->payee_type);
        $this->assertEquals('BP036', $pr->payable_to_matricule);

        // Vérification des 3 signataires pour SERVICE
        $this->assertEquals('Chef Projet Test', $pr->prepared_by_name);
        $this->assertEquals('Project Manager', $pr->prepared_by_position);
        $this->assertEquals('Philippe Kayembe', $pr->reviewed_by_name);
        $this->assertEquals('Finance Manager', $pr->reviewed_by_position);
        $this->assertEquals('Bernadette MUINDI', $pr->approved_by_name);
        $this->assertEquals('BP Director', $pr->approved_by_position);
    }
}