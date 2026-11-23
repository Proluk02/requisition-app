import { useState, useEffect } from 'react';
import { Head, Link } from '@inertiajs/react';
import AppLayout from '@/Layouts/AppLayout';
import PaymentRequestPrintSheet, { type PrintablePaymentRequest } from '@/Components/PaymentRequestPrintSheet';
import { openPrintPreview } from '@/lib/printPreview';
import { PageProps } from '@/types';
import { Printer, Download, Pencil, Lock, ArrowLeft, Paperclip, ExternalLink } from 'lucide-react';
import { useTranslation } from '@/lib/i18n';

interface PaymentRequestDetail extends PrintablePaymentRequest {
    id: string;
    requisition_id: string;
    nature: string;
    project_name: string;
    status: 'draft' | 'validated';
    draft_deadline_at?: string | null;
    attachments: { id: string; name: string; url: string }[];
}

interface Props extends PageProps {
    paymentRequest: PaymentRequestDetail;
    canEditDraft: boolean;
}

export default function PaymentRequestShow({ paymentRequest, canEditDraft }: Props) {
    const { __ } = useTranslation();
    const [printing, setPrinting] = useState(false);

    useEffect(() => {
        if (!printing) return;
        void openPrintPreview('bon-pasteur-pr-print-zone').then(() => setPrinting(false));
    }, [printing]);

    return (
        <AppLayout>
            <Head title={`Payment Request ${paymentRequest.voucher_number}`} />

            <style>{`
                #bon-pasteur-pr-print-zone { display: none; }
                @media print {
                    body * { visibility: hidden !important; }
                    #bon-pasteur-pr-print-zone,
                    #bon-pasteur-pr-print-zone * { visibility: visible !important; }
                    #bon-pasteur-pr-print-zone {
                        display: block !important;
                        position: absolute !important;
                        inset: 0 !important;
                        width: 100% !important;
                        background: white !important;
                        z-index: 2147483647 !important;
                    }
                }
            `}</style>

            <div className="space-y-5 no-print">
                <header className="bg-white border border-slate-200 rounded-lg px-5 py-4 shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div className="flex items-center gap-3">
                        <Link
                            href={route('payment-requests.index')}
                            className="p-2 border border-slate-300 rounded-md bg-white hover:bg-slate-50 text-slate-600 transition-colors"
                            title="Retour à la liste"
                        >
                            <ArrowLeft className="w-4 h-4" />
                        </Link>
                        <div>
                            <div className="flex flex-wrap items-center gap-2">
                                <h1 className="text-base font-semibold text-slate-900 font-mono">
                                    {paymentRequest.voucher_number}
                                </h1>
                                {paymentRequest.is_locked ? (
                                    <span className="inline-flex items-center gap-1 px-2 py-0.5 bg-emerald-50 text-emerald-700 border border-emerald-200 rounded-full text-[10.5px] font-medium">
                                        <Lock className="w-3 h-3" /> Validé &amp; Verrouillé
                                    </span>
                                ) : (
                                    <span className="px-2 py-0.5 bg-amber-50 text-amber-800 border border-amber-200 rounded-full text-[10.5px] font-medium">
                                        Brouillon (Échéance : {paymentRequest.draft_deadline_at || '—'})
                                    </span>
                                )}
                            </div>
                            <p className="text-xs text-slate-500 mt-0.5">
                                Réquisition <span className="font-mono font-medium text-slate-700">{paymentRequest.requisition_numero}</span> ({paymentRequest.nature}) · Projet <strong className="font-medium text-slate-700">{paymentRequest.project_name}</strong>
                            </p>
                        </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                        {canEditDraft && (
                            <Link
                                href={route('payment-requests.create-from-requisition', paymentRequest.requisition_id)}
                                className="inline-flex items-center gap-1.5 h-8 px-3 bg-amber-600 hover:bg-amber-700 text-white rounded-md text-xs font-medium shadow-sm transition-colors"
                            >
                                <Pencil className="w-3.5 h-3.5" />
                                <span>Modifier / Valider</span>
                            </Link>
                        )}
                        <button
                            type="button"
                            onClick={() => setPrinting(true)}
                            className="inline-flex items-center gap-1.5 h-8 px-3 border border-slate-300 text-slate-700 bg-white hover:bg-slate-50 rounded-md text-xs font-medium transition-colors"
                        >
                            <Printer className="w-3.5 h-3.5" />
                            <span>{__('Imprimer')}</span>
                        </button>
                        <a
                            href={route('payment-requests.pdf', paymentRequest.id)}
                            className="inline-flex items-center gap-1.5 h-8 px-3.5 bg-[#04326D] hover:bg-[#06428f] text-white rounded-md text-xs font-medium shadow-sm transition-colors"
                        >
                            <Download className="w-3.5 h-3.5" />
                            <span>{__('Télécharger PDF')}</span>
                        </a>
                    </div>
                </header>

                <div className="bg-white border border-slate-200 rounded-lg shadow-sm p-5 overflow-x-auto">
                    <PaymentRequestPrintSheet pr={paymentRequest} />
                </div>

                {paymentRequest.attachments.length > 0 && (
                    <section className="bg-white border border-slate-200 rounded-lg p-4 shadow-sm space-y-2.5">
                        <h3 className="text-xs font-semibold text-slate-800 flex items-center gap-1.5">
                            <Paperclip className="w-3.5 h-3.5 text-[#04326D]" />
                            <span>Pièces jointes au Payment Request</span>
                        </h3>
                        <div className="flex flex-wrap gap-2">
                            {paymentRequest.attachments.map((att) => (
                                <a
                                    key={att.id}
                                    href={att.url}
                                    target="_blank"
                                    rel="noreferrer"
                                    className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-slate-50 border border-slate-200 rounded-md text-xs font-medium text-[#04326D] hover:bg-blue-50 transition-colors"
                                >
                                    <span>{att.name}</span>
                                    <ExternalLink className="w-3 h-3" />
                                </a>
                            ))}
                        </div>
                    </section>
                )}
            </div>

            {printing && (
                <div id="bon-pasteur-pr-print-zone">
                    <PaymentRequestPrintSheet pr={paymentRequest} />
                </div>
            )}
        </AppLayout>
    );
}