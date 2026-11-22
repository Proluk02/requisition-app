<?php

namespace App\Http\Controllers\Finance;

use App\Http\Controllers\Controller;
use App\Models\Supplier;
use App\Models\SupplierDocument;
use App\Services\SupplierImportService;
use Illuminate\Http\Request;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Redirect;
use Illuminate\Support\Facades\Storage;
use Illuminate\Validation\Rule;
use Inertia\Inertia;

class SupplierController extends Controller
{
    public function index()
    {
        $suppliers = Supplier::with('documents')
            ->orderBy('raison_sociale')
            ->get()
            ->map(fn (Supplier $s) => [
                'id' => (string) $s->id,
                'code_fournisseur' => $s->code_fournisseur,
                'raison_sociale' => $s->raison_sociale,
                'forme_juridique' => $s->forme_juridique,
                'rccm' => $s->rccm,
                'id_nat' => $s->id_nat,
                'num_impot' => $s->num_impot,
                'num_arsp' => $s->num_arsp,
                'assujetti_tva' => (bool) $s->assujetti_tva,
                'adresse_physique' => $s->adresse_physique,
                'ville' => $s->ville,
                'province' => $s->province,
                'telephone_principal' => $s->telephone_principal,
                'telephone_secondaire' => $s->telephone_secondaire,
                'email' => $s->email,
                'nom_contact_principal' => $s->nom_contact_principal,
                'nom_banque' => $s->nom_banque,
                'numero_compte_bancaire' => $s->numero_compte_bancaire,
                'code_swift' => $s->code_swift,
                'devise_principale' => $s->devise_principale,
                'compte_mobile_money' => $s->compte_mobile_money,
                'statut' => $s->statut,
                'created_at' => $s->created_at?->format('d/m/Y'),
                'documents' => $s->documents->map(fn (SupplierDocument $d) => [
                    'id' => (string) $d->id,
                    'type_document' => $d->type_document,
                    'nom_fichier_original' => $d->nom_fichier_original,
                    'extension_fichier' => $d->extension_fichier,
                    'taille_ko' => $d->taille_ko,
                    'numero_document' => $d->numero_document,
                    'date_emission' => $d->date_emission?->format('Y-m-d'),
                    'date_expiration' => $d->date_expiration?->format('Y-m-d'),
                    'statut_verification' => $d->statut_verification,
                    'file_url' => route('finance.suppliers.documents.show', $d->id),
                ])->values()->all(),
            ])
            ->values()
            ->all();

        return Inertia::render('Finance/Suppliers/Index', [
            'suppliers' => $suppliers,
            'formesJuridiques' => Supplier::FORMES_JURIDIQUES,
            'statuts' => Supplier::STATUTS,
            'typesDocuments' => SupplierDocument::TYPES_DOCUMENTS,
            'statutsVerification' => SupplierDocument::STATUTS_VERIFICATION,
        ]);
    }

    public function store(Request $request)
    {
        $validated = $this->validateSupplier($request);

        DB::transaction(function () use ($request, $validated) {
            $supplier = Supplier::create([
                'code_fournisseur' => $this->nullIfEmpty($validated['code_fournisseur'] ?? null) ?? Supplier::generateNextCode(),
                'raison_sociale' => trim($validated['raison_sociale']),
                'forme_juridique' => $validated['forme_juridique'],
                'rccm' => $this->nullIfEmpty($validated['rccm'] ?? null),
                'id_nat' => $this->nullIfEmpty($validated['id_nat'] ?? null),
                'num_impot' => $this->nullIfEmpty($validated['num_impot'] ?? null),
                'num_arsp' => $this->nullIfEmpty($validated['num_arsp'] ?? null),
                'assujetti_tva' => $request->boolean('assujetti_tva'),
                'adresse_physique' => trim($validated['adresse_physique']),
                'ville' => trim($validated['ville'] ?? 'Kolwezi'),
                'province' => trim($validated['province'] ?? 'Lualaba'),
                'telephone_principal' => trim($validated['telephone_principal']),
                'telephone_secondaire' => $this->nullIfEmpty($validated['telephone_secondaire'] ?? null),
                'email' => $this->nullIfEmpty($validated['email'] ?? null),
                'nom_contact_principal' => $this->nullIfEmpty($validated['nom_contact_principal'] ?? null),
                'nom_banque' => $this->nullIfEmpty($validated['nom_banque'] ?? null),
                'numero_compte_bancaire' => $this->nullIfEmpty($validated['numero_compte_bancaire'] ?? null),
                'code_swift' => $this->nullIfEmpty($validated['code_swift'] ?? null),
                'devise_principale' => $validated['devise_principale'] ?? 'USD',
                'compte_mobile_money' => $this->nullIfEmpty($validated['compte_mobile_money'] ?? null),
                'statut' => $validated['statut'] ?? 'En attente de validation',
            ]);

            $this->saveAttachedDocuments($request, $supplier);
        });

        return Redirect::back()->with('success', 'Fournisseur et pièces jointes enregistrés avec succès.');
    }

    public function update(Request $request, Supplier $supplier)
    {
        $validated = $this->validateSupplier($request, $supplier);

        DB::transaction(function () use ($request, $validated, $supplier) {
            $supplier->update([
                'code_fournisseur' => $this->nullIfEmpty($validated['code_fournisseur'] ?? null) ?? $supplier->code_fournisseur,
                'raison_sociale' => trim($validated['raison_sociale']),
                'forme_juridique' => $validated['forme_juridique'],
                'rccm' => $this->nullIfEmpty($validated['rccm'] ?? null),
                'id_nat' => $this->nullIfEmpty($validated['id_nat'] ?? null),
                'num_impot' => $this->nullIfEmpty($validated['num_impot'] ?? null),
                'num_arsp' => $this->nullIfEmpty($validated['num_arsp'] ?? null),
                'assujetti_tva' => $request->boolean('assujetti_tva'),
                'adresse_physique' => trim($validated['adresse_physique']),
                'ville' => trim($validated['ville'] ?? 'Kolwezi'),
                'province' => trim($validated['province'] ?? 'Lualaba'),
                'telephone_principal' => trim($validated['telephone_principal']),
                'telephone_secondaire' => $this->nullIfEmpty($validated['telephone_secondaire'] ?? null),
                'email' => $this->nullIfEmpty($validated['email'] ?? null),
                'nom_contact_principal' => $this->nullIfEmpty($validated['nom_contact_principal'] ?? null),
                'nom_banque' => $this->nullIfEmpty($validated['nom_banque'] ?? null),
                'numero_compte_bancaire' => $this->nullIfEmpty($validated['numero_compte_bancaire'] ?? null),
                'code_swift' => $this->nullIfEmpty($validated['code_swift'] ?? null),
                'devise_principale' => $validated['devise_principale'] ?? 'USD',
                'compte_mobile_money' => $this->nullIfEmpty($validated['compte_mobile_money'] ?? null),
                'statut' => $validated['statut'] ?? $supplier->statut,
            ]);

            $this->saveAttachedDocuments($request, $supplier);
        });

        return Redirect::back()->with('success', 'Fiche fournisseur mise à jour avec succès.');
    }

    public function destroy(Supplier $supplier)
    {
        foreach ($supplier->documents as $doc) {
            if ($doc->chemin_fichier && Storage::disk('public')->exists($doc->chemin_fichier)) {
                Storage::disk('public')->delete($doc->chemin_fichier);
            }
        }
        $supplier->delete();

        return Redirect::back()->with('success', 'Fournisseur et ses pièces jointes supprimés.');
    }

    public function storeDocument(Request $request, Supplier $supplier)
    {
        $validated = $request->validate([
            'type_document' => ['required', Rule::in(SupplierDocument::TYPES_DOCUMENTS)],
            'file' => ['required', 'file', 'mimes:pdf,jpg,jpeg,png', 'max:10240'],
            'numero_document' => ['nullable', 'string', 'max:100'],
            'date_emission' => ['nullable', 'date'],
            'date_expiration' => ['nullable', 'date', 'after_or_equal:date_emission'],
            'statut_verification' => ['nullable', Rule::in(SupplierDocument::STATUTS_VERIFICATION)],
        ]);

        $file = $request->file('file');
        $path = $file->store("supplier-documents/{$supplier->id}", 'public');

        SupplierDocument::create([
            'supplier_id' => $supplier->id,
            'type_document' => $validated['type_document'],
            'nom_fichier_original' => $file->getClientOriginalName(),
            'chemin_fichier' => $path,
            'extension_fichier' => strtolower($file->getClientOriginalExtension() ?: 'pdf'),
            'taille_ko' => max(1, (int) ceil($file->getSize() / 1024)),
            'mime_type' => $file->getClientMimeType(),
            'numero_document' => $this->nullIfEmpty($validated['numero_document'] ?? null),
            'date_emission' => $validated['date_emission'] ?? null,
            'date_expiration' => $validated['date_expiration'] ?? null,
            'statut_verification' => $validated['statut_verification'] ?? 'En attente',
        ]);

        return Redirect::back()->with('success', 'Document ajouté au dossier du fournisseur.');
    }

    public function updateDocumentStatus(Request $request, SupplierDocument $document)
    {
        $validated = $request->validate([
            'statut_verification' => ['required', Rule::in(SupplierDocument::STATUTS_VERIFICATION)],
        ]);

        $document->update(['statut_verification' => $validated['statut_verification']]);

        return Redirect::back()->with('success', 'Statut du document mis à jour.');
    }

    public function showDocument(SupplierDocument $document)
    {
        abort_if(empty($document->chemin_fichier) || ! Storage::disk('public')->exists($document->chemin_fichier), 404, 'Document introuvable.');

        $path = Storage::disk('public')->path($document->chemin_fichier);

        return response()->file($path, [
            'Content-Type' => $document->mime_type ?: 'application/octet-stream',
            'Content-Disposition' => 'inline; filename="'.$document->nom_fichier_original.'"',
        ]);
    }

    public function destroyDocument(SupplierDocument $document)
    {
        if ($document->chemin_fichier && Storage::disk('public')->exists($document->chemin_fichier)) {
            Storage::disk('public')->delete($document->chemin_fichier);
        }
        $document->delete();

        return Redirect::back()->with('success', 'Document supprimé du dossier.');
    }

    public function import(Request $request, SupplierImportService $importService)
    {
        $request->validate([
            'file' => ['required', 'file', 'mimes:xlsx,xls,csv', 'max:5120'],
        ]);

        $report = $importService->import($request->file('file'));

        $message = "Import terminé : {$report['created']} créé(s), {$report['updated']} mis à jour.";
        if (! empty($report['errors'])) {
            $message .= ' Alertes : '.implode(' | ', array_slice($report['errors'], 0, 3));
        }

        return Redirect::back()->with('success', $message);
    }

    public function template(SupplierImportService $importService)
    {
        $path = $importService->generateTemplateFile();

        return response()->download($path, 'modele_import_fournisseurs_rdc.xlsx')->deleteFileAfterSend(true);
    }

    private function saveAttachedDocuments(Request $request, Supplier $supplier): void
    {
        $docInputs = $request->input('documents', []);
        $docFiles = $request->file('documents', []);

        if (! is_array($docInputs) || ! is_array($docFiles)) {
            return;
        }

        foreach ($docInputs as $index => $meta) {
            $file = $docFiles[$index]['file'] ?? null;
            if (! $file instanceof UploadedFile || ! $file->isValid()) {
                continue;
            }

            $path = $file->store("supplier-documents/{$supplier->id}", 'public');

            SupplierDocument::create([
                'supplier_id' => $supplier->id,
                'type_document' => $meta['type_document'] ?? 'Autre',
                'nom_fichier_original' => $file->getClientOriginalName(),
                'chemin_fichier' => $path,
                'extension_fichier' => strtolower($file->getClientOriginalExtension() ?: 'pdf'),
                'taille_ko' => max(1, (int) ceil($file->getSize() / 1024)),
                'mime_type' => $file->getClientMimeType(),
                'numero_document' => $this->nullIfEmpty($meta['numero_document'] ?? null),
                'date_emission' => $this->nullIfEmpty($meta['date_emission'] ?? null),
                'date_expiration' => $this->nullIfEmpty($meta['date_expiration'] ?? null),
                'statut_verification' => $meta['statut_verification'] ?? 'En attente',
            ]);
        }
    }

    private function validateSupplier(Request $request, ?Supplier $existing = null): array
    {
        $request->merge([
            'rccm' => $this->nullIfEmpty($request->input('rccm')),
            'id_nat' => $this->nullIfEmpty($request->input('id_nat')),
            'num_impot' => $this->nullIfEmpty($request->input('num_impot')),
            'code_fournisseur' => $this->nullIfEmpty($request->input('code_fournisseur')),
            'telephone_principal' => $this->cleanPhone($request->input('telephone_principal')),
            'telephone_secondaire' => $this->cleanPhone($request->input('telephone_secondaire')),
            'compte_mobile_money' => $this->cleanPhone($request->input('compte_mobile_money')),
        ]);

        return $request->validate([
            'code_fournisseur' => [
                'nullable', 'string', 'max:20',
                Rule::unique('suppliers', 'code_fournisseur')->ignore($existing?->id),
            ],
            'raison_sociale' => ['required', 'string', 'max:150'],
            'forme_juridique' => ['required', Rule::in(Supplier::FORMES_JURIDIQUES)],
            'rccm' => ['nullable', 'string', 'max:50', Rule::unique('suppliers', 'rccm')->ignore($existing?->id)],
            'id_nat' => ['nullable', 'string', 'max:50', Rule::unique('suppliers', 'id_nat')->ignore($existing?->id)],
            'num_impot' => ['required', 'string', 'max:30', Rule::unique('suppliers', 'num_impot')->ignore($existing?->id)],
            'num_arsp' => ['nullable', 'string', 'max:50'],
            'assujetti_tva' => ['sometimes', 'boolean'],
            'adresse_physique' => ['required', 'string'],
            'ville' => ['nullable', 'string', 'max:50'],
            'province' => ['nullable', 'string', 'max:50'],
            'telephone_principal' => ['required', 'regex:/^(\+?[1-9]\d{7,14}|0[1-9]\d{8})$/'],
            'telephone_secondaire' => ['nullable', 'regex:/^(\+?[1-9]\d{7,14}|0[1-9]\d{8})$/'],
            'email' => ['nullable', 'email', 'max:100'],
            'nom_contact_principal' => ['nullable', 'string', 'max:100'],
            'nom_banque' => ['nullable', 'string', 'max:100'],
            'numero_compte_bancaire' => ['nullable', 'string', 'max:50'],
            'code_swift' => ['nullable', 'string', 'max:20'],
            'devise_principale' => ['nullable', 'in:USD,CDF,EUR'],
            'compte_mobile_money' => ['nullable', 'regex:/^(\+?[1-9]\d{7,14}|0[1-9]\d{8})$/'],
            'statut' => ['nullable', Rule::in(Supplier::STATUTS)],
            'documents' => ['nullable', 'array'],
            'documents.*.type_document' => ['required_with:documents', Rule::in(SupplierDocument::TYPES_DOCUMENTS)],
            'documents.*.file' => ['required_with:documents', 'file', 'mimes:pdf,jpg,jpeg,png', 'max:10240'],
            'documents.*.numero_document' => ['nullable', 'string', 'max:100'],
            'documents.*.date_emission' => ['nullable', 'date'],
            'documents.*.date_expiration' => ['nullable', 'date'],
            'documents.*.statut_verification' => ['nullable', Rule::in(SupplierDocument::STATUTS_VERIFICATION)],
        ], [
            'telephone_principal.regex' => 'Numéro de téléphone principal invalide (ex: 0992028194 ou +243992028194).',
            'telephone_secondaire.regex' => 'Numéro de téléphone secondaire invalide.',
            'compte_mobile_money.regex' => 'Numéro Mobile Money invalide (ex: 0851139627 ou +243851139627).',
        ]);
    }

    private function nullIfEmpty(mixed $value): ?string
    {
        $clean = trim((string) ($value ?? ''));
        return $clean === '' ? null : $clean;
    }

    private function cleanPhone(mixed $raw): ?string
    {
        $clean = preg_replace('/[\s.\-]/', '', trim((string) ($raw ?? '')));
        return $clean === '' ? null : $clean;
    }
}