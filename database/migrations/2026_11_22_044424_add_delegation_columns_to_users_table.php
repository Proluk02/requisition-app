<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('users', function (Blueprint $table) {
            $table->string('position_rank', 20)->default('titulaire')->after('role')->index();
            $table->foreignUuid('delegated_to_user_id')
                ->nullable()
                ->after('is_director_interim')
                ->constrained('users')
                ->nullOnDelete();
            $table->timestamp('delegated_at')->nullable()->after('delegated_to_user_id');
            $table->string('delegation_note', 255)->nullable()->after('delegated_at');
        });
    }

    public function down(): void
    {
        Schema::table('users', function (Blueprint $table) {
            $table->dropConstrainedForeignId('delegated_to_user_id');
            $table->dropColumn(['position_rank', 'delegated_at', 'delegation_note']);
        });
    }
};