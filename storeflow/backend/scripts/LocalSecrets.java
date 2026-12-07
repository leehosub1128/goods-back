import java.math.BigInteger;
import java.nio.file.*;
import java.security.*;
import java.security.interfaces.*;
import java.security.spec.ECGenParameterSpec;
import java.util.*;

class LocalSecrets {
    private static final Base64.Encoder ENCODER = Base64.getUrlEncoder().withoutPadding();
    private static final SecureRandom RANDOM = new SecureRandom();

    private static String randomValue() {
        byte[] bytes = new byte[32];
        RANDOM.nextBytes(bytes);
        return ENCODER.encodeToString(bytes);
    }

    private static byte[] fixed32(BigInteger value) {
        byte[] raw = value.toByteArray();
        byte[] result = new byte[32];
        int length = Math.min(32, raw.length);
        System.arraycopy(raw, raw.length - length, result, 32 - length, length);
        return result;
    }

    public static void main(String[] args) throws Exception {
        var generator = KeyPairGenerator.getInstance("EC");
        generator.initialize(new ECGenParameterSpec("secp256r1"));
        var pair = generator.generateKeyPair();
        var point = ((ECPublicKey) pair.getPublic()).getW();
        byte[] publicKey = new byte[65];
        publicKey[0] = 4;
        System.arraycopy(fixed32(point.getAffineX()), 0, publicKey, 1, 32);
        System.arraycopy(fixed32(point.getAffineY()), 0, publicKey, 33, 32);
        String config = String.join("\n",
                "SPRING_DATASOURCE_URL=jdbc:h2:file:./data/storeflow;MODE=PostgreSQL;DATABASE_TO_LOWER=TRUE;DEFAULT_NULL_ORDERING=HIGH",
                "SPRING_DATASOURCE_USERNAME=sa",
                "SPRING_DATASOURCE_PASSWORD=" + randomValue(),
                "JWT_SECRET=" + randomValue(),
                "VAPID_PUBLIC_KEY=" + ENCODER.encodeToString(publicKey),
                "VAPID_PRIVATE_KEY=" + ENCODER.encodeToString(fixed32(((ECPrivateKey) pair.getPrivate()).getS())),
                "VAPID_SUBJECT=mailto:dev@localhost",
                "STOREFLOW_SEED_PASSWORD=" + randomValue(), "");
        Files.writeString(Path.of(".env.local"), config, StandardOpenOption.CREATE_NEW);
        System.out.println("Generated .env.local for local development.");
    }
}
