<?php

namespace App\Services;

use App\Models\StaffMember;
use Illuminate\Http\UploadedFile;
use PhpOffice\PhpSpreadsheet\Cell\DataType;
use PhpOffice\PhpSpreadsheet\IOFactory;
use PhpOffice\PhpSpreadsheet\Spreadsheet;
use PhpOffice\PhpSpreadsheet\Writer\Xlsx;

class StaffImportService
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

        if (! isset($colMap['matricule']) || ! isset($colMap['full_name'])) {
            return [
                'created' => 0,
                'updated' => 0,
                'skipped' => 0,
                'errors' => ['Colonnes obligatoires "Matricule" et "Nom Complet" introuvables sur la première ligne.'],
            ];
        }

        foreach ($rows as $rowIndex => $row) {
            $lineNum = $rowIndex + 1;
            $matricule = strtoupper(trim((string) ($row[$colMap['matricule']] ?? '')));
            $fullName = trim((string) ($row[$colMap['full_name']] ?? ''));

            if ($matricule === '' || $fullName === '') {
                $skipped++;
                continue;
            }

            $position = $this->nullIfEmpty($row[$colMap['position'] ?? ''] ?? null);
            $phone = $this->normalizePhone((string) ($row[$colMap['phone'] ?? ''] ?? ''));
            $email = $this->nullIfEmpty($row[$colMap['email'] ?? ''] ?? null);
            $address = $this->nullIfEmpty($row[$colMap['address'] ?? ''] ?? null);
            $bankAccount = $this->nullIfEmpty($row[$colMap['bank_account_number'] ?? ''] ?? null);

            if ($phone !== null && ! preg_match('/^(\+?[1-9]\d{7,14}|0[1-9]\d{8})$/', preg_replace('/[\s.\-]/', '', $phone))) {
                $errors[] = "Ligne {$lineNum} ({$matricule}) : téléphone « {$phone} » invalide (ignoré).";
                $phone = null;
            }

            if ($email !== null && ! filter_var($email, FILTER_VALIDATE_EMAIL)) {
                $errors[] = "Ligne {$lineNum} ({$matricule}) : email « {$email} » invalide (ignoré).";
                $email = null;
            }

            $existing = StaffMember::where('matricule', $matricule)->first();

            $payload = [
                'matricule' => $matricule,
                'full_name' => $fullName,
                'position' => $position,
                'phone' => $phone,
                'email' => $email,
                'address' => $address,
                'bank_account_number' => $bankAccount,
                'is_active' => true,
            ];

            if ($existing) {
                $existing->update($payload);
                $updated++;
            } else {
                StaffMember::create($payload);
                $created++;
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
        $sheet->setTitle('Staff_Matricules');

        $headers = [
            'A1' => 'Matricule',
            'B1' => 'Nom Complet',
            'C1' => 'Fonction',
            'D1' => 'Telephone',
            'E1' => 'Email',
            'F1' => 'Adresse',
            'G1' => 'Compte Bancaire',
        ];

        foreach ($headers as $cell => $label) {
            $sheet->setCellValue($cell, $label);
            $sheet->getStyle($cell)->getFont()->setBold(true);
        }

        $sheet->setCellValueExplicit('A2', 'BP053', DataType::TYPE_STRING);
        $sheet->setCellValue('B2', 'KABANGE MULONGO Patrick');
        $sheet->setCellValue('C2', 'Assistant Social');
        $sheet->setCellValueExplicit('D2', '0991234567', DataType::TYPE_STRING);
        $sheet->setCellValue('E2', 'patrick@bonpasteurkolwezi.org');
        $sheet->setCellValue('F2', 'Q/Kanina, C/Dilala, Kolwezi');
        $sheet->setCellValueExplicit('G2', '00017255001000999888USD', DataType::TYPE_STRING);

        foreach (range('A', 'G') as $col) {
            $sheet->getColumnDimension($col)->setAutoSize(true);
        }

        $tempPath = tempnam(sys_get_temp_dir(), 'staff_tpl_').'.xlsx';
        $writer = new Xlsx($spreadsheet);
        $writer->save($tempPath);

        return $tempPath;
    }

    private function detectColumns(array $headerRow): array
    {
        $map = [];
        foreach ($headerRow as $colLetter => $value) {
            $norm = strtolower(trim((string) $value));
            $norm = str_replace(['é', 'è', 'ê', 'à'], ['e', 'e', 'e', 'a'], $norm);

            if (in_array($norm, ['matricule', 'code', 'code staff', 'staff code'], true)) {
                $map['matricule'] = $colLetter;
            } elseif (in_array($norm, ['nom complet', 'nom', 'full name', 'full_name', 'noms', 'staff'], true)) {
                $map['full_name'] = $colLetter;
            } elseif (in_array($norm, ['fonction', 'poste', 'position', 'role'], true)) {
                $map['position'] = $colLetter;
            } elseif (in_array($norm, ['telephone', 'tel', 'phone', 'numero'], true)) {
                $map['phone'] = $colLetter;
            } elseif (in_array($norm, ['email', 'mail', 'e-mail'], true)) {
                $map['email'] = $colLetter;
            } elseif (in_array($norm, ['adresse', 'address'], true)) {
                $map['address'] = $colLetter;
            } elseif (in_array($norm, ['compte bancaire', 'compte', 'bank_account_number', 'rib'], true)) {
                $map['bank_account_number'] = $colLetter;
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
        $clean = preg_replace('/[\s.\-]/', '', trim($raw));
        if ($clean === '') {
            return null;
        }

        if (strlen($clean) === 9 && ctype_digit($clean) && in_array($clean[0], ['8', '9'], true)) {
            return '0'.$clean;
        }

        return $clean;
    }
}