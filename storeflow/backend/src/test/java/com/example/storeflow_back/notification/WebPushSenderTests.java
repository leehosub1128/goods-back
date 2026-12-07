package com.example.storeflow_back.notification;

import org.junit.jupiter.api.Test;

import java.security.GeneralSecurityException;

import static org.assertj.core.api.Assertions.assertThatThrownBy;

class WebPushSenderTests {

    @Test
    void sendingToAnUnreachableEndpointWrapsTheFailureInWebPushSendException() throws GeneralSecurityException {
        var generator = java.security.KeyPairGenerator.getInstance("EC", new org.bouncycastle.jce.provider.BouncyCastleProvider());
        generator.initialize(new java.security.spec.ECGenParameterSpec("secp256r1"));
        var pair = generator.generateKeyPair();
        var encoder = java.util.Base64.getUrlEncoder().withoutPadding();
        var publicKey = (org.bouncycastle.jce.interfaces.ECPublicKey) pair.getPublic();
        var privateKey = (org.bouncycastle.jce.interfaces.ECPrivateKey) pair.getPrivate();
        WebPushSender sender = new WebPushSender(
                encoder.encodeToString(publicKey.getQ().getEncoded(false)),
                encoder.encodeToString(org.bouncycastle.util.BigIntegers.asUnsignedByteArray(32, privateKey.getD())),
                "mailto:dev@storeflow.local");

        assertThatThrownBy(() -> sender.send(
                "https://push.invalid.test/unreachable-endpoint",
                "BCWYZzKNrDF6bJQ_REu_CARZ2YnSfNVfLELOlLVVKfOGAQeuE3WNZXKacO8Tt1KHkBwBtXC8Ydc3b8h7e1RGkoY",
                "QHmgokvPVwIs8DS6_tliVg",
                "{}"))
                .isInstanceOf(WebPushSendException.class);
    }
}
