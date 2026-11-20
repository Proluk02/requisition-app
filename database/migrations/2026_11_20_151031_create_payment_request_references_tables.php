<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('suppliers', function (Blueprint $table) {
            $table->uuid('id')->primary();
            $table->string('code_fournisseur', 20)->unique();
            $table->string('raison_sociale', 150);
            $table->enum('forme_juridique', [
                'SARL', 'SA', 'SAS', 'SNC', 'SCS', 'Etablissement', 'ONG', 'Autre',
            ])->default('Etablissement');

            // Identifiants légaux RDC
            $table->string('rccm', 50)->nullable()->unique();
            $table->string('id_nat', 50)->nullable()->unique();
            $table->string('num_impot', 30)->nullable()->unique();
            $table->string('num_arsp', 50)->nullable();
            $table->boolean('assujetti_tva')->default(false);

            // Coordonnées & Localisation
            $table->text('adresse_physique');
            $table->string('ville', 50)->default('Kolwezi');
            $table->string('province', 50)->default('Lualaba');
            $table->string('telephone_principal', 25);
            $table->string('telephone_secondaire', 25)->nullable();
            $table->string('email', 100)->nullable();
            $table->string('nom_contact_principal', 100)->nullable();

            // Informations bancaires & Mobile Money
            $table->string('nom_banque', 100)->nullable();
            $table->string('numero_compte_bancaire', 50)->nullable();
            $table->string('code_swift', 20)->nullable();
            $table->enum('devise_principale', ['USD', 'CDF', 'EUR'])->default('USD');
            $table->string('compte_mobile_money', 25)->nullable();

            $table->enum('statut', [
                'Actif', 'En attente de validation', 'Suspendu', 'Blacklisté',
            ])->default('En attente de validation')->index();

            $table->timestamps();
        });

        Schema::create('supplier_documents', function (Blueprint $table) {
            $table->uuid('id')->primary();
            $table->foreignUuid('supplier_id')->constrained('suppliers')->cascadeOnDelete();

            $table->enum('type_document', [
                'RCCM',
                'Identification_Nationale',
                'Notification_Num_Impot',
                'Attestation_Fiscale',
                'Attestation_ARSP',
                'Attestation_CNSS',
                'Attestation_INPP',
                'RIB_Bancaire',
                'Piece_Identite_Gerant',
                'Contrat_Partenariat',
                'Autre',
            ]);

            $table->string('nom_fichier_original', 255);
            $table->string('chemin_fichier', 255);
            $table->string('extension_fichier', 10);
            $table->unsignedInteger('taille_ko');
            $table->string('mime_type', 100)->nullable();

            $table->string('numero_document', 100)->nullable();
            $table->date('date_emission')->nullable();
            $table->date('date_expiration')->nullable();
            $table->enum('statut_verification', [
                'En attente', 'Valide', 'Rejeté', 'Expiré',
            ])->default('En attente');

            $table->timestamps();
        });

        Schema::create('bank_accounts', function (Blueprint $table) {
            $table->uuid('id')->primary();
            $table->string('label');
            $table->string('bank_name');
            $table->string('account_number')->unique();
            $table->string('currency', 10)->default('USD');
            $table->string('code', 30)->nullable();
            $table->string('swift_code', 50)->nullable();
            $table->boolean('is_active')->default(true)->index();
            $table->timestamps();
        });

        Schema::table('cash_registers', function (Blueprint $table) {
            $table->foreignUuid('bank_account_id')
                ->nullable()
                ->after('devise')
                ->constrained('bank_accounts')
                ->nullOnDelete();
        });

        Schema::create('staff_members', function (Blueprint $table) {
            $table->uuid('id')->primary();
            $table->string('matricule', 30)->unique();
            $table->string('full_name');
            $table->string('position')->nullable();
            $table->string('phone', 50)->nullable();
            $table->string('email')->nullable();
            $table->string('address')->nullable();
            $table->string('bank_account_number')->nullable();
            $table->foreignUuid('user_id')->nullable()->constrained('users')->nullOnDelete();
            $table->boolean('is_active')->default(true)->index();
            $table->timestamps();
        });

        Schema::create('expenditure_types', function (Blueprint $table) {
            $table->uuid('id')->primary();
            $table->string('name')->unique();
            $table->boolean('is_active')->default(true);
            $table->timestamps();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('expenditure_types');
        Schema::dropIfExists('staff_members');

        Schema::table('cash_registers', function (Blueprint $table) {
            $table->dropConstrainedForeignId('bank_account_id');
        });

        Schema::dropIfExists('bank_accounts');
        Schema::dropIfExists('supplier_documents');
        Schema::dropIfExists('suppliers');
    }
};