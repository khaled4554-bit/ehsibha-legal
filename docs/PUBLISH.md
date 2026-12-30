# النشر: ما أجهزته أنا وما يحتاج دفعك
| المتجر | الرسوم | ما تحتاجه |
|---|---|---|
| App Store | 99$ سنوياً (Apple Developer Program) | حساب آبل، خدمة بناء سحابية لأن ما عندك Mac (Codemagic أو GitHub Actions macOS) |
| Google Play | 25$ مرة وحدة | حساب Google Play Console، بناء Android يتم من الويندوز (Android Studio) |
أنا ما أقدر أدفع ولا أرفع التطبيق باسمك. المشروع جاهز: بعد ما تدفع تتبع الخطوات تحت وينتشر.
## قبل أي نشر (مرة وحدة)
1. غيّر `appId` في capacitor.config.json و`PRIVACY_URL` و`SUPPORT_EMAIL` في www/js/config.js.
2. ارفع www/legal/privacy.html على رابط عام (GitHub Pages مجاناً) وضعه في PRIVACY_URL.
3. `npm install` ثم `npx cap add ios` (وللأندرويد `npx cap add android`) ثم `npx cap sync`.
4. `npx capacitor-assets generate` لتوليد الأيقونات من assets/.
## آبل
- أنشئ في App Store Connect اشتراكين في مجموعة وحدة: `ehsibha_monthly` و`ehsibha_yearly` (السعر المقترح 14.99 و99.99 ريال، شوف أقرب نقطة سعر متاحة في App Store Connect).
- أنشئ مشروع RevenueCat، اربطه بآبل، Entitlement باسم `pro`، وضع مفتاح iOS في `RC_IOS_KEY`.
- فعّل In-App Purchase capability، وأضف في Info.plist: `NSCameraUsageDescription` = "نستخدم الكاميرا لمسح باركود المنتجات".
- ابنِ عبر Codemagic ثم TestFlight ثم أرسل للمراجعة.
- قائمة أسباب الرفض من الفيديو: حذف الحساب (غير منطبق، الحذف موجود في الإعدادات)، حساب تجريبي (غير مطلوب، مذكور في review-notes)، لقطات الشاشة (6.9 بوصة)، رابط الخصوصية، جودة التطبيق عبر TestFlight.
## أندرويد
- نفس منتجات الاشتراك في Play Console، وأضف مفتاح RevenueCat لأندرويد (RC_ANDROID_KEY، أضفه في config.js و ent.js بنفس طريقة iOS؛ حالياً مُعدّ لـ iOS فقط).
## وصولك المجاني كمالك
من لوحة RevenueCat امنح نفسك Promotional Entitlement باسم `pro` على معرّفك. لا يوجد باب خلفي في الكود لأن هذا يعرّض التطبيق للرفض.
## تنبيه التجربة
التجربة المجانية 3 أيام (من الخيارات المتاحة عند آبل: 3 أيام أو أسبوع). حالياً التجربة داخل التطبيق ويمكن إعادة ضبطها بحذف التطبيق. الأضمن استخدام عرض آبل 3 أيام أو أسبوع.

## الحساب والمجتمع (Supabase، مجاني للبداية)
1. أنشئ مشروعاً في supabase.com، ثم شغّل ملف backend.sql في SQL Editor.
2. Authentication > Providers: فعّل Email (OTP) وApple (Services ID وKey من حساب المطور).
3. ضع Project URL وanon key في www/js/config.js (SUPABASE_URL وSUPABASE_ANON_KEY) وAPPLE_CLIENT_ID = معرّف التطبيق.
4. في Xcode/Codemagic فعّل capability: Sign in with Apple. (مطلوب من آبل عند وجود أي تسجيل دخول خارجي.)
5. المفتاح anon مصمم ليكون عاماً داخل التطبيق، والحماية الفعلية من سياسات RLS في backend.sql. لا تضع service_role key في التطبيق أبداً.
6. مراجعة البلاغات: من Table Editor افتح shared_tables وعدّل hidden. آبل تشترط أن تتعامل مع البلاغات خلال 24 ساعة.
## ملاحظة عن مسار Expo/EAS (فيديو بناء iOS من ويندوز)
Expo + EAS يبني ويرفع iOS من ويندوز بأمر `eas build` و`eas submit`، لكنه لمشاريع React Native/Expo ولا يبني مشاريع Capacitor. هذا المشروع Capacitor، فتبنيه عبر Codemagic. لو تفضّل مسار Expo أعيد كتابة الواجهة بـ React Native (عمل كبير)، والاختبار السريع عبر Expo Go ما يدعم RevenueCat ولا الباركود، فتحتاج Development Build.
