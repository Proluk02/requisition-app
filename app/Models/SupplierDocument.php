<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Concerns\HasUuids;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class SupplierDocument extends Model
{
    use HasFactory, HasUuids;

    public $incrementing = false;

    protected $keyType = 'string';

    public const TYPES_DOCUMENTS = [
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
    ];

    public const STATUTS_VERIFICATION = [
        'En attente', 'Valide', 'Rejeté', 'Expiré',
    ];

    protected $fillable = [
        'supplier_id',
        'type_document',
        'nom_fichier_original',
        'chemin_fichier',
        'extension_fichier',
        'taille_ko',
        'mime_type',
        'numero_document',
        'date_emission',
        'date_expiration',
        'statut_verification',
    ];

    protected function casts(): array
    {
        return [
            'taille_ko' => 'integer',
            'date_emission' => 'date',
            'date_expiration' => 'date',
        ];
    }

    public function supplier(): BelongsTo
    {
        return $this->belongsTo(Supplier::class);
    }
}