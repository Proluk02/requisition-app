import { useState, useEffect } from 'react';
import { router, usePage } from '@inertiajs/react';
import { PageProps } from '@/types';

export type Locale = 'fr' | 'en';

type I18nPageProps = PageProps & {
    locale?: string;
    translations?: Record<string, string>;
};

// Dictionnaire complet bilingue pour toute l'application
export const DICTIONARY: Record<Locale, Record<string, string>> = {
    fr: {
        // Navigation & Rôles
        'Dashboard': 'Tableau de Bord',
        'Mes Réquisitions': 'Mes Réquisitions',
        'Nouvelle Réquisition': 'Nouvelle Réquisition',
        'Suivi Payment Requests': 'Suivi Payment Requests',
        'Achats & Payment Requests': 'Achats & Payment Requests',
        'Approbations Finales': 'Approbations Finales',
        'Synthèse des Projets': 'Synthèse des Projets',
        'Dérogations Urgentes': 'Dérogations Urgentes',
        'Validations Équipe': 'Validations Équipe',
        'Rapports & Synthèse': 'Rapports & Synthèse',
        'Mes Réquisitions Projet': 'Mes Réquisitions Projet',
        'Contrôle & Visas Réquisitions': 'Contrôle & Visas Réquisitions',
        'Budgets & Donateurs': 'Budgets & Donateurs',
        'Centre Budgétaire': 'Centre Budgétaire',
        'Importer lignes budgétaires': 'Importer lignes budgétaires',
        'Taux de Change Journaliers': 'Taux de Change Journaliers',
        'Fournisseurs & Contrats': 'Fournisseurs & Contrats',
        'Comptes Bancaires': 'Comptes Bancaires',
        'Caisses (Sans Solde)': 'Caisses (Sans Solde)',
        'Staff & Matricules': 'Staff & Matricules',
        'Gestion Utilisateurs': 'Gestion Utilisateurs',
        'Projets Institutionnels': 'Projets Institutionnels',
        'Sites Opérationnels': 'Sites Opérationnels',
        'Transport & Déplacements': 'Transport & Déplacements',
        'Contrôle Transports': 'Contrôle Transports',
        'Opérations & Besoins': 'Opérations & Besoins',
        'Gestion du Projet': 'Gestion du Projet',
        'Direction Générale': 'Direction Générale',
        'Direction Financière': 'Direction Financière',
        'Administration': 'Administration',
        'Mon Profil': 'Mon Profil',
        'Déconnexion': 'Déconnexion',
        'Intérim DG': 'Intérim DG',
        'Intérim': 'Intérim',

        // Actions & Boutons
        'Enregistrer': 'Enregistrer',
        'Sauvegarder': 'Sauvegarder',
        'Modifier': 'Modifier',
        'Supprimer': 'Supprimer',
        'Annuler': 'Annuler',
        'Fermer': 'Fermer',
        'Fermer le menu': 'Fermer le menu',
        'Ouvrir le menu': 'Ouvrir le menu',
        'Fermer le message': 'Fermer le message',
        'Rechercher': 'Rechercher',
        'Rechercher réf, code budget, voucher...': 'Rechercher réf, code budget, voucher...',
        'Importer': 'Importer',
        'Exporter': 'Exporter',
        'Télécharger': 'Télécharger',
        'Télécharger PDF': 'Télécharger PDF',
        'Imprimer': 'Imprimer',
        'Créer': 'Créer',
        'Ajouter': 'Ajouter',
        'Soumettre': 'Soumettre',
        'Valider': 'Valider',
        'Rejeter': 'Rejeter',
        'Déléguer': 'Déléguer',
        'Reprendre': 'Reprendre',
        'Corriger': 'Corriger',
        'Examiner & Viser': 'Examiner & Viser',
        'Créer Payment Request': 'Créer Payment Request',
        'Garder le Brouillon': 'Garder le Brouillon',
        'Valider & Enregistrer Définitivement': 'Valider & Enregistrer Définitivement',
        'Tout sélectionner': 'Tout sélectionner',
        'Tout désélectionner': 'Tout désélectionner',
        'Supprimer la sélection': 'Supprimer la sélection',
        'Nouveau Fournisseur': 'Nouveau Fournisseur',
        'Nouveau Donateur': 'Nouveau Donateur',
        'Nouvelle Ligne': 'Nouvelle Ligne',
        'Importer Budget Excel': 'Importer Budget Excel',
        'Nouveau Compte Bancaire': 'Nouveau Compte Bancaire',
        'Nouvelle Caisse': 'Nouvelle Caisse',
        'Nouveau Membre Staff': 'Nouveau Membre Staff',
        'Nouvel Utilisateur': 'Nouvel Utilisateur',

        // Termes Métier & Tableau
        'Projet': 'Projet',
        'Projet Affecté': 'Projet Affecté',
        'Site': 'Site',
        'Devise': 'Devise',
        'Montant': 'Montant',
        'Montant Total': 'Montant Total',
        'Budget Initial': 'Budget Initial',
        'Budget Alloué': 'Budget Alloué',
        'Engagé': 'Engagé',
        'Montant Engagé (Visas)': 'Montant Engagé (Visas)',
        'Décaissé': 'Décaissé',
        'Montant Décaissé (Caisse)': 'Montant Décaissé (Caisse)',
        'Solde Dispo': 'Solde Dispo',
        'Solde Budgétaire Disponible': 'Solde Budgétaire Disponible',
        'Taux Consommation': 'Taux Consommation',
        'Observation': 'Observation',
        'Date': 'Date',
        'Date Soumission': 'Date Soumission',
        'Statut': 'Statut',
        'Statut du Compte': 'Statut du Compte',
        'Actif': 'Actif',
        'Inactif': 'Inactif',
        'Actions': 'Actions',
        'Code': 'Code',
        'Code Ligne': 'Code Ligne',
        'Désignation': 'Désignation',
        'Libellé / Activité': 'Libellé / Activité',
        'Projet & Donateur': 'Projet & Donateur',
        'Prénom': 'Prénom',
        'Nom': 'Nom',
        'Nom Complet': 'Nom Complet',
        'Email': 'Email',
        'Téléphone': 'Téléphone',
        'Adresse': 'Adresse',
        'Banque': 'Banque',
        'Compte Bancaire': 'Compte Bancaire',
        'Matricule': 'Matricule',
        'Fonction / Poste': 'Fonction / Poste',
        'Nature': 'Nature',
        'Urgent': 'Urgent',
        'Tous les projets': 'Tous les projets',
        'Tous les donateurs': 'Tous les donateurs',
        'Toutes les étapes': 'Toutes les étapes',
        'Toutes devises': 'Toutes devises',
        'Toutes natures': 'Toutes natures',
        'Tous statuts': 'Tous statuts',

        // Workflow & Étapes
        'Initiateur': 'Initiateur',
        'Manager de Projet': 'Manager de Projet',
        'Manager Finances': 'Manager Finances',
        'Manager Admin (PAM)': 'Manager Admin (PAM)',
        'Directrice Générale': 'Directrice Générale',
        'Payment Request': 'Payment Request',
        'Validé': 'Validé',
        'Clôturé': 'Clôturé',
        'Rejeté': 'Rejeté',
        'Brouillon': 'Brouillon',
        'En cours': 'En cours',
        'À venir': 'À venir',

        // Notifications, Modales & Confirmations
        'Cette opération est irréversible.': 'Cette opération est irréversible.',
        'Procédures financières': 'Procédures financières',
        'Règles Financières & Procédures': 'Règles Financières & Procédures',
        'Notifications': 'Notifications',
        'Tout marquer comme lu': 'Tout marquer comme lu',
        'Filtrer les alertes...': 'Filtrer les alertes...',
        'Toutes': 'Toutes',
        'Urgentes': 'Urgentes',
        'Aucune notification en attente.': 'Aucune notification en attente.',
        'Aucune notification ne correspond à ce filtre.': 'Aucune notification ne correspond à ce filtre.',
        'Marquer comme lu': 'Marquer comme lu',
        'Reçue le :': 'Reçue le :',
        'Compris': 'Compris',
        '1. Fenêtre de Soumission (du 20 au 25)': '1. Fenêtre de Soumission (du 20 au 25)',
        'Les demandes sont soumises entre le 20 et le 25 de chaque mois. En dehors de cette période, le Manager de Projet doit solliciter l’ouverture d’une session spéciale.': 'Les demandes sont soumises entre le 20 et le 25 de chaque mois. En dehors de cette période, le Manager de Projet doit solliciter l’ouverture d’une session spéciale.',
        '2. Ordre de validation & Délégation': '2. Ordre de validation & Délégation',
        'Initiateur → Manager de Projet → Manager Finances → PAM → Direction Générale. Chaque Titulaire peut déléguer son pouvoir à son Adjoint en cas d’absence.': 'Initiateur → Manager de Projet → Manager Finances → PAM → Direction Générale. Chaque Titulaire peut déléguer son pouvoir à son Adjoint en cas d’absence.',
        '3. Payment Request Physique': '3. Payment Request Physique',
        'Après approbation finale de la Directrice, le Payment Request est généré par le Manager de Projet (Services) ou le Responsable des Achats (Achats) pour signature physique.': 'Après approbation finale de la Directrice, le Payment Request est généré par le Manager de Projet (Services) ou le Responsable des Achats (Achats) pour signature physique.',
    },
    en: {
        // Navigation & Roles
        'Dashboard': 'Dashboard',
        'Mes Réquisitions': 'My Requisitions',
        'Nouvelle Réquisition': 'New Requisition',
        'Suivi Payment Requests': 'Payment Requests Tracking',
        'Achats & Payment Requests': 'Purchases & Payment Requests',
        'Approbations Finales': 'Final Approvals',
        'Synthèse des Projets': 'Projects Summary',
        'Dérogations Urgentes': 'Urgent Waivers',
        'Validations Équipe': 'Team Approvals',
        'Rapports & Synthèse': 'Reports & Summary',
        'Mes Réquisitions Projet': 'Project Requisitions',
        'Contrôle & Visas Réquisitions': 'Requisitions Audit & Visas',
        'Budgets & Donateurs': 'Budgets & Donors',
        'Centre Budgétaire': 'Budget Center',
        'Importer lignes budgétaires': 'Import Budget Lines',
        'Taux de Change Journaliers': 'Daily Exchange Rates',
        'Fournisseurs & Contrats': 'Suppliers & Contracts',
        'Comptes Bancaires': 'Bank Accounts',
        'Caisses (Sans Solde)': 'Cash Registers (No Balance)',
        'Staff & Matricules': 'Staff & Employee IDs',
        'Gestion Utilisateurs': 'User Management',
        'Projets Institutionnels': 'Institutional Projects',
        'Sites Opérationnels': 'Operational Sites',
        'Transport & Déplacements': 'Transport & Trips',
        'Contrôle Transports': 'Transport Review',
        'Opérations & Besoins': 'Operations & Needs',
        'Gestion du Projet': 'Project Management',
        'Direction Générale': 'Executive Management',
        'Direction Financière': 'Finance Department',
        'Administration': 'Administration',
        'Mon Profil': 'My Profile',
        'Déconnexion': 'Log Out',
        'Intérim DG': 'Acting Director',
        'Intérim': 'Acting',

        // Actions & Buttons
        'Enregistrer': 'Save',
        'Sauvegarder': 'Save',
        'Modifier': 'Edit',
        'Supprimer': 'Delete',
        'Annuler': 'Cancel',
        'Fermer': 'Close',
        'Fermer le menu': 'Close menu',
        'Ouvrir le menu': 'Open menu',
        'Fermer le message': 'Close message',
        'Rechercher': 'Search',
        'Rechercher réf, code budget, voucher...': 'Search ref, budget code, voucher...',
        'Importer': 'Import',
        'Exporter': 'Export',
        'Télécharger': 'Download',
        'Télécharger PDF': 'Download PDF',
        'Imprimer': 'Print',
        'Créer': 'Create',
        'Ajouter': 'Add',
        'Soumettre': 'Submit',
        'Valider': 'Approve',
        'Rejeter': 'Reject',
        'Déléguer': 'Delegate',
        'Reprendre': 'Reclaim',
        'Corriger': 'Correct',
        'Examiner & Viser': 'Review & Endorse',
        'Créer Payment Request': 'Create Payment Request',
        'Garder le Brouillon': 'Save Draft',
        'Valider & Enregistrer Définitivement': 'Approve & Lock Permanently',
        'Tout sélectionner': 'Select All',
        'Tout désélectionner': 'Deselect All',
        'Supprimer la sélection': 'Delete Selection',
        'Nouveau Fournisseur': 'New Supplier',
        'Nouveau Donateur': 'New Donor',
        'Nouvelle Ligne': 'New Line',
        'Importer Budget Excel': 'Import Budget Excel',
        'Nouveau Compte Bancaire': 'New Bank Account',
        'Nouvelle Caisse': 'New Cash Register',
        'Nouveau Membre Staff': 'New Staff Member',
        'Nouvel Utilisateur': 'New User',

        // Business Terms & Tables
        'Projet': 'Project',
        'Projet Affecté': 'Assigned Project',
        'Site': 'Site',
        'Devise': 'Currency',
        'Montant': 'Amount',
        'Montant Total': 'Total Amount',
        'Budget Initial': 'Initial Budget',
        'Budget Alloué': 'Allocated Budget',
        'Engagé': 'Committed',
        'Montant Engagé (Visas)': 'Committed Amount (Visas)',
        'Décaissé': 'Disbursed',
        'Montant Décaissé (Caisse)': 'Disbursed Amount (Cash)',
        'Solde Dispo': 'Available Balance',
        'Solde Budgétaire Disponible': 'Available Budget Balance',
        'Taux Consommation': 'Burn Rate',
        'Observation': 'Remarks',
        'Date': 'Date',
        'Date Soumission': 'Submission Date',
        'Statut': 'Status',
        'Statut du Compte': 'Account Status',
        'Actif': 'Active',
        'Inactif': 'Inactive',
        'Actions': 'Actions',
        'Code': 'Code',
        'Code Ligne': 'Line Code',
        'Désignation': 'Description',
        'Libellé / Activité': 'Description / Activity',
        'Projet & Donateur': 'Project & Donor',
        'Prénom': 'First Name',
        'Nom': 'Last Name',
        'Nom Complet': 'Full Name',
        'Email': 'Email',
        'Téléphone': 'Phone',
        'Adresse': 'Address',
        'Banque': 'Bank',
        'Compte Bancaire': 'Bank Account',
        'Matricule': 'Employee ID',
        'Fonction / Poste': 'Position / Title',
        'Nature': 'Nature',
        'Urgent': 'Urgent',
        'Tous les projets': 'All projects',
        'Tous les donateurs': 'All donors',
        'Toutes les étapes': 'All steps',
        'Toutes devises': 'All currencies',
        'Toutes natures': 'All types',
        'Tous statuts': 'All statuses',

        // Workflow & Steps
        'Initiateur': 'Initiator',
        'Manager de Projet': 'Project Manager',
        'Manager Finances': 'Finance Manager',
        'Manager Admin (PAM)': 'Admin Manager (PAM)',
        'Directrice Générale': 'Executive Director',
        'Payment Request': 'Payment Request',
        'Validé': 'Approved',
        'Clôturé': 'Closed',
        'Rejeté': 'Rejected',
        'Brouillon': 'Draft',
        'En cours': 'In Progress',
        'À venir': 'Upcoming',

        // Notifications, Modals & Confirmations
        'Cette opération est irréversible.': 'This action cannot be undone.',
        'Procédures financières': 'Financial procedures',
        'Règles Financières & Procédures': 'Financial Rules & Procedures',
        'Notifications': 'Notifications',
        'Tout marquer comme lu': 'Mark all as read',
        'Filtrer les alertes...': 'Filter alerts...',
        'Toutes': 'All',
        'Urgentes': 'Urgent',
        'Aucune notification en attente.': 'No pending notifications.',
        'Aucune notification ne correspond à ce filtre.': 'No notifications match this filter.',
        'Marquer comme lu': 'Mark as read',
        'Reçue le :': 'Received:',
        'Compris': 'Understood',
        '1. Fenêtre de Soumission (du 20 au 25)': '1. Submission Window (20th–25th)',
        'Les demandes sont soumises entre le 20 et le 25 de chaque mois. En dehors de cette période, le Manager de Projet doit solliciter l’ouverture d’une session spéciale.': 'Requests must be submitted between the 20th and 25th of each month. Outside this period, the Project Manager must request a special submission window.',
        '2. Ordre de validation & Délégation': '2. Approval Order & Delegation',
        'Initiateur → Manager de Projet → Manager Finances → PAM → Direction Générale. Chaque Titulaire peut déléguer son pouvoir à son Adjoint en cas d’absence.': 'Initiator → Project Manager → Finance Manager → PAM → Executive Director. Each role holder may delegate authority to their deputy when absent.',
        '3. Payment Request Physique': '3. Physical Payment Request',
        'Après approbation finale de la Directrice, le Payment Request est généré par le Manager de Projet (Services) ou le Responsable des Achats (Achats) pour signature physique.': 'After final approval by the Director, the Project Manager (Services) or Purchaser (Purchases) generates the Payment Request for physical signature.',
    },
};

const listeners = new Set<(locale: Locale) => void>();

function getStoredLocale(): Locale | null {
    if (typeof window !== 'undefined') {
        const stored = window.localStorage.getItem('bp_locale');
        if (stored === 'en' || stored === 'fr') {
            return stored;
        }
    }
    return null;
}

export function setGlobalLocale(newLocale: Locale) {
    if (typeof window !== 'undefined') {
        window.localStorage.setItem('bp_locale', newLocale);
    }
    listeners.forEach((callback) => callback(newLocale));
}

export function useTranslation() {
    const page = usePage<I18nPageProps>();
    const pageLocale: Locale = page?.props?.locale === 'en' ? 'en' : 'fr';

    const [currentLocale, setCurrentLocale] = useState<Locale>(() => {
        return getStoredLocale() ?? pageLocale;
    });

    useEffect(() => {
        const handler = (newLoc: Locale) => setCurrentLocale(newLoc);
        listeners.add(handler);
        return () => {
            listeners.delete(handler);
        };
    }, []);

    const switchLocale = (newLocale: Locale) => {
        // 1. Bascule réactive instantanée dans React (0 ms)
        setGlobalLocale(newLocale);

        // 2. Synchronisation de la session et du cookie chiffré Laravel en arrière-plan
        try {
            router.post(
                route('locale.switch', { locale: newLocale }),
                {},
                {
                    preserveScroll: true,
                    preserveState: true,
                }
            );
        } catch {
            // Silencieux si route indisponible / hors ligne
        }
    };

    const __ = (key: string): string => {
        if (!key) return '';
        const trimmed = key.trim();

        // 1. Traductions Laravel (lang/*.json) si la locale serveur correspond à la locale active
        if (pageLocale === currentLocale && page?.props?.translations) {
            const serverTranslation =
                page.props.translations[key] ?? page.props.translations[trimmed];
            if (serverTranslation) {
                return serverTranslation;
            }
        }

        return (
            DICTIONARY[currentLocale]?.[key] ??
            DICTIONARY[currentLocale]?.[trimmed] ??
            DICTIONARY.fr?.[trimmed] ??
            key
        );
    };

    return { __, locale: currentLocale, switchLocale };
}