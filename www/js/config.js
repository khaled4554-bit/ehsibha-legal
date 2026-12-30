// إعدادات احسبها. عدّل القيم هنا فقط.
const native = !!(window.Capacitor && window.Capacitor.isNativePlatform && window.Capacitor.isNativePlatform());

export const CONFIG = {
  NAME: 'احسبها',
  NATIVE: native,
  // مدة التجربة المجانية داخل التطبيق (بدون بطاقة)
  TRIAL_DAYS: 3,
  // اسم الـ entitlement في RevenueCat
  ENTITLEMENT: 'pro',
  // المفتاح العام لتطبيق iOS من لوحة RevenueCat (يبدأ بـ appl_)
  RC_IOS_KEY: '',
  PLANS: {
    monthly: { label: 'شهري', sar: 14.99, months: 1, productId: 'ehsibha_monthly' },
    yearly: { label: 'سنوي', sar: 99.99, months: 12, productId: 'ehsibha_yearly' },
  },
  TERMS_URL: 'https://www.apple.com/legal/internet-services/itunes/dev/stdeula/',
  PRIVACY_URL: 'https://khaled4554-bit.github.io/ehsibha-legal/privacy', // رابط عام مطلوب في App Store Connect
  SUPPORT_EMAIL: 'ashwaglk25@gmail.com',
  // Supabase (الحساب والمجتمع). اتركها فاضية = التطبيق يشتغل محلياً بدون حساب
  SUPABASE_URL: 'https://xmqlboqaxjpezazrlzmp.supabase.co',
  SUPABASE_ANON_KEY: 'sb_publishable_N4befmUKf7NfX_-Pc50hdw_XARKlXSK',
  APPLE_CLIENT_ID: 'com.YOURNAME.ehsibha',
  VERSION: '1.0.0',
  // أدوات الاختبار تظهر في نسخة الويب فقط، ولا تظهر أبداً داخل تطبيق iOS
  DEV_TOOLS: !native,
};
