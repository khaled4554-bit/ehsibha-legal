# ابدأ من هنا: كل شيء مجاني ما عدا 99$ لآبل
| الخدمة | التكلفة | لماذا |
|---|---|---|
| حساب آبل للمطورين | 99$ سنوياً (الوحيد المدفوع) | شرط لنشر أي تطبيق على App Store |
| Supabase (الحساب والمجتمع) | مجاني للبداية | قاعدة البيانات وتسجيل الدخول |
| Codemagic (بناء iOS من ويندوز) | فيه رصيد مجاني شهري، تأكد من الحد الحالي في موقعهم | بديل Mac |
| RevenueCat (الاشتراكات) | مجاني حتى حد معيّن من الإيرادات، تأكد من الشروط الحالية | إدارة الاشتراك |
| GitHub Pages (رابط الخصوصية) | مجاني | رابط عام مطلوب من آبل |
آبل تقتطع نسبة من أرباح الاشتراكات (عادة 15% إلى 30%)، وهذه ليست رسماً ثابتاً.
## الترتيب
1. **Supabase (10 دقائق):** سجّل في supabase.com > New project > افتح SQL Editor والصق محتوى backend.sql > Run. من Project Settings > API انسخ Project URL وanon public key وضعهما في www/js/config.js. من Authentication > Providers فعّل Email، وApple لاحقاً.
2. **GitHub Pages:** ارفع www/legal/privacy.html على GitHub وفعّل Pages، وضع الرابط في PRIVACY_URL (config.js).
3. **حساب آبل (99$):** developer.apple.com/programs/enroll
4. **بعد التفعيل:** App Store Connect > حجز الاسم، ثم منتجي الاشتراك (احسبها شهري/سنوي) في مجموعة واحدة.
5. **RevenueCat:** مشروع جديد، اربطه بآبل، Entitlement باسم pro، وضع مفتاح iOS في RC_IOS_KEY، وامنح نفسك Promotional Entitlement لاستخدامك المجاني.
6. **Codemagic:** اربط مستودع GitHub وابنِ iOS ثم TestFlight ثم أرسل للمراجعة.
7. **اللقطات:** 6.9 بوصة (iPhone)، خذها من المعاينة على جوالك.
## ما لا أقدر أسويه عنك
أنشئ الحسابات وادفع باسمك، فكلها تحتاج دخولك أنت. كل ما بعدها مجهّز في المشروع.
