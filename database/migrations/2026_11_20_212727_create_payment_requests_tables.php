<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('payment_requests', function (Blueprint $table) {
            $table->uuid('id')->primary();
            $table->foreignUuid('requisition_id')->unique()->constrained('requisitions')->cascadeOnDelete();
            $table->foreignUuid('project_id')->nullable()->constrained('projects')->nullOnDelete();
            $table->foreignUuid('created_by')->nullable()->constrained('users')->nullOnDelete();
            $table->foreignUuid('validated_by')->nullable()->constrained('users')->nullOnDelete();

            // En-tête Voucher (Excel Sheet1)
            $table->string('voucher_number', 30)->unique(); // Ex: BPKLZ001
            $table->string('voucher_type', 100)->default('Check Request Voucher');
            $table->string('caisse_label', 120)->nullable(); // Ex: Compte Principal, Local Found, Saint Jean Eudes

            // Payable To (Fournisseur OU Avance/Staff)
            $table->enum('payee_type', ['supplier', 'staff'])->default('supplier');
            $table->foreignUuid('supplier_id')->nullable()->constrained('suppliers')->nullOnDelete();
            $table->foreignUuid('staff_member_id')->nullable()->constrained('staff_members')->nullOnDelete();

            $table->string('payable_to_name', 150);
            $table->string('payable_to_matricule', 30)->nullable();
            $table->text('payable_to_address')->nullable();
            $table->string('payable_to_phone', 50)->nullable();
            $table->string('payable_to_email', 120)->nullable();

            // Facture & Accounting Use Only
            $table->string('invoice_number', 100)->nullable();
            $table->date('invoice_date')->nullable();
            $table->date('request_date');

            $table->foreignUuid('bank_account_id')->nullable()->constrained('bank_accounts')->nullOnDelete();
            $table->string('debited_account', 120)->nullable();
            $table->string('debited_bank_name', 120)->nullable();
            $table->string('credit_account', 120)->nullable();

            $table->string('currency', 10)->default('USD');
            $table->decimal('total_amount', 15, 2)->default(0);
            $table->string('issuance_note', 255)->nullable();

            // Cycle de vie : brouillon sous délai -> validé & verrouillé à vie
            $table->enum('status', ['draft', 'validated'])->default('draft')->index();
            $table->boolean('is_locked')->default(false)->index();
            $table->timestamp('draft_deadline_at')->nullable()->index();
            $table->timestamp('validated_at')->nullable();

            // Snapshot des 3 signataires (validation physique)
            $table->string('prepared_by_name', 150)->nullable();
            $table->string('prepared_by_position', 100)->nullable();
            $table->string('reviewed_by_name', 150)->nullable();
            $table->string('reviewed_by_position', 100)->nullable();
            $table->string('approved_by_name', 150)->nullable();
            $table->string('approved_by_position', 100)->nullable();

            $table->string('verification_hash', 64)->unique();
            $table->timestamps();
        });

        Schema::create('payment_request_items', function (Blueprint $table) {
            $table->uuid('id')->primary();
            $table->foreignUuid('payment_request_id')->constrained('payment_requests')->cascadeOnDelete();
            $table->foreignUuid('demande_id')->nullable()->constrained('demandes')->nullOnDelete();

            $table->string('description', 500);
            $table->string('charge_name', 100)->nullable();
            $table->string('donor_code', 60)->nullable();
            $table->string('project_code', 60)->nullable();
            $table->string('logfram_code', 60)->nullable();
            $table->string('expenditure_type', 100)->nullable();
            $table->decimal('amount', 15, 2)->default(0);
            $table->timestamps();
        });

        Schema::create('payment_request_attachments', function (Blueprint $table) {
            $table->uuid('id')->primary();
            $table->foreignUuid('payment_request_id')->constrained('payment_requests')->cascadeOnDelete();
            $table->string('description', 255);
            $table->string('file_path', 255);
            $table->string('original_name', 255);
            $table->string('mime_type', 100)->nullable();
            $table->timestamps();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('payment_request_attachments');
        Schema::dropIfExists('payment_request_items');
        Schema::dropIfExists('payment_requests');
    }
};