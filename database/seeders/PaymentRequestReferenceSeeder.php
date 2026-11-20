<?php

namespace Database\Seeders;

use App\Models\BankAccount;
use App\Models\CashRegister;
use App\Models\ExpenditureType;
use App\Models\StaffMember;
use Illuminate\Database\Seeder;

class PaymentRequestReferenceSeeder extends Seeder
{
    public function run(): void
    {
        // 1. Types de dépenses issus de Sheet2 (A1:A30), nettoyés
        $expenditureTypes = [
            'Material',
            'Computer Supplier',
            'Air Fare',
            'Advance',
            'Transport',
            'Perdiem Incidental',
            'Office Supplies',
            'Utilities',
            'Government Property',
            'Work Inspection Tax',
            'Bank Charge',
            'Conf and Seminars',
            'Meal & Breakfast',
            'Postage and Shipping',
            'Printing Svcs',
            'Payroll Tax Foreign',
            'Office Operating Exp',
            'Maint and Repairs',
            'Lodging',
            'Legal',
            'Insur Health',
            'IT Services',
            'Computer Maint',
            'ONEM Taxes',
            'INSS Taxes',
            'Internet',
            'Calling Cards',
            'Drugs',
            'Hospital',
            'Building',
        ];

        foreach ($expenditureTypes as $typeName) {
            ExpenditureType::firstOrCreate(
                ['name' => $typeName],
                ['is_active' => true]
            );
        }

        // 2. Comptes bancaires initiaux issus de Sheet2 (M3:M5 & M8:M10)
        $accounts = [
            [
                'label' => 'Compte Principal',
                'bank_name' => 'Banque Principale',
                'account_number' => '00017255001000701642864USD',
                'currency' => 'USD',
                'code' => 'OC1',
            ],
            [
                'label' => 'Local Found',
                'bank_name' => 'Banque Principale',
                'account_number' => '00017255001000718204547USD',
                'currency' => 'USD',
                'code' => 'OC2',
            ],
            [
                'label' => 'Saint Jean Eudes',
                'bank_name' => 'Banque Principale',
                'account_number' => '00017255001000718203771CDF',
                'currency' => 'FC',
                'code' => 'OC3',
            ],
        ];

        foreach ($accounts as $acc) {
            $bankAccount = BankAccount::firstOrCreate(
                ['account_number' => $acc['account_number']],
                [
                    'label' => $acc['label'],
                    'bank_name' => $acc['bank_name'],
                    'currency' => $acc['currency'],
                    'code' => $acc['code'],
                    'is_active' => true,
                ]
            );

            // Lie automatiquement une caisse existante portant un nom équivalent si présente
            CashRegister::whereNull('bank_account_id')
                ->whereRaw('LOWER(name) = ?', [strtolower($acc['label'])])
                ->update(['bank_account_id' => $bankAccount->id]);
        }

        $staffList = [
            ['BP001', 'KAHENGA MUZALIA Yves'],
            ['BP002', 'TSHISWAKA MWADIAVITA Serge'],
            ['BP003', 'MBANGULA MUTENGA Thérèse'],
            ['BP004', 'KADIOBO KIBANGA Dieudonné'],
            ['BP005', 'ILUNGA MBOLELA Pascal'],
            ['BP006', 'ILUNGA MONGA Mado'],
            ['BP007', 'MONGA NGOIE Henriette'],
            ['BP008', 'NDAY MWIKA Nadine'],
            ['BP009', 'NGOMBE MUTAPAY Noëlla'],
            ['BP010', 'MUKUNGILA KANUMBA Elie'],
            ['BP011', 'KABONGO NGOIE Yves'],
            ['BP012', 'MUKOJ KASOMBW Cécile'],
            ['BP013', 'KIPASHA LUSAMBO'],
            ['BP014', 'BANZA MONGA Merveille'],
            ['BP015', 'MUTUNDA NGOIE Nelly'],
            ['BP016', 'ILUNGA MANDE Jean-Michel'],
            ['BP017', 'MAKONGA KAZADI Jeancy'],
            ['BP018', 'MULUNDA MWIKA Rachel'],
            ['BP019', 'LUPANDA MUKANGALA Fidèle'],
            ['BP020', 'MBUYU MUJINGA Clarisse'],
            ['BP021', 'NGOY NDALA Michel'],
            ['BP022', 'KAKWENDA KASHILA Francine'],
            ['BP023', 'KATWADI WA KASEBA'],
            ['BP024', 'NKULU KILOLO'],
            ['BP025', 'NGOY MUKALA Yannick'],
            ['BP026', 'MUTONKOLE WA NSENGA'],
            ['BP027', 'MUKONGE SHINGA Aimé'],
            ['BP028', 'KABWE KANYATULA Jean'],
            ['BP029', 'KASONGO TSHIKALA Patient'],
            ['BP030', 'MUMBA BUKASA'],
            ['BP031', 'ILUNGA KABULO'],
            ['BP032', 'KATUMBO KASHINGO Serge'],
            ['BP034', 'TSHITEMB KASHAL'],
            ['BP035', 'MUKAD KAHIL'],
            ['BP036', 'SANGU MUSANJI Fabrice'],
            ['BP037', 'BANZA MULAJI Tharcisse'],
            ['BP038', 'MWAMBA KAKONDE Jean-Paul'],
            ['BP039', 'MWANABUTE KABANGU Martin'],
            ['BP040', 'KAYEMBE MUSALA Philippe'],
            ['BP041', 'MUKINAYI MBIYA Patient'],
            ['BP042', 'MBAYO KILOLO Sylvain'],
            ['BP043', 'NGOY MUNKANA Joël'],
            ['BP044', 'MUTOMBO KAPENDA Gauthier'],
            ['BP045', 'KALALA KAYUMBA Jean de Dieu'],
            ['BP046', 'TSHIMANGA BIANKA Marie-Noël'],
            ['BP047', 'BERNADETTE MUINDI'],
            ['BP048', 'TSHIKANDA KALAMBO Jeannette'],
            ['BP049', 'MULAPU KAZUMBU'],
            ['BP050', 'MUKULAYENGE LILIANE'],
            ['BP051', 'MUTUNDA MBIYE'],
            ['BP052', 'MBUYI MATALA'],
        ];

        foreach ($staffList as [$matricule, $fullName]) {
            StaffMember::firstOrCreate(
                ['matricule' => $matricule],
                [
                    'full_name' => $fullName,
                    'is_active' => true,
                ]
            );
        }
    }
}