import React from 'react';
import { Check, AlertTriangle, Clock, Archive } from 'lucide-react';

interface StepDefinition {
    id: number;
    title: string;
    subtitle: string;
}

const STEPS: StepDefinition[] = [
    { id: 1, title: 'Initiation', subtitle: 'Initiateur' },
    { id: 2, title: 'Visa MP', subtitle: 'Manager Projet' },
    { id: 3, title: 'Finances', subtitle: 'Manager Finances' },
    { id: 4, title: 'Visa PAM', subtitle: 'Manager Admin' },
    { id: 5, title: 'Direction', subtitle: 'Directrice Générale' },
    { id: 6, title: 'Payment Request', subtitle: 'PM / Achats' },
    { id: 7, title: 'Validé', subtitle: 'PR Enregistré' },
];

interface WorkflowStepperProps {
    statusCode: string;
    isUrgent?: boolean;
}

type StepState = 'passed' | 'current' | 'rejected' | 'upcoming';

export default function WorkflowStepper({ statusCode, isUrgent = false }: WorkflowStepperProps) {
    const { currentStep, isRejected, isCompleted, isArchived, rejectStep } = React.useMemo(() => {
        switch (statusCode) {
            case 'draft':
            case 'urgent_direction':
                return { currentStep: 2, isRejected: false, isCompleted: false, isArchived: false, rejectStep: null as number | null };
            case 'returned_to_beneficiary':
                return { currentStep: 1, isRejected: true, isCompleted: false, isArchived: false, rejectStep: 1 };
            case 'returned_to_project_manager':
            case 'returned_to_finance':
            case 'returned_to_admin_manager':
            case 'returned_to_urgent_initiator':
                return { currentStep: 2, isRejected: true, isCompleted: false, isArchived: false, rejectStep: 2 };
            case 'visa_mp':
                return { currentStep: 3, isRejected: false, isCompleted: false, isArchived: false, rejectStep: null };
            case 'visa_pam':
            case 'controle_finance':
                return { currentStep: 4, isRejected: false, isCompleted: false, isArchived: false, rejectStep: null };
            case 'visa_admin':
                return { currentStep: 5, isRejected: false, isCompleted: false, isArchived: false, rejectStep: null };
            case 'ready_for_payment_request':
            case 'pr_draft':
            case 'decaissement_caisse':
                return { currentStep: 6, isRejected: false, isCompleted: false, isArchived: false, rejectStep: null };
            case 'completed':
            case 'decaisse':
            case 'cloture':
                return { currentStep: 7, isRejected: false, isCompleted: true, isArchived: false, rejectStep: null };
            case 'rejetee':
                return { currentStep: 1, isRejected: true, isCompleted: false, isArchived: false, rejectStep: 1 };
            case 'archived_unprocessed':
                return { currentStep: 0, isRejected: false, isCompleted: false, isArchived: true, rejectStep: null };
            default:
                return { currentStep: 1, isRejected: false, isCompleted: false, isArchived: false, rejectStep: null };
        }
    }, [statusCode]);

    const progressPct = React.useMemo(() => {
        if (isCompleted) return 100;
        if (currentStep <= 1) return 0;
        if (currentStep >= STEPS.length) return 100;
        return ((currentStep - 1) / (STEPS.length - 1)) * 100;
    }, [currentStep, isCompleted]);

    const getStepState = (stepId: number): StepState => {
        if (isArchived) return 'upcoming';
        if (isRejected && rejectStep !== null && stepId === rejectStep) return 'rejected';
        if (isCompleted && stepId <= STEPS.length) return 'passed';
        if (stepId < currentStep) return 'passed';
        if (stepId === currentStep) return 'current';
        return 'upcoming';
    };

    const getStateLabel = (state: StepState): string => {
        switch (state) {
            case 'passed':
                return 'Validé';
            case 'current':
                return 'En attente / En cours';
            case 'rejected':
                return 'Rejeté — correction requise';
            case 'upcoming':
                return isArchived ? 'Archivé' : 'À venir';
        }
    };

    return (
        <div className="w-full py-2">
            <div className="flex items-center justify-between mb-3 px-1">
                <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                    Progression du circuit
                </span>
                <div className="flex items-center gap-2">
                    {isRejected ? (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-red-50 border border-red-200 text-red-700 text-[10px] font-semibold">
                            <AlertTriangle className="w-3 h-3" />
                            Rejeté / Retour pour correction
                        </span>
                    ) : isArchived ? (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-slate-100 border border-slate-300 text-slate-700 text-[10px] font-semibold">
                            <Archive className="w-3 h-3" />
                            Archivée (Mois expiré)
                        </span>
                    ) : isCompleted ? (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-emerald-50 border border-emerald-200 text-emerald-700 text-[10px] font-semibold">
                            <Check className="w-3 h-3" />
                            Validé / Clôturé
                        </span>
                    ) : (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-amber-50 border border-amber-200 text-amber-800 text-[10px] font-semibold">
                            <Clock className="w-3 h-3" />
                            En attente — Étape {Math.max(1, Math.min(currentStep, STEPS.length))} / {STEPS.length}
                        </span>
                    )}
                    {isUrgent && (
                        <span className="inline-flex items-center px-2 py-0.5 rounded bg-red-600 text-white text-[10px] font-semibold uppercase">
                            Urgent
                        </span>
                    )}
                </div>
            </div>

            <div className="relative flex items-center justify-between" role="list" aria-label="Étapes du circuit de validation">
                <div className="absolute left-4 right-4 top-4 h-0.5 bg-slate-200 z-0" aria-hidden="true" />
                <div
                    className={`absolute left-4 top-4 h-0.5 z-0 transition-all duration-300 ${
                        isRejected
                            ? 'bg-red-500'
                            : isCompleted
                              ? 'bg-emerald-600'
                              : isArchived
                                ? 'bg-slate-400'
                                : 'bg-amber-500'
                    }`}
                    style={{ width: `${progressPct}%` }}
                    aria-hidden="true"
                />

                {STEPS.map((step) => {
                    const state = getStepState(step.id);
                    const isPassed = state === 'passed';
                    const isCurrent = state === 'current';
                    const isStepRejected = state === 'rejected';

                    const circleClass = isStepRejected
                        ? 'bg-red-600 text-white ring-2 ring-red-200'
                        : isPassed
                          ? 'bg-emerald-600 text-white'
                          : isCurrent
                            ? 'bg-amber-500 text-white ring-2 ring-amber-200'
                            : 'bg-white border border-slate-300 text-slate-400';

                    const titleClass = isStepRejected
                        ? 'text-red-700'
                        : isCurrent
                          ? 'text-amber-700'
                          : isPassed
                            ? 'text-emerald-700'
                            : 'text-slate-400';

                    const subtitleClass = isStepRejected
                        ? 'text-red-500'
                        : isCurrent
                          ? 'text-amber-600'
                          : isPassed
                            ? 'text-emerald-600'
                            : 'text-slate-400';

                    return (
                        <div
                            key={step.id}
                            role="listitem"
                            aria-current={isCurrent ? 'step' : undefined}
                            className="relative z-10 flex flex-col items-center"
                            style={{ flex: '1 1 0' }}
                        >
                            <div
                                title={`${step.title} — ${step.subtitle} • ${getStateLabel(state)}`}
                                className={`w-8 h-8 rounded-full flex items-center justify-center font-semibold text-xs transition-colors ${circleClass}`}
                            >
                                {isStepRejected ? (
                                    <AlertTriangle className="w-3.5 h-3.5 text-white" />
                                ) : isPassed ? (
                                    <Check className="w-3.5 h-3.5 stroke-[2.5]" />
                                ) : (
                                    <span>{step.id}</span>
                                )}
                            </div>

                            <div className="text-center mt-1.5 max-w-[95px]">
                                <span className={`block text-[10.5px] font-semibold leading-tight ${titleClass}`}>
                                    {step.title}
                                </span>
                                <span className={`hidden sm:block text-[9.5px] leading-tight ${subtitleClass}`}>
                                    {step.subtitle}
                                </span>
                            </div>
                        </div>
                    );
                })}
            </div>
        </div>
    );
}