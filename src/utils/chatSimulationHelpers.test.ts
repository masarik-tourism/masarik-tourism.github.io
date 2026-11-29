import test from 'node:test';
import assert from 'node:assert/strict';
import {
  DEFAULT_SIMULATION_SCENARIOS,
  buildScenarioFromTraveler,
  buildSimulatedAutoReply,
  detectUnresolvedPlaceholders,
  evaluateSimulatedDraftQuality,
} from './chatSimulationHelpers';
import { TravelerProfile } from '../types/travel';

test('evaluateSimulatedDraftQuality resolves smart placeholders and detects unknown tokens', () => {
  const scenario = DEFAULT_SIMULATION_SCENARIOS[0];
  const cleanEval = evaluateSimulatedDraftQuality(
    'أهلاً {اسم_العميل}، طلبك {رقم_الطلب} ({نوع_الخدمة}) في مرحلة {المرحلة_الحالية}.',
    scenario
  );

  assert.equal(cleanEval.report.isClean, true);
  assert.equal(cleanEval.report.unresolvedTokens.length, 0);
  assert.equal(cleanEval.report.resolvedVarsCount, 4);
  assert.match(cleanEval.resolvedText, /أحمد محمود عبدالله/);
  assert.match(cleanEval.resolvedText, /MSK-401920/);

  const badEval = evaluateSimulatedDraftQuality(
    'أهلاً {اسم_العميل}، رمز غير معروف {unknownTag}',
    scenario
  );
  assert.equal(badEval.report.isClean, false);
  assert.deepEqual(badEval.report.unresolvedTokens, ['{unknownTag}']);
});

test('detectUnresolvedPlaceholders identifies unique bracket tokens', () => {
  const tokens = detectUnresolvedPlaceholders('اختبار {foo} و {bar} و {foo}');
  assert.deepEqual(tokens, ['{foo}', '{bar}']);
});

test('buildScenarioFromTraveler creates read-only test scenario from client profile', () => {
  const profile: TravelerProfile = {
    phone: '201112223344',
    name: 'ياسر كمال',
    orderCode: 'MSK-881122',
    otp: '1234',
    verified: true,
    createdAt: '2026-11-20T09:00:00.000Z',
    orderStatus: 'تم الحجز / الإصدار',
    preferredVisaType: 'تأشيرة سياحة',
    documents: [],
  };

  const sc = buildScenarioFromTraveler(profile);
  assert.equal(sc.clientName, 'ياسر كمال');
  assert.equal(sc.orderCode, 'MSK-881122');
  assert.equal(sc.serviceTitle, 'تأشيرة سياحة');
  assert.equal(sc.stageLabel, 'تم الحجز / الإصدار');
});

test('buildSimulatedAutoReply generates contextual client replies in Arabic and English', () => {
  const scenario = DEFAULT_SIMULATION_SCENARIOS[0];
  const tasheerReplyAr = buildSimulatedAutoReply('تم تأكيد موعد تساهيل غداً', scenario, 'ar');
  assert.match(tasheerReplyAr, /الموعد|أصل الجواز/);

  const passportReplyEn = buildSimulatedAutoReply('Please upload a clearer passport photo', scenario, 'en');
  assert.match(passportReplyEn, /MSK-401920/);
});
