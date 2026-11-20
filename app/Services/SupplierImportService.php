<?php

namespace App\Services;

use App\Models\Supplier;
use Illuminate\Http\UploadedFile;
use PhpOffice\PhpSpreadsheet\Cell\DataType;
use PhpOffice\PhpSpreadsheet\IOFactory;
use PhpOffice\PhpSpreadsheet\Spreadsheet;
use PhpOffice\PhpSpreadsheet\Writer\Xlsx;

class SupplierImportService
{
    public function import(UploadedFile $file): array
    {
        $spreadsheet = IOFactory::load($file->getRealPath());
        $sheet = $spreadsheet->getActiveSheet();
        $rows = $sheet->toArray(null, true, true, true);

        $created = 0;
        $updated = 0;
        $skipped = 0;
        $errors = [];

        if (count($rows) < 2) {
            return [
                'created' => 0,
                'updated' => 0,
                'skipped' => 0,
                'errors' => ['Le fichier Excel ne contient aucune ligne de données.'],
            ];
        }

        $headerRow = array_shift($rows);
        $colMap = $this->detectColumns($headerRow);

        if (! isset($colMap['raison_sociale'])) {
            return [
                'created' => 0,
                'updated' => 0,
                'skipped' => 0,
                'errors' => ['Colonne obligatoire "Raison Sociale" (ou "Nom") introuvable sur la première ligne.'],
            ];
        }

        foreach ($rows as $rowIndex => $row) {
            $lineNum = $rowIndex + 1;
            $raisonSociale = trim((string) ($row[$colMap['raison_sociale']] ?? ''));

            if ($raisonSociale === '') {
                $skipped++;
                continue;
            }

            $code = $this->nullIfEmpty($row[$colMap['code_fournisseur'] ?? ''] ?? null);
            $forme = $this->nullIfEmpty($row[$colMap['forme_juridique'] ?? ''] ?? null) ?? 'Etablissement';
            if (! in_array($forme, Supplier::FORMES_JURIDIQUES, true)) {
                $forme = 'Autre';
            }

            $rccm = $this->nullIfEmpty($row[$colMap['rccm'] ?? ''] ?? null);
            $idNat = $this->nullIfEmpty($row[$colMap['id_nat'] ?? ''] ?? null);
            $numImpot = $this->nullIfEmpty($row[$colMap['num_impot'] ?? ''] ?? null);
            $numArsp = $this->nullIfEmpty($row[$colMap['num_arsp'] ?? ''] ?? null);

            $tvaRaw = strtolower(trim((string) ($row[$colMap['assujetti_tva'] ?? ''] ?? '')));
            $assujettiTva = in_array($tvaRaw, ['1', 'oui', 'yes', 'true', 'o'], true);

            $adresse = $this->nullIfEmpty($row[$colMap['adresse_physique'] ?? ''] ?? null) ?? 'Kolwezi';
            $ville = $this->nullIfEmpty($row[$colMap['ville'] ?? ''] ?? null) ?? 'Kolwezi';
            $province = $this->nullIfEmpty($row[$colMap['province'] ?? ''] ?? null) ?? 'Lualaba';
            $tel1 = $this->normalizePhone((string) ($row[$colMap['telephone_principal'] ?? ''] ?? '')) ?? 'N/A';
            $tel2 = $this->normalizePhone((string) ($row[$colMap['telephone_secondaire'] ?? ''] ?? ''));
            $email = $this->nullIfEmpty($row[$colMap['email'] ?? ''] ?? null);
            $contact = $this->nullIfEmpty($row[$colMap['nom_contact_principal'] ?? ''] ?? null);

            $banque = $this->nullIfEmpty($row[$colMap['nom_banque'] ?? ''] ?? null);
            $compte = $this->nullIfEmpty($row[$colMap['numero_compte_bancaire'] ?? ''] ?? null);
            $swift = $this->nullIfEmpty($row[$colMap['code_swift'] ?? ''] ?? null);
            $mobileMoney = $this->normalizePhone((string) ($row[$colMap['compte_mobile_money'] ?? ''] ?? ''));

            $devise = strtoupper(trim((string) ($row[$colMap['devise_principale'] ?? ''] ?? 'USD')));
            if ($devise === 'FC') {
                $devise = 'CDF';
            }
            if (! in_array($devise, ['USD', 'CDF', 'EUR'], true)) {
                $devise = 'USD';
            }

            $statut = $this->nullIfEmpty($row[$colMap['statut'] ?? ''] ?? null) ?? 'Actif';
            if (! in_array($statut, Supplier::STATUTS, true)) {
                $statut = 'En attente de validation';
            }

            if ($email !== null && ! filter_var($email, FILTER_VALIDATE_EMAIL)) {
                $errors[] = "Ligne {$lineNum} ({$raisonSociale}) : email « {$email} » invalide (ignoré).";
                $email = null;
            }

            $existing = null;
            if ($code) {
                $existing = Supplier::where('code_fournisseur', $code)->first();
            }
            if (! $existing && $numImpot) {
                $existing = Supplier::where('num_impot', $numImpot)->first();
            }
            if (! $existing) {
                $existing = Supplier::whereRaw('LOWER(TRIM(raison_sociale)) = ?', [strtolower($raisonSociale)])->first();
            }

            $payload = [
                'code_fournisseur' => $existing ? $existing->code_fournisseur : ($code ?: Supplier::generateNextCode()),
                'raison_sociale' => $raisonSociale,
                'forme_juridique' => $forme,
                'rccm' => $rccm,
                'id_nat' => $idNat,
                'num_impot' => $numImpot,
                'num_arsp' => $numArsp,
                'assujetti_tva' => $assujettiTva,
                'adresse_physique' => $adresse,
                'ville' => $ville,
                'province' => $province,
                'telephone_principal' => $tel1,
                'telephone_secondaire' => $tel2,
                'email' => $email,
                'nom_contact_principal' => $contact,
                'nom_banque' => $banque,
                'numero_compte_bancaire' => $compte,
                'code_swift' => $swift,
                'devise_principale' => $devise,
                'compte_mobile_money' => $mobileMoney,
                'statut' => $statut,
            ];

            try {
                if ($existing) {
                    $existing->update($payload);
                    $updated++;
                } else {
                    Supplier::create($payload);
                    $created++;
                }
            } catch (\Throwable $e) {
                $errors[] = "Ligne {$lineNum} ({$raisonSociale}) : conflit d'unicité (RCCM/IdNat/NumImpôt déjà utilisé).";
            }
        }

        return [
            'created' => $created,
            'updated' => $updated,
            'skipped' => $skipped,
            'errors' => $errors,
        ];
    }

    public function generateTemplateFile(): string
    {
        $spreadsheet = new Spreadsheet();
        $sheet = $spreadsheet->getActiveSheet();
        $sheet->setTitle('Fournisseurs_RDC');

        $headers = [
            'A1' => 'Raison Sociale',
            'B1' => 'Forme Juridique',
            'C1' => 'Num Impot',
            'D1' => 'RCCM',
            'E1' => 'Id Nat',
            'F1' => 'Num ARSP',
            'G1' => 'TVA (Oui/Non)',
            'H1' => 'Adresse Physique',
            'I1' => 'Ville',
            'J1' => 'Province',
            'K1' => 'Telephone Principal',
            'L1' => 'Email',
            'M1' => 'Contact Principal',
            'N1' => 'Banque',
            'O1' => 'Compte Bancaire',
            'P1' => 'Devise',
            'Q1' => 'Mobile Money',
            'R1' => 'Statut',
        ];

        foreach ($headers as $cell => $label) {
            $sheet->setCellValue($cell, $label);
            $sheet->getStyle($cell)->getFont()->setBold(true);
        }

        $sheet->setCellValue('A2', 'Ets ADONAI');
        $sheet->setCellValue('B2', 'Etablissement');
        $sheet->setCellValueExplicit('C2', 'A26001234X', DataType::TYPE_STRING);
        $sheet->setCellValueExplicit('D2', 'CD/KWZ/RCCM/25-A-001', DataType::TYPE_STRING);
        $sheet->setCellValueExplicit('E2', '01-93-N12345K', DataType::TYPE_STRING);
        $sheet->setCellValue('F2', '');
        $sheet->setCellValue('G2', 'Non');
        $sheet->setCellValue('H2', '862 AV LDKabila C/Dilala');
        $sheet->setCellValue('I2', 'Kolwezi');
        $sheet->setCellValue('J2', 'Lualaba');
        $sheet->setCellValueExplicit('K2', '0992028194', DataType::TYPE_STRING);
        $sheet->setCellValue('L2', 'contact@adonai.cd');
        $sheet->setCellValue('M2', 'M. Mukendi');
        $sheet->setCellValue('N2', 'Rawbank');
        $sheet->setCellValueExplicit('O2', '1083607771018 USD', DataType::TYPE_STRING);
        $sheet->setCellValue('P2', 'USD');
        $sheet->setCellValueExplicit('Q2', '0851139627', DataType::TYPE_STRING);
        $sheet->setCellValue('R2', 'Actif');

        foreach (range('A', 'R') as $col) {
            $sheet->getColumnDimension($col)->setAutoSize(true);
        }

        $tempPath = tempnam(sys_get_temp_dir(), 'suppliers_tpl_').'.xlsx';
        $writer = new Xlsx($spreadsheet);
        $writer->save($tempPath);

        return $tempPath;
    }

    private function detectColumns(array $headerRow): array
    {
        $map = [];
        foreach ($headerRow as $colLetter => $value) {
            $norm = strtolower(trim((string) $value));
            $norm = str_replace(['é', 'è', 'ê', 'à', '°'], ['e', 'e', 'e', 'a', ''], $norm);

            if (in_array($norm, ['raison sociale', 'raison_sociale', 'nom', 'name', 'fournisseur'], true)) {
                $map['raison_sociale'] = $colLetter;
            } elseif (in_array($norm, ['code', 'code fournisseur', 'code_fournisseur'], true)) {
                $map['code_fournisseur'] = $colLetter;
            } elseif (in_array($norm, ['forme juridique', 'forme_juridique', 'forme'], true)) {
                $map['forme_juridique'] = $colLetter;
            } elseif (in_array($norm, ['rccm'], true)) {
                $map['rccm'] = $colLetter;
            } elseif (in_array($norm, ['id nat', 'id_nat', 'identification nationale'], true)) {
                $map['id_nat'] = $colLetter;
            } elseif (in_array($norm, ['num impot', 'num_impot', 'nif', 'numero impot'], true)) {
                $map['num_impot'] = $colLetter;
            } elseif (in_array($norm, ['num arsp', 'num_arsp', 'arsp'], true)) {
                $map['num_arsp'] = $colLetter;
            } elseif (str_contains($norm, 'tva')) {
                $map['assujetti_tva'] = $colLetter;
            } elseif (in_array($norm, ['adresse physique', 'adresse_physique', 'adresse', 'address'], true)) {
                $map['adresse_physique'] = $colLetter;
            } elseif (in_array($norm, ['ville', 'city'], true)) {
                $map['ville'] = $colLetter;
            } elseif (in_array($norm, ['province'], true)) {
                $map['province'] = $colLetter;
            } elseif (in_array($norm, ['telephone principal', 'telephone_principal', 'telephone', 'tel', 'phone'], true)) {
                $map['telephone_principal'] = $colLetter;
            } elseif (in_array($norm, ['telephone secondaire', 'telephone_secondaire', 'tel 2'], true)) {
                $map['telephone_secondaire'] = $colLetter;
            } elseif (in_array($norm, ['email', 'mail', 'e-mail'], true)) {
                $map['email'] = $colLetter;
            } elseif (in_array($norm, ['contact principal', 'nom_contact_principal', 'contact'], true)) {
                $map['nom_contact_principal'] = $colLetter;
            } elseif (in_array($norm, ['banque', 'nom banque', 'nom_banque', 'bank'], true)) {
                $map['nom_banque'] = $colLetter;
            } elseif (in_array($norm, ['compte bancaire', 'numero_compte_bancaire', 'compte', 'credit acct', 'iban', 'rib'], true)) {
                $map['numero_compte_bancaire'] = $colLetter;
            } elseif (in_array($norm, ['swift', 'code swift', 'code_swift'], true)) {
                $map['code_swift'] = $colLetter;
            } elseif (in_array($norm, ['devise', 'devise_principale', 'currency'], true)) {
                $map['devise_principale'] = $colLetter;
            } elseif (in_array($norm, ['mobile money', 'compte_mobile_money'], true)) {
                $map['compte_mobile_money'] = $colLetter;
            } elseif (in_array($norm, ['statut', 'status'], true)) {
                $map['statut'] = $colLetter;
            }
        }

        return $map;
    }

    private function nullIfEmpty(mixed $value): ?string
    {
        $clean = trim((string) ($value ?? ''));
        return $clean === '' ? null : $clean;
    }

    private function normalizePhone(string $raw): ?string
    {
        $clean = trim($raw);
        if ($clean === '') {
            return null;
        }

        $digitsOnly = preg_replace('/[^\d+]/', '', $clean);
        if (strlen($digitsOnly) === 9 && in_array($digitsOnly[0], ['8', '9'], true)) {
            return '0'.$digitsOnly;
        }

        return $clean;
    }
}