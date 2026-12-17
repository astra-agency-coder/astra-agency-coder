# Web Push — قالب إعداد (عند توفر نسخة الويب)
1) توليد مفاتيح VAPID: npx web-push generate-vapid-keys → متغيرات بيئة الخادم فقط.
2) Service Worker (sw.js): استماع push → showNotification + استماع notificationclick → فتح deep link.
3) التسجيل: registration.pushManager.subscribe({userVisibleOnly:true, applicationServerKey}) → POST /api/v1/devices {platform:'web', push_token:<endpoint JSON>} — العقد نفسه.
4) الإلغاء: unsubscribe → POST /api/v1/devices/<id>/delete أو تعطيل ذاتي عند 410 من المزود.
