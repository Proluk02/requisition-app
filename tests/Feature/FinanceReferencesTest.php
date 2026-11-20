<?php

namespace Tests\Feature;

use App\Models\BankAccount;
use App\Models\CashRegister;
use App\Models\StaffMember;
use App\Models\Supplier;
use App\Models\SupplierDocument;
use App\Models\User;
use Illuminate\Foundation\Http\Middleware\ValidateCsrfToken;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;
use PhpOffice\PhpSpreadsheet\Spreadsheet;
use PhpOffice\PhpSpreadsheet\Writer\Xlsx;
use Spatie\Permission\Models\Role;
use Spatie\Permission\PermissionRegistrar;
use Tests\TestCase;

class FinanceReferencesTest extends TestCase
{
    use RefreshDatabase;

    private User $finance;
    private User $staff;

    protected function setUp(): void
    {
        parent::setUp();

        $this->withoutMiddleware(ValidateCsrfToken::class);
        $this->app->make(PermissionRegistrar::class)->forgetCachedPermissions();

        foreach (['finance', 'beneficiary', 'admin'] as $role) {
            Role::firstOrCreate(['name' => $role, 'guard_name' => 'web']);
        }

        $this->finance = User::factory()->create(['role' => 'finance', 'status' => 'active']);
        $this->finance->assignRole('finance');

        $this->staff = User::factory()->create(['role' => 'beneficiary', 'status' => 'active']);
        $this->staff->assignRole('beneficiary');
    }

    public function test_non_finance_cannot_access_finance_references(): void
    {
        $this->actingAs($this->staff)->get(route('finance.suppliers.index'))->assertStatus(403);
        $this->actingAs($this->staff)->get(route('finance.bank-accounts.index'))->assertStatus(403);
        $this->actingAs($this->staff)->get(route('finance.cash-registers.index'))->assertStatus(403);
        $this->actingAs($this->staff)->get(route('finance.staff-members.index'))->assertStatus(403);
    }

    public function test_finance_can_manage_rdc_supplier_and_upload_contract_document(): void
    {
        Storage::fake('public');

        $response = $this->actingAs($this->finance)->post(route('finance.suppliers.store'), [
            'raison_sociale' => 'Ets ADONAI',
            'forme_juridique' => 'Etablissement',
            'num_impot' => 'A2600999X',
            'rccm' => 'CD/KWZ/RCCM/26-A-010',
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
        $response->assertSessionHasNoErrors();

        $supplier = Supplier::firstOrFail();
        $this->assertStringStartsWith('FRN-', $supplier->code_fournisseur);
        $this->assertEquals('0992028194', $supplier->telephone_principal);

        $file = UploadedFile::fake()->create('contrat_adonai.pdf', 150, 'application/pdf');
        $docResponse = $this->actingAs($this->finance)->post(route('finance.suppliers.documents.store', $supplier), [
            'type_document' => 'Contrat_Partenariat',
            'numero_document' => 'CTR-2026-01',
            'statut_verification' => 'Valide',
            'file' => $file,
        ]);
        $docResponse->assertSessionHasNoErrors();

        $doc = SupplierDocument::firstOrFail();
        Storage::disk('public')->assertExists($doc->chemin_fichier);

        $this->actingAs($this->finance)->delete(route('finance.suppliers.destroy', $supplier))
            ->assertSessionHasNoErrors();
        $this->assertDatabaseCount('suppliers', 0);
        $this->assertDatabaseCount('supplier_documents', 0);
    }

    public function test_finance_can_import_suppliers_from_excel_and_preserve_leading_zero(): void
    {
        $spreadsheet = new Spreadsheet();
        $sheet = $spreadsheet->getActiveSheet();
        $sheet->fromArray([
            ['Raison Sociale', 'Forme Juridique', 'Num Impot', 'Adresse Physique', 'Telephone Principal', 'Banque', 'Compte Bancaire', 'Devise', 'Statut'],
            ['Boulangerie Kolwezi', 'SARL', 'A2600777Z', 'Av Sendwe N°12', 992028194, 'EquityBCDC', '000112233USD', 'USD', 'Actif'],
        ]);

        $tmp = tempnam(sys_get_temp_dir(), 'sup_imp_').'.xlsx';
        (new Xlsx($spreadsheet))->save($tmp);

        $uploaded = new UploadedFile($tmp, 'fournisseurs.xlsx', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', null, true);

        $this->actingAs($this->finance)->post(route('finance.suppliers.import'), [
            'file' => $uploaded,
        ])->assertSessionHasNoErrors();

        $supplier = Supplier::where('raison_sociale', 'Boulangerie Kolwezi')->firstOrFail();
        $this->assertEquals('0992028194', $supplier->telephone_principal);
        $this->assertEquals('Actif', $supplier->statut);

        @unlink($tmp);
    }

    public function test_finance_can_manage_bank_accounts_and_cash_registers_without_balances(): void
    {
        $this->actingAs($this->finance)->post(route('finance.bank-accounts.store'), [
            'label' => 'Compte Principal',
            'bank_name' => 'Rawbank',
            'account_number' => '00017255001000701642864USD',
            'currency' => 'USD',
            'code' => 'OC1',
            'is_active' => true,
        ])->assertSessionHasNoErrors();

        $account = BankAccount::firstOrFail();

        $this->actingAs($this->finance)->post(route('finance.cash-registers.store'), [
            'name' => 'Caisse Principale',
            'code' => 'CP-USD',
            'devise' => 'USD',
            'bank_account_id' => $account->id,
            'is_active' => true,
        ])->assertSessionHasNoErrors();

        $caisse = CashRegister::firstOrFail();
        $this->assertEquals($account->id, $caisse->bank_account_id);

        // Devise différente bloquée
        $fcAccount = BankAccount::create([
            'label' => 'Saint Jean Eudes',
            'bank_name' => 'Rawbank',
            'account_number' => '00017255001000718203771CDF',
            'currency' => 'FC',
            'is_active' => true,
        ]);

        $this->actingAs($this->finance)->patch(route('finance.cash-registers.link-bank-account', $caisse), [
            'bank_account_id' => $fcAccount->id,
        ])->assertSessionHasErrors('bank_account_id');
    }

    public function test_finance_can_manage_staff_members_for_advances(): void
    {
        $this->actingAs($this->finance)->post(route('finance.staff-members.store'), [
            'matricule' => 'bp099',
            'full_name' => 'Jean Test',
            'position' => 'Social Worker',
            'phone' => '0850000001',
            'is_active' => true,
        ])->assertSessionHasNoErrors();

        $staff = StaffMember::firstOrFail();
        $this->assertEquals('BP099', $staff->matricule);
    }
}