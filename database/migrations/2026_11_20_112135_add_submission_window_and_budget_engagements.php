<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('requisitions', function (Blueprint $table) {
            $table->string('target_month', 7)->nullable()->after('numero_requisition')->index();
            $table->boolean('is_archived')->default(false)->after('status')->index();
            $table->timestamp('archived_at')->nullable()->after('is_archived');
            $table->string('archived_reason')->nullable()->after('archived_at');
        });

        Schema::create('special_submission_sessions', function (Blueprint $table) {
            $table->uuid('id')->primary();
            $table->foreignUuid('project_id')->constrained('projects')->cascadeOnDelete();
            $table->foreignUuid('requested_by')->nullable()->constrained('users')->nullOnDelete();
            $table->foreignUuid('approved_by_director')->nullable()->constrained('users')->nullOnDelete();
            $table->foreignUuid('opened_by_finance')->nullable()->constrained('users')->nullOnDelete();

            // Statuts : pending_director | director_approved | active | rejected | closed
            $table->string('status')->default('pending_director')->index();
            $table->text('reason');
            $table->text('director_comment')->nullable();
            $table->text('finance_comment')->nullable();

            $table->string('allowed_target_month', 7)->nullable();
            $table->timestamp('starts_at')->nullable();
            $table->timestamp('ends_at')->nullable()->index();
            $table->timestamp('director_decided_at')->nullable();
            $table->timestamps();
        });

        Schema::create('requisition_budget_engagements', function (Blueprint $table) {
            $table->uuid('id')->primary();
            $table->foreignUuid('requisition_id')->constrained('requisitions')->cascadeOnDelete();
            $table->foreignUuid('budget_line_id')->constrained('budget_lines')->cascadeOnDelete();
            $table->decimal('amount', 15, 2);
            // Statuts : engaged (somme flottante) | confirmed (PR validé) | released (libéré suite à rejet/modif/archivage)
            $table->string('status')->default('engaged')->index();
            $table->timestamps();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('requisition_budget_engagements');
        Schema::dropIfExists('special_submission_sessions');

        Schema::table('requisitions', function (Blueprint $table) {
            $table->dropColumn(['target_month', 'is_archived', 'archived_at', 'archived_reason']);
        });
    }
};