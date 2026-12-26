package com.ilhajob.sonhae;

import com.google.firebase.messaging.FirebaseMessagingService;
import com.google.firebase.messaging.RemoteMessage;

/**
 * 2026-12-27 FCM 학습 리마인드 푸시(1.1.3) 수신 서비스.
 *  - 앱이 백그라운드일 때의 알림 표시는 FCM SDK 가 서버의 notification 페이로드(channel_id=sonhae_study)로 자동 처리한다.
 *  - 앱이 포그라운드일 때는 시스템이 자동 표시하지 않으므로 여기서 같은 채널(sonhae_study)로 직접 띄운다.
 *  - 데이터 메시지에 title/body 가 들어온 경우에도 같은 방식으로 표시한다.
 */
public final class SonhaeFcmService extends FirebaseMessagingService {
    @Override
    public void onNewToken(String token) {
        super.onNewToken(token);
        SonhaePush.saveToken(this, token);
        SonhaePush.deliverToken(this, token);
    }

    @Override
    public void onMessageReceived(RemoteMessage message) {
        super.onMessageReceived(message);
        String title = null, body = null;
        RemoteMessage.Notification n = message.getNotification();
        if (n != null) {
            title = n.getTitle();
            body = n.getBody();
        }
        if ((body == null || body.isEmpty()) && !message.getData().isEmpty()) {
            body = message.getData().get("body");
            if (title == null || title.isEmpty()) title = message.getData().get("title");
        }
        if (body != null && !body.isEmpty()) SonhaePush.showNotification(this, title, body);
    }
}
