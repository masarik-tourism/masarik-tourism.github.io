package com.masarik.tourism;

import android.Manifest;
import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.Context;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.graphics.Bitmap;
import android.graphics.BitmapFactory;
import android.graphics.Color;
import android.media.AudioAttributes;
import android.media.RingtoneManager;
import android.net.Uri;
import android.os.Build;

public final class MasarikNotificationHelper {
    public static final String CHANNEL_ID = "masarik_alerts";
    public static final String EXTRA_PUSH_ROLE = "push_role";
    public static final String EXTRA_PUSH_ACTION = "push_action";
    public static final String EXTRA_PUSH_PHONE = "push_phone";

    private MasarikNotificationHelper() {
    }

    public static void ensureChannel(Context context) {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.O) {
            return;
        }
        try {
            NotificationManager manager =
                (NotificationManager) context.getSystemService(Context.NOTIFICATION_SERVICE);
            if (manager == null || manager.getNotificationChannel(CHANNEL_ID) != null) {
                return;
            }
            Uri soundUri = RingtoneManager.getDefaultUri(RingtoneManager.TYPE_NOTIFICATION);
            AudioAttributes audioAttributes = new AudioAttributes.Builder()
                .setUsage(AudioAttributes.USAGE_NOTIFICATION)
                .setContentType(AudioAttributes.CONTENT_TYPE_SONIFICATION)
                .build();

            NotificationChannel channel = new NotificationChannel(
                CHANNEL_ID,
                "إشعارات مسارك للسياحة",
                NotificationManager.IMPORTANCE_HIGH
            );
            channel.setDescription("تنبيهات المحادثات الفورية وتحديثات الطلبات والمستندات");
            channel.enableLights(true);
            channel.setLightColor(Color.parseColor("#C6A052"));
            channel.enableVibration(true);
            channel.setVibrationPattern(new long[]{0L, 250L, 120L, 250L});
            channel.setSound(soundUri, audioAttributes);
            channel.setShowBadge(true);
            channel.setLockscreenVisibility(Notification.VISIBILITY_PUBLIC);
            manager.createNotificationChannel(channel);
        } catch (Throwable ignored) {
        }
    }

    public static boolean hasPermission(Context context) {
        try {
            if (Build.VERSION.SDK_INT >= 33) {
                int state = context.checkSelfPermission(Manifest.permission.POST_NOTIFICATIONS);
                if (state != PackageManager.PERMISSION_GRANTED) {
                    return false;
                }
            }
            NotificationManager manager =
                (NotificationManager) context.getSystemService(Context.NOTIFICATION_SERVICE);
            return manager != null && manager.areNotificationsEnabled();
        } catch (Throwable ignored) {
            return false;
        }
    }

    public static void showNotification(
        Context context,
        String title,
        String body
    ) {
        showNotification(context, title, body, "client", "chat", "");
    }

    public static void showNotification(
        Context context,
        String title,
        String body,
        String role,
        String action,
        String phone
    ) {
        try {
            ensureChannel(context);
            if (!hasPermission(context)) {
                return;
            }
            String safeRole = (role == null || role.trim().isEmpty()) ? "client" : role.trim();
            String safeAction = (action == null || action.trim().isEmpty())
                ? ("admin".equals(safeRole) ? "live_chat" : "chat")
                : action.trim();
            String safeTitle = (title == null || title.trim().isEmpty())
                ? "مسارك للإنجاز السياحي"
                : title.trim();
            String safeBody = (body == null || body.trim().isEmpty())
                ? "لديك رسالة أو تحديث جديد."
                : body.trim();

            Intent tapIntent = new Intent(context, MainActivity.class);
            tapIntent.setFlags(Intent.FLAG_ACTIVITY_SINGLE_TOP | Intent.FLAG_ACTIVITY_CLEAR_TOP);
            tapIntent.putExtra(EXTRA_PUSH_ROLE, safeRole);
            tapIntent.putExtra(EXTRA_PUSH_ACTION, safeAction);
            if (phone != null && !phone.trim().isEmpty()) {
                tapIntent.putExtra(EXTRA_PUSH_PHONE, phone.trim());
            }

            int notificationId = (int) (System.currentTimeMillis() & 0x7FFFFFFFL);
            int flags = PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE;
            PendingIntent pendingIntent = PendingIntent.getActivity(context, notificationId, tapIntent, flags);

            Notification.Builder builder = Build.VERSION.SDK_INT >= Build.VERSION_CODES.O
                ? new Notification.Builder(context, CHANNEL_ID)
                : new Notification.Builder(context);

            builder.setSmallIcon(R.drawable.ic_launcher_foreground)
                .setColor(Color.parseColor("#0F2438"))
                .setContentTitle(safeTitle)
                .setContentText(safeBody)
                .setStyle(new Notification.BigTextStyle().bigText(safeBody))
                .setAutoCancel(true)
                .setContentIntent(pendingIntent);

            try {
                Bitmap largeIcon = BitmapFactory.decodeResource(context.getResources(), R.drawable.masarik_logo);
                if (largeIcon != null) {
                    builder.setLargeIcon(largeIcon);
                }
            } catch (Throwable ignored) {
            }

            NotificationManager manager =
                (NotificationManager) context.getSystemService(Context.NOTIFICATION_SERVICE);
            if (manager != null) {
                manager.notify(notificationId, builder.build());
            }
        } catch (Throwable ignored) {
        }
    }
}
