<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Concerns\HasUuids;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\HasMany;

class Supplier extends Model
{
    use HasFactory, HasUuids;

    public $incrementing = false;

    protected $keyType = 'string';

    public const FORMES_JURIDIQUES = [
        'SARL', 'SA', 'SAS', 'SNC', 'SCS', 'Etablissement', 'ONG', 'Autre',
    ];

    public const STATUTS = [
        'Actif', 'En attente de validation', 'Suspendu', 'Blacklisté',
    ];

    protected $fillable = [
        'code_fournisseur',
        'raison_sociale',
        'forme_juridique',
        'rccm',
        'id_nat',
        'num_impot',
        'num_arsp',
        'assujetti_tva',
        'adresse_physique',
        'ville',
        'province',
        'telephone_principal',
        'telephone_secondaire',
        'email',
        'nom_contact_principal',
        'nom_banque',
        'numero_compte_bancaire',
        'code_swift',
        'devise_principale',
        'compte_mobile_money',
        'statut',
    ];

    protected function casts(): array
    {
        return [
            'assujetti_tva' => 'boolean',
        ];
    }

    public function documents(): HasMany
    {
        return $this->hasMany(SupplierDocument::class)->latest();
    }

    public static function generateNextCode(): string
    {
        $year = now()->format('Y');
        $prefix = "FRN-{$year}-";

        $lastCode = self::query()
            ->where('code_fournisseur', 'like', "{$prefix}%")
            ->orderByDesc('code_fournisseur')
            ->value('code_fournisseur');

        $nextNumber = 1;
        if ($lastCode && preg_match('/(\d+)$/', $lastCode, $matches)) {
            $nextNumber = ((int) $matches[1]) + 1;
        }

        return sprintf('%s%03d', $prefix, $nextNumber);
    }
}