<?php

use App\Http\Controllers\Admin\BackupController;
use App\Http\Controllers\Admin\CashRegisterController;
use App\Http\Controllers\Admin\ProjectController;
use App\Http\Controllers\Admin\SiteController;
use App\Http\Controllers\Admin\UserController;
use App\Http\Controllers\Auth\GoogleController;
use App\Http\Controllers\DailyExchangeRateController;
use App\Http\Controllers\DashboardController;
use App\Http\Controllers\DelegationController;
use App\Http\Controllers\Finance\BankAccountController;
use App\Http\Controllers\Finance\BudgetController;
use App\Http\Controllers\Finance\CashRegisterController as FinanceCashRegisterController;
use App\Http\Controllers\Finance\StaffMemberController;
use App\Http\Controllers\Finance\SupplierController;
use App\Http\Controllers\LocaleController;
use App\Http\Controllers\PaymentRequestController;
use App\Http\Controllers\ProfileController;
use App\Http\Controllers\ProjectManager\ReportingController;
use App\Http\Controllers\RequisitionController;
use App\Http\Controllers\SignatureVerificationController;
use App\Http\Controllers\SpecialSubmissionSessionController;
use App\Models\CashRegister;
use App\Models\Project;
use App\Services\BudgetEngagementService;
use App\Services\SubmissionWindowService;
use Illuminate\Foundation\Application;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Route;
use Inertia\Inertia;

Route::get('/', function () {
    return Inertia::render('Welcome', [
        'canLogin' => Route::has('login'),
        'canRegister' => false,
        'laravelVersion' => Application::VERSION,
        'phpVersion' => PHP_VERSION,
    ]);
});

Route::post('/locale/{locale}', [LocaleController::class, 'switch'])->name('locale.switch');

Route::get('auth/google', [GoogleController::class, 'redirectToGoogle'])->name('google.login');
Route::get('auth/google/callback', [GoogleController::class, 'handleGoogleCallback'])->name('google.callback');

Route::middleware(['auth', 'active', 'role:admin'])->prefix('admin')->name('admin.')->group(function () {
    Route::get('/users', [UserController::class, 'index'])->name('users.index');
    Route::get('/users/create', [UserController::class, 'create'])->name('users.create');
    Route::post('/users', [UserController::class, 'store'])->name('users.store');
    Route::get('/users/{user}/edit', [UserController::class, 'edit'])->name('users.edit');
    Route::put('/users/{user}', [UserController::class, 'update'])->name('users.update');
    Route::patch('/users/{user}/toggle-status', [UserController::class, 'toggleStatus'])->name('users.toggle-status');
    Route::delete('/users/{user}', [UserController::class, 'destroy'])->name('users.destroy');

    Route::get('/projects', [ProjectController::class, 'index'])->name('projects.index');
    Route::post('/projects', [ProjectController::class, 'store'])->name('projects.store');
    Route::put('/projects/{project}', [ProjectController::class, 'update'])->name('projects.update');
    Route::delete('/projects/{project}', [ProjectController::class, 'destroy'])->name('projects.destroy');

    Route::get('/sites', [SiteController::class, 'index'])->name('sites.index');
    Route::post('/sites', [SiteController::class, 'store'])->name('sites.store');
    Route::put('/sites/{site}', [SiteController::class, 'update'])->name('sites.update');
    Route::delete('/sites/{site}', [SiteController::class, 'destroy'])->name('sites.destroy');

    Route::get('/cash-registers', [CashRegisterController::class, 'index'])->name('cash-registers.index');
    Route::post('/cash-registers', [CashRegisterController::class, 'store'])->name('cash-registers.store');
    Route::put('/cash-registers/{cashRegister}', [CashRegisterController::class, 'update'])->name('cash-registers.update');
    Route::delete('/cash-registers/{cashRegister}', [CashRegisterController::class, 'destroy'])->name('cash-registers.destroy');

    Route::get('/backup/download', [BackupController::class, 'download'])->name('backup.download');
});

Route::middleware(['auth', 'active'])->group(function () {
    Route::get('/dashboard', [DashboardController::class, 'index'])->name('dashboard');

    Route::get('/director/dashboard', [DashboardController::class, 'directorDashboard'])->name('director.dashboard');
    Route::get('/director/projects', [DashboardController::class, 'directorProjects'])->name('director.projects');
    Route::get('/director/urgences', [DashboardController::class, 'directorUrgences'])->name('director.urgences');

    Route::get('/pm/reporting', [ReportingController::class, 'index'])->name('pm.reporting.index');

    // Délégation de signature (Titulaire -> Adjoint)
    Route::post('/delegation/delegate', [DelegationController::class, 'delegate'])->name('delegation.delegate');
    Route::post('/delegation/revoke', [DelegationController::class, 'revoke'])->name('delegation.revoke');

    Route::prefix('special-sessions')->name('special-sessions.')->group(function () {
        Route::post('/request', [SpecialSubmissionSessionController::class, 'request'])->name('request');
        Route::patch('/{session}/director-decision', [SpecialSubmissionSessionController::class, 'directorDecision'])->name('director-decision');
        Route::post('/open', [SpecialSubmissionSessionController::class, 'openByFinance'])->name('open');
        Route::patch('/{session}/close', [SpecialSubmissionSessionController::class, 'close'])->name('close');
    });

    Route::prefix('finance')->name('finance.')->middleware('role:finance')->group(function () {
        Route::get('/requisitions', [DashboardController::class, 'finance'])->name('dashboard');

        Route::get('/exchange-rates', [DailyExchangeRateController::class, 'index'])
            ->name('exchange-rates.index');
        Route::post('/exchange-rates', [DailyExchangeRateController::class, 'store'])
            ->name('exchange-rates.store');
        Route::put('/exchange-rates/{exchangeRate}', [DailyExchangeRateController::class, 'update'])
            ->name('exchange-rates.update');
        Route::delete('/exchange-rates/{exchangeRate}', [DailyExchangeRateController::class, 'destroy'])
            ->name('exchange-rates.destroy');

        Route::get('/budgets', [BudgetController::class, 'index'])->name('budgets.index');
        Route::get('/budgets/import', [BudgetController::class, 'importForm'])->name('budgets.import-form');
        Route::post('/budgets/import', [BudgetController::class, 'import'])->name('budgets.import');

        Route::post('/budgets/lines', [BudgetController::class, 'storeBudgetLine'])->name('budgets.lines.store');
        Route::put('/budgets/lines/{budgetLine}', [BudgetController::class, 'updateBudgetLine'])->name('budgets.lines.update');
        Route::delete('/budgets/lines/{budgetLine}', [BudgetController::class, 'destroyBudgetLine'])->name('budgets.lines.destroy');

        Route::post('/donors', [BudgetController::class, 'storeDonor'])->name('donors.store');
        Route::put('/donors/{donor}', [BudgetController::class, 'updateDonor'])->name('donors.update');
        Route::delete('/donors/{donor}', [BudgetController::class, 'destroyDonor'])->name('donors.destroy');

        // Fournisseurs RDC (CRUD complet + Dossiers/Contrats + Import Excel)
        Route::get('/suppliers', [SupplierController::class, 'index'])->name('suppliers.index');
        Route::post('/suppliers', [SupplierController::class, 'store'])->name('suppliers.store');
        Route::put('/suppliers/{supplier}', [SupplierController::class, 'update'])->name('suppliers.update');
        Route::delete('/suppliers/{supplier}', [SupplierController::class, 'destroy'])->name('suppliers.destroy');
        Route::post('/suppliers/import', [SupplierController::class, 'import'])->name('suppliers.import');
        Route::get('/suppliers/template', [SupplierController::class, 'template'])->name('suppliers.template');
        Route::post('/suppliers/{supplier}/documents', [SupplierController::class, 'storeDocument'])->name('suppliers.documents.store');
        Route::patch('/suppliers/documents/{document}/status', [SupplierController::class, 'updateDocumentStatus'])->name('suppliers.documents.status');
        Route::get('/suppliers/documents/{document}', [SupplierController::class, 'showDocument'])->name('suppliers.documents.show');
        Route::delete('/suppliers/documents/{document}', [SupplierController::class, 'destroyDocument'])->name('suppliers.documents.destroy');

        // Comptes Bancaires (sans solde)
        Route::get('/bank-accounts', [BankAccountController::class, 'index'])->name('bank-accounts.index');
        Route::post('/bank-accounts', [BankAccountController::class, 'store'])->name('bank-accounts.store');
        Route::put('/bank-accounts/{bankAccount}', [BankAccountController::class, 'update'])->name('bank-accounts.update');
        Route::delete('/bank-accounts/{bankAccount}', [BankAccountController::class, 'destroy'])->name('bank-accounts.destroy');
        Route::patch('/cash-registers/{cashRegister}/link-bank-account', [BankAccountController::class, 'linkCashRegister'])->name('cash-registers.link-bank-account');

        // Caisses / Sources de paiement (sans solde)
        Route::get('/cash-registers', [FinanceCashRegisterController::class, 'index'])->name('cash-registers.index');
        Route::post('/cash-registers', [FinanceCashRegisterController::class, 'store'])->name('cash-registers.store');
        Route::put('/cash-registers/{cashRegister}', [FinanceCashRegisterController::class, 'update'])->name('cash-registers.update');
        Route::delete('/cash-registers/{cashRegister}', [FinanceCashRegisterController::class, 'destroy'])->name('cash-registers.destroy');

        // Référentiel Staff (Codes BP001..BP052 + Import Excel)
        Route::get('/staff-members', [StaffMemberController::class, 'index'])->name('staff-members.index');
        Route::post('/staff-members', [StaffMemberController::class, 'store'])->name('staff-members.store');
        Route::put('/staff-members/{staffMember}', [StaffMemberController::class, 'update'])->name('staff-members.update');
        Route::delete('/staff-members/{staffMember}', [StaffMemberController::class, 'destroy'])->name('staff-members.destroy');
        Route::post('/staff-members/import', [StaffMemberController::class, 'import'])->name('staff-members.import');
        Route::get('/staff-members/template', [StaffMemberController::class, 'template'])->name('staff-members.template');
    });

    Route::get('/profile', [ProfileController::class, 'edit'])->name('profile.edit');
    Route::patch('/profile', [ProfileController::class, 'update'])->name('profile.update');
    Route::patch('/profile/pin', [ProfileController::class, 'updatePin'])->name('profile.pin.update');

    Route::get('/requisitions', [RequisitionController::class, 'index'])->name('requisitions.index');
    Route::get('/requisitions/create', function (
        Request $request,
        SubmissionWindowService $windowService,
        BudgetEngagementService $budgetService
    ) {
        $windowService->ensureDailyArchivingRan($budgetService);

        $caisses = CashRegister::where('is_active', true)->orderBy('name')->get(['id', 'name', 'devise']);
        $user = $request->user();

        if ($user->hasRole('coordinator')) {
            $projectsList = $user->site_id && $user->site
                ? $user->site->projects()->orderBy('name')->get(['projects.id', 'name', 'full_name'])
                : collect();
        } elseif ($user->hasRole('dso')) {
            $projectsList = $user->accessibleProjects();
        } elseif ($user->hasRole('project_manager')) {
            $projectsList = $user->project_id
                ? Project::where('id', $user->project_id)->get(['id', 'name', 'full_name'])
                : collect();
        } elseif ($pamProjectId = $user->managedPamProjectId()) {
            $projectsList = Project::where('id', $pamProjectId)->get(['id', 'name', 'full_name']);
        } else {
            $projectsList = Project::orderBy('name')->get(['id', 'name', 'full_name']);
        }

        return Inertia::render('Staff/Requisitions/Create', [
            'caisses' => $caisses,
            'projectsList' => $projectsList,
            'windowInfo' => $windowService->getWindowInfo(),
            'activeSpecialSessionProjectIds' => $windowService->getActiveSpecialSessionProjectIds(),
        ]);
    })->name('requisitions.create');

    Route::post('/requisitions', [RequisitionController::class, 'store'])->name('requisitions.store');
    Route::get('/requisitions/justificatifs/{justificatif}', [RequisitionController::class, 'showJustificatif'])->name('requisitions.justificatif.show');
    Route::patch('/requisitions/{requisition}', [RequisitionController::class, 'update'])->name('requisitions.update');
    Route::patch('/requisitions/{requisition}/manager-decision', [RequisitionController::class, 'managerDecision'])->name('requisitions.manager-decision');
    Route::patch('/requisitions/{requisition}/finance-decision', [RequisitionController::class, 'financeDecision'])->name('requisitions.finance-decision');
    Route::patch('/requisitions/{requisition}/admin-decision', [RequisitionController::class, 'adminDecision'])->name('requisitions.admin-decision');
    Route::patch('/requisitions/{requisition}/director-decision', [RequisitionController::class, 'directorDecision'])->name('requisitions.director-decision');

    Route::get('/requisitions/{requisition}/pdf', [RequisitionController::class, 'generatePdf'])->name('requisitions.pdf');
    Route::get('/verify/signature/{hash}', [SignatureVerificationController::class, 'verify'])
        ->name('signature.verify');

    // Module Payment Request
    Route::get('/payment-requests', [PaymentRequestController::class, 'index'])->name('payment-requests.index');
    Route::get('/requisitions/{requisition}/payment-request', [PaymentRequestController::class, 'createFromRequisition'])->name('payment-requests.create-from-requisition');
    Route::post('/requisitions/{requisition}/payment-request', [PaymentRequestController::class, 'storeOrUpdate'])->name('payment-requests.store-or-update');
    Route::get('/payment-requests/{paymentRequest}', [PaymentRequestController::class, 'show'])->name('payment-requests.show');
    Route::get('/payment-requests/{paymentRequest}/pdf', [PaymentRequestController::class, 'generatePdf'])->name('payment-requests.pdf');
    Route::get('/payment-requests/attachments/{attachment}', [PaymentRequestController::class, 'showAttachment'])->name('payment-requests.attachments.show');

    // Notifications dynamiques (polling JSON temps réel sans recharger la page)
    Route::get('/notifications/unread', function (Request $request) {
        $items = $request->user()->unreadNotifications()
            ->latest()
            ->limit(20)
            ->get()
            ->map(function ($n) {
                $payload = is_array($n->data) ? $n->data : (json_decode($n->data, true) ?: []);

                return [
                    'id' => (string) $n->id,
                    'titre' => $payload['titre'] ?? 'Notification Système',
                    'message' => $payload['message'] ?? '',
                    'date' => $n->created_at?->format('d/m/Y H:i') ?? '',
                    'lu' => false,
                    'urgent' => (bool) ($payload['urgent'] ?? false),
                ];
            })
            ->values()
            ->all();

        return response()->json([
            'notifications' => $items,
            'unreadCount' => count($items),
        ]);
    })->name('notifications.unread');

    Route::post('/notifications/{id}/mark-read', function (Request $request, $id) {
        DB::table('notifications')
            ->where('notifiable_type', 'App\\Models\\User')
            ->where('notifiable_id', $request->user()->id)
            ->where('id', $id)
            ->update([
                'read_at' => now(),
                'updated_at' => now(),
            ]);

        return response()->json(['success' => true]);
    })->name('notifications.mark-read');

    Route::post('/notifications/mark-all-read', function (Request $request) {
        DB::table('notifications')
            ->where('notifiable_type', 'App\\Models\\User')
            ->where('notifiable_id', $request->user()->id)
            ->whereNull('read_at')
            ->update([
                'read_at' => now(),
                'updated_at' => now(),
            ]);

        return response()->json(['success' => true]);
    })->name('notifications.mark-all-read');
});

require __DIR__.'/auth.php';