import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  BookmarkCheck,
  Building2,
  CheckCheck,
  Copy,
  FlaskConical,
  Loader2,
  MessageSquare,
  Plus,
  RotateCcw,
  Search,
  Send,
  ShieldCheck,
  Sparkles,
  User,
  Zap,
} from 'lucide-react';
import {
  ChatQuickReplyTemplate,
  QuickReplyCategory,
  TravelerProfile,
} from '../types/travel';
import { useLanguage } from '../contexts/LanguageContext';
import {
  upsertQuickReplyTemplateCloud,
  useQuickReplyTemplates,
} from '../utils/chatStore';
import {
  DEFAULT_SIMULATION_SCENARIOS,
  SimulatedChatMessage,
  SimulatedClientScenario,
  buildScenarioFromTraveler,
  buildSimulatedAutoReply,
  evaluateSimulatedDraftQuality,
} from '../utils/chatSimulationHelpers';

interface ChatSimulationWorkspaceProps {
  travelers: TravelerProfile[];
  adminName: string;
  onExitSimulation?: () => void;
}

export const ChatSimulationWorkspace: React.FC<ChatSimulationWorkspaceProps> = ({
  travelers,
  adminName,
  onExitSimulation,
}) => {
  const { lang, dir, t } = useLanguage();
  const quickReplyTemplates = useQuickReplyTemplates();

  const [selectedScenarioId, setSelectedScenarioId] = useState<string>(
    DEFAULT_SIMULATION_SCENARIOS[0].id
  );
  const [importedTravelerPhone, setImportedTravelerPhone] = useState<string>('');
  const [autoClientReply, setAutoClientReply] = useState<boolean>(true);

  // Template library & isolated draft editor state
  const [categoryFilter, setCategoryFilter] = useState<'all' | QuickReplyCategory>('all');
  const [templateSearch, setTemplateSearch] = useState<string>('');
  const [selectedTemplateId, setSelectedTemplateId] = useState<string | null>(null);
  const [draftTitle, setDraftTitle] = useState<string>('');
  const [draftCategory, setDraftCategory] = useState<QuickReplyCategory>('general');
  const [draftRawText, setDraftRawText] = useState<string>(
    'أهلاً بك أستاذ {اسم_العميل}، بخصوص طلبك رقم {رقم_الطلب} ({نوع_الخدمة})، حالتك الحالية هي: {المرحلة_الحالية}.'
  );
  const [isSavingTemplate, setIsSavingTemplate] = useState<boolean>(false);
  const [saveFeedback, setSaveFeedback] = useState<{ ok: boolean; text: string } | null>(
    null
  );
  const [copiedResolved, setCopiedResolved] = useState<boolean>(false);

  // Isolated simulation stream state
  const [simMessages, setSimMessages] = useState<SimulatedChatMessage[]>([]);
  const [simClientPromptInput, setSimClientPromptInput] = useState<string>('');
  const [simAdminComposer, setSimAdminComposer] = useState<string>('');

  const messagesEndRef = useRef<HTMLDivElement>(null);

  const activeScenario: SimulatedClientScenario = useMemo(() => {
    if (importedTravelerPhone) {
      const tr = travelers.find((item) => item.phone === importedTravelerPhone);
      if (tr) return buildScenarioFromTraveler(tr);
    }
    return (
      DEFAULT_SIMULATION_SCENARIOS.find((s) => s.id === selectedScenarioId) ||
      DEFAULT_SIMULATION_SCENARIOS[0]
    );
  }, [importedTravelerPhone, selectedScenarioId, travelers]);

  // Seed opening client message whenever scenario resets or switches
  const resetSimulationStream = (scenario: SimulatedClientScenario) => {
    const nowIso = new Date().toISOString();
    setSimMessages([
      {
        id: `sim-init-${scenario.id}-${Date.now()}`,
        senderRole: 'client',
        senderName: scenario.clientName,
        text:
          lang === 'en'
            ? scenario.openingClientMessageEn
            : scenario.openingClientMessageAr,
        createdAt: nowIso,
      },
    ]);
    setSaveFeedback(null);
  };

  useEffect(() => {
    resetSimulationStream(activeScenario);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeScenario.id, lang]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
  }, [simMessages.length]);

  const draftEvaluation = useMemo(
    () => evaluateSimulatedDraftQuality(draftRawText, activeScenario),
    [draftRawText, activeScenario]
  );

  const quickReplyCategories: { id: QuickReplyCategory; labelAr: string; labelEn: string }[] = [
    { id: 'general', labelAr: 'عام', labelEn: 'General' },
    { id: 'order_stages', labelAr: 'مراحل الطلبات وواتساب', labelEn: 'Order Stages & WA' },
    { id: 'documents', labelAr: 'المستندات', labelEn: 'Documents' },
    { id: 'appointments', labelAr: 'المواعيد', labelEn: 'Appointments' },
    { id: 'visas', labelAr: 'التأشيرات', labelEn: 'Visas' },
    { id: 'payment', labelAr: 'الدفع', labelEn: 'Payment' },
  ];

  const getCategoryLabel = (cat: QuickReplyCategory) => {
    const found = quickReplyCategories.find((c) => c.id === cat);
    return found ? (lang === 'en' ? found.labelEn : found.labelAr) : t('عام', 'General');
  };

  const filteredTemplates = useMemo(() => {
    const q = templateSearch.trim().toLowerCase();
    return quickReplyTemplates.filter((tpl) => {
      if (categoryFilter !== 'all' && tpl.category !== categoryFilter) return false;
      if (!q) return true;
      return `${tpl.title} ${tpl.text}`.toLowerCase().includes(q);
    });
  }, [quickReplyTemplates, categoryFilter, templateSearch]);

  const appendSimulatedAdminReply = (rawOrResolvedText: string, templateTitle?: string) => {
    const { resolvedText } = evaluateSimulatedDraftQuality(
      rawOrResolvedText,
      activeScenario
    );
    const clean = resolvedText.trim();
    if (!clean) return;

    const adminMsg: SimulatedChatMessage = {
      id: `sim-adm-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      senderRole: 'admin',
      senderName: adminName || t('المدير العام', 'General Manager'),
      text: clean,
      templateTitle,
      createdAt: new Date().toISOString(),
    };

    setSimMessages((prev) => {
      const next = [...prev, adminMsg];
      if (autoClientReply) {
        const autoReplyText = buildSimulatedAutoReply(clean, activeScenario, lang);
        next.push({
          id: `sim-cli-auto-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          senderRole: 'client',
          senderName: activeScenario.clientName,
          text: autoReplyText,
          createdAt: new Date(Date.now() + 800).toISOString(),
        });
      }
      return next;
    });
  };

  const handleLoadTemplateToEditor = (tpl: ChatQuickReplyTemplate) => {
    setSelectedTemplateId(tpl.id);
    setDraftTitle(tpl.title);
    setDraftCategory(tpl.category);
    setDraftRawText(tpl.text);
    setSaveFeedback(null);
  };

  const handleClearEditorToNew = () => {
    setSelectedTemplateId(null);
    setDraftTitle('');
    setDraftCategory('general');
    setDraftRawText('');
    setSaveFeedback(null);
  };

  const handleInjectSimulatedClientMessage = (e: React.FormEvent) => {
    e.preventDefault();
    const clean = simClientPromptInput.trim();
    if (!clean) return;
    setSimMessages((prev) => [
      ...prev,
      {
        id: `sim-cli-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        senderRole: 'client',
        senderName: activeScenario.clientName,
        text: clean,
        createdAt: new Date().toISOString(),
      },
    ]);
    setSimClientPromptInput('');
  };

  const handleSendFromComposer = (e: React.FormEvent) => {
    e.preventDefault();
    if (!simAdminComposer.trim()) return;
    appendSimulatedAdminReply(simAdminComposer);
    setSimAdminComposer('');
  };

  const handleApproveAndSaveTemplate = async (asNew = false) => {
    const cleanText = draftRawText.trim();
    if (!cleanText || isSavingTemplate) return;

    setIsSavingTemplate(true);
    setSaveFeedback(null);
    try {
      const finalTitle =
        draftTitle.trim() ||
        cleanText.slice(0, 36) + (cleanText.length > 36 ? '...' : '');
      const res = await upsertQuickReplyTemplateCloud({
        id: asNew ? undefined : selectedTemplateId || undefined,
        title: finalTitle,
        text: cleanText,
        category: draftCategory,
        createdBy: adminName,
      });
      setSelectedTemplateId(res.saved.id);
      setDraftTitle(res.saved.title);
      setSaveFeedback({
        ok: true,
        text: res.cloudSynced
          ? t(
              `تم اعتماد وحفظ القالب "${res.saved.title}" رسمياً ومزامنته مع السحابة ✓`,
              `Approved & saved "${res.saved.title}" to cloud templates ✓`
            )
          : t(
              `تم اعتماد وحفظ القالب "${res.saved.title}" محلياً بنجاح ✓`,
              `Approved & saved "${res.saved.title}" locally ✓`
            ),
      });
    } finally {
      setIsSavingTemplate(false);
    }
  };

  const handleCopyResolvedText = async () => {
    const clean = draftEvaluation.resolvedText.trim();
    if (!clean) return;
    try {
      await navigator.clipboard.writeText(clean);
      setCopiedResolved(true);
      setTimeout(() => setCopiedResolved(false), 1800);
    } catch {
      // Ignore clipboard failures in restricted frames
    }
  };

  const formatTime = (iso: string) => {
    try {
      return new Date(iso).toLocaleTimeString(lang === 'en' ? 'en-US' : 'ar-EG', {
        hour: '2-digit',
        minute: '2-digit',
      });
    } catch {
      return iso.slice(11, 16);
    }
  };

  return (
    <div className="space-y-4" dir={dir}>
      {/* Top Sandbox Isolation Banner & Scenario Controls */}
      <div className="bg-gradient-to-l from-[#0A1926] via-[#0F2438] to-[#163B65] border border-[#C6A052]/60 rounded-2xl p-4 sm:p-5 text-white space-y-3.5 shadow-sm">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div className="flex items-start sm:items-center gap-3 min-w-0">
            <div className="w-11 h-11 rounded-xl bg-[#C6A052]/20 border border-[#C6A052]/60 text-[#E5C887] flex items-center justify-center shrink-0">
              <FlaskConical className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-base sm:text-lg font-black text-white">
                  {t('محاكي المحادثات والقوالب (بيئة تجريبية معزولة)', 'Chat & Template Simulation Sandbox')}
                </h2>
                <span className="text-[11px] font-bold text-[#E5C887]">
                  · {t('لن يتم إرسال أي رسائل حقيقية للعملاء', 'Zero real client messages sent')}
                </span>
              </div>
              <p className="text-xs text-slate-300 mt-0.5">
                {t(
                  'جرّب الرد على استفسارات العملاء باستخدام القوالب الجاهزة وتأكد من تعبئة المتغيرات الذكية في بيئة معزولة قبل اعتمادها رسمياً.',
                  'Test quick-reply templates against simulated client inquiries and verify smart variables in isolation before publishing.'
                )}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => resetSimulationStream(activeScenario)}
              className="px-3 py-2 rounded-xl bg-white/10 hover:bg-white/20 border border-white/20 text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer transition whitespace-nowrap"
            >
              <RotateCcw className="w-3.5 h-3.5 text-[#E5C887]" />
              <span>{t('إعادة ضبط المحاكاة', 'Reset Simulation')}</span>
            </button>

            {onExitSimulation && (
              <button
                type="button"
                onClick={onExitSimulation}
                className="px-3 py-2 rounded-xl bg-[#C6A052] hover:bg-[#d5b162] text-[#0A1926] text-xs font-black inline-flex items-center gap-1.5 cursor-pointer transition whitespace-nowrap"
              >
                <MessageSquare className="w-3.5 h-3.5" />
                <span>{t('العودة للمحادثات الفعلية', 'Back to Live Chats')}</span>
              </button>
            )}
          </div>
        </div>

        {/* Scenario & Real Persona Import Controls */}
        <div className="grid grid-cols-1 md:grid-cols-12 gap-2.5 pt-2 border-t border-white/15">
          <div className="md:col-span-5">
            <label className="block text-[10.5px] font-bold text-[#E5C887] mb-1">
              {t('سيناريو العميل التجريبي', 'Simulated Client Scenario')}
            </label>
            <select
              value={importedTravelerPhone ? '__imported__' : selectedScenarioId}
              onChange={(e) => {
                if (e.target.value !== '__imported__') {
                  setImportedTravelerPhone('');
                  setSelectedScenarioId(e.target.value);
                }
              }}
              className="w-full px-3 py-2 rounded-xl bg-white/10 border border-white/20 text-xs font-bold text-white focus:outline-none focus:ring-2 focus:ring-[#C6A052]"
            >
              {DEFAULT_SIMULATION_SCENARIOS.map((sc) => (
                <option key={sc.id} value={sc.id} className="text-[#0F2438] bg-white">
                  {lang === 'en' ? sc.labelEn : sc.labelAr} ({sc.clientName})
                </option>
              ))}
              {importedTravelerPhone && (
                <option value="__imported__" className="text-[#0F2438] bg-white">
                  {activeScenario.labelAr}
                </option>
              )}
            </select>
          </div>

          <div className="md:col-span-4">
            <label className="block text-[10.5px] font-bold text-[#E5C887] mb-1">
              {t('أو استيراد بيانات عميل للاختبار فقط (قراءة فقط)', 'Or Load Client Data for Preview (Read-Only)')}
            </label>
            <select
              value={importedTravelerPhone}
              onChange={(e) => setImportedTravelerPhone(e.target.value)}
              className="w-full px-3 py-2 rounded-xl bg-white/10 border border-white/20 text-xs font-bold text-white focus:outline-none focus:ring-2 focus:ring-[#C6A052]"
            >
              <option value="" className="text-[#0F2438] bg-white">
                {t('— استخدام السيناريو الافتراضي —', '— Use Preset Scenario —')}
              </option>
              {travelers.slice(0, 40).map((tr) => {
                const label =
                  tr.accountType === 'b2b_partner' && tr.companyName
                    ? tr.companyName
                    : tr.name || tr.phone;
                return (
                  <option key={tr.phone} value={tr.phone} className="text-[#0F2438] bg-white">
                    {label} ({tr.orderCode || `MSK-${tr.phone.slice(-6)}`})
                  </option>
                );
              })}
            </select>
          </div>

          <div className="md:col-span-3 flex items-end">
            <label className="w-full px-3 py-2 rounded-xl bg-white/10 border border-white/20 text-xs font-bold text-white flex items-center justify-between gap-2 cursor-pointer">
              <span>{t('رد افتراضي تلقائي للعميل', 'Auto Client Reply')}</span>
              <input
                type="checkbox"
                checked={autoClientReply}
                onChange={(e) => setAutoClientReply(e.target.checked)}
                className="accent-[#C6A052] w-4 h-4 cursor-pointer"
              />
            </label>
          </div>
        </div>
      </div>

      {/* Main Split Sandbox Layout */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
        {/* Start Column: Quick Reply Templates Picker + Isolated Draft & Approval Editor */}
        <div className="lg:col-span-5 space-y-4">
          {/* Template Library Card */}
          <div className="bg-white border border-slate-200 rounded-2xl p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Zap className="w-4 h-4 text-[#C6A052]" />
                <h3 className="text-sm font-black text-[#0F2438]">
                  {t('قوالب الردود السريعة للتجربة', 'Templates to Test in Sandbox')}
                </h3>
              </div>
              <button
                type="button"
                onClick={handleClearEditorToNew}
                className="px-2.5 py-1 rounded-lg bg-[#FAF8F2] hover:bg-[#f2ebd9] border border-[#C6A052]/50 text-[#0F2438] text-[11px] font-black inline-flex items-center gap-1 cursor-pointer transition"
              >
                <Plus className="w-3 h-3" />
                <span>{t('صياغة قالب جديد', 'New Draft')}</span>
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-12 gap-2">
              <div className="sm:col-span-7 relative">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute start-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={templateSearch}
                  onChange={(e) => setTemplateSearch(e.target.value)}
                  placeholder={t('بحث في القوالب...', 'Search templates...')}
                  className="w-full ps-8 pe-3 py-1.5 rounded-xl border border-slate-300 bg-white text-xs text-[#0F2438]"
                />
              </div>
              <select
                value={categoryFilter}
                onChange={(e) => setCategoryFilter(e.target.value as 'all' | QuickReplyCategory)}
                aria-label={t('تصفية القوالب', 'Filter templates')}
                className="sm:col-span-5 px-2.5 py-1.5 rounded-xl border border-slate-300 bg-white text-xs font-bold text-[#0F2438]"
              >
                <option value="all">{t('كل التصنيفات', 'All Categories')}</option>
                {quickReplyCategories.map((c) => (
                  <option key={c.id} value={c.id}>
                    {lang === 'en' ? c.labelEn : c.labelAr}
                  </option>
                ))}
              </select>
            </div>

            <div className="max-h-[235px] overflow-y-auto space-y-2 pe-1">
              {filteredTemplates.length === 0 ? (
                <p className="py-6 text-center text-xs text-slate-400">
                  {t('لا توجد قوالب مطابقة للبحث.', 'No templates match your search.')}
                </p>
              ) : (
                filteredTemplates.map((tpl) => {
                  const isActive = selectedTemplateId === tpl.id;
                  return (
                    <div
                      key={tpl.id}
                      className={`p-2.5 rounded-xl border transition space-y-1.5 ${
                        isActive
                          ? 'bg-[#FAF8F2] border-[#C6A052]'
                          : 'bg-slate-50/70 border-slate-200 hover:border-slate-300'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <div className="min-w-0">
                          <span className="text-xs font-black text-[#0F2438] block truncate">
                            {tpl.title}
                          </span>
                          <span className="text-[10.5px] text-slate-500">
                            {getCategoryLabel(tpl.category)}
                          </span>
                        </div>
                        <div className="flex items-center gap-1 shrink-0">
                          <button
                            type="button"
                            onClick={() => handleLoadTemplateToEditor(tpl)}
                            className="px-2 py-1 rounded-lg bg-white hover:bg-slate-100 border border-slate-300 text-[#0F2438] text-[10.5px] font-bold cursor-pointer transition"
                          >
                            {t('تعديل وتجربة', 'Edit & Test')}
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              handleLoadTemplateToEditor(tpl);
                              appendSimulatedAdminReply(tpl.text, tpl.title);
                            }}
                            className="px-2 py-1 rounded-lg bg-[#0F2438] hover:bg-[#163B65] text-[#E5C887] text-[10.5px] font-black cursor-pointer transition"
                          >
                            {t('تجربة فورية', 'Test Send')}
                          </button>
                        </div>
                      </div>
                      <p className="text-[11px] text-slate-600 line-clamp-2 leading-relaxed">
                        {tpl.text}
                      </p>
                    </div>
                  );
                })
              )}
            </div>
          </div>

          {/* Sandbox Draft Editor & Approval Box */}
          <div className="bg-white border border-slate-200 rounded-2xl p-4 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Sparkles className="w-4 h-4 text-[#C6A052]" />
                <h3 className="text-sm font-black text-[#0F2438]">
                  {selectedTemplateId
                    ? t('اختبار وتعديل القالب قبل الاعتماد', 'Test & Refine Template Before Approval')
                    : t('اختبار صياغة قالب جديد', 'Test New Template Draft')}
                </h3>
              </div>
              <span className="text-[10.5px] font-mono text-slate-500 tabular-nums">
                {draftEvaluation.report.charCount} {t('حرف', 'chars')}
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
              <input
                type="text"
                value={draftTitle}
                onChange={(e) => setDraftTitle(e.target.value)}
                placeholder={t('اسم القالب عند الحفظ...', 'Template title...')}
                className="sm:col-span-2 px-3 py-1.5 rounded-xl border border-slate-300 bg-white text-xs text-[#0F2438]"
              />
              <select
                value={draftCategory}
                onChange={(e) => setDraftCategory(e.target.value as QuickReplyCategory)}
                className="px-2.5 py-1.5 rounded-xl border border-slate-300 bg-white text-xs font-bold text-[#0F2438]"
              >
                {quickReplyCategories.map((c) => (
                  <option key={c.id} value={c.id}>
                    {lang === 'en' ? c.labelEn : c.labelAr}
                  </option>
                ))}
              </select>
            </div>

            <textarea
              rows={4}
              value={draftRawText}
              onChange={(e) => setDraftRawText(e.target.value)}
              placeholder={t(
                'اكتب أو عدّل نص القالب هنا لتجربته في المحاكي قبل اعتماده...',
                'Edit template draft here to simulate before approving...'
              )}
              className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-slate-50 focus:bg-white focus:border-[#0284C7] focus:outline-none text-xs sm:text-sm text-[#0F2438]"
            />

            {/* Variable Insertion Chips */}
            <div className="flex flex-wrap items-center gap-1.5 text-[10.5px]">
              <span className="text-slate-500 font-bold">
                {t('إدراج متغير:', 'Insert tag:')}
              </span>
              {[
                { tag: '{اسم_العميل}', label: t('اسم العميل', 'Client') },
                { tag: '{رقم_الطلب}', label: t('رقم الطلب', 'Order #') },
                { tag: '{نوع_الخدمة}', label: t('الخدمة', 'Service') },
                { tag: '{المرحلة_الحالية}', label: t('المرحلة', 'Stage') },
                { tag: '{رابط_المنصة}', label: t('رابط المنصة', 'Portal URL') },
              ].map((item) => (
                <button
                  key={item.tag}
                  type="button"
                  onClick={() =>
                    setDraftRawText((prev) => `${prev}${prev.endsWith(' ') || !prev ? '' : ' '}${item.tag}`)
                  }
                  className="px-2 py-0.5 rounded-lg bg-slate-100 hover:bg-slate-200 border border-slate-300 text-[#0F2438] font-bold cursor-pointer transition"
                >
                  + {item.label}
                </button>
              ))}
            </div>

            {/* Live Unresolved Token Warning or Clean Check */}
            {draftEvaluation.report.unresolvedTokens.length > 0 ? (
              <div className="p-2.5 rounded-xl bg-amber-50 border border-amber-300 text-amber-900 text-[11px] font-bold flex items-start gap-2">
                <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-amber-700" />
                <span>
                  {t(
                    `تنبيه: توجد متغيرات غير معروفة لم يتم استبدالها: ${draftEvaluation.report.unresolvedTokens.join(' , ')}`,
                    `Warning: Unrecognized placeholder(s): ${draftEvaluation.report.unresolvedTokens.join(', ')}`
                  )}
                </span>
              </div>
            ) : draftRawText.trim() ? (
              <div className="p-2.5 rounded-xl bg-emerald-50/70 border border-emerald-200 text-emerald-900 text-[11px] space-y-1">
                <div className="flex items-center justify-between gap-2 font-bold">
                  <span>
                    {t(
                      `معاينة النص بعد استبدال (${draftEvaluation.report.resolvedVarsCount}) متغير:`,
                      `Resolved Preview (${draftEvaluation.report.resolvedVarsCount} variable(s) filled):`
                    )}
                  </span>
                  <button
                    type="button"
                    onClick={() => void handleCopyResolvedText()}
                    className="inline-flex items-center gap-1 text-[#0F2438] hover:underline cursor-pointer"
                  >
                    <Copy className="w-3 h-3" />
                    <span>{copiedResolved ? t('تم النسخ ✓', 'Copied ✓') : t('نسخ', 'Copy')}</span>
                  </button>
                </div>
                <p className="text-slate-700 whitespace-pre-wrap leading-relaxed">
                  {draftEvaluation.resolvedText}
                </p>
              </div>
            ) : null}

            {saveFeedback && (
              <div
                className={`px-3 py-2 rounded-xl text-xs font-bold border ${
                  saveFeedback.ok
                    ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
                    : 'bg-red-50 border-red-200 text-red-800'
                }`}
              >
                {saveFeedback.text}
              </div>
            )}

            <div className="flex flex-wrap items-center gap-2 pt-1">
              <button
                type="button"
                disabled={!draftRawText.trim()}
                onClick={() =>
                  appendSimulatedAdminReply(
                    draftRawText,
                    draftTitle.trim() || t('مسودة تجريبية', 'Test Draft')
                  )
                }
                className="flex-1 min-w-[140px] px-3 py-2 rounded-xl bg-sky-600 hover:bg-sky-700 disabled:opacity-50 text-white text-xs font-black inline-flex items-center justify-center gap-1.5 cursor-pointer transition"
              >
                <Send className="w-3.5 h-3.5" />
                <span>{t('تجربة في المحاكي', 'Send in Simulator')}</span>
              </button>

              <button
                type="button"
                disabled={isSavingTemplate || !draftRawText.trim()}
                onClick={() => void handleApproveAndSaveTemplate(false)}
                className="flex-1 min-w-[155px] px-3 py-2 rounded-xl bg-[#0F2438] hover:bg-[#163B65] disabled:opacity-50 text-[#E5C887] text-xs font-black inline-flex items-center justify-center gap-1.5 cursor-pointer transition"
              >
                {isSavingTemplate ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <BookmarkCheck className="w-3.5 h-3.5" />
                )}
                <span>
                  {selectedTemplateId
                    ? t('اعتماد وتحديث القالب رسمياً', 'Approve & Update Official')
                    : t('اعتماد وحفظ كقالب رسمي', 'Approve & Save Official')}
                </span>
              </button>

              {selectedTemplateId && (
                <button
                  type="button"
                  disabled={isSavingTemplate || !draftRawText.trim()}
                  onClick={() => void handleApproveAndSaveTemplate(true)}
                  className="px-3 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-[#0F2438] text-xs font-bold cursor-pointer transition disabled:opacity-50"
                >
                  {t('حفظ كقالب منفصل', 'Save as Copy')}
                </button>
              )}
            </div>
          </div>
        </div>

        {/* End Column: Isolated Client Conversation Preview Stream */}
        <div className="lg:col-span-7 flex flex-col bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden h-[620px]">
          {/* Simulated Client Header */}
          <div className="bg-[#0F2438] text-white px-4 py-3 flex items-center justify-between gap-3 border-b border-[#C6A052]/40 shrink-0">
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-10 h-10 rounded-full bg-[#C6A052]/20 border border-[#C6A052] text-[#E5C887] flex items-center justify-center shrink-0">
                {activeScenario.accountType === 'b2b_partner' ? (
                  <Building2 className="w-5 h-5" />
                ) : (
                  <User className="w-5 h-5" />
                )}
              </div>
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <h3 className="text-sm font-black text-white truncate">
                    {activeScenario.clientName}
                  </h3>
                  <span className="text-[11px] font-mono text-[#E5C887]">
                    {activeScenario.orderCode}
                  </span>
                </div>
                <p className="text-[11px] text-slate-300 truncate">
                  {activeScenario.serviceTitle} · {activeScenario.stageLabel}
                </p>
              </div>
            </div>

            <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-amber-400/20 border border-amber-300/40 text-amber-200 text-[11px] font-black shrink-0">
              <ShieldCheck className="w-3.5 h-3.5" />
              <span>{t('بيئة محاكاة معزولة', 'Isolated Sandbox')}</span>
            </div>
          </div>

          {/* Quick Client Prompt Injector */}
          <form
            onSubmit={handleInjectSimulatedClientMessage}
            className="bg-slate-50 border-b border-slate-200 px-3 py-2 flex flex-wrap items-center gap-2 shrink-0"
          >
            <input
              type="text"
              value={simClientPromptInput}
              onChange={(e) => setSimClientPromptInput(e.target.value)}
              placeholder={t(
                'أضف رسالة افتراضية من العميل لاختبار الرد عليها...',
                'Simulate a custom client question here...'
              )}
              className="flex-1 min-w-[200px] px-3 py-1.5 rounded-xl border border-slate-300 bg-white text-xs text-[#0F2438]"
            />
            <button
              type="submit"
              disabled={!simClientPromptInput.trim()}
              className="px-3 py-1.5 rounded-xl bg-white hover:bg-slate-100 border border-slate-300 text-[#0F2438] text-xs font-black cursor-pointer disabled:opacity-50 transition whitespace-nowrap"
            >
              {t('+ إرسال كعميل افتراضي', '+ Inject Client Msg')}
            </button>
          </form>

          {/* Simulated Message Bubbles */}
          <div className="flex-1 overflow-y-auto p-3.5 sm:p-4 space-y-3 bg-slate-50/75">
            {simMessages.map((msg) => {
              const isAdminMsg = msg.senderRole === 'admin';
              return (
                <div
                  key={msg.id}
                  className={`flex flex-col ${isAdminMsg ? 'items-end' : 'items-start'}`}
                >
                  <div
                    className={`max-w-[88%] sm:max-w-[78%] rounded-2xl px-3.5 py-2.5 shadow-xs ${
                      isAdminMsg
                        ? 'bg-[#0F2438] text-white border border-[#C6A052]/40 rounded-ee-sm'
                        : 'bg-white text-[#0F2438] border border-slate-200 rounded-es-sm'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-3 mb-1">
                      <span
                        className={`text-[10.5px] font-black ${
                          isAdminMsg ? 'text-[#E5C887]' : 'text-[#0284C7]'
                        }`}
                      >
                        {msg.senderName}
                      </span>
                      {msg.templateTitle && (
                        <span className="text-[10px] text-slate-300 truncate max-w-[160px]">
                          {msg.templateTitle}
                        </span>
                      )}
                    </div>

                    <p className="text-xs sm:text-[13px] leading-relaxed whitespace-pre-wrap break-words">
                      {msg.text}
                    </p>

                    <div
                      className={`mt-1.5 flex items-center justify-end gap-1 text-[10px] tabular-nums ${
                        isAdminMsg ? 'text-slate-300' : 'text-slate-400'
                      }`}
                    >
                      <span>{formatTime(msg.createdAt)}</span>
                      {isAdminMsg && (
                        <span className="inline-flex items-center gap-0.5 text-emerald-300 font-bold">
                          <CheckCheck className="w-3.5 h-3.5" />
                          <span>{t('محاكاة', 'Simulated')}</span>
                        </span>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}
            <div ref={messagesEndRef} />
          </div>

          {/* Isolated Admin Composer */}
          <form
            onSubmit={handleSendFromComposer}
            className="bg-white border-t border-slate-200 p-2.5 sm:p-3 flex items-end gap-2 shrink-0"
          >
            <textarea
              rows={1}
              value={simAdminComposer}
              onChange={(e) => setSimAdminComposer(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && !e.shiftKey) {
                  e.preventDefault();
                  if (simAdminComposer.trim()) {
                    appendSimulatedAdminReply(simAdminComposer);
                    setSimAdminComposer('');
                  }
                }
              }}
              placeholder={t(
                'جرّب كتابة رد حر (أو استخدم {اسم_العميل} و {رقم_الطلب}) داخل المحاكي...',
                'Test typing a reply (supports {clientName}, {orderCode}) inside sandbox...'
              )}
              className="flex-1 min-h-[40px] max-h-28 resize-none rounded-xl border border-slate-200 bg-slate-50 focus:bg-white focus:border-[#0284C7] focus:outline-none px-3 py-2 text-xs sm:text-sm text-[#0F2438]"
            />
            <button
              type="submit"
              disabled={!simAdminComposer.trim()}
              className="h-10 px-4 rounded-xl bg-[#0F2438] hover:bg-[#1a3a57] text-[#E5C887] font-black text-xs flex items-center gap-1.5 shrink-0 transition cursor-pointer disabled:opacity-45"
            >
              <Send className="w-4 h-4" />
              <span>{t('إرسال تجريبي', 'Test Send')}</span>
            </button>
          </form>
        </div>
      </div>
    </div>
  );
};
