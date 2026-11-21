import { useState, useEffect } from 'react';
import { Head, Link, usePage } from '@inertiajs/react';
import AppLayout from '@/Layouts/AppLayout';
import PaymentRequestPrintSheet, { type PrintablePaymentRequest } from '@/Components/PaymentRequestPrintSheet';
import { openPrintPreview } from '@/lib/printPreview';
import { PageProps } from '@/types';
import { Printer, Download, Pencil, Lock, ArrowLeft, CheckCircle2 } from 'lucide-react';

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
    const { flash } = usePage<PageProps & { flash?: { success?: string } }>().props;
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
                <header className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b pb-4">
                    <div className="flex items-center gap-3">
                        <Link
                            href={route('payment-requests.index')}
                            className="p-2 border border-[#B2BED6] rounded bg-white hover:bg-gray-50"
                        >
                            <ArrowLeft className="w-4 h-4 text-[#0B192C]" />
                        </Link>
                        <div>
                            <div className="flex items-center gap-2">
                                <h1 className="text-xl font-bold text-[#0B192C] font-mono">
                                    {paymentRequest.voucher_number}
                                </h1>
                                {paymentRequest.is_locked ? (
                                    <span className="inline-flex items-center gap-1 px-2.5 py-0.5 bg-emerald-100 text-emerald-800 border border-emerald-200 rounded text-[10px] font-bold uppercase">
                                        <Lock className="w-3 h-3" /> Validé &amp; Verrouillé à vie
                                    </span>
                                ) : (
                                    <span className="px-2.5 py-0.5 bg-amber-100 text-amber-800 border border-amber-200 rounded text-[10px] font-bold uppercase">
                                        Brouillon (Échéance : {paymentRequest.draft_deadline_at || '—'})
                                    </span>
                                )}
                            </div>
                            <p className="text-xs text-gray-500 mt-0.5">
                                Réquisition {paymentRequest.requisition_numero} ({paymentRequest.nature}) • Projet {paymentRequest.project_name}
                            </p>
                        </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                        {canEditDraft && (
                            <Link
                                href={route('payment-requests.create-from-requisition', paymentRequest.requisition_id)}
                                className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-[#F58F20] hover:bg-[#d97c18] text-white rounded text-xs font-bold shadow transition"
                            >
                                <Pencil className="w-3.5 h-3.5" />
                                <span>Modifier / Valider le Brouillon</span>
                            </Link>
                        )}
                        <button
                            type="button"
                            onClick={() => setPrinting(true)}
                            className="inline-flex items-center gap-1.5 px-3.5 py-2 border border-[#04326D] text-[#04326D] bg-white hover:bg-blue-50 rounded text-xs font-bold transition"
                        >
                            <Printer className="w-4 h-4" />
                            <span>Imprimer</span>
                        </button>
                        <a
                            href={route('payment-requests.pdf', paymentRequest.id)}
                            className="inline-flex items-center gap-1.5 px-4 py-2 bg-[#04326D] hover:bg-[#06428f] text-white rounded text-xs font-bold shadow transition"
                        >
                            <Download className="w-4 h-4" />
                            <span>Télécharger PDF</span>
                        </a>
                    </div>
                </header>

                {flash?.success && (
                    <div className="p-3.5 bg-emerald-50 border border-emerald-300 text-emerald-900 rounded text-xs font-semibold flex items-center gap-2">
                        <CheckCircle2 className="w-4 h-4 text-emerald-700" />
                        <span>{flash.success}</span>
                    </div>
                )}

                <div className="bg-white border border-[#B2BED6] rounded shadow-sm p-4">
                    <PaymentRequestPrintSheet pr={paymentRequest} />
                </div>

                {paymentRequest.attachments.length > 0 && (
                    <div className="bg-white border border-[#B2BED6] rounded p-4 text-xs space-y-2">
                        <h3 className="font-bold uppercase text-[#0B192C]">Pièces jointes au Payment Request</h3>
                        <div className="flex flex-wrap gap-2">
                            {paymentRequest.attachments.map((att) => (
                                <a
                                    key={att.id}
                                    href={att.url}
                                    target="_blank"
                                    rel="noreferrer"
                                    className="px-3 py-1.5 bg-blue-50 border border-blue-200 rounded text-[#04326D] font-bold hover:bg-blue-100"
                                >
                                    {att.name}
                                </a>
                            ))}
                        </div>
                    </div>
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