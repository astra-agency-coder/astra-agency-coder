# BACKUP_AND_RESTORE_AR.md
أخذ نسخة: bash infrastructure/scripts/backup.sh → /var/backups/ayzr (pg_dump + tar للـJSON/Uploads + manifest).
التخزين الخارجي: rclone/S3 — انسخ المجلد خارج الخادم يومياً (cron: 0 3 * * * /path/backup.sh).
الاستعادة (بيئة منفصلة للتحقق): node database/backup-restore/restore.js --manifest <file> → ثم health-check.
التحقق من السلامة: checksums في manifest + تشغيل migrations + دخول تجريبي.
العودة بعد فشل تحديث: deploy.sh لا يحذف Volumes — docker compose down ثم إعادة الاستعادة ثم up.
